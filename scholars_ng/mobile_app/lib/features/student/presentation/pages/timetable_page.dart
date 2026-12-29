import 'package:flutter/material.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';

/// SCR-103: Timetable & Daily Schedule (`service_campuspro`).
class TimetablePage extends StatefulWidget {
  final bool isTab;
  const TimetablePage({super.key, this.isTab = false});

  @override
  State<TimetablePage> createState() => _TimetablePageState();
}

class _TimetablePageState extends State<TimetablePage> {
  bool _loading = false;
  List<Map<String, String>> _schedule = [
    {
      'time': '08:00 - 09:00',
      'subject': 'Mathematics',
      'room': 'Room 204',
      'teacher': 'Dr. Okafor',
    },
    {
      'time': '09:00 - 10:00',
      'subject': 'Biology',
      'room': 'Sci Lab 1',
      'teacher': 'Mrs. Grace',
    },
    {
      'time': '10:30 - 11:30',
      'subject': 'English Language',
      'room': 'Room 102',
      'teacher': 'Mr. Bello',
    },
    {
      'time': '11:30 - 12:30',
      'subject': 'Physics',
      'room': 'Sci Lab 2',
      'teacher': 'Mr. Adeyemi',
    },
  ];

  @override
  void initState() {
    super.initState();
    if (SessionContext.instance.isAuthenticated) {
      _loadTimetable();
    }
  }

  Future<void> _loadTimetable() async {
    setState(() => _loading = true);
    try {
      final resp = await SuiteServices.instance.campus.getTimetable();
      final raw = resp['timetable'] ?? resp['schedule'] ?? resp['data'];
      if (raw is List && raw.isNotEmpty && mounted) {
        setState(() {
          _schedule = raw.map((e) {
            final m = Map<String, dynamic>.from(e as Map);
            final start = (m['start_time'] ?? '').toString();
            final end = (m['end_time'] ?? '').toString();
            final timeStr = (m['time'] ??
                    (start.isNotEmpty && end.isNotEmpty
                        ? '$start - $end'
                        : '08:00 - 09:00'))
                .toString();
            return {
              'time': timeStr,
              'subject':
                  (m['subject'] ?? m['subject_name'] ?? 'Class').toString(),
              'room': (m['room'] ?? m['venue'] ?? 'Classroom').toString(),
              'teacher':
                  (m['teacher_name'] ?? m['teacher'] ?? 'Staff').toString(),
            };
          }).toList();
        });
      }
    } catch (_) {}
    if (mounted) setState(() => _loading = false);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: AppBar(
        automaticallyImplyLeading: !widget.isTab,
        backgroundColor: Colors.white,
        elevation: 0,
        iconTheme: const IconThemeData(color: AppColors.darkBlue),
        title: const Text(
          'Daily Timetable',
          style:
              TextStyle(color: AppColors.darkBlue, fontWeight: FontWeight.w900),
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh, color: AppColors.darkBlue),
            onPressed: _loading ? null : _loadTimetable,
          ),
        ],
      ),
      body: Column(
        children: [
          if (_loading) const LinearProgressIndicator(),
          Expanded(
            child: ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: _schedule.length,
              separatorBuilder: (_, __) => const SizedBox(height: 12),
              itemBuilder: (context, index) {
                final item = _schedule[index];
                return Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(18),
                  ),
                  child: Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 10, vertical: 8),
                        decoration: BoxDecoration(
                          color: AppColors.skyBlue.withOpacity(0.1),
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: Text(
                          item['time']!,
                          style: const TextStyle(
                            color: AppColors.skyBlue,
                            fontWeight: FontWeight.w800,
                            fontSize: 12,
                          ),
                        ),
                      ),
                      const SizedBox(width: 14),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              item['subject']!,
                              style: const TextStyle(
                                color: AppColors.darkBlue,
                                fontWeight: FontWeight.w800,
                                fontSize: 15,
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              '${item['room']} • ${item['teacher']}',
                              style: TextStyle(
                                color: AppColors.darkBlue.withOpacity(0.65),
                                fontSize: 12,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}
