import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ai_daily_studio_app/main.dart';

void main() {
  testWidgets('Desktop layout boots with Claude Light theme and sidebar', (WidgetTester tester) async {
    tester.view.physicalSize = const Size(1360, 840);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);

    await tester.pumpWidget(const AIDailyStudioApp(autoBootstrap: false));
    await tester.pump();

    expect(find.text('AI Daily Studio'), findsOneWidget);
    expect(find.text('一键生成今日 AI 日报'), findsOneWidget);
    expect(find.text('一键全自动生成视频'), findsOneWidget);
    expect(find.text('选题期数'), findsOneWidget);
  });

  testWidgets('Mobile layout switches cleanly to bottom NavigationBar', (WidgetTester tester) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);

    await tester.pumpWidget(const AIDailyStudioApp(autoBootstrap: false));
    await tester.pump();

    expect(find.byType(NavigationBar), findsOneWidget);
    expect(find.text('AI Daily Studio'), findsOneWidget);
  });
}
