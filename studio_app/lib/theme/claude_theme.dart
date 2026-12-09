import 'package:flutter/material.dart';

/// Anthropic Claude Light Editorial Palette & Design Tokens.
class ClaudeColors {
  static const Color canvas = Color(0xFFFAF9F5); // Warm alabaster paper
  static const Color sidebar = Color(0xFFF4F2EC); // Warm stone sidebar
  static const Color card = Color(0xFFFFFFFF); // Crisp editorial card
  static const Color cardSubtle = Color(0xFFF7F5EE);
  static const Color border = Color(0xFFE8E6DC); // Subtle warm hairline
  static const Color borderStrong = Color(0xFFD8D5C8);

  static const Color terracotta = Color(0xFFD97757); // Signature Claude accent
  static const Color terracottaHover = Color(0xFFC6613F);
  static const Color terracottaSoft = Color(0xFFF9ECE7);
  static const Color terracottaBorder = Color(0xFFF0D5CB);

  static const Color ink = Color(0xFF141413); // Deep editorial charcoal
  static const Color inkSecondary = Color(0xFF5E5D59);
  static const Color inkMuted = Color(0xFF8C8A84);

  static const Color sage = Color(0xFF2E7D5B);
  static const Color sageSoft = Color(0xFFEAF5EF);
  static const Color amber = Color(0xFFB86B11);
  static const Color amberSoft = Color(0xFFFDF4E7);
  static const Color crimson = Color(0xFFC23B2B);
  static const Color crimsonSoft = Color(0xFFFCECEB);

  static const Color consoleBg = Color(0xFF1B1A18);
  static const Color consoleText = Color(0xFFE9E6DC);
}

class ClaudeTheme {
  static const String uiFont = 'Microsoft YaHei UI';
  static const String serifFont = 'Noto Serif SC';

  static TextStyle serif(
    double size, {
    FontWeight weight = FontWeight.w700,
    Color color = ClaudeColors.ink,
    double height = 1.25,
  }) {
    return TextStyle(
      fontFamily: serifFont,
      fontFamilyFallback: const ['Source Han Serif SC', 'Songti SC', 'Georgia', uiFont],
      fontSize: size,
      fontWeight: weight,
      color: color,
      height: height,
      letterSpacing: -0.2,
    );
  }

  static ThemeData light() {
    final base = ThemeData(
      useMaterial3: true,
      brightness: Brightness.light,
      scaffoldBackgroundColor: ClaudeColors.canvas,
      fontFamily: uiFont,
      colorScheme: const ColorScheme.light(
        primary: ClaudeColors.terracotta,
        onPrimary: Colors.white,
        secondary: ClaudeColors.ink,
        onSecondary: Colors.white,
        surface: ClaudeColors.card,
        onSurface: ClaudeColors.ink,
        outline: ClaudeColors.border,
        error: ClaudeColors.crimson,
      ),
    );

    return base.copyWith(
      appBarTheme: const AppBarTheme(
        backgroundColor: ClaudeColors.canvas,
        foregroundColor: ClaudeColors.ink,
        elevation: 0,
        scrolledUnderElevation: 0,
        surfaceTintColor: Colors.transparent,
      ),
      dividerTheme: const DividerThemeData(
        color: ClaudeColors.border,
        thickness: 1,
        space: 1,
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: ClaudeColors.terracotta,
          foregroundColor: Colors.white,
          elevation: 0,
          padding: const EdgeInsets.symmetric(horizontal: 22, vertical: 15),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(11)),
          textStyle: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600, fontFamily: uiFont),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: ClaudeColors.ink,
          backgroundColor: ClaudeColors.card,
          side: const BorderSide(color: ClaudeColors.borderStrong),
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(11)),
          textStyle: const TextStyle(fontSize: 14, fontWeight: FontWeight.w500, fontFamily: uiFont),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: ClaudeColors.card,
        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: const BorderSide(color: ClaudeColors.border),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: const BorderSide(color: ClaudeColors.border),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: const BorderSide(color: ClaudeColors.terracotta, width: 1.5),
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: ClaudeColors.sidebar,
        indicatorColor: ClaudeColors.terracottaSoft,
        labelTextStyle: WidgetStateProperty.resolveWith((states) {
          final sel = states.contains(WidgetState.selected);
          return TextStyle(
            fontSize: 11.5,
            fontWeight: sel ? FontWeight.w600 : FontWeight.w500,
            color: sel ? ClaudeColors.terracotta : ClaudeColors.inkSecondary,
            fontFamily: uiFont,
          );
        }),
      ),
    );
  }
}
