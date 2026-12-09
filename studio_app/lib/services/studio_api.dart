import 'dart:async';
import 'dart:convert';
import 'dart:io';

import '../models/studio_models.dart';

/// Pure dart:io HTTP client talking to the native Rust `daily-accel serve` daemon.
/// Works identically on Windows/macOS/Linux Desktop (localhost) AND Android/iOS Mobile (LAN/Cloud).
class StudioApiClient {
  String baseUrl;
  Process? _localDaemon;

  StudioApiClient({this.baseUrl = 'http://127.0.0.1:18765'});

  String fileUrl(String relPath) {
    final encoded = Uri.encodeQueryComponent(relPath);
    return '$baseUrl/api/file?p=$encoded';
  }

  /// Auto-launch the tiny 508KB Rust daemon on Desktop if not already listening (<15ms).
  Future<bool> ensureLocalDaemon() async {
    if (await ping()) return true;
    if (!(Platform.isWindows || Platform.isMacOS || Platform.isLinux)) {
      return false;
    }

    final root = _detectWorkspaceRoot();
    if (root == null) return false;

    final exeName = Platform.isWindows ? 'daily-accel.exe' : 'daily-accel';
    final candidates = [
      '$root${Platform.pathSeparator}rust_accel${Platform.pathSeparator}target${Platform.pathSeparator}release${Platform.pathSeparator}$exeName',
      '${File(Platform.resolvedExecutable).parent.path}${Platform.pathSeparator}$exeName',
    ];

    String? bin;
    for (final c in candidates) {
      if (File(c).existsSync()) {
        bin = c;
        break;
      }
    }
    if (bin == null) return false;

    try {
      _localDaemon = await Process.start(
        bin,
        ['serve', '--host', '127.0.0.1', '--port', '18765', '--root', root],
        mode: ProcessStartMode.normal,
      );
      for (int i = 0; i < 20; i++) {
        await Future.delayed(const Duration(milliseconds: 80));
        if (await ping()) return true;
      }
    } catch (_) {}
    return false;
  }

  String? _detectWorkspaceRoot() {
    final envRoot = Platform.environment['AI_DAILY_STUDIO_ROOT'];
    if (envRoot != null && Directory(envRoot).existsSync()) return envRoot;

    final probes = <Directory>[
      Directory.current,
      File(Platform.resolvedExecutable).parent,
    ];
    for (final start in probes) {
      Directory cur = start;
      for (int depth = 0; depth < 8; depth++) {
        if (Directory('${cur.path}${Platform.pathSeparator}ai_daily_studio').existsSync() &&
            Directory('${cur.path}${Platform.pathSeparator}motion_kit').existsSync()) {
          return cur.path;
        }
        final parent = cur.parent;
        if (parent.path == cur.path) break;
        cur = parent;
      }
    }
    return null;
  }

  void dispose() {
    _localDaemon?.kill();
    _localDaemon = null;
  }

  Future<bool> ping() async {
    try {
      final h = await getHealth();
      return h.ok;
    } catch (_) {
      return false;
    }
  }

  Future<Map<String, dynamic>> _getJson(String path) async {
    final client = HttpClient()..connectionTimeout = const Duration(seconds: 3);
    try {
      final req = await client.getUrl(Uri.parse('$baseUrl$path'));
      final res = await req.close().timeout(const Duration(seconds: 5));
      final body = await res.transform(utf8.decoder).join();
      return jsonDecode(body) as Map<String, dynamic>;
    } finally {
      client.close(force: true);
    }
  }

  Future<Map<String, dynamic>> _postJson(String path, Map<String, dynamic> payload) async {
    final client = HttpClient()..connectionTimeout = const Duration(seconds: 4);
    try {
      final req = await client.postUrl(Uri.parse('$baseUrl$path'));
      req.headers.contentType = ContentType.json;
      req.add(utf8.encode(jsonEncode(payload)));
      final res = await req.close().timeout(const Duration(seconds: 8));
      final body = await res.transform(utf8.decoder).join();
      return jsonDecode(body) as Map<String, dynamic>;
    } finally {
      client.close(force: true);
    }
  }

  Future<HealthStatus> getHealth() async {
    final j = await _getJson('/api/health');
    return HealthStatus.fromJson(j);
  }

  Future<List<EpisodeSummary>> listEpisodes() async {
    final j = await _getJson('/api/episodes');
    final raw = (j['episodes'] as List?) ?? const [];
    return raw.map((e) => EpisodeSummary.fromJson(e as Map<String, dynamic>)).toList();
  }

  Future<Map<String, dynamic>> getEpisodeDetail(String slug) async {
    return _getJson('/api/episodes/${Uri.encodeComponent(slug)}');
  }

  Future<List<PresetEntry>> listPresets() async {
    final j = await _getJson('/api/presets');
    final out = <PresetEntry>[];
    final moods = (j['moods'] as Map<String, dynamic>?) ?? {};
    for (final e in moods.entries) {
      final v = e.value as Map<String, dynamic>;
      out.add(PresetEntry(
        id: e.key,
        label: (v['label'] ?? e.key).toString(),
        spriteRel: 'mascot_kit/${v['sprite']}',
        isFestival: false,
      ));
    }
    final fests = (j['festivals'] as Map<String, dynamic>?) ?? {};
    for (final e in fests.entries) {
      final v = e.value as Map<String, dynamic>;
      out.add(PresetEntry(
        id: e.key,
        label: (v['label'] ?? e.key).toString(),
        spriteRel: 'mascot_kit/${v['sprite']}',
        isFestival: true,
      ));
    }
    return out;
  }

  Future<JobState> getJob() async {
    final j = await _getJson('/api/job');
    return JobState.fromJson(j);
  }

  Future<Map<String, dynamic>> startRun({
    required String mode, // full | rerender | collect
    required String date,
    int limit = 12,
    int fps = 30,
    int workers = 3,
    String bgStyle = 'topo_contours',
    String publish = 'dry-run',
  }) {
    return _postJson('/api/run', {
      'mode': mode,
      'date': date,
      'limit': limit,
      'fps': fps,
      'workers': workers,
      'bgStyle': bgStyle,
      'publish': publish,
    });
  }

  Future<void> cancelJob() async {
    await _postJson('/api/cancel', {});
  }

  Future<void> openLocalPath(String path) async {
    await _postJson('/api/open', {'path': path});
  }
}
