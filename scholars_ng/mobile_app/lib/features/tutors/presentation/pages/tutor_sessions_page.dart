import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';

import '../../../../core/widgets/modern_page_chrome.dart';
/// SCR-404: My Tutoring Sessions (`service_tutorspro`).
class TutorSessionsPage extends StatefulWidget {
  final bool isTab;
  final bool embedded;
  const TutorSessionsPage({super.key, this.isTab = false, this.embedded = false});

  @override
  State<TutorSessionsPage> createState() => _TutorSessionsPageState();
}

class _TutorSessionsPageState extends State<TutorSessionsPage> {
  bool _loading = false;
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
    if (!mounted) return;
    setState(() => _loading = true);
    try {
      final resp = await SuiteServices.instance.tutors.getTutorSessions();
      final raw = resp['sessions'] ?? resp['bookings'] ?? resp['data'];
      if (raw is List && mounted) {
        setState(() {
          _sessions = raw.whereType<Map>().map((e) {
            final m = Map<String, dynamic>.from(e);
            final datePart = (m['scheduled_date'] ?? m['scheduled_at'] ?? '')
                .toString()
                .split('T')
                .first;
            final start = (m['start_time'] ?? '').toString();
            final end = (m['end_time'] ?? '').toString();
            final timeStr = [
              if (datePart.isNotEmpty) datePart,
              if (start.isNotEmpty && end.isNotEmpty) '$start - $end' else start,
            ].join(' • ');
            final statusRaw = (m['status'] ?? 'PENDING').toString().toUpperCase();
            final displayStatus = statusRaw == 'COMPLETED'
                ? 'Completed'
                : statusRaw == 'CANCELLED'
                    ? 'Cancelled'
                    : 'Upcoming';
            return {
              'subject': (m['subject'] ?? 'Tutoring Session').toString(),
              'partner': (m['tutor_name'] ??
                      m['student_name'] ??
                      m['notes'] ??
                      'Scheduled Session')
                  .toString(),
              'time': timeStr.isNotEmpty ? timeStr : 'Scheduled',
              'status': displayStatus,
              'meeting_url': (m['meeting_url'] ??
                      m['room_url'] ??
                      'https://tutorspro.resultspro.ng/classroom')
                  .toString(),
            };
          }).toList();
        });
      }
    } catch (_) {
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {

    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: widget.embedded ? null : ModernSubpageAppBar(
        title: 'Tutoring Sessions',
        showBack: !widget.isTab,
      ),
      body: RefreshIndicator(
        onRefresh: _loadSessions,
        child: _sessions.isEmpty
            ? ListView(
                padding: const EdgeInsets.all(24),
                children: [
                  if (_loading) const LinearProgressIndicator(),
                  Container(
                    padding: const EdgeInsets.all(24),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(20),
                    ),
                    child: const Text(
                      'No tutoring sessions booked yet.',
                      textAlign: TextAlign.center,
                    ),
                  ),
                ],
              )
            : ListView.separated(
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
      ),
    );
  }
}
