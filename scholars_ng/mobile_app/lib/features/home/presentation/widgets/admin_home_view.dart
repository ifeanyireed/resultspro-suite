import 'package:flutter/material.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/framer_motion.dart';
import '../../../admin/presentation/pages/events_management_page.dart';
import '../../../admin/presentation/pages/reports_analytics_page.dart';
import '../../../admin/presentation/pages/school_settings_page.dart';
import '../../../admin/presentation/pages/subscription_billing_page.dart';
import '../../../tutors/presentation/pages/school_tutor_roster_page.dart';
import 'dashboard_helpers.dart';
import 'pulse_metric_card.dart';
import 'semi_circle_gauge.dart';

class AdminHomeView extends StatefulWidget {
  final ValueChanged<int> onSelectTab;
  final String searchQuery;

  const AdminHomeView({
    super.key,
    required this.onSelectTab,
    this.searchQuery = '',
  });

  @override
  State<AdminHomeView> createState() => _AdminHomeViewState();
}

class _AdminHomeViewState extends State<AdminHomeView> {
  bool _loading = true;
  Map<String, dynamic> _summary = const {};
  List<Map<String, dynamic>> _staff = const [];
  List<Map<String, dynamic>> _notices = const [];

  @override
  void initState() {
    super.initState();
    _loadDashboard();
  }

  Future<void> _loadDashboard() async {
    if (!mounted) return;
    setState(() => _loading = true);

    final campus = SuiteServices.instance.campus;
    final results = await Future.wait([
      campus.getCampusSummary().catchError((_) => <String, dynamic>{}),
      campus.getStaff().catchError((_) => <String, dynamic>{}),
      campus.getNotices().catchError((_) => <String, dynamic>{}),
    ]);

    if (!mounted) return;
    setState(() {
      _summary = results[0];
      _staff = extractMapList(results[1], ['data', 'staff']);
      _notices = extractMapList(results[2], ['data', 'notices']);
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
    final schoolName = (_summary['school_name'] ??
            (SessionContext.instance.tenantSlug.isNotEmpty
                ? SessionContext.instance.tenantSlug
                : 'School Portal'))
        .toString();

    final collected = asDouble(_summary['fee_collected']);
    final outstanding = asDouble(_summary['fee_outstanding']);
    final totalBilled = collected + outstanding;
    final collectionPct =
        totalBilled > 0 ? ((collected / totalBilled) * 100).roundToDouble() : 0.0;

    final studentsCount = asInt(_summary['students']);
    final inquiriesCount = asInt(_summary['inquiries']);
    final parentsCount = asInt(_summary['parents']);
    final classesCount = asInt(_summary['classes']);
    final hasSummary = _summary.isNotEmpty;

    final filteredStaff = _staff
        .where((s) => _matchesQuery('${s['full_name']} ${s['department']} ${s['status']}'))
        .toList();
    final filteredNotices = _notices
        .where((n) => _matchesQuery('${n['title']} ${n['category']}'))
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
                    'Principal Pulse',
                    style: TextStyle(fontSize: 26, fontWeight: FontWeight.w800, color: AppColors.textPrimary),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'Institutional health and operational overview for $schoolName.',
                    style: const TextStyle(fontSize: 13, color: AppColors.textSecondary),
                  ),
                  const SizedBox(height: 14),
                  Wrap(
                    spacing: 10,
                    runSpacing: 8,
                    children: [
                      ElevatedButton.icon(
                        onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const ReportsAnalyticsPage())),
                        icon: const Icon(Icons.analytics_outlined, size: 16),
                        label: const Text('View Analytics'),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: const Color(0xFF146EF5),
                          foregroundColor: Colors.white,
                          elevation: 0,
                          shape: const StadiumBorder(),
                          textStyle: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                        ),
                      ),
                      OutlinedButton.icon(
                        onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const SubscriptionBillingPage())),
                        icon: const Icon(Icons.receipt_long_outlined, size: 16, color: Color(0xFF146EF5)),
                        label: const Text('Billing & Plan'),
                        style: OutlinedButton.styleFrom(
                          foregroundColor: const Color(0xFF146EF5),
                          side: const BorderSide(color: Color(0xFF146EF5)),
                          shape: const StadiumBorder(),
                          textStyle: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            if (_loading && !hasSummary) ...[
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
                  title: 'Revenue (MTD)',
                  value: hasSummary ? formatCompactNumber(collected, prefix: '₦') : '--',
                  badge: hasSummary ? '${collectionPct.round()}% Settled' : 'Syncing',
                  subtitle: 'Term Fees Collected',
                  icon: Icons.north_east_rounded,
                  isPrimaryGradient: true,
                  onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const SubscriptionBillingPage())),
                ),
                PulseMetricItem(
                  title: 'Total Enrollment',
                  value: hasSummary ? formatCompactNumber(studentsCount) : '--',
                  badge: '+$inquiriesCount inquiries',
                  subtitle: 'Active students',
                  icon: Icons.people_outline,
                  accentColor: const Color(0xFF146EF5),
                  onTap: () => widget.onSelectTab(1),
                ),
                PulseMetricItem(
                  title: 'Academic Structure',
                  value: hasSummary ? '$classesCount' : '--',
                  subtitle: 'Active classes',
                  icon: Icons.bolt_outlined,
                  accentColor: const Color(0xFF7C3AED),
                  onTap: () => widget.onSelectTab(3),
                ),
                PulseMetricItem(
                  title: 'Parent Accounts',
                  value: hasSummary ? formatCompactNumber(parentsCount) : '--',
                  subtitle: 'Guardian portal',
                  icon: Icons.check_circle_outline,
                  accentColor: AppColors.success,
                  onTap: () => widget.onSelectTab(4),
                ),
              ],
            ),
            const SizedBox(height: 16),
            SemiCircleGauge(
              title: 'Bursary Collection',
              percentage: collectionPct,
              inProgressPercentage: totalBilled > 0 ? 100 : 0,
              centerSubtitle: 'Term Fees Settled',
              completedLabel: 'Collected',
              inProgressLabel: 'Invoiced',
              pendingLabel: 'Pending',
            ),
            const SizedBox(height: 16),
            _buildManagementStrip(context),
            const SizedBox(height: 16),
            _buildStaffList(filteredStaff),
            const SizedBox(height: 16),
            _buildNoticesList(filteredNotices),
          ],
        ),
      ),
    );
  }

  Widget _buildManagementStrip(BuildContext context) {
    final actions = [
      ('Events', Icons.event_note_outlined, Colors.indigo, const EventsManagementPage()),
      ('Tutors', Icons.cast_for_education_outlined, Colors.deepPurple, const SchoolTutorRosterPage()),
      ('Analytics', Icons.analytics_outlined, Colors.teal, const ReportsAnalyticsPage()),
      ('Billing', Icons.receipt_long_outlined, Colors.blueGrey, const SubscriptionBillingPage()),
      ('Settings', Icons.settings_outlined, Colors.grey, const SchoolSettingsPage()),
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
          const Text('Management', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
          const SizedBox(height: 12),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            physics: const BouncingScrollPhysics(),
            child: Row(
              children: actions
                  .map(
                    (a) => Padding(
                      padding: const EdgeInsets.only(right: 10),
                      child: InkWell(
                        onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => a.$4)),
                        borderRadius: BorderRadius.circular(16),
                        child: Container(
                          width: 82,
                          padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 8),
                          decoration: BoxDecoration(
                            color: const Color(0xFFF9FAFB),
                            borderRadius: BorderRadius.circular(16),
                            border: Border.all(color: AppColors.borderLight),
                          ),
                          child: Column(
                            children: [
                              Icon(a.$2, color: a.$3, size: 22),
                              const SizedBox(height: 6),
                              Text(a.$1, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700)),
                            ],
                          ),
                        ),
                      ),
                    ),
                  )
                  .toList(),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildStaffList(List<Map<String, dynamic>> staff) {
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
              const Text('Staff Availability', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
              TextButton(onPressed: () => widget.onSelectTab(2), child: const Text('View All')),
            ],
          ),
          const SizedBox(height: 8),
          if (staff.isEmpty)
            const Text('No staff records loaded yet.', style: TextStyle(fontSize: 13, color: AppColors.textSecondary))
          else
            ...staff.take(4).map(
              (s) => Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: Row(
                  children: [
                    const CircleAvatar(
                      radius: 18,
                      backgroundColor: Color(0xFFEFF6FF),
                      child: Icon(Icons.person_outline, size: 18, color: Color(0xFF146EF5)),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text((s['full_name'] ?? 'Staff').toString(), style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                          Text('Department: ${s['department'] ?? 'Faculty'}', style: const TextStyle(fontSize: 11, color: AppColors.textSecondary)),
                        ],
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                      decoration: BoxDecoration(color: const Color(0xFFEFF6FF), borderRadius: BorderRadius.circular(8)),
                      child: Text(
                        s['leave_status'] == 'ON_DUTY' ? 'On Duty' : (s['status'] ?? 'Active').toString(),
                        style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: Color(0xFF146EF5)),
                      ),
                    ),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildNoticesList(List<Map<String, dynamic>> notices) {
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
          const Text('Campus Notices', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
          const SizedBox(height: 8),
          if (notices.isEmpty)
            const Text('No active campus notices.', style: TextStyle(fontSize: 13, color: AppColors.textSecondary))
          else
            ...notices.take(3).map(
              (n) => Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: Row(
                  children: [
                    const CircleAvatar(
                      radius: 16,
                      backgroundColor: Color(0xFFEFF6FF),
                      child: Icon(Icons.campaign_outlined, size: 16, color: Color(0xFF146EF5)),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text((n['title'] ?? '').toString(), maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                          Text('${n['category'] ?? 'GENERAL'} · ${n['event_date'] ?? 'Active'}', style: const TextStyle(fontSize: 11, color: AppColors.textSecondary)),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }
}
