import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/desktop_icons.dart';
import '../../../../core/widgets/framer_motion.dart';
import 'pillar_tab_bar.dart';

class SpecialistSubtab {
  final String id;
  final String label;
  final IconData icon;
  final Widget child;

  const SpecialistSubtab({
    required this.id,
    required this.label,
    required this.icon,
    required this.child,
  });
}

class SpecialistHubShell extends StatefulWidget {
  final String badge;
  final String title;
  final String subtitle;
  final DesktopIconName desktopIcon;
  final IconData? iconData;
  final Color accentColor;
  final List<SpecialistSubtab> tabs;
  final String? initialTabId;

  const SpecialistHubShell({
    super.key,
    required this.badge,
    required this.title,
    required this.subtitle,
    required this.desktopIcon,
    this.iconData,
    required this.accentColor,
    required this.tabs,
    this.initialTabId,
  });

  @override
  State<SpecialistHubShell> createState() => _SpecialistHubShellState();
}

class _SpecialistHubShellState extends State<SpecialistHubShell> {
  late String _activeId;

  @override
  void initState() {
    super.initState();
    _activeId = widget.initialTabId ?? widget.tabs.first.id;
  }

  @override
  void didUpdateWidget(covariant SpecialistHubShell oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!widget.tabs.any((t) => t.id == _activeId)) {
      _activeId = widget.initialTabId ?? widget.tabs.first.id;
    }
  }

  @override
  Widget build(BuildContext context) {
    final activeIndex = widget.tabs
        .indexWhere((t) => t.id == _activeId)
        .clamp(0, widget.tabs.length - 1);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 4, 20, 12),
          child: MotionRise(
            yOffset: 14,
            duration: const Duration(milliseconds: 420),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
              Row(
                children: [
                  Container(
                    padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(
                      color: widget.accentColor.withOpacity(0.1),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: widget.iconData != null
                        ? Icon(
                            widget.iconData,
                            size: 18,
                            color: widget.accentColor,
                          )
                        : DesktopIcon(
                            widget.desktopIcon,
                            size: 18,
                            color: widget.accentColor,
                          ),
                  ),
                  const SizedBox(width: 10),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                    decoration: BoxDecoration(
                      color: widget.accentColor.withOpacity(0.1),
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Text(
                      widget.badge.toUpperCase(),
                      style: TextStyle(
                        fontSize: 10,
                        fontWeight: FontWeight.w800,
                        color: widget.accentColor,
                        letterSpacing: 0.5,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              Text(
                widget.title,
                style: const TextStyle(
                  fontSize: 22,
                  fontWeight: FontWeight.w800,
                  color: AppColors.textPrimary,
                  letterSpacing: -0.4,
                ),
              ),
              const SizedBox(height: 2),
              Text(
                widget.subtitle,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  fontSize: 12,
                  color: AppColors.textSecondary,
                ),
              ),
              if (widget.tabs.length > 1) ...[
                const SizedBox(height: 14),
                SubtabPillBar(
                  activeId: _activeId,
                  onChanged: (id) => setState(() => _activeId = id),
                  tabs: widget.tabs
                      .map(
                        (t) => PillarTabItem(
                          id: t.id,
                          label: t.label,
                          icon: t.icon,
                        ),
                      )
                      .toList(),
                ),
              ],
            ],
            ),
          ),
        ),
        Expanded(
          child: IndexedStack(
            index: activeIndex,
            children: widget.tabs.map((t) => t.child).toList(),
          ),
        ),
      ],
    );
  }
}
