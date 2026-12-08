#!/usr/bin/env node
/**
 * script_to_deck.cjs — 口播稿 → ai-daily-lite 的 data.json（可选直接出 index.html）
 *
 * 用法：
 *   node script_to_deck.cjs <稿件.txt|.md> --out <工作目录> [选项]
 *
 * 选项：
 *   --out <dir>        工作目录，产出 <dir>/data.json（必填）
 *   --category <名>    栏目，取 要闻/模型发布/开发动态/产品应用/技术与洞察/行业动态，默认 要闻
 *   --media-dir <dir>  截图目录：按文件名排序，第 i 张配给第 i 条（不给则不出遮罩页）
 *   --board <file>     榜单 json（lite 的 fetch_leaderboard.cjs 产物）；不给则用示例榜
 *   --build            写完 data.json 后顺手调 lite 的 make.cjs 出 index.html
 *   --skill-dir <dir>  显式指定 ai-daily-lite 的目录（默认先看 $AI_DAILY_LITE，再看同级 ../ai-daily-lite）
 *
 * 逐条映射规则见 references/lite-bridge.md，改规则前先改那份文档。
 */

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

/* ---------- 参数 ---------- */
const argv = process.argv.slice(2);
const arg = (name, def) => {
  const i = argv.indexOf('--' + name);
  return i > -1 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : def;
};
const flag = name => argv.includes('--' + name);

const SRC = argv.find(a => !a.startsWith('--') && /\.(txt|md)$/i.test(a));
const OUT_DIR = arg('out', '');
const CATEGORY = arg('category', '要闻');
const MEDIA_DIR = arg('media-dir', '');
const BOARD = arg('board', '');
const BUILD = flag('build');

/* 与 check_script.py 保持一致的判据 */
const BOUNDARY = ['目前', '现已', '仅面向', '需', '截至', '暂不', '默认', '限量', '灰度',
  '地区', '免费', '付费', '订阅', '开放', '分批', '可用', '申请'];
const CATS = ['要闻', '模型发布', '开发动态', '产品应用', '技术与洞察', '行业动态'];

const warn = [];
const die = msg => { process.stderr.write('Failure: ' + msg + '\n'); process.exit(1); };

/* ---------- 解析稿件 ---------- */
function readBlocks(file) {
  const raw = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  return raw.split(/\n\s*\n/)
    .map(b => b.trim())
    .filter(Boolean)
    .filter(b => !/^#{1,6}\s/.test(b))            // markdown 标题
    .filter(b => !/^[-*=_]{3,}$/.test(b))          // 分隔线
    .filter(b => !/^（.*）$/.test(b));             // 括注（如「（正文 3 段 / 14 句）」）
}

const isOpening = b => /欢迎收看今天的\s*AI\s*日报/i.test(b) || /^今天是.{0,12}欢迎收看/.test(b);
const isClosing = b => /(明天见|下期见|下次见|播送完了|就到这里|我们下期)/.test(b) && b.length < 80;

function sentences(block) {
  return block.replace(/\n+/g, ' ')
    .split(/(?<=[。！？!?])/)
    .map(s => s.trim())
    .filter(s => s.length > 1)
    .map(s => s.replace(/[。！？!?]+$/, ''));
}

const hasDigit = s => /\d/.test(s);
const hasBoundary = s => BOUNDARY.some(w => s.includes(w));
const speakLen = s => {
  const ascii = (s.replace(/[^\x00-\x7F]/g, ' ').match(/[A-Za-z0-9][A-Za-z0-9._-]*/g) || []).length;
  const cjk = (s.match(/[\u4e00-\u9fff]/g) || []).length;
  return cjk + ascii * 2;
};

/* 标题里的产品名：最长的拉丁串（≥2 个词或 ≥4 字符），没有就退回中文主干 */
function productName(title) {
  const runs = title.match(/[A-Za-z][A-Za-z0-9._\-]*(?:\s+[A-Za-z0-9._\-]+)*/g) || [];
  const best = runs
    .filter(r => r.replace(/\s+/g, '').length >= 4)
    .sort((a, b) => b.length - a.length)[0];
  if (best) return best.trim();
  const cjk = title.replace(/[^\u4e00-\u9fff]/g, '');
  return cjk.slice(0, 8) || title.slice(0, 8);
}

/* 数字子句：按顿逗切，只认「数字 + 明确单位」，避免把 Gemini 4 / GPT-6.2 里的数字当成绩 */
const UNIT_RE = /(\d+(?:\.\d+)?)\s*(%|个百分点|美元|元|万亿|亿|万|倍|分|Token)/;

function clauses(sentence) {
  return sentence.split(/[，、；]/).map(s => s.trim()).filter(Boolean);
}

function numericClauses(sentencesArr) {
  const out = [];
  for (const s of sentencesArr) for (const c of clauses(s)) if (UNIT_RE.test(c)) out.push(c);
  return out;
}

/* 数据块：在子句内取「值 + 单位」，label 用子句里数字前面那截 */
function extractMetric(clause) {
  const m = clause.match(UNIT_RE);
  if (!m) return null;
  const value = m[1];
  const unit = m[2];
  if (Number(value) >= 10000) return null;            // 大数要换万/亿，留给人工
  const head = clause.slice(0, m.index).replace(/[，、；：。]/g, '').trim();
  const tail = clause.slice(m.index + m[0].length).replace(/^[，、；：。]\s*/, '').trim();
  let label = head || tail;
  label = label.replace(/^(官方称|官方表示|他表示|据.{0,6}报道)[，,]?\s*/, '').trim();
  if (label.length > 10) label = label.slice(-10).trim();   // 取末尾，中文短语的重心在后
  if (label.length < 2) return null;
  return { value, unit, label };
}

/* ---------- 找 lite ---------- */
function findLite() {
  const cands = [
    arg('skill-dir', ''),
    process.env.AI_DAILY_LITE || '',
    path.resolve(__dirname, '..', '..', 'ai-daily-lite'),   // ~/.agents/skills/ai-daily-lite
    path.resolve(__dirname, '..', 'ai-daily-lite'),
  ].filter(Boolean);
  for (const c of cands) {
    if (fs.existsSync(path.join(c, 'scripts', 'make.cjs'))) return c;
  }
  return null;
}

/* ---------- 主流程 ---------- */
function main() {
  if (!SRC) die('要传一个稿件文件（.txt/.md）');
  if (!OUT_DIR) die('要传 --out <工作目录>');
  if (!CATS.includes(CATEGORY)) die(`--category 只能是 ${CATS.join(' / ')}`);

  const blocks = readBlocks(SRC);
  if (!blocks.length) die('稿件里没有内容');

  const openBlock = blocks.find(isOpening) || '';
  const closeBlock = blocks.filter(isClosing).slice(-1)[0] || '';
  const body = blocks.filter(b => b !== openBlock && b !== closeBlock && !isClosing(b));

  if (!body.length) die('没解析出正文条目（空行分隔 = 一条资讯，见 SKILL.md）');
  if (body.length > 30) warn.push(`正文 ${body.length} 条，超过 30 条请拆期`);

  /* 日期：优先用开场句的「X月X日」 */
  const now = new Date();
  let year = now.getFullYear();
  let date = `${year}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const dm = openBlock.match(/(\d{1,2})\s*月\s*(\d{1,2})\s*日/);
  if (dm) {
    const m = String(dm[1]).padStart(2, '0'), d = String(dm[2]).padStart(2, '0');
    date = `${year}-${m}-${d}`;
  } else if (openBlock) {
    warn.push('开场句里没读到「X 月 X 日」，封面日期用了今天');
  }

  /* 截图：按文件名排序，第 i 张给第 i 条 */
  let shots = [];
  if (MEDIA_DIR) {
    shots = fs.readdirSync(MEDIA_DIR)
      .filter(f => /\.(png|jpe?g|webp)$/i.test(f))
      .sort()
      .map(f => path.join(MEDIA_DIR, f));
    if (shots.length < body.length) warn.push(`截图只有 ${shots.length} 张，${body.length} 条里后 ${body.length - shots.length} 条没有遮罩页`);
  }

  /* 榜单 */
  let board = {
    title: 'Artificial Analysis 智能指数',
    date,
    items: []
  };
  if (BOARD) {
    if (!fs.existsSync(BOARD)) die('--board 指向的榜单文件不存在：' + BOARD);
    const b = JSON.parse(fs.readFileSync(BOARD, 'utf8'));
    board = { title: b.title || board.title, date: b.date || date, items: b.items || [] };
  } else {
    warn.push('没给 --board，片尾榜是空的（先跑 lite 的 fetch_leaderboard.cjs 更省事）');
  }

  /* 逐条映射 */
  let elapsed = 8;                                  // 封面 8s
  const news = body.map((block, idx) => {
    const sents = sentences(block);
    if (!sents.length) die(`第 ${idx + 1} 条没解析出句子`);

    const title = sents[0];
    const name = productName(title);

    /* 边界句：含范围/门槛词的最后一句 */
    const boundarySents = sents.filter(hasBoundary);
    const summary = (boundarySents.slice(-1)[0] || sents[sents.length - 1] || title);

    /* 要点：去掉标题句与边界句，最多 4 句；优先带数字、优先短句（>45 字会溢出） */
    const rest = sents.slice(1).filter(s => s !== summary);
    const scored = rest.map((s, i) => ({
      s, i,
      score: (hasDigit(s) ? 3 : 0) + (s.length <= 45 ? 2 : -2) + (s.length > 12 ? 1 : 0)
    }))
      .sort((a, b) => b.score - a.score || a.i - b.i);
    let bullets = scored.slice(0, 4).sort((a, b) => a.i - b.i).map(x => x.s);
    if (!bullets.length) bullets = [summary];
    if (scored.length > 4) warn.push(`第 ${idx + 1} 条有 ${scored.length} 句要点，只取 4 句，剩下的没进片`);
    bullets.forEach(b => { if (b.length > 45) warn.push(`第 ${idx + 1} 条要点 ${b.length} 字 > 45，会被裁：${b.slice(0, 18)}…`); });

    /* 字幕：主体 + 一条带单位的数字子句，优先能整句装进 32 字的最长那条 */
    const clean = c => c.replace(/^(官方称|官方表示|他表示|据.{0,6}报道)[，,]?\s*/, '').trim();
    const numCl = numericClauses(sents).map(clean).sort((a, b) => b.length - a.length);
    let caption = '';
    for (const c of numCl) {
      const cand = `${name}：${c}`;
      if (cand.length <= 32) { caption = cand; break; }
    }
    if (!caption) {
      const c = numCl[0] || title;
      caption = `${name}：${c}`;
      if (caption.length > 32) {
        const cut = caption.slice(0, 32);
        const at = Math.max(cut.lastIndexOf(' '), cut.lastIndexOf('、'), cut.lastIndexOf('，'));
        caption = (at > 12 ? cut.slice(0, at) : cut).replace(/[\s、，：]+$/, '');
      }
    }
    if (caption.length < 6) warn.push(`第 ${idx + 1} 条字幕太短，请人工改：${caption}`);

    /* 数据块：逐子句扫，取前 3 个不同数值的 */
    const metrics = [];
    const seen = new Set();
    for (const cl of numericClauses(sents)) {
      const m = extractMetric(cl);
      if (!m || seen.has(m.value)) continue;
      seen.add(m.value);
      metrics.push(m);
      if (metrics.length === 3) break;
    }
    if (!metrics.length) warn.push(`第 ${idx + 1} 条没抽到数据块（数字或单位不规整），建议人工补 1–3 个`);

    /* 时长：按口播音节估（中文按字、英文按 2 音节），约 4.8 字/秒，夹在 14–30s */
    const chars = speakLen(sents.join(''));
    const duration = Math.max(14, Math.min(30, Math.round(chars / 4.8)));

    const start = elapsed;
    elapsed += duration;
    const tc = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

    const item = {
      id: 'n' + String(idx + 1).padStart(2, '0'),
      timecode: tc(start),
      entity: name,
      category: CATEGORY,
      headline: title.split(/[，、；]/)[0].slice(0, 24),
      title,
      summary,
      caption,
      bullets,
      metrics,
      layout: bullets.length >= 2 ? 'bullets' : (metrics.length ? 'metrics' : 'text'),
      duration
    };

    const shot = shots[idx];
    if (shot) {
      item.media = [{
        type: 'image',
        file: 'media/' + path.basename(shot),
        source: '待填：这张截图的原始页面 URL',
        label: `${name} 截图`
      }];
    }
    return item;
  });

  const first = news[0];
  const data = {
    brand: 'AI 日报',
    brandLatin: 'DAILY AI',
    date,
    topic: `${CATEGORY} · ${body.length} 条`,
    tone: 'paper',
    cover: {
      headline: first.title,
      lede: `本期 ${body.length} 条：${news.map(n => n.entity).join('、')}。`,
      stats: []
    },
    news,
    end: {
      big: closeBlock ? closeBlock.replace(/\s*\n\s*/g, '').slice(0, 40) : '本期的资讯播送完了。明天见。',
      leaderboard: board
    }
  };

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const outFile = path.join(OUT_DIR, 'data.json');
  fs.writeFileSync(outFile, JSON.stringify(data, null, 2) + '\n', 'utf8');

  /* 截图要能被 lite 的 post.cjs 就地内联 */
  if (shots.length) {
    const md = path.join(OUT_DIR, 'media');
    fs.mkdirSync(md, { recursive: true });
    shots.slice(0, body.length).forEach(s => {
      const to = path.join(md, path.basename(s));
      if (path.resolve(s) !== path.resolve(to)) fs.copyFileSync(s, to);
    });
  }

  process.stdout.write(`Success: ${outFile}（${body.length} 条，预估总长 ${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, '0')}）\n`);
  news.forEach(n => process.stdout.write(`  ${n.id} ${n.timecode} ${n.duration}s ${n.entity} — ${n.title.slice(0, 28)}\n`));

  if (warn.length) {
    process.stdout.write(`Review: ${warn.length} 项要人工看一眼\n`);
    warn.forEach(w => process.stdout.write('  - ' + w + '\n'));
  }

  if (!BUILD) return;

  const lite = findLite();
  if (!lite) die('找不到 ai-daily-lite，用 --skill-dir 指定它的目录');
  process.stdout.write(`Build: ${lite}\n`);
  const out = execFileSync(process.execPath, [path.join(lite, 'scripts', 'make.cjs'), OUT_DIR], { encoding: 'utf8' });
  process.stdout.write(out);
}

main();
