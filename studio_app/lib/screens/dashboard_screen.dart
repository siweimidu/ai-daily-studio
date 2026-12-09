import 'package:flutter/material.dart';
import '../models/studio_models.dart';
import '../services/studio_api.dart';
import '../theme/claude_theme.dart';
import '../widgets/claude_components.dart';

const List<String> _kStages = [
  '1. RSS / B站采集',
  '2. 时效与置信度核验',
  '3. AI 撰稿与口播质检',
  '4. TTS + Rust 混音',
  '5. 液态玻璃 HTML 合成',
  '6. 多路并行渲染',
  '7. 9项QA与双封面',
  '8. 交付与发布',
];

class DashboardScreen extends StatefulWidget {
  final StudioApiClient api;
  final HealthStatus? health;
  final JobState job;
  final List<EpisodeSummary> episodes;
  final VoidCallback onRefresh;

  const DashboardScreen({
    super.key,
    required this.api,
    required this.health,
    required this.job,
    required this.episodes,
    required this.onRefresh,
  });

  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  late final TextEditingController _dateCtrl;
  int _limit = 12;
  int _fps = 30;
  int _workers = 3;
  final String _bgStyle = 'topo_contours';
  String _publish = 'dry-run';
  bool _submitting = false;

  @override
  void initState() {
    super.initState();
    final now = DateTime.now();
    final today = '${now.year}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';
    _dateCtrl = TextEditingController(text: today);
  }

  @override
  void dispose() {
    _dateCtrl.dispose();
    super.dispose();
  }

  Future<void> _trigger(String mode) async {
    setState(() => _submitting = true);
    try {
      final res = await widget.api.startRun(
        mode: mode,
        date: _dateCtrl.text.trim(),
        limit: _limit,
        fps: _fps,
        workers: _workers,
        bgStyle: _bgStyle,
        publish: _publish,
      );
      if (!mounted) return;
      if (res['ok'] != true) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(res['error']?.toString() ?? '启动失败'), backgroundColor: ClaudeColors.crimson),
        );
      } else {
        widget.onRefresh();
      }
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('连接 Rust 引擎失败: $e'), backgroundColor: ClaudeColors.crimson),
      );
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  String _fmtElapsed(int ms) {
    final sec = (ms / 1000).floor();
    final m = (sec ~/ 60).toString().padLeft(2, '0');
    final s = (sec % 60).toString().padLeft(2, '0');
    return '$m:$s';
  }

  @override
  Widget build(BuildContext context) {
    final isWide = MediaQuery.of(context).size.width >= 900;
    final job = widget.job;
    final latest = widget.episodes.isNotEmpty ? widget.episodes.first : null;

    return ListView(
      padding: EdgeInsets.all(isWide ? 28 : 16),
      children: [
        // 1. Editorial Hero Header
        Row(
          crossAxisAlignment: CrossAxisAlignment.center,
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Wrap(
                    spacing: 8,
                    runSpacing: 6,
                    children: [
                      const ClaudeBadge(text: 'Rust + Flutter 原生极速版', icon: Icons.bolt_rounded),
                      if (widget.health?.ok == true)
                        ClaudeBadge.success('Rust ${widget.health!.cores} 核在线')
                      else
                        ClaudeBadge.warn('等待连接引擎'),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Text('一键生成今日 AI 日报', style: ClaudeTheme.serif(isWide ? 30 : 24)),
                  const SizedBox(height: 4),
                  const Text(
                    '47+ 信息源自动采集 · 当日时效与置信度打分 · 液态玻璃开场 · Rust 原生混音 · 多路并行渲染',
                    style: TextStyle(fontSize: 13.5, color: ClaudeColors.inkSecondary),
                  ),
                ],
              ),
            ),
            if (isWide)
              ClipRRect(
                borderRadius: BorderRadius.circular(18),
                child: Image.asset('assets/claude_avatar.png', width: 72, height: 72, fit: BoxFit.cover),
              ),
          ],
        ),
        const SizedBox(height: 22),

        // 2. Hero One-Click Generator Card
        ClaudeCard(
          padding: EdgeInsets.all(isWide ? 24 : 16),
          borderColor: ClaudeColors.terracottaBorder,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Wrap(
                spacing: 18,
                runSpacing: 14,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  SizedBox(
                    width: 170,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text('目标日期', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: ClaudeColors.inkSecondary)),
                        const SizedBox(height: 6),
                        TextField(
                          controller: _dateCtrl,
                          style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
                          decoration: const InputDecoration(
                            isDense: true,
                            prefixIcon: Icon(Icons.calendar_today_rounded, size: 16, color: ClaudeColors.terracotta),
                          ),
                        ),
                      ],
                    ),
                  ),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('精选条数', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: ClaudeColors.inkSecondary)),
                      const SizedBox(height: 6),
                      Wrap(
                        spacing: 8,
                        children: [6, 12, 16].map((n) => ClaudeChoiceChip(
                          label: '$n 条',
                          selected: _limit == n,
                          onTap: () => setState(() => _limit = n),
                        )).toList(),
                      ),
                    ],
                  ),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('帧率与并发', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: ClaudeColors.inkSecondary)),
                      const SizedBox(height: 6),
                      Wrap(
                        spacing: 8,
                        children: [
                          ClaudeChoiceChip(label: '30fps 极速', selected: _fps == 30, onTap: () => setState(() => _fps = 30)),
                          ClaudeChoiceChip(label: '60fps 丝滑', selected: _fps == 60, onTap: () => setState(() => _fps = 60)),
                          ClaudeChoiceChip(label: '3路稳定', selected: _workers == 3, onTap: () => setState(() => _workers = 3)),
                          ClaudeChoiceChip(label: '4路加速', selected: _workers == 4, onTap: () => setState(() => _workers = 4)),
                        ],
                      ),
                    ],
                  ),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('发布模式', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: ClaudeColors.inkSecondary)),
                      const SizedBox(height: 6),
                      Wrap(
                        spacing: 8,
                        children: [
                          ClaudeChoiceChip(label: '仅生成预览', selected: _publish == 'dry-run', onTap: () => setState(() => _publish = 'dry-run')),
                          ClaudeChoiceChip(label: 'B站私密稿', selected: _publish == 'private', onTap: () => setState(() => _publish = 'private')),
                          ClaudeChoiceChip(label: 'B站公开发布', selected: _publish == 'public', onTap: () => setState(() => _publish = 'public')),
                        ],
                      ),
                    ],
                  ),
                ],
              ),
              const SizedBox(height: 18),
              const Divider(),
              const SizedBox(height: 16),
              Wrap(
                spacing: 12,
                runSpacing: 10,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  FilledButton.icon(
                    onPressed: (job.isRunning || _submitting) ? null : () => _trigger('full'),
                    icon: job.isRunning
                        ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                        : const Icon(Icons.auto_awesome_rounded, size: 19),
                    label: Text(job.isRunning ? '正在生成中 · ${_fmtElapsed(job.elapsedMs)}' : '一键全自动生成视频'),
                  ),
                  OutlinedButton.icon(
                    onPressed: (job.isRunning || _submitting) ? null : () => _trigger('rerender'),
                    icon: const Icon(Icons.movie_creation_outlined, size: 18),
                    label: const Text('按当日 JSON 极速重渲'),
                  ),
                  OutlinedButton.icon(
                    onPressed: (job.isRunning || _submitting) ? null : () => _trigger('collect'),
                    icon: const Icon(Icons.rss_feed_rounded, size: 18),
                    label: const Text('仅采集与打分'),
                  ),
                  if (job.isRunning)
                    OutlinedButton.icon(
                      style: OutlinedButton.styleFrom(
                        foregroundColor: ClaudeColors.crimson,
                        side: const BorderSide(color: ClaudeColors.crimson),
                      ),
                      onPressed: () => widget.api.cancelJob(),
                      icon: const Icon(Icons.stop_circle_outlined, size: 18),
                      label: const Text('中止任务'),
                    ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 20),

        // 3. Live 8-Stage Pipeline Rail
        ClaudeCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Text('八段式流水线实时状态', style: ClaudeTheme.serif(18)),
                  const Spacer(),
                  if (job.state == 'running')
                    ClaudeBadge(text: '${job.stageLabel} · ${_fmtElapsed(job.elapsedMs)}', icon: Icons.sync_rounded)
                  else if (job.state == 'succeeded')
                    ClaudeBadge.success('已完成 · ${_fmtElapsed(job.elapsedMs)}')
                  else if (job.state == 'failed')
                    const ClaudeBadge(text: '运行异常', bg: ClaudeColors.crimsonSoft, fg: ClaudeColors.crimson, icon: Icons.error_outline_rounded)
                  else
                    ClaudeBadge.neutral('待命就绪'),
                ],
              ),
              const SizedBox(height: 16),
              Wrap(
                spacing: 10,
                runSpacing: 10,
                children: List.generate(_kStages.length, (i) {
                  final done = job.state == 'succeeded' || (job.state == 'running' && i < job.stageIndex);
                  final active = job.state == 'running' && i == job.stageIndex;
                  final bg = active
                      ? ClaudeColors.terracottaSoft
                      : done
                          ? ClaudeColors.sageSoft
                          : ClaudeColors.cardSubtle;
                  final fg = active
                      ? ClaudeColors.terracottaHover
                      : done
                          ? ClaudeColors.sage
                          : ClaudeColors.inkMuted;
                  return Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                    decoration: BoxDecoration(
                      color: bg,
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(
                        color: active ? ClaudeColors.terracotta : (done ? ClaudeColors.sage.withOpacity(0.3) : ClaudeColors.border),
                      ),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(
                          done ? Icons.check_circle_rounded : (active ? Icons.play_circle_fill_rounded : Icons.radio_button_unchecked_rounded),
                          size: 15,
                          color: fg,
                        ),
                        const SizedBox(width: 6),
                        Text(_kStages[i], style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: fg)),
                      ],
                    ),
                  );
                }),
              ),
              if (job.logs.isNotEmpty) ...[
                const SizedBox(height: 16),
                Container(
                  width: double.infinity,
                  height: 170,
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: ClaudeColors.consoleBg,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: SingleChildScrollView(
                    reverse: true,
                    child: SelectableText(
                      job.logs.join('\n'),
                      style: const TextStyle(
                        fontFamily: 'Consolas',
                        fontSize: 12,
                        height: 1.45,
                        color: ClaudeColors.consoleText,
                      ),
                    ),
                  ),
                ),
              ],
            ],
          ),
        ),
        const SizedBox(height: 20),

        // 4. Latest Finished Episode Quick-Launch Card
        if (latest != null)
          ClaudeCard(
            child: Wrap(
              spacing: 20,
              runSpacing: 14,
              alignment: WrapAlignment.spaceBetween,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    if (latest.cover16Rel.isNotEmpty)
                      ClipRRect(
                        borderRadius: BorderRadius.circular(10),
                        child: Image.network(
                          widget.api.fileUrl(latest.cover16Rel),
                          width: 144,
                          height: 81,
                          fit: BoxFit.cover,
                          errorBuilder: (_, __, ___) => Container(
                            width: 144,
                            height: 81,
                            color: ClaudeColors.cardSubtle,
                            child: const Icon(Icons.movie_outlined, color: ClaudeColors.inkMuted),
                          ),
                        ),
                      ),
                    const SizedBox(width: 16),
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Text('最新成品 · ${latest.slug}', style: ClaudeTheme.serif(18)),
                            const SizedBox(width: 8),
                            if (latest.qaOk) ClaudeBadge.success('9 项 QA 通过'),
                          ],
                        ),
                        const SizedBox(height: 6),
                        Text(
                          '${latest.newsCount} 条资讯 · ${latest.hasVideo ? "${latest.videoSizeMb.toStringAsFixed(1)} MB MP4" : "待渲染"} · 背景 ${latest.bgStyle}',
                          style: const TextStyle(fontSize: 13, color: ClaudeColors.inkSecondary),
                        ),
                      ],
                    ),
                  ],
                ),
                Wrap(
                  spacing: 10,
                  runSpacing: 8,
                  children: [
                    if (latest.hasVideo)
                      FilledButton.icon(
                        onPressed: () => widget.api.openLocalPath(latest.videoPath),
                        icon: const Icon(Icons.play_arrow_rounded, size: 18),
                        label: const Text('播放成片'),
                      ),
                    if (latest.hasReview)
                      OutlinedButton.icon(
                        onPressed: () => widget.api.openLocalPath(latest.reviewPath),
                        icon: const Icon(Icons.web_rounded, size: 17),
                        label: const Text('打开审片台'),
                      ),
                  ],
                ),
              ],
            ),
          ),
      ],
    );
  }
}
