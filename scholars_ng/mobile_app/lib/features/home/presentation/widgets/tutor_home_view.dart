import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/framer_motion.dart';
import '../../../tutors/presentation/pages/tutor_availability_page.dart';
import '../../../tutors/presentation/pages/tutor_earnings_page.dart';
import '../../../tutors/presentation/pages/tutor_onboarding_page.dart';
import '../../../tutors/presentation/pages/tutor_sessions_page.dart';
import 'dashboard_helpers.dart';
import 'pulse_metric_card.dart';

class TutorHomeView extends StatefulWidget {
  final ValueChanged<int> onSelectTab;
  final String searchQuery;

  const TutorHomeView({
    super.key,
    required this.onSelectTab,
    this.searchQuery = '',
  });

  @override
  State<TutorHomeView> createState() => _TutorHomeViewState();
}

class _TutorHomeViewState extends State<TutorHomeView> {
  bool _loading = true;
  List<Map<String, dynamic>> _sessions = const [];
  Map<String, dynamic> _earnings = const {};

  @override
  void initState() {
    super.initState();
    _loadDashboard();
  }

  Future<void> _loadDashboard() async {
    if (!mounted) return;
    setState(() => _loading = true);

    final tutors = SuiteServices.instance.tutors;
    final results = await Future.wait([
      tutors.getTutorSessions().catchError((_) => <String, dynamic>{}),
      tutors.getTutorEarnings().catchError((_) => <String, dynamic>{}),
    ]);

    if (!mounted) return;
    setState(() {
      _sessions = extractMapList(results[0], ['data', 'sessions']);
      _earnings = results[1];
      _loading = false;
    });
  }

  bool _matchesQuery(String text) {
    final q = widget.searchQuery.trim().toLowerCase();
    if (q.isEmpty) return true;
    return text.toLowerCase().contains(q);
  }

  @override
  Widget build(BuildContext context) {
    final tutorName = SessionContext.instance.fullName.isNotEmpty
        ? SessionContext.instance.fullName
        : 'Tutor';

    final upcomingCount = _sessions
        .where((s) => (s['status'] ?? '').toString().toLowerCase() != 'completed')
        .length;
    final completedCount = _sessions
        .where((s) => (s['status'] ?? '').toString().toLowerCase() == 'completed')
        .length;
    final balance = asDouble(_earnings['available_balance'] ?? _earnings['balance']);
    final totalEarned = asDouble(_earnings['total_earnings'] ?? _earnings['total']);
    final hasLoaded = _sessions.isNotEmpty || _earnings.isNotEmpty;

    final filteredSessions = _sessions
        .where((s) => _matchesQuery('${s['subject']} ${s['student_name']} ${s['scheduled_at']}'))
        .toList();

    return RefreshIndicator(
      onRefresh: _loadDashboard,
      color: const Color(0xFF146EF5),
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(parent: BouncingScrollPhysics()),
        padding: const EdgeInsets.fromLTRB(20, 4, 20, 100),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            MotionRise(
              yOffset: 14,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Tutor Hub',
                    style: TextStyle(fontSize: 26, fontWeight: FontWeight.w800, color: AppColors.textPrimary),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'Welcome back, $tutorName. Manage your live sessions, calendar, and payouts.',
                    style: const TextStyle(fontSize: 13, color: AppColors.textSecondary),
                  ),
                  const SizedBox(height: 14),
                  Wrap(
                    spacing: 10,
                    runSpacing: 8,
                    children: [
                      ElevatedButton.icon(
                        onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const TutorSessionsPage())),
                        icon: const Icon(Icons.video_call_outlined, size: 16),
                        label: const Text('My Sessions'),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: const Color(0xFF146EF5),
                          foregroundColor: Colors.white,
                          elevation: 0,
                          shape: const StadiumBorder(),
                        ),
                      ),
                      OutlinedButton.icon(
                        onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const TutorEarningsPage())),
                        icon: const Icon(Icons.account_balance_wallet_outlined, size: 16, color: Color(0xFF146EF5)),
                        label: const Text('Earnings'),
                        style: OutlinedButton.styleFrom(
                          foregroundColor: const Color(0xFF146EF5),
                          side: const BorderSide(color: Color(0xFF146EF5)),
                          shape: const StadiumBorder(),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            if (_loading && !hasLoaded) ...[
              const SizedBox(height: 12),
              const LinearProgressIndicator(
                minHeight: 3,
                color: Color(0xFF146EF5),
                backgroundColor: Color(0xFFE5E7EB),
              ),
            ],
            const SizedBox(height: 18),
            PulseMetricGrid(
              items: [
                PulseMetricItem(
                  title: 'Upcoming Sessions',
                  value: hasLoaded ? '$upcomingCount' : '--',
                  subtitle: 'Scheduled classes',
                  icon: Icons.north_east_rounded,
                  isPrimaryGradient: true,
                  onTap: () => widget.onSelectTab(1),
                ),
                PulseMetricItem(
                  title: 'Completed',
                  value: hasLoaded ? '$completedCount' : '--',
                  subtitle: 'Total taught',
                  icon: Icons.check_circle_outline,
                  accentColor: AppColors.success,
                  onTap: () => widget.onSelectTab(1),
                ),
                PulseMetricItem(
                  title: 'Available Balance',
                  value: hasLoaded ? formatCompactNumber(balance, prefix: '₦') : '--',
                  subtitle: 'Ready for payout',
                  icon: Icons.account_balance_wallet_outlined,
                  accentColor: const Color(0xFF146EF5),
                  onTap: () => widget.onSelectTab(3),
                ),
                PulseMetricItem(
                  title: 'Total Earnings',
                  value: hasLoaded ? formatCompactNumber(totalEarned, prefix: '₦') : '--',
                  subtitle: 'Lifetime payouts',
                  icon: Icons.trending_up_rounded,
                  accentColor: const Color(0xFF7C3AED),
                  onTap: () => widget.onSelectTab(3),
                ),
              ],
            ),
            const SizedBox(height: 16),
            _buildTutorWorkspace(),
            const SizedBox(height: 16),
            _buildSessionsCard(filteredSessions),
          ],
        ),
      ),
    );
  }

  Widget _buildTutorWorkspace() {
    final items = [
      ('Sessions', Icons.video_call_outlined, Colors.blue, const TutorSessionsPage()),
      ('Calendar', Icons.calendar_month_outlined, Colors.green, const TutorAvailabilityPage()),
      ('Earnings', Icons.account_balance_wallet_outlined, Colors.teal, const TutorEarningsPage()),
      ('Onboard', Icons.verified_user_outlined, Colors.indigo, const TutorOnboardingPage()),
    ];

    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: AppColors.borderLight),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('Tutor Workspace', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
          const SizedBox(height: 12),
          Row(
            children: items
                .map(
                  (it) => Expanded(
                    child: Padding(
                      padding: EdgeInsets.only(right: it == items.last ? 0 : 8),
                      child: InkWell(
                        onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => it.$4)),
                        borderRadius: BorderRadius.circular(16),
                        child: Container(
                          padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 6),
                          decoration: BoxDecoration(
                            color: const Color(0xFFF9FAFB),
                            borderRadius: BorderRadius.circular(16),
                            border: Border.all(color: AppColors.borderLight),
                          ),
                          child: Column(
                            children: [
                              Icon(it.$2, color: it.$3, size: 22),
                              const SizedBox(height: 6),
                              Text(it.$1, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700)),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                )
                .toList(),
          ),
        ],
      ),
    );
  }

  Widget _buildSessionsCard(List<Map<String, dynamic>> sessions) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: AppColors.borderLight),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Text('Upcoming Sessions', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
              TextButton(onPressed: () => widget.onSelectTab(1), child: const Text('View All')),
            ],
          ),
          const SizedBox(height: 8),
          if (sessions.isEmpty)
            const Text('No upcoming tutoring sessions booked yet.', style: TextStyle(fontSize: 13, color: AppColors.textSecondary))
          else
            ...sessions.take(4).map((s) {
              final joinUrl = (s['meeting_url'] ?? s['join_url'] ?? '').toString();
              return Container(
                margin: const EdgeInsets.only(bottom: 10),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(color: const Color(0xFFF9FAFB), borderRadius: BorderRadius.circular(14)),
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text((s['subject'] ?? 'Tutoring Session').toString(), style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                          Text('${s['student_name'] ?? 'Student'} · ${s['scheduled_at'] ?? ''}', style: const TextStyle(fontSize: 11, color: AppColors.textSecondary)),
                        ],
                      ),
                    ),
                    if (joinUrl.isNotEmpty)
                      TextButton(
                        onPressed: () async {
                          final uri = Uri.tryParse(joinUrl);
                          if (uri != null && await canLaunchUrl(uri)) {
                            await launchUrl(uri, mode: LaunchMode.externalApplication);
                          }
                        },
                        child: const Text('Join'),
                      ),
                  ],
                ),
              );
            }),
        ],
      ),
    );
  }
}
