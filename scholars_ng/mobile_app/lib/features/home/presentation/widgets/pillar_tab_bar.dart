import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/desktop_icons.dart';

class PillarTabItem {
  final String id;
  final String label;
  final IconData? icon;
  final DesktopIconName? desktopIcon;
  final String? badge;

  const PillarTabItem({
    required this.id,
    required this.label,
    this.icon,
    this.desktopIcon,
    this.badge,
  });
}

class PillarTabBar extends StatelessWidget {
  final List<PillarTabItem> tabs;
  final String activeId;
  final ValueChanged<String> onChanged;
  final Color activeColor;

  const PillarTabBar({
    super.key,
    required this.tabs,
    required this.activeId,
    required this.onChanged,
    this.activeColor = const Color(0xFF146EF5),
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(6),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: AppColors.borderLight),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.03),
            blurRadius: 12,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        physics: const BouncingScrollPhysics(),
        child: Row(
          children: tabs.map((tab) {
            final isActive = tab.id == activeId;
            return Padding(
              padding: const EdgeInsets.only(right: 4),
              child: InkWell(
                onTap: () => onChanged(tab.id),
                borderRadius: BorderRadius.circular(999),
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 180),
                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                  decoration: BoxDecoration(
                    color: isActive ? activeColor : Colors.transparent,
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      if (tab.desktopIcon != null)
                        DesktopIcon(
                          tab.desktopIcon!,
                          size: 16,
                          color: isActive ? Colors.white : AppColors.textSecondary,
                        )
                      else if (tab.icon != null)
                        Icon(
                          tab.icon,
                          size: 16,
                          color: isActive ? Colors.white : AppColors.textSecondary,
                        ),
                      const SizedBox(width: 6),
                      Text(
                        tab.label,
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                          color: isActive ? Colors.white : AppColors.textSecondary,
                        ),
                      ),
                      if (tab.badge != null && tab.badge!.isNotEmpty) ...[
                        const SizedBox(width: 6),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                          decoration: BoxDecoration(
                            color: isActive
                                ? Colors.white.withOpacity(0.22)
                                : const Color(0xFFF3F4F6),
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Text(
                            tab.badge!,
                            style: TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.w700,
                              color: isActive ? Colors.white : AppColors.textSecondary,
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              ),
            );
          }).toList(),
        ),
      ),
    );
  }
}

class SubtabPillBar extends StatelessWidget {
  final List<PillarTabItem> tabs;
  final String activeId;
  final ValueChanged<String> onChanged;

  const SubtabPillBar({
    super.key,
    required this.tabs,
    required this.activeId,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      physics: const BouncingScrollPhysics(),
      child: Row(
        children: tabs.map((tab) {
          final isActive = tab.id == activeId;
          return Padding(
            padding: const EdgeInsets.only(right: 8),
            child: InkWell(
              onTap: () => onChanged(tab.id),
              borderRadius: BorderRadius.circular(14),
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
                decoration: BoxDecoration(
                  color: isActive ? const Color(0xFFEFF6FF) : Colors.white,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(
                    color: isActive
                        ? const Color(0xFF93C5FD)
                        : AppColors.borderLight,
                  ),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    if (tab.desktopIcon != null)
                      DesktopIcon(
                        tab.desktopIcon!,
                        size: 15,
                        color: isActive
                            ? const Color(0xFF146EF5)
                            : AppColors.textSecondary,
                      )
                    else if (tab.icon != null)
                      Icon(
                        tab.icon,
                        size: 15,
                        color: isActive
                            ? const Color(0xFF146EF5)
                            : AppColors.textSecondary,
                      ),
                    const SizedBox(width: 6),
                    Text(
                      tab.label,
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                        color: isActive
                            ? const Color(0xFF146EF5)
                            : AppColors.textSecondary,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          );
        }).toList(),
      ),
    );
  }
}
