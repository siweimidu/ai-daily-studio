import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../theme/claude_theme.dart';

class ClaudeCard extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry padding;
  final Color? color;
  final Color? borderColor;

  const ClaudeCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(20),
    this.color,
    this.borderColor,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: color ?? ClaudeColors.card,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: borderColor ?? ClaudeColors.border, width: 1),
        boxShadow: const [
          BoxShadow(
            color: Color(0x07141413),
            blurRadius: 14,
            offset: Offset(0, 4),
          ),
        ],
      ),
      padding: padding,
      child: child,
    );
  }
}

class ClaudeBadge extends StatelessWidget {
  final String text;
  final Color bg;
  final Color fg;
  final IconData? icon;

  const ClaudeBadge({
    super.key,
    required this.text,
    this.bg = ClaudeColors.terracottaSoft,
    this.fg = ClaudeColors.terracotta,
    this.icon,
  });

  factory ClaudeBadge.success(String text) => ClaudeBadge(
        text: text,
        bg: ClaudeColors.sageSoft,
        fg: ClaudeColors.sage,
        icon: Icons.check_circle_rounded,
      );

  factory ClaudeBadge.warn(String text) => ClaudeBadge(
        text: text,
        bg: ClaudeColors.amberSoft,
        fg: ClaudeColors.amber,
        icon: Icons.schedule_rounded,
      );

  factory ClaudeBadge.neutral(String text) => ClaudeBadge(
        text: text,
        bg: ClaudeColors.cardSubtle,
        fg: ClaudeColors.inkSecondary,
      );

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[
            Icon(icon, size: 13, color: fg),
            const SizedBox(width: 4),
          ],
          Text(
            text,
            style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: fg),
          ),
        ],
      ),
    );
  }
}

class ClaudeChoiceChip extends StatelessWidget {
  final String label;
  final bool selected;
  final VoidCallback onTap;

  const ClaudeChoiceChip({
    super.key,
    required this.label,
    required this.selected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(9),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 140),
        padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 8),
        decoration: BoxDecoration(
          color: selected ? ClaudeColors.terracottaSoft : ClaudeColors.cardSubtle,
          borderRadius: BorderRadius.circular(9),
          border: Border.all(
            color: selected ? ClaudeColors.terracotta : ClaudeColors.border,
            width: selected ? 1.2 : 1,
          ),
        ),
        child: Text(
          label,
          style: TextStyle(
            fontSize: 13,
            fontWeight: selected ? FontWeight.w600 : FontWeight.w500,
            color: selected ? ClaudeColors.terracottaHover : ClaudeColors.inkSecondary,
          ),
        ),
      ),
    );
  }
}

class CopyableBlock extends StatelessWidget {
  final String title;
  final String text;
  final int maxLines;

  const CopyableBlock({
    super.key,
    required this.title,
    required this.text,
    this.maxLines = 4,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: ClaudeColors.cardSubtle,
        borderRadius: BorderRadius.circular(11),
        border: Border.all(color: ClaudeColors.border),
      ),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600, color: ClaudeColors.inkMuted),
                ),
                const SizedBox(height: 4),
                SelectableText(
                  text,
                  style: const TextStyle(fontSize: 13.5, color: ClaudeColors.ink, height: 1.45),
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          IconButton(
            tooltip: '复制',
            icon: const Icon(Icons.copy_rounded, size: 17, color: ClaudeColors.terracotta),
            onPressed: () {
              Clipboard.setData(ClipboardData(text: text));
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(
                  content: Text('已复制：$title'),
                  duration: const Duration(seconds: 1),
                  behavior: SnackBarBehavior.floating,
                  backgroundColor: ClaudeColors.ink,
                ),
              );
            },
          ),
        ],
      ),
    );
  }
}

class SectionHeader extends StatelessWidget {
  final String title;
  final String? subtitle;
  final Widget? trailing;

  const SectionHeader({super.key, required this.title, this.subtitle, this.trailing});

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.end,
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(title, style: ClaudeTheme.serif(24)),
              if (subtitle != null) ...[
                const SizedBox(height: 4),
                Text(subtitle!, style: const TextStyle(fontSize: 13.5, color: ClaudeColors.inkSecondary)),
              ],
            ],
          ),
        ),
        if (trailing != null) trailing!,
      ],
    );
  }
}
