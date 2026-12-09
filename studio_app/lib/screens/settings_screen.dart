import 'package:flutter/material.dart';
import '../models/studio_models.dart';
import '../services/studio_api.dart';
import '../theme/claude_theme.dart';
import '../widgets/claude_components.dart';

class SettingsScreen extends StatefulWidget {
  final StudioApiClient api;
  final HealthStatus? health;
  final VoidCallback onReconnect;

  const SettingsScreen({
    super.key,
    required this.api,
    required this.health,
    required this.onReconnect,
  });

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  late final TextEditingController _urlCtrl;

  @override
  void initState() {
    super.initState();
    _urlCtrl = TextEditingController(text: widget.api.baseUrl);
  }

  @override
  void dispose() {
    _urlCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isWide = MediaQuery.of(context).size.width >= 900;
    final h = widget.health;

    return ListView(
      padding: EdgeInsets.all(isWide ? 28 : 16),
      children: [
        const SectionHeader(
          title: '引擎状态与跨端连接',
          subtitle: '桌面端自动拉起本地 Rust 守护；手机端可直连局域网 / 云端 Rust 地址实现远程一键出片',
        ),
        const SizedBox(height: 18),
        ClaudeCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Rust 后端服务地址（桌面 / 手机通用）', style: ClaudeTheme.serif(18)),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _urlCtrl,
                      decoration: const InputDecoration(
                        hintText: 'http://127.0.0.1:18765 或 http://你的云端IP:18765',
                        prefixIcon: Icon(Icons.dns_rounded, size: 18, color: ClaudeColors.terracotta),
                      ),
                    ),
                  ),
                  const SizedBox(width: 12),
                  FilledButton(
                    onPressed: () {
                      widget.api.baseUrl = _urlCtrl.text.trim().replaceAll(RegExp(r'/$'), '');
                      widget.onReconnect();
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(content: Text('已更新引擎地址并重新握手'), duration: Duration(seconds: 1)),
                      );
                    },
                    child: const Text('保存并重连'),
                  ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 18),
        ClaudeCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('本地 / 远端工具链体检', style: ClaudeTheme.serif(18)),
              const SizedBox(height: 14),
              _buildRowStatus('Rust 原生核心 (daily-accel)', h?.ok == true, h?.ok == true ? '${h!.cores} 线程 · 原生 48kHz 混音 + HTTP 守护' : '未连接'),
              const Divider(height: 22),
              _buildRowStatus('Python 流水线运行时', h?.pythonOk == true, h?.python ?? '未检测'),
              const Divider(height: 22),
              _buildRowStatus('FFmpeg 硬件编码管线', h?.ffmpegOk == true, h?.ffmpegOk == true ? 'NVENC / libx264 就绪' : '未检测'),
              const Divider(height: 22),
              _buildRowStatus('工作目录', (h?.root.isNotEmpty ?? false), h?.root ?? '-'),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildRowStatus(String title, bool ok, String detail) {
    return Row(
      children: [
        Icon(ok ? Icons.check_circle_rounded : Icons.error_outline_rounded, color: ok ? ClaudeColors.sage : ClaudeColors.crimson, size: 20),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(title, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600, color: ClaudeColors.ink)),
              const SizedBox(height: 2),
              Text(detail, style: const TextStyle(fontSize: 12.5, color: ClaudeColors.inkSecondary)),
            ],
          ),
        ),
        ok ? ClaudeBadge.success('正常') : ClaudeBadge.warn('离线'),
      ],
    );
  }
}
