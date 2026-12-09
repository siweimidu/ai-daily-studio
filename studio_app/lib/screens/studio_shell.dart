import 'dart:async';
import 'package:flutter/material.dart';
import '../models/studio_models.dart';
import '../services/studio_api.dart';
import '../theme/claude_theme.dart';
import 'dashboard_screen.dart';
import 'deliverables_screen.dart';
import 'episodes_screen.dart';
import 'presets_screen.dart';
import 'settings_screen.dart';

class StudioShell extends StatefulWidget {
  final StudioApiClient api;
  final bool autoBootstrap;

  const StudioShell({super.key, required this.api, this.autoBootstrap = true});

  @override
  State<StudioShell> createState() => _StudioShellState();
}

class _StudioShellState extends State<StudioShell> {
  int _tab = 0;
  HealthStatus? _health;
  List<EpisodeSummary> _episodes = const [];
  JobState _job = JobState.idle();
  Timer? _pollTimer;

  static const _navItems = [
    (Icons.auto_awesome_rounded, '工作台'),
    (Icons.article_outlined, '选题期数'),
    (Icons.video_library_outlined, '成品交付'),
    (Icons.palette_outlined, '形象视觉'),
    (Icons.tune_rounded, '引擎设置'),
  ];

  @override
  void initState() {
    super.initState();
    if (widget.autoBootstrap) {
      _bootstrap();
    }
  }

  Future<void> _bootstrap() async {
    await widget.api.ensureLocalDaemon();
    await _refreshAll();
    _pollTimer?.cancel();
    _pollTimer = Timer.periodic(const Duration(milliseconds: 1200), (_) => _pollJob());
  }

  Future<void> _refreshAll() async {
    try {
      final results = await Future.wait([
        widget.api.getHealth(),
        widget.api.listEpisodes(),
        widget.api.getJob(),
      ]);
      if (!mounted) return;
      setState(() {
        _health = results[0] as HealthStatus;
        _episodes = results[1] as List<EpisodeSummary>;
        _job = results[2] as JobState;
      });
    } catch (_) {}
  }

  Future<void> _pollJob() async {
    try {
      final wasRunning = _job.isRunning;
      final j = await widget.api.getJob();
      if (!mounted) return;
      setState(() => _job = j);
      if (wasRunning && !j.isRunning) {
        _refreshAll();
      }
    } catch (_) {}
  }

  @override
  void dispose() {
    _pollTimer?.cancel();
    super.dispose();
  }

  Widget _buildBody() {
    switch (_tab) {
      case 0:
        return DashboardScreen(
          api: widget.api,
          health: _health,
          job: _job,
          episodes: _episodes,
          onRefresh: _refreshAll,
        );
      case 1:
        return EpisodesScreen(api: widget.api, episodes: _episodes, onRefresh: _refreshAll);
      case 2:
        return DeliverablesScreen(api: widget.api, episodes: _episodes);
      case 3:
        return PresetsScreen(api: widget.api);
      default:
        return SettingsScreen(api: widget.api, health: _health, onReconnect: _bootstrap);
    }
  }

  @override
  Widget build(BuildContext context) {
    final width = MediaQuery.of(context).size.width;
    final isDesktop = width >= 840;

    if (!isDesktop) {
      // Adaptive Mobile Portrait Layout
      return Scaffold(
        appBar: AppBar(
          titleSpacing: 16,
          title: Row(
            children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(8),
                child: Image.asset('assets/claude_avatar.png', width: 30, height: 30),
              ),
              const SizedBox(width: 10),
              Text('AI Daily Studio', style: ClaudeTheme.serif(18)),
            ],
          ),
          actions: [
            Padding(
              padding: const EdgeInsets.only(right: 14),
              child: Icon(
                Icons.circle,
                size: 10,
                color: _health?.ok == true ? ClaudeColors.sage : ClaudeColors.amber,
              ),
            ),
          ],
        ),
        body: _buildBody(),
        bottomNavigationBar: NavigationBar(
          selectedIndex: _tab,
          onDestinationSelected: (i) => setState(() => _tab = i),
          destinations: _navItems
              .map((n) => NavigationDestination(icon: Icon(n.$1), label: n.$2))
              .toList(),
        ),
      );
    }

    // Desktop Editorial Sidebar Layout
    return Scaffold(
      body: Row(
        children: [
          Container(
            width: 232,
            decoration: const BoxDecoration(
              color: ClaudeColors.sidebar,
              border: Border(right: BorderSide(color: ClaudeColors.border)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(18, 22, 18, 18),
                  child: Row(
                    children: [
                      ClipRRect(
                        borderRadius: BorderRadius.circular(11),
                        child: Image.asset('assets/claude_avatar.png', width: 40, height: 40, fit: BoxFit.cover),
                      ),
                      const SizedBox(width: 11),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('AI Daily Studio', style: ClaudeTheme.serif(16.5)),
                            const SizedBox(height: 2),
                            Text(
                              _health?.ok == true ? 'Rust ${_health!.cores}核引擎在线' : '正在握手引擎...',
                              style: TextStyle(
                                fontSize: 11.5,
                                fontWeight: FontWeight.w600,
                                color: _health?.ok == true ? ClaudeColors.sage : ClaudeColors.amber,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
                const Divider(),
                const SizedBox(height: 10),
                ...List.generate(_navItems.length, (i) {
                  final sel = _tab == i;
                  return Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 3),
                    child: InkWell(
                      onTap: () => setState(() => _tab = i),
                      borderRadius: BorderRadius.circular(10),
                      child: AnimatedContainer(
                        duration: const Duration(milliseconds: 130),
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
                        decoration: BoxDecoration(
                          color: sel ? ClaudeColors.card : Colors.transparent,
                          borderRadius: BorderRadius.circular(10),
                          border: sel ? Border.all(color: ClaudeColors.border) : null,
                          boxShadow: sel
                              ? const [BoxShadow(color: Color(0x08141413), blurRadius: 6, offset: Offset(0, 2))]
                              : null,
                        ),
                        child: Row(
                          children: [
                            Icon(
                              _navItems[i].$1,
                              size: 19,
                              color: sel ? ClaudeColors.terracotta : ClaudeColors.inkSecondary,
                            ),
                            const SizedBox(width: 11),
                            Text(
                              _navItems[i].$2,
                              style: TextStyle(
                                fontSize: 14,
                                fontWeight: sel ? FontWeight.w600 : FontWeight.w500,
                                color: sel ? ClaudeColors.ink : ClaudeColors.inkSecondary,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  );
                }),
                const Spacer(),
                Padding(
                  padding: const EdgeInsets.all(14),
                  child: Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: ClaudeColors.card,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: ClaudeColors.border),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text('跨端架构就绪', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: ClaudeColors.ink)),
                        const SizedBox(height: 3),
                        Text(
                          '已收录 ${_episodes.length} 期 · Flutter + Rust 原生驱动',
                          style: const TextStyle(fontSize: 11.5, color: ClaudeColors.inkMuted),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
          Expanded(child: _buildBody()),
        ],
      ),
    );
  }
}
