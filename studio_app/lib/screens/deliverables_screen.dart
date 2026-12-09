import 'package:flutter/material.dart';
import '../models/studio_models.dart';
import '../services/studio_api.dart';
import '../theme/claude_theme.dart';
import '../widgets/claude_components.dart';

class DeliverablesScreen extends StatefulWidget {
  final StudioApiClient api;
  final List<EpisodeSummary> episodes;

  const DeliverablesScreen({super.key, required this.api, required this.episodes});

  @override
  State<DeliverablesScreen> createState() => _DeliverablesScreenState();
}

class _DeliverablesScreenState extends State<DeliverablesScreen> {
  String? _slug;
  Map<String, dynamic>? _detail;
  bool _loading = false;

  @override
  void initState() {
    super.initState();
    if (widget.episodes.isNotEmpty) _load(widget.episodes.first.slug);
  }

  @override
  void didUpdateWidget(covariant DeliverablesScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (_slug == null && widget.episodes.isNotEmpty) _load(widget.episodes.first.slug);
  }

  Future<void> _load(String slug) async {
    setState(() {
      _slug = slug;
      _loading = true;
    });
    try {
      final d = await widget.api.getEpisodeDetail(slug);
      if (mounted) setState(() => _detail = d);
    } catch (_) {} finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isWide = MediaQuery.of(context).size.width >= 900;
    final ep = (_detail?['episode'] as Map<String, dynamic>?) ?? {};
    final qa = (_detail?['qa'] as Map<String, dynamic>?) ?? {};
    final titles = (ep['titles'] as List?) ?? const [];
    final delivMd = (_detail?['deliverablesMd'] ?? '').toString();
    final hasVideo = _detail?['hasVideo'] == true;
    final videoPath = (_detail?['videoPath'] ?? '').toString();
    final reviewPath = (_detail?['reviewPath'] ?? '').toString();
    final delivDir = (_detail?['deliverablesDir'] ?? '').toString();
    final cov16 = (_detail?['cover16Rel'] ?? '').toString();
    final cov43 = (_detail?['cover43Rel'] ?? '').toString();

    return ListView(
      padding: EdgeInsets.all(isWide ? 28 : 16),
      children: [
        const SectionHeader(
          title: '成品交付与发布台',
          subtitle: '预览 16:9 / 4:3 双封面、9 项质检结果、一键复制时间轴与六版标题',
        ),
        const SizedBox(height: 16),
        Wrap(
          spacing: 10,
          runSpacing: 10,
          children: widget.episodes.map((e) => ClaudeChoiceChip(
            label: e.slug,
            selected: e.slug == _slug,
            onTap: () => _load(e.slug),
          )).toList(),
        ),
        const SizedBox(height: 18),
        if (_loading)
          const Padding(padding: EdgeInsets.all(40), child: Center(child: CircularProgressIndicator(color: ClaudeColors.terracotta)))
        else if (_detail == null)
          const ClaudeCard(child: Text('暂无交付成品'))
        else ...[
          // Action Bar
          ClaudeCard(
            child: Wrap(
              spacing: 12,
              runSpacing: 10,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                if (qa['ok'] == true) ClaudeBadge.success('9 项 QA 全部通过') else ClaudeBadge.warn('待质检'),
                if (hasVideo)
                  FilledButton.icon(
                    onPressed: () => widget.api.openLocalPath(videoPath),
                    icon: const Icon(Icons.play_arrow_rounded, size: 18),
                    label: const Text('播放成片 MP4'),
                  ),
                if (reviewPath.isNotEmpty)
                  OutlinedButton.icon(
                    onPressed: () => widget.api.openLocalPath(reviewPath),
                    icon: const Icon(Icons.web_rounded, size: 17),
                    label: const Text('打开审片网页'),
                  ),
                if (delivDir.isNotEmpty)
                  OutlinedButton.icon(
                    onPressed: () => widget.api.openLocalPath(delivDir),
                    icon: const Icon(Icons.folder_open_rounded, size: 17),
                    label: const Text('打开交付文件夹'),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 18),

          // Dual Covers Preview
          ClaudeCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('双画幅封面预览', style: ClaudeTheme.serif(18)),
                const SizedBox(height: 14),
                Wrap(
                  spacing: 16,
                  runSpacing: 16,
                  children: [
                    if (cov16.isNotEmpty)
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text('16:9 横屏主封面（B站 / YouTube）', style: TextStyle(fontSize: 12, color: ClaudeColors.inkMuted)),
                          const SizedBox(height: 6),
                          ClipRRect(
                            borderRadius: BorderRadius.circular(10),
                            child: Image.network(
                              widget.api.fileUrl(cov16),
                              width: isWide ? 360 : 280,
                              fit: BoxFit.cover,
                              errorBuilder: (_, __, ___) => const SizedBox(width: 280, height: 158, child: Center(child: Text('无封面'))),
                            ),
                          ),
                        ],
                      ),
                    if (cov43.isNotEmpty)
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text('4:3 信息流封面（B站推荐页）', style: TextStyle(fontSize: 12, color: ClaudeColors.inkMuted)),
                          const SizedBox(height: 6),
                          ClipRRect(
                            borderRadius: BorderRadius.circular(10),
                            child: Image.network(
                              widget.api.fileUrl(cov43),
                              width: isWide ? 270 : 220,
                              fit: BoxFit.cover,
                              errorBuilder: (_, __, ___) => const SizedBox(width: 220, height: 165, child: Center(child: Text('无封面'))),
                            ),
                          ),
                        ],
                      ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 18),

          // 6 Copyable Titles
          if (titles.isNotEmpty)
            ClaudeCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('六版备选标题（一键复制）', style: ClaudeTheme.serif(18)),
                  const SizedBox(height: 12),
                  ...List.generate(titles.length, (i) {
                    final raw = titles[i];
                    final txt = raw is Map ? (raw['text'] ?? '').toString() : raw.toString();
                    final lbl = raw is Map ? (raw['label'] ?? '标题 ${i + 1}').toString() : '标题 ${i + 1}';
                    return Padding(
                      padding: const EdgeInsets.only(bottom: 10),
                      child: CopyableBlock(title: lbl, text: txt),
                    );
                  }),
                ],
              ),
            ),
          if (delivMd.isNotEmpty) ...[
            const SizedBox(height: 18),
            ClaudeCard(
              child: CopyableBlock(title: '完整时间轴清单与发布文档（Markdown）', text: delivMd, maxLines: 14),
            ),
          ],
        ],
      ],
    );
  }
}
