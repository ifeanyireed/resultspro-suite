import 'package:flutter/material.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';

import '../../../../core/widgets/modern_page_chrome.dart';
/// SCR-406: Tutor Availability & Calendar (`service_tutorspro`).
class TutorAvailabilityPage extends StatefulWidget {
  final bool isTab;
  const TutorAvailabilityPage({super.key, this.isTab = false});

  @override
  State<TutorAvailabilityPage> createState() => _TutorAvailabilityPageState();
}

class _TutorAvailabilityPageState extends State<TutorAvailabilityPage> {
  static const List<String> _dayLabels = [
    'Sun',
    'Mon',
    'Tue',
    'Wed',
    'Thu',
    'Fri',
    'Sat',
  ];

  bool _loading = false;
  List<Map<String, dynamic>> _slots = [
    {'day_of_week': 1, 'start_time': '16:00', 'end_time': '19:00', 'is_active': true},
    {'day_of_week': 3, 'start_time': '16:00', 'end_time': '19:00', 'is_active': true},
    {'day_of_week': 5, 'start_time': '16:00', 'end_time': '19:00', 'is_active': true},
    {'day_of_week': 6, 'start_time': '10:00', 'end_time': '14:00', 'is_active': true},
  ];

  @override
  void initState() {
    super.initState();
    if (SessionContext.instance.isAuthenticated) {
      _loadAvailability();
    }
  }

  Future<void> _loadAvailability() async {
    if (!mounted) return;
    setState(() => _loading = true);
    try {
      final resp = await SuiteServices.instance.tutors.getAvailability();
      final raw = resp['slots'];
      if (raw is List && raw.isNotEmpty && mounted) {
        setState(() {
          _slots = raw
              .whereType<Map>()
              .map((e) => Map<String, dynamic>.from(e))
              .toList();
        });
      }
    } catch (_) {
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  String _formatSlotTitle(Map<String, dynamic> slot) {
    final dayIdx = ((slot['day_of_week'] as num?)?.toInt() ?? 1).clamp(0, 6);
    final start = (slot['start_time'] ?? '16:00').toString();
    final end = (slot['end_time'] ?? '18:00').toString();
    return '${_dayLabels[dayIdx]} • $start - $end';
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: ModernSubpageAppBar(
        title: 'Availability Calendar',
        showBack: !widget.isTab,
      ),
      body: RefreshIndicator(
        onRefresh: _loadAvailability,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            if (_loading) const LinearProgressIndicator(),
            ..._slots.asMap().entries.map((entry) {
              final idx = entry.key;
              final slot = entry.value;
              final isActive = slot['is_active'] == true;
              return Card(
                margin: const EdgeInsets.only(bottom: 10),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(16),
                ),
                child: SwitchListTile(
                  activeColor: AppColors.skyBlue,
                  title: Text(
                    _formatSlotTitle(slot),
                    style: const TextStyle(
                      fontWeight: FontWeight.w700,
                      color: AppColors.darkBlue,
                    ),
                  ),
                  subtitle: Text(isActive ? 'Open for bookings' : 'Blocked'),
                  value: isActive,
                  onChanged: (val) async {
                    setState(() {
                      _slots[idx] = {...slot, 'is_active': val};
                    });
                    try {
                      await SuiteServices.instance.tutors.updateAvailability(
                        _slots
                            .map((s) => {
                                  'day_of_week': (s['day_of_week'] as num?)?.toInt() ?? 1,
                                  'start_time': (s['start_time'] ?? '16:00').toString(),
                                  'end_time': (s['end_time'] ?? '18:00').toString(),
                                  'is_active': s['is_active'] == true,
                                })
                            .toList(),
                      );
                    } catch (_) {}
                  },
                ),
              );
            }),
          ],
        ),
      ),
    );
  }
}
