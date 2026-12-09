class HealthStatus {
  final bool ok;
  final String engine;
  final int cores;
  final String root;
  final String python;
  final bool pythonOk;
  final bool ffmpegOk;
  final int episodesCount;
  final int moodPresets;
  final int festivalPresets;
  final String jobState;

  const HealthStatus({
    required this.ok,
    required this.engine,
    required this.cores,
    required this.root,
    required this.python,
    required this.pythonOk,
    required this.ffmpegOk,
    required this.episodesCount,
    required this.moodPresets,
    required this.festivalPresets,
    required this.jobState,
  });

  factory HealthStatus.fromJson(Map<String, dynamic> j) => HealthStatus(
        ok: j['ok'] == true,
        engine: (j['engine'] ?? 'rust-native').toString(),
        cores: (j['cores'] as num?)?.toInt() ?? 1,
        root: (j['root'] ?? '').toString(),
        python: (j['python'] ?? '').toString(),
        pythonOk: j['pythonOk'] == true,
        ffmpegOk: j['ffmpegOk'] == true,
        episodesCount: (j['episodesCount'] as num?)?.toInt() ?? 0,
        moodPresets: (j['moodPresets'] as num?)?.toInt() ?? 75,
        festivalPresets: (j['festivalPresets'] as num?)?.toInt() ?? 20,
        jobState: (j['jobState'] ?? 'idle').toString(),
      );
}

class EpisodeSummary {
  final String slug;
  final String dateBadge;
  final String bgStyle;
  final int newsCount;
  final bool hasVideo;
  final double videoSizeMb;
  final String videoPath;
  final bool hasReview;
  final String reviewPath;
  final String cover16Rel;
  final String cover43Rel;
  final bool qaOk;

  const EpisodeSummary({
    required this.slug,
    required this.dateBadge,
    required this.bgStyle,
    required this.newsCount,
    required this.hasVideo,
    required this.videoSizeMb,
    required this.videoPath,
    required this.hasReview,
    required this.reviewPath,
    required this.cover16Rel,
    required this.cover43Rel,
    required this.qaOk,
  });

  factory EpisodeSummary.fromJson(Map<String, dynamic> j) => EpisodeSummary(
        slug: (j['slug'] ?? '').toString(),
        dateBadge: (j['dateBadge'] ?? j['slug'] ?? '').toString(),
        bgStyle: (j['bgStyle'] ?? 'topo_contours').toString(),
        newsCount: (j['newsCount'] as num?)?.toInt() ?? 0,
        hasVideo: j['hasVideo'] == true,
        videoSizeMb: (j['videoSizeMb'] as num?)?.toDouble() ?? 0.0,
        videoPath: (j['videoPath'] ?? '').toString(),
        hasReview: j['hasReview'] == true,
        reviewPath: (j['reviewPath'] ?? '').toString(),
        cover16Rel: (j['cover16Rel'] ?? '').toString(),
        cover43Rel: (j['cover43Rel'] ?? '').toString(),
        qaOk: j['qaOk'] == true,
      );
}

class JobState {
  final String state; // idle | running | succeeded | failed | cancelled
  final String mode;
  final String date;
  final int stageIndex;
  final String stageLabel;
  final int elapsedMs;
  final int? exitCode;
  final String videoPath;
  final String reviewPath;
  final List<String> logs;

  const JobState({
    required this.state,
    required this.mode,
    required this.date,
    required this.stageIndex,
    required this.stageLabel,
    required this.elapsedMs,
    required this.exitCode,
    required this.videoPath,
    required this.reviewPath,
    required this.logs,
  });

  bool get isRunning => state == 'running';

  factory JobState.idle() => const JobState(
        state: 'idle',
        mode: '',
        date: '',
        stageIndex: 0,
        stageLabel: '就绪',
        elapsedMs: 0,
        exitCode: null,
        videoPath: '',
        reviewPath: '',
        logs: [],
      );

  factory JobState.fromJson(Map<String, dynamic> j) => JobState(
        state: (j['state'] ?? 'idle').toString(),
        mode: (j['mode'] ?? '').toString(),
        date: (j['date'] ?? '').toString(),
        stageIndex: (j['stageIndex'] as num?)?.toInt() ?? 0,
        stageLabel: (j['stageLabel'] ?? '就绪').toString(),
        elapsedMs: (j['elapsedMs'] as num?)?.toInt() ?? 0,
        exitCode: (j['exitCode'] as num?)?.toInt(),
        videoPath: (j['videoPath'] ?? '').toString(),
        reviewPath: (j['reviewPath'] ?? '').toString(),
        logs: ((j['logs'] as List?) ?? const []).map((e) => e.toString()).toList(),
      );
}

class PresetEntry {
  final String id;
  final String label;
  final String spriteRel;
  final bool isFestival;

  const PresetEntry({
    required this.id,
    required this.label,
    required this.spriteRel,
    required this.isFestival,
  });
}
