//! Zero-dependency native Rust HTTP/1.1 Studio Daemon for AI Daily Studio.
//! Powers both Windows/macOS/Linux Flutter Desktop (localhost) AND Android/iOS Mobile (LAN/Cloud).

use std::fs;
use std::io::{BufRead, BufReader, Read, Write};
use std::net::{TcpListener, TcpStream};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Instant;

#[derive(Clone)]
struct JobSnapshot {
    state: String, // "idle" | "running" | "succeeded" | "failed" | "cancelled"
    mode: String,
    date: String,
    stage_index: usize,
    stage_label: String,
    started_at: Option<Instant>,
    finished_ms: u64,
    exit_code: Option<i32>,
    logs: Vec<String>,
    video_path: String,
    review_path: String,
}

impl Default for JobSnapshot {
    fn default() -> Self {
        Self {
            state: "idle".to_string(),
            mode: String::new(),
            date: String::new(),
            stage_index: 0,
            stage_label: "就绪".to_string(),
            started_at: None,
            finished_ms: 0,
            exit_code: None,
            logs: Vec::new(),
            video_path: String::new(),
            review_path: String::new(),
        }
    }
}

struct SharedState {
    root: PathBuf,
    python_bin: String,
    job: Mutex<JobSnapshot>,
    child: Mutex<Option<Child>>,
}

fn json_escape(s: &str) -> String {
    let mut out = String::with_capacity(s.len() + 8);
    for ch in s.chars() {
        match ch {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            c if (c as u32) < 0x20 => out.push_str(&format!("\\u{:04x}", c as u32)),
            c => out.push(c),
        }
    }
    out
}

fn extract_json_str(body: &str, key: &str) -> Option<String> {
    let pat = format!("\"{key}\"");
    let pos = body.find(&pat)?;
    let rest = &body[pos + pat.len()..];
    let colon = rest.find(':')?;
    let after = rest[colon + 1..].trim_start();
    if !after.starts_with('"') {
        return None;
    }
    let mut out = String::new();
    let mut chars = after[1..].chars();
    while let Some(c) = chars.next() {
        if c == '\\' {
            if let Some(nc) = chars.next() {
                match nc {
                    'n' => out.push('\n'),
                    'r' => out.push('\r'),
                    't' => out.push('\t'),
                    '"' => out.push('"'),
                    '\\' => out.push('\\'),
                    other => out.push(other),
                }
            }
        } else if c == '"' {
            return Some(out);
        } else {
            out.push(c);
        }
    }
    None
}

fn extract_json_u64(body: &str, key: &str) -> Option<u64> {
    let pat = format!("\"{key}\"");
    let pos = body.find(&pat)?;
    let rest = &body[pos + pat.len()..];
    let colon = rest.find(':')?;
    let after = rest[colon + 1..].trim_start();
    let digits: String = after.chars().take_while(|c| c.is_ascii_digit()).collect();
    digits.parse::<u64>().ok()
}

fn url_decode(s: &str) -> String {
    let mut out = Vec::with_capacity(s.len());
    let b = s.as_bytes();
    let mut i = 0;
    while i < b.len() {
        if b[i] == b'%' && i + 2 < b.len() {
            if let Ok(v) = u8::from_str_radix(&s[i + 1..i + 3], 16) {
                out.push(v);
                i += 3;
                continue;
            }
        } else if b[i] == b'+' {
            out.push(b' ');
            i += 1;
            continue;
        }
        out.push(b[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).to_string()
}

fn detect_stage(line: &str, cur_idx: usize) -> (usize, &'static str) {
    let low = line.to_lowercase();
    if low.contains("publish") || low.contains("bilibili") || low.contains("dry-run") {
        return (7, "发布与交付打包");
    }
    if low.contains("qa") || low.contains("ebur128") || low.contains("silencedetect") || low.contains("cover") {
        return (6, "9项质检与双封面生成");
    }
    if low.contains("frame=") || low.contains("h264_nvenc") || low.contains("libx264") || low.contains("concat") {
        return (5, "多路并行视频渲染");
    }
    if low.contains("index.html") || low.contains("deck") {
        return (4, "液态玻璃 HTML 合成");
    }
    if low.contains("rust-native") || low.contains("narration.wav") || low.contains("tts") || low.contains("voice") {
        return (3, "TTS 配音与 Rust 混音");
    }
    if low.contains("script") || low.contains("lint") || low.contains("episode.json") {
        return (2, "AI 撰稿与口播质检");
    }
    if low.contains("fxtwitter") || low.contains("image") || low.contains("enrich") || low.contains("media") {
        return (1, "X 推文与配图时效核验");
    }
    if low.contains("rss") || low.contains("collect") || low.contains("feed") {
        return (0, "RSS 与 B站置顶采集");
    }
    let labels = [
        "RSS 与 B站置顶采集",
        "X 推文与配图时效核验",
        "AI 撰稿与口播质检",
        "TTS 配音与 Rust 混音",
        "液态玻璃 HTML 合成",
        "多路并行视频渲染",
        "9项质检与双封面生成",
        "发布与交付打包",
    ];
    (cur_idx.min(7), labels[cur_idx.min(7)])
}

fn find_python() -> String {
    if let Ok(p) = std::env::var("STUDIO_PYTHON") {
        if !p.trim().is_empty() && Path::new(&p).exists() {
            return p;
        }
    }
    if let Ok(home) = std::env::var("USERPROFILE") {
        let dsh_py = PathBuf::from(&home)
            .join(".dsh")
            .join("dsh-runtimes")
            .join("dsh-primary-runtime")
            .join("dependencies")
            .join("python")
            .join("python.exe");
        if dsh_py.exists() {
            return dsh_py.to_string_lossy().to_string();
        }
    }
    "python".to_string()
}

fn has_command(cmd: &str) -> bool {
    Command::new(cmd)
        .arg("--version")
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status()
        .map(|s| s.success())
        .unwrap_or(false)
}

fn write_http(stream: &mut TcpStream, status: &str, content_type: &str, body: &[u8]) {
    let header = format!(
        "HTTP/1.1 {status}\r\nContent-Type: {content_type}\r\nContent-Length: {}\r\nAccess-Control-Allow-Origin: *\r\nAccess-Control-Allow-Methods: GET, POST, OPTIONS\r\nAccess-Control-Allow-Headers: Content-Type\r\nConnection: close\r\n\r\n",
        body.len()
    );
    let _ = stream.write_all(header.as_bytes());
    let _ = stream.write_all(body);
    let _ = stream.flush();
}

fn write_json(stream: &mut TcpStream, status: &str, json: &str) {
    write_http(stream, status, "application/json; charset=utf-8", json.as_bytes());
}

fn handle_health(state: &SharedState) -> String {
    let cores = thread::available_parallelism().map(|n| n.get()).unwrap_or(1);
    let ep_dir = state.root.join("episodes");
    let mut ep_count = 0usize;
    if let Ok(rd) = fs::read_dir(&ep_dir) {
        for entry in rd.flatten() {
            if entry.path().join("episode.json").exists() {
                ep_count += 1;
            }
        }
    }
    let presets_txt = fs::read_to_string(state.root.join("mascot_kit").join("presets.json")).unwrap_or_default();
    let (mood_count, fest_count) = if let Some(fi) = presets_txt.find("\"festivals\"") {
        let m_part = &presets_txt[..fi];
        let f_part = &presets_txt[fi..];
        (m_part.matches("\"sprite\":").count(), f_part.matches("\"sprite\":").count())
    } else {
        (presets_txt.matches("\"sprite\":").count(), 0)
    };
    let py_ok = Path::new(&state.python_bin).exists() || has_command(&state.python_bin);
    let ffmpeg_ok = Path::new(r"D:\ruanjian\ffmpeg\bin\ffmpeg.exe").exists() || has_command("ffmpeg");
    let job_state = state.job.lock().map(|j| j.state.clone()).unwrap_or_else(|_| "idle".to_string());

    format!(
        "{{\"ok\":true,\"engine\":\"rust-native\",\"version\":\"1.0.0\",\"cores\":{},\"root\":\"{}\",\"python\":\"{}\",\"pythonOk\":{},\"ffmpegOk\":{},\"episodesCount\":{},\"moodPresets\":{},\"festivalPresets\":{},\"jobState\":\"{}\"}}",
        cores,
        json_escape(&state.root.to_string_lossy()),
        json_escape(&state.python_bin),
        py_ok,
        ffmpeg_ok,
        ep_count,
        mood_count,
        fest_count,
        json_escape(&job_state)
    )
}

fn handle_episodes_list(state: &SharedState) -> String {
    let ep_dir = state.root.join("episodes");
    let mut rows: Vec<(String, String)> = Vec::new();
    if let Ok(rd) = fs::read_dir(&ep_dir) {
        for entry in rd.flatten() {
            let dir = entry.path();
            let ep_json_p = dir.join("episode.json");
            if !ep_json_p.exists() {
                continue;
            }
            let slug = entry.file_name().to_string_lossy().to_string();
            let raw = fs::read_to_string(&ep_json_p).unwrap_or_default();
            let date_badge = extract_json_str(&raw, "dateBadge").unwrap_or_else(|| slug.clone());
            let bg_style = extract_json_str(&raw, "bgStyle").unwrap_or_else(|| "topo_contours".to_string());
            let news_count = raw.matches("\"headline\"").count();

            let mp4 = dir.join("out").join("renders").join("成片.mp4");
            let has_video = mp4.exists();
            let size_mb = fs::metadata(&mp4).map(|m| m.len() as f64 / (1024.0 * 1024.0)).unwrap_or(0.0);

            let rev = dir.join("out").join("交付").join("review.html");
            let cov16 = dir.join("out").join("covers").join("cover-16x9.png");
            let cov43 = dir.join("out").join("covers").join("cover-4x3.png");
            let qa_p = dir.join("out").join("qa.json");
            let qa_ok = fs::read_to_string(&qa_p)
                .map(|t| t.contains("\"ok\": true") || t.contains("\"ok\":true"))
                .unwrap_or(false);

            let rel_cov16 = if cov16.exists() {
                format!("episodes/{slug}/out/covers/cover-16x9.png")
            } else {
                String::new()
            };
            let rel_cov43 = if cov43.exists() {
                format!("episodes/{slug}/out/covers/cover-4x3.png")
            } else {
                String::new()
            };

            let item = format!(
                "{{\"slug\":\"{}\",\"dateBadge\":\"{}\",\"bgStyle\":\"{}\",\"newsCount\":{},\"hasVideo\":{},\"videoSizeMb\":{:.1},\"videoPath\":\"{}\",\"hasReview\":{},\"reviewPath\":\"{}\",\"cover16Rel\":\"{}\",\"cover43Rel\":\"{}\",\"qaOk\":{}}}",
                json_escape(&slug),
                json_escape(&date_badge),
                json_escape(&bg_style),
                news_count,
                has_video,
                size_mb,
                json_escape(&mp4.to_string_lossy()),
                rev.exists(),
                json_escape(&rev.to_string_lossy()),
                json_escape(&rel_cov16),
                json_escape(&rel_cov43),
                qa_ok
            );
            rows.push((slug, item));
        }
    }
    rows.sort_by(|a, b| b.0.cmp(&a.0));
    let joined = rows.into_iter().map(|(_, s)| s).collect::<Vec<_>>().join(",");
    format!("{{\"ok\":true,\"episodes\":[{joined}]}}")
}

fn handle_episode_detail(state: &SharedState, slug: &str) -> Option<String> {
    if slug.contains("..") || slug.contains('/') || slug.contains('\\') {
        return None;
    }
    let dir = state.root.join("episodes").join(slug);
    let ep_raw = fs::read_to_string(dir.join("episode.json")).ok()?;
    let qa_raw = fs::read_to_string(dir.join("out").join("qa.json")).unwrap_or_else(|_| "null".to_string());
    let md_raw = fs::read_to_string(dir.join("out").join("交付").join("时间轴清单+标题.md")).unwrap_or_default();
    let mp4 = dir.join("out").join("renders").join("成片.mp4");
    let rev = dir.join("out").join("交付").join("review.html");
    let deliv_dir = dir.join("out").join("交付");

    Some(format!(
        "{{\"ok\":true,\"slug\":\"{}\",\"hasVideo\":{},\"videoPath\":\"{}\",\"reviewPath\":\"{}\",\"deliverablesDir\":\"{}\",\"cover16Rel\":\"episodes/{}/out/covers/cover-16x9.png\",\"cover43Rel\":\"episodes/{}/out/covers/cover-4x3.png\",\"episode\":{},\"qa\":{},\"deliverablesMd\":\"{}\"}}",
        json_escape(slug),
        mp4.exists(),
        json_escape(&mp4.to_string_lossy()),
        json_escape(&rev.to_string_lossy()),
        json_escape(&deliv_dir.to_string_lossy()),
        json_escape(slug),
        json_escape(slug),
        ep_raw,
        qa_raw,
        json_escape(&md_raw)
    ))
}

fn handle_job_status(state: &SharedState) -> String {
    let j = state.job.lock().unwrap().clone();
    let elapsed_ms = if j.state == "running" {
        j.started_at.map(|t| t.elapsed().as_millis() as u64).unwrap_or(0)
    } else {
        j.finished_ms
    };
    let logs_json = j
        .logs
        .iter()
        .map(|l| format!("\"{}\"", json_escape(l)))
        .collect::<Vec<_>>()
        .join(",");
    let exit_str = match j.exit_code {
        Some(c) => c.to_string(),
        None => "null".to_string(),
    };
    format!(
        "{{\"ok\":true,\"state\":\"{}\",\"mode\":\"{}\",\"date\":\"{}\",\"stageIndex\":{},\"stageLabel\":\"{}\",\"elapsedMs\":{},\"exitCode\":{},\"videoPath\":\"{}\",\"reviewPath\":\"{}\",\"logs\":[{}]}}",
        json_escape(&j.state),
        json_escape(&j.mode),
        json_escape(&j.date),
        j.stage_index,
        json_escape(&j.stage_label),
        elapsed_ms,
        exit_str,
        json_escape(&j.video_path),
        json_escape(&j.review_path),
        logs_json
    )
}

fn handle_run(state: Arc<SharedState>, body: &str) -> (String, &'static str) {
    {
        let j = state.job.lock().unwrap();
        if j.state == "running" {
            return ("{\"ok\":false,\"error\":\"已有任务正在运行中，请等待或先取消\"}".to_string(), "409 Conflict");
        }
    }

    let mode = extract_json_str(body, "mode").unwrap_or_else(|| "full".to_string());
    let date = extract_json_str(body, "date").unwrap_or_else(|| "2026-12-10".to_string());
    let limit = extract_json_u64(body, "limit").unwrap_or(12);
    let fps = extract_json_u64(body, "fps").unwrap_or(30);
    let workers = extract_json_u64(body, "workers").unwrap_or(3);
    let publish = extract_json_str(body, "publish").unwrap_or_else(|| "dry-run".to_string());

    let mut args: Vec<String> = vec!["-u".into(), "-m".into(), "ai_daily_studio".into()];
    if mode == "collect" {
        args.extend(["collect".into(), "--date".into(), date.clone(), "--limit".into(), limit.to_string()]);
    } else if mode == "rerender" {
        let ep_json = state.root.join("episodes").join(&date).join("episode.json");
        if !ep_json.exists() {
            return (
                format!("{{\"ok\":false,\"error\":\"未找到 episodes/{}/episode.json\"}}", json_escape(&date)),
                "404 Not Found",
            );
        }
        // Clear stale mp4 so render always produces fresh output
        let stale = state.root.join("episodes").join(&date).join("out").join("renders").join("成片.mp4");
        let _ = fs::remove_file(stale);
        args.extend([
            "run".into(),
            "--episode-json".into(),
            ep_json.to_string_lossy().to_string(),
            "--fps".into(),
            fps.to_string(),
            "--workers".into(),
            workers.to_string(),
            "--publish".into(),
            publish.clone(),
        ]);
    } else {
        args.extend([
            "run".into(),
            "--date".into(),
            date.clone(),
            "--limit".into(),
            limit.to_string(),
            "--fps".into(),
            fps.to_string(),
            "--workers".into(),
            workers.to_string(),
            "--publish".into(),
            publish.clone(),
        ]);
    }

    let mut cmd = Command::new(&state.python_bin);
    cmd.current_dir(&state.root)
        .args(&args)
        .env("PYTHONUNBUFFERED", "1")
        .env("PYTHONIOENCODING", "utf-8")
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());

    let mut child = match cmd.spawn() {
        Ok(c) => c,
        Err(e) => {
            return (
                format!("{{\"ok\":false,\"error\":\"启动 Python 流水线失败: {}\"}}", json_escape(&e.to_string())),
                "500 Internal Server Error",
            );
        }
    };

    let stdout = child.stdout.take();
    let stderr = child.stderr.take();
    let ep_dir = state.root.join("episodes").join(&date);
    let vid_p = ep_dir.join("out").join("renders").join("成片.mp4").to_string_lossy().to_string();
    let rev_p = ep_dir.join("out").join("交付").join("review.html").to_string_lossy().to_string();

    {
        let mut j = state.job.lock().unwrap();
        *j = JobSnapshot {
            state: "running".to_string(),
            mode: mode.clone(),
            date: date.clone(),
            stage_index: 0,
            stage_label: if mode == "rerender" { "TTS 配音与 Rust 混音".into() } else { "RSS 与 B站置顶采集".into() },
            started_at: Some(Instant::now()),
            finished_ms: 0,
            exit_code: None,
            logs: vec![format!("▶ 启动任务: mode={mode} date={date} fps={fps} workers={workers} publish={publish}")],
            video_path: vid_p,
            review_path: rev_p,
        };
    }
    *state.child.lock().unwrap() = Some(child);

    let push_log = |st: &Arc<SharedState>, line: String| {
        let mut j = st.job.lock().unwrap();
        let (idx, lbl) = detect_stage(&line, j.stage_index);
        if idx >= j.stage_index {
            j.stage_index = idx;
            j.stage_label = lbl.to_string();
        }
        j.logs.push(line);
        if j.logs.len() > 350 {
            let drain = j.logs.len() - 350;
            j.logs.drain(0..drain);
        }
    };

    let st_out = Arc::clone(&state);
    let t_out = thread::spawn(move || {
        if let Some(out) = stdout {
            let reader = BufReader::new(out);
            for line in reader.lines().flatten() {
                if !line.trim().is_empty() {
                    push_log(&st_out, line);
                }
            }
        }
    });

    let st_err = Arc::clone(&state);
    let t_err = thread::spawn(move || {
        if let Some(err) = stderr {
            let reader = BufReader::new(err);
            for line in reader.lines().flatten() {
                if !line.trim().is_empty() {
                    push_log(&st_err, line);
                }
            }
        }
    });

    let st_wait = Arc::clone(&state);
    thread::spawn(move || {
        let status = loop {
            {
                let mut guard = st_wait.child.lock().unwrap();
                if let Some(ch) = guard.as_mut() {
                    match ch.try_wait() {
                        Ok(Some(st)) => {
                            *guard = None;
                            break Some(st);
                        }
                        Ok(None) => {}
                        Err(_) => {
                            *guard = None;
                            break None;
                        }
                    }
                } else {
                    break None;
                }
            }
            thread::sleep(std::time::Duration::from_millis(180));
        };
        let _ = t_out.join();
        let _ = t_err.join();
        let mut j = st_wait.job.lock().unwrap();
        let elapsed = j.started_at.map(|t| t.elapsed().as_millis() as u64).unwrap_or(0);
        j.finished_ms = elapsed;
        if j.state == "cancelled" {
            return;
        }
        match status {
            Some(st) if st.success() => {
                j.state = "succeeded".to_string();
                j.stage_index = 7;
                j.stage_label = "全部完成".to_string();
                j.exit_code = st.code();
                j.logs.push(format!("✅ 任务完成，总耗时 {:.1}s", elapsed as f64 / 1000.0));
            }
            Some(st) => {
                j.state = "failed".to_string();
                j.exit_code = st.code();
                j.logs.push(format!("❌ 任务退出，exit_code={:?}", st.code()));
            }
            None => {
                j.state = "failed".to_string();
            }
        }
    });

    ("{\"ok\":true,\"started\":true}".to_string(), "200 OK")
}

fn handle_cancel(state: &SharedState) -> String {
    let mut guard = state.child.lock().unwrap();
    if let Some(mut ch) = guard.take() {
        let _ = ch.kill();
        let mut j = state.job.lock().unwrap();
        j.state = "cancelled".to_string();
        j.stage_label = "已取消".to_string();
        j.finished_ms = j.started_at.map(|t| t.elapsed().as_millis() as u64).unwrap_or(0);
        j.logs.push("⏹ 用户手动中止了任务".to_string());
        return "{\"ok\":true,\"cancelled\":true}".to_string();
    }
    "{\"ok\":true,\"cancelled\":false}".to_string()
}

fn handle_open(state: &SharedState, body: &str) -> String {
    let raw = match extract_json_str(body, "path") {
        Some(p) if !p.trim().is_empty() => p,
        _ => return "{\"ok\":false,\"error\":\"missing path\"}".to_string(),
    };
    let target = {
        let p = PathBuf::from(&raw);
        if p.is_absolute() { p } else { state.root.join(&raw) }
    };
    if !target.exists() {
        return "{\"ok\":false,\"error\":\"path does not exist\"}".to_string();
    }
    #[cfg(target_os = "windows")]
    {
        if target.is_dir() {
            let _ = Command::new("explorer").arg(&target).spawn();
        } else {
            let _ = Command::new("cmd")
                .args(["/C", "start", "", &target.to_string_lossy()])
                .spawn();
        }
    }
    #[cfg(target_os = "macos")]
    {
        let _ = Command::new("open").arg(&target).spawn();
    }
    #[cfg(target_os = "linux")]
    {
        let _ = Command::new("xdg-open").arg(&target).spawn();
    }
    "{\"ok\":true}".to_string()
}

fn handle_client(mut stream: TcpStream, state: Arc<SharedState>) {
    let mut buf = [0u8; 16384];
    let n = match stream.read(&mut buf) {
        Ok(n) if n > 0 => n,
        _ => return,
    };
    let req = String::from_utf8_lossy(&buf[..n]);
    let first_line = req.lines().next().unwrap_or("");
    let parts: Vec<&str> = first_line.split_whitespace().collect();
    if parts.len() < 2 {
        return;
    }
    let method = parts[0];
    let full_path = parts[1];
    let body = req.split("\r\n\r\n").nth(1).unwrap_or("");

    if method == "OPTIONS" {
        write_http(&mut stream, "204 No Content", "text/plain", b"");
        return;
    }

    let (path, query) = match full_path.split_once('?') {
        Some((p, q)) => (p, q),
        None => (full_path, ""),
    };

    match (method, path) {
        ("GET", "/api/health") => write_json(&mut stream, "200 OK", &handle_health(&state)),
        ("GET", "/api/episodes") => write_json(&mut stream, "200 OK", &handle_episodes_list(&state)),
        ("GET", "/api/presets") => {
            let p = state.root.join("mascot_kit").join("presets.json");
            match fs::read_to_string(p) {
                Ok(txt) => write_json(&mut stream, "200 OK", &txt),
                Err(_) => write_json(&mut stream, "404 Not Found", "{\"ok\":false}"),
            }
        }
        ("GET", "/api/job") => write_json(&mut stream, "200 OK", &handle_job_status(&state)),
        ("GET", "/api/file") => {
            let rel = query
                .split('&')
                .find_map(|kv| kv.strip_prefix("p="))
                .map(url_decode)
                .unwrap_or_default();
            let cand = state.root.join(&rel);
            let root_canon = fs::canonicalize(&state.root).unwrap_or_else(|_| state.root.clone());
            if let Ok(canon) = fs::canonicalize(&cand) {
                if canon.starts_with(&root_canon) && canon.is_file() {
                    if let Ok(bytes) = fs::read(&canon) {
                        let ctype = match canon.extension().and_then(|e| e.to_str()).unwrap_or("") {
                            "png" => "image/png",
                            "jpg" | "jpeg" => "image/jpeg",
                            "webp" => "image/webp",
                            "svg" => "image/svg+xml",
                            "html" => "text/html; charset=utf-8",
                            _ => "application/octet-stream",
                        };
                        write_http(&mut stream, "200 OK", ctype, &bytes);
                        return;
                    }
                }
            }
            write_json(&mut stream, "404 Not Found", "{\"ok\":false,\"error\":\"file not found\"}");
        }
        ("GET", p) if p.starts_with("/api/episodes/") => {
            let slug = url_decode(&p["/api/episodes/".len()..]);
            match handle_episode_detail(&state, &slug) {
                Some(json) => write_json(&mut stream, "200 OK", &json),
                None => write_json(&mut stream, "404 Not Found", "{\"ok\":false,\"error\":\"episode not found\"}"),
            }
        }
        ("POST", "/api/run") => {
            let (json, st) = handle_run(Arc::clone(&state), body);
            write_json(&mut stream, st, &json);
        }
        ("POST", "/api/cancel") => write_json(&mut stream, "200 OK", &handle_cancel(&state)),
        ("POST", "/api/open") => write_json(&mut stream, "200 OK", &handle_open(&state, body)),
        _ => write_json(&mut stream, "404 Not Found", "{\"ok\":false,\"error\":\"not found\"}"),
    }
}

pub fn run_serve(host: &str, port: u16, root_opt: Option<String>) -> Result<(), String> {
    let root = match root_opt {
        Some(r) => PathBuf::from(r),
        None => std::env::current_dir().map_err(|e| e.to_string())?,
    };
    let addr = format!("{host}:{port}");
    let listener = TcpListener::bind(&addr).map_err(|e| format!("bind {addr}: {e}"))?;
    let state = Arc::new(SharedState {
        root: root.clone(),
        python_bin: find_python(),
        job: Mutex::new(JobSnapshot::default()),
        child: Mutex::new(None),
    });
    println!(
        "{{\"ok\":true,\"service\":\"daily-accel-studio\",\"listen\":\"http://{}\",\"root\":\"{}\"}}",
        addr,
        json_escape(&root.to_string_lossy())
    );
    let _ = std::io::stdout().flush();

    for incoming in listener.incoming() {
        if let Ok(stream) = incoming {
            let st = Arc::clone(&state);
            thread::spawn(move || handle_client(stream, st));
        }
    }
    Ok(())
}
