import 'package:flutter/material.dart';
import '../models/studio_models.dart';
import '../services/studio_api.dart';
import '../theme/claude_theme.dart';
import '../widgets/claude_components.dart';

class PresetsScreen extends StatefulWidget {
  final StudioApiClient api;

  const PresetsScreen({super.key, required this.api});

  @override
  State<PresetsScreen> createState() => _PresetsScreenState();
}

class _PresetsScreenState extends State<PresetsScreen> {
  List<PresetEntry> _presets = const [];
  String _filter = 'all'; // all | mood | festival
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final list = await widget.api.listPresets();
      if (mounted) setState(() => _presets = list);
    } catch (_) {} finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isWide = MediaQuery.of(context).size.width >= 900;
    final filtered = _presets.where((p) {
      if (_filter == 'mood') return !p.isFestival;
      if (_filter == 'festival') return p.isFestival;
      return true;
    }).toList();

    final bgs = [
      ('topo_contours', '方案 C · 建筑等高线波纹（默认）', '极细暖石虚线等高线，克制优雅不抢前景'),
      ('mobius_silk', '方案 A · 莫比乌斯丝带', '低饱和双叶缠绕虚线，呼吸感轻漂移'),
      ('swiss_editorial', '方案 B · 瑞士出版网格', '极简建筑标尺与出版级留白'),
      ('orbital_arcs', '方案 D · 星轨弧线', '大半径几何弧线，科技杂志质感'),
    ];

    return ListView(
      padding: EdgeInsets.all(isWide ? 28 : 16),
      children: [
        const SectionHeader(
          title: '视觉主题与 Claude 大小姐预设库',
          subtitle: '4 套背景版式 + 95 套零晃动 180×180 透明精灵表（75 情绪 + 20 法定节日）',
        ),
        const SizedBox(height: 18),
        ClaudeCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('画布背景版式', style: ClaudeTheme.serif(18)),
              const SizedBox(height: 12),
              Wrap(
                spacing: 12,
                runSpacing: 12,
                children: bgs.map((b) {
                  final isDef = b.$1 == 'topo_contours';
                  return Container(
                    width: isWide ? 240 : double.infinity,
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: isDef ? ClaudeColors.terracottaSoft : ClaudeColors.cardSubtle,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: isDef ? ClaudeColors.terracotta : ClaudeColors.border),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(b.$2, style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5, color: isDef ? ClaudeColors.terracottaHover : ClaudeColors.ink)),
                        const SizedBox(height: 4),
                        Text(b.$3, style: const TextStyle(fontSize: 12, color: ClaudeColors.inkSecondary)),
                      ],
                    ),
                  );
                }).toList(),
              ),
            ],
          ),
        ),
        const SizedBox(height: 20),
        Row(
          children: [
            Text('Claude 大小姐动作表情预设 (${filtered.length})', style: ClaudeTheme.serif(18)),
            const Spacer(),
            Wrap(
              spacing: 8,
              children: [
                ClaudeChoiceChip(label: '全部 (${_presets.length})', selected: _filter == 'all', onTap: () => setState(() => _filter = 'all')),
                ClaudeChoiceChip(label: '情绪动作', selected: _filter == 'mood', onTap: () => setState(() => _filter = 'mood')),
                ClaudeChoiceChip(label: '法定节日', selected: _filter == 'festival', onTap: () => setState(() => _filter = 'festival')),
              ],
            ),
          ],
        ),
        const SizedBox(height: 14),
        if (_loading)
          const Padding(padding: EdgeInsets.all(40), child: Center(child: CircularProgressIndicator(color: ClaudeColors.terracotta)))
        else
          GridView.builder(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            gridDelegate: SliverGridDelegateWithMaxCrossAxisExtent(
              maxCrossAxisExtent: isWide ? 175 : 150,
              mainAxisSpacing: 12,
              crossAxisSpacing: 12,
              childAspectRatio: 0.92,
            ),
            itemCount: filtered.length,
            itemBuilder: (context, idx) {
              final p = filtered[idx];
              return ClaudeCard(
                padding: const EdgeInsets.all(10),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    // Crop first 180x180 frame from horizontal 12-frame sprite sheet
                    ClipRRect(
                      borderRadius: BorderRadius.circular(10),
                      child: SizedBox(
                        width: 78,
                        height: 78,
                        child: FittedBox(
                          fit: BoxFit.cover,
                          alignment: Alignment.centerLeft,
                          child: Image.network(
                            widget.api.fileUrl(p.spriteRel),
                            height: 78,
                            errorBuilder: (_, __, ___) => const Icon(Icons.face_retouching_natural_rounded, size: 40, color: ClaudeColors.terracotta),
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      p.label,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: ClaudeColors.ink),
                    ),
                    Text(
                      p.id,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontSize: 10.5, color: ClaudeColors.inkMuted),
                    ),
                  ],
                ),
              );
            },
          ),
      ],
    );
  }
}
