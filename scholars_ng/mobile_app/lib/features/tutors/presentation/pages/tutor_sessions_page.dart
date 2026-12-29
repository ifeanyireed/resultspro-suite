import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';

/// SCR-404: My Tutoring Sessions (`service_tutorspro`).
class TutorSessionsPage extends StatefulWidget {
  final bool isTab;
  final bool embedded;
  const TutorSessionsPage({super.key, this.isTab = false, this.embedded = false});

  @override
  State<TutorSessionsPage> createState() => _TutorSessionsPageState();
}

class _TutorSessionsPageState extends State<TutorSessionsPage> {
  List<Map<String, String>> _sessions = const [
    {
      'subject': 'Mathematics — Quadratic Equations',
      'partner': 'Dr. Chinedu Okafor',
      'time': 'Today, 4:00 PM - 5:00 PM',
      'status': 'Upcoming',
      'meeting_url': 'https://tutorspro.resultspro.ng/classroom',
    },
    {
      'subject': 'English — Essay Structure',
      'partner': 'Amina Bello',
      'time': 'Yesterday, 5:00 PM - 6:00 PM',
      'status': 'Completed',
      'meeting_url': 'https://tutorspro.resultspro.ng/classroom',
    },
  ];

  @override
  void initState() {
    super.initState();
    if (SessionContext.instance.isAuthenticated) {
      _loadSessions();
    }
  }

  Future<void> _loadSessions() async {
    try {
      final resp = await SuiteServices.instance.tutors.getTutorSessions();
      final raw = resp['sessions'] ?? resp['data'];
      if (raw is List && raw.isNotEmpty && mounted) {
        setState(() {
          _sessions = raw.map((e) {
            final m = e as Map<String, dynamic>;
            return {
              'subject': (m['subject'] ?? 'Tutoring Session').toString(),
              'partner': (m['tutor_name'] ?? m['student_name'] ?? 'Partner').toString(),
              'time': (m['scheduled_at'] ?? '').toString(),
              'status': (m['status'] ?? 'Upcoming').toString(),
              'meeting_url': (m['meeting_url'] ??
                      m['room_url'] ??
                      'https://tutorspro.resultspro.ng/classroom')
                  .toString(),
            };
          }).toList();
        });
      }
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {

    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: widget.embedded ? null : AppBar(
        automaticallyImplyLeading: !widget.isTab,
        backgroundColor: Colors.white,
        elevation: 0,
        iconTheme: const IconThemeData(color: AppColors.darkBlue),
        title: const Text(
          'Tutoring Sessions',
          style: TextStyle(color: AppColors.darkBlue, fontWeight: FontWeight.w900),
        ),
      ),
      body: ListView.separated(
        padding: const EdgeInsets.all(16),
        itemCount: _sessions.length,
        separatorBuilder: (_, __) => const SizedBox(height: 12),
        itemBuilder: (context, index) {
          final s = _sessions[index];
          final upcoming = s['status'] == 'Upcoming';
          return Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(20),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Expanded(
                      child: Text(
                        s['subject']!,
                        style: const TextStyle(
                          fontWeight: FontWeight.w800,
                          fontSize: 15,
                          color: AppColors.darkBlue,
                        ),
                      ),
                    ),
                    Chip(
                      label: Text(
                        s['status']!,
                        style: TextStyle(
                          color: upcoming ? AppColors.skyBlue : Colors.green,
                          fontWeight: FontWeight.bold,
                          fontSize: 11,
                        ),
                      ),
                      backgroundColor: (upcoming ? AppColors.skyBlue : Colors.green)
                          .withOpacity(0.1),
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                Text('${s['partner']} • ${s['time']}'),
                if (upcoming) ...[
                  const SizedBox(height: 12),
                  Align(
                    alignment: Alignment.centerRight,
                    child: ElevatedButton.icon(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppColors.skyBlue,
                        foregroundColor: Colors.white,
                      ),
                      onPressed: () async {
                        final url = s['meeting_url'] ??
                            'https://tutorspro.resultspro.ng/classroom';
                        final uri = Uri.tryParse(url);
                        if (uri != null) {
                          await launchUrl(uri,
                              mode: LaunchMode.externalApplication);
                        }
                      },
                      icon: const Icon(Icons.videocam_outlined, size: 18),
                      label: const Text('Join Session'),
                    ),
                  ),
                ],
              ],
            ),
          );
        },
      ),
    );
  }
}
