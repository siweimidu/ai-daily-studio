import 'package:flutter/material.dart';
import 'screens/studio_shell.dart';
import 'services/studio_api.dart';
import 'theme/claude_theme.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const AIDailyStudioApp());
}

class AIDailyStudioApp extends StatefulWidget {
  final bool autoBootstrap;
  const AIDailyStudioApp({super.key, this.autoBootstrap = true});

  @override
  State<AIDailyStudioApp> createState() => _AIDailyStudioAppState();
}

class _AIDailyStudioAppState extends State<AIDailyStudioApp> {
  final StudioApiClient _api = StudioApiClient();

  @override
  void dispose() {
    _api.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'AI Daily Studio',
      debugShowCheckedModeBanner: false,
      theme: ClaudeTheme.light(),
      home: StudioShell(api: _api, autoBootstrap: widget.autoBootstrap),
    );
  }
}
