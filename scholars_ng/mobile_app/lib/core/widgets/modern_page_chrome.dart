import 'package:flutter/material.dart';
import 'framer_motion.dart';

/// Unified brand gradient AppBar matching the Welcome and Auth chrome
/// (`#0A154A -> #0D1060 -> #146EF5` with `FloatingAmbientOrbs`).
class ModernSubpageAppBar extends StatelessWidget
    implements PreferredSizeWidget {
  final String title;
  final String? subtitle;
  final List<Widget>? actions;
  final PreferredSizeWidget? bottom;
  final bool showBack;

  const ModernSubpageAppBar({
    super.key,
    required this.title,
    this.subtitle,
    this.actions,
    this.bottom,
    this.showBack = true,
  });

  @override
  Size get preferredSize => Size.fromHeight(
        kToolbarHeight +
            (subtitle != null ? 16 : 4) +
            (bottom?.preferredSize.height ?? 0) +
            14,
      );

  @override
  Widget build(BuildContext context) {
    final canPop = showBack && Navigator.canPop(context);

    return ClipRRect(
      borderRadius: const BorderRadius.vertical(bottom: Radius.circular(24)),
      child: Container(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [
              Color(0xFF0A154A),
              Color(0xFF0D1060),
              Color(0xFF146EF5),
            ],
          ),
        ),
        child: Stack(
          children: [
            const Positioned.fill(child: FloatingAmbientOrbs()),
            SafeArea(
              bottom: false,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  SizedBox(
                    height: kToolbarHeight + (subtitle != null ? 16 : 4),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 14),
                      child: Row(
                        children: [
                          if (canPop)
                            InkWell(
                              onTap: () => Navigator.pop(context),
                              borderRadius: BorderRadius.circular(999),
                              child: Container(
                                width: 38,
                                height: 38,
                                decoration: BoxDecoration(
                                  color: Colors.white.withValues(alpha: 0.14),
                                  shape: BoxShape.circle,
                                ),
                                child: const Icon(
                                  Icons.arrow_back_ios_new_rounded,
                                  color: Colors.white,
                                  size: 16,
                                ),
                              ),
                            )
                          else
                            const SizedBox(width: 38),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              mainAxisAlignment: MainAxisAlignment.center,
                              crossAxisAlignment: CrossAxisAlignment.center,
                              children: [
                                Text(
                                  title,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontSize: 17.5,
                                    fontWeight: FontWeight.w800,
                                    letterSpacing: -0.2,
                                  ),
                                ),
                                if (subtitle != null) ...[
                                  const SizedBox(height: 2),
                                  Text(
                                    subtitle!,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(
                                      color:
                                          Colors.white.withValues(alpha: 0.78),
                                      fontSize: 11.5,
                                      fontWeight: FontWeight.w500,
                                    ),
                                  ),
                                ],
                              ],
                            ),
                          ),
                          if (actions != null && actions!.isNotEmpty)
                            IconTheme(
                              data: const IconThemeData(color: Colors.white),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: actions!,
                              ),
                            )
                          else
                            const SizedBox(width: 38),
                        ],
                      ),
                    ),
                  ),
                  if (bottom != null)
                    Theme(
                      data: Theme.of(context).copyWith(
                        tabBarTheme: TabBarThemeData(
                          labelColor: Colors.white,
                          unselectedLabelColor:
                              Colors.white.withValues(alpha: 0.70),
                          indicatorColor: Colors.white,
                        ),
                      ),
                      child: bottom!,
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
