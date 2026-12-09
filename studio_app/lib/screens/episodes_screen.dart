import 'package:flutter/material.dart';
import '../models/studio_models.dart';
import '../services/studio_api.dart';
import '../theme/claude_theme.dart';
import '../widgets/claude_components.dart';

class EpisodesScreen extends StatefulWidget {
  final StudioApiClient api;
  final List<EpisodeSummary> episodes;
  final VoidCallback onRefresh;

  const EpisodesScreen({
    super.key,
    required this.api,
    required this.episodes,
    required this.onRefresh,
  });

  @override
  State<EpisodesScreen> createState() => _EpisodesScreenState();
}

class _EpisodesScreenState extends State<EpisodesScreen> {
  String? _selectedSlug;
  Map<String, dynamic>? _detail;
  bool _loading = false;

  @override
  void initState() {
    super.initState();
    if (widget.episodes.isNotEmpty) {
      _load(widget.episodes.first.slug);
    }
  }

  @override
  void didUpdateWidget(covariant EpisodesScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (_selectedSlug == null && widget.episodes.isNotEmpty) {
      _load(widget.episodes.first.slug);
    }
  }

  Future<void> _load(String slug) async {
    setState(() {
      _selectedSlug = slug;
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
    final news = (ep['news'] as List?) ?? const [];

    return ListView(
      padding: EdgeInsets.all(isWide ? 28 : 16),
      children: [
        SectionHeader(
          title: '选题与期数核验',
          subtitle: '查看每期精选条目、口播逐句文稿、情绪标签与来源核验',
          trailing: OutlinedButton.icon(
            onPressed: widget.onRefresh,
            icon: const Icon(Icons.refresh_rounded, size: 17),
            label: const Text('刷新'),
          ),
        ),
        const SizedBox(height: 18),
        Wrap(
          spacing: 10,
          runSpacing: 10,
          children: widget.episodes.map((e) {
            final sel = e.slug == _selectedSlug;
            return ClaudeChoiceChip(
              label: '${e.slug} (${e.newsCount}条)',
              selected: sel,
              onTap: () => _load(e.slug),
            );
          }).toList(),
        ),
        const SizedBox(height: 18),
        if (_loading)
          const Padding(
            padding: EdgeInsets.all(40),
            child: Center(child: CircularProgressIndicator(color: ClaudeColors.terracotta)),
          )
        else if (news.isEmpty)
          const ClaudeCard(child: Text('暂无期数数据，请在工作台点击「一键全自动生成视频」或「仅采集与打分」。'))
        else
          ...List.generate(news.length, (i) {
            final it = news[i] as Map<String, dynamic>;
            final cues = (it['cues'] as List?) ?? const [];
            return Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: ClaudeCard(
                padding: const EdgeInsets.all(18),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Container(
                          width: 30,
                          height: 30,
                          alignment: Alignment.center,
                          decoration: BoxDecoration(
                            color: ClaudeColors.terracottaSoft,
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: Text(
                            (i + 1).toString().padLeft(2, '0'),
                            style: const TextStyle(fontWeight: FontWeight.w700, color: ClaudeColors.terracotta, fontSize: 13),
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text((it['headline'] ?? '').toString(), style: ClaudeTheme.serif(17)),
                              const SizedBox(height: 6),
                              Wrap(
                                spacing: 8,
                                runSpacing: 6,
                                children: [
                                  ClaudeBadge(text: (it['category'] ?? '要闻').toString()),
                                  ClaudeBadge.neutral((it['brand'] ?? 'AI').toString()),
                                  ClaudeBadge.neutral('版式 ${it['layout'] ?? '2x2'}'),
                                  ClaudeBadge.neutral('${cues.length} 句口播'),
                                ],
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                    if (cues.isNotEmpty) ...[
                      const SizedBox(height: 12),
                      Container(
                        width: double.infinity,
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: ClaudeColors.cardSubtle,
                          borderRadius: BorderRadius.circular(10),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: cues.map((c) {
                            final cm = c as Map<String, dynamic>;
                            return Padding(
                              padding: const EdgeInsets.only(bottom: 4),
                              child: Text(
                                '• ${cm['text'] ?? ''}   [${cm['mood'] ?? 'talk_nod'}]',
                                style: const TextStyle(fontSize: 13, color: ClaudeColors.inkSecondary, height: 1.45),
                              ),
                            );
                          }).toList(),
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            );
          }),
      ],
    );
  }
}
