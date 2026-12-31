import 'package:flutter/material.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/desktop_icons.dart';
import '../../../../core/widgets/framer_motion.dart';
import '../../../admin/presentation/pages/communication_center_page.dart';
import '../../../admin/presentation/pages/events_management_page.dart';
import '../../../admin/presentation/pages/principal_transport_activity_page.dart';
import '../../../admin/presentation/pages/reports_analytics_page.dart';
import '../../../admin/presentation/pages/school_settings_page.dart';
import '../../../admin/presentation/pages/staff_management_page.dart';
import '../../../admin/presentation/pages/student_management_page.dart';
import '../../../admin/presentation/pages/subscription_billing_page.dart';
import '../../../teacher/presentation/pages/ai_marksheet_ocr_page.dart';
import '../../../teacher/presentation/pages/results_manager_page.dart';
import '../../../tutors/presentation/pages/school_tutor_roster_page.dart';
import 'dashboard_helpers.dart';
import 'focus_timer_card.dart';
import 'pulse_metric_card.dart';
import 'puzzlepro_hub_view.dart';
import 'semi_circle_gauge.dart';
import 'specialist_hub_shell.dart';

class AdminHomeView extends StatefulWidget {
  final ValueChanged<int> onSelectTab;
  final String searchQuery;
  final int activeTabIndex;

  const AdminHomeView({
    super.key,
    required this.onSelectTab,
    this.searchQuery = '',
    this.activeTabIndex = 0,
  });

  @override
  State<AdminHomeView> createState() => _AdminHomeViewState();
}

class _AdminHomeViewState extends State<AdminHomeView> {
  bool _loading = true;
  Map<String, dynamic> _summary = const {};
  List<Map<String, dynamic>> _staff = const [];
  List<Map<String, dynamic>> _notices = const [];
  List<Map<String, dynamic>> _classes = const [];
  List<Map<String, dynamic>> _students = const [];
  List<Map<String, dynamic>> _schoolTutors = const [];
  List<Map<String, dynamic>> _resultInstances = const [];
  List<Map<String, dynamic>> _subjects = const [];
  Map<String, dynamic> _transportActivity = const {};

  @override
  void initState() {
    super.initState();
    _loadDashboard();
  }

  Future<void> _loadDashboard() async {
    if (!mounted) return;
    setState(() => _loading = true);

    final campus = SuiteServices.instance.campus;
    final resultsSvc = SuiteServices.instance.results;
    final classroom = SuiteServices.instance.classroom;

    final results = await Future.wait([
      campus.getCampusSummary().catchError((_) => <String, dynamic>{}),
      campus.getStaff().catchError((_) => <String, dynamic>{}),
      campus.getNotices().catchError((_) => <String, dynamic>{}),
      campus.getClasses().catchError((_) => <String, dynamic>{}),
      campus.getStudents().catchError((_) => <String, dynamic>{}),
      campus.getTutors().catchError((_) => <String, dynamic>{}),
      resultsSvc.getResultInstances().catchError((_) => <String, dynamic>{}),
      classroom.getDashboardSubjects().catchError((_) => <String, dynamic>{}),
      campus.getTransportActivity().catchError((_) => <String, dynamic>{}),
    ]);

    if (!mounted) return;
    setState(() {
      _summary = results[0];
      _staff = extractMapList(results[1], ['data', 'staff']);
      _notices = extractMapList(results[2], ['data', 'notices']);
      _classes = extractMapList(results[3], ['data', 'classes']);
      _students = extractMapList(results[4], ['students', 'data']);
      _schoolTutors = extractMapList(results[5], ['tutors', 'data']);
      _resultInstances = extractMapList(results[6], ['instances', 'data']);
      _subjects = extractMapList(results[7], ['subjects', 'data']);
      _transportActivity = asMap(results[8]['summary']);
      _loading = false;
    });
  }

  bool _matchesQuery(String text) {
    final q = widget.searchQuery.trim().toLowerCase();
    if (q.isEmpty) return true;
    return text.toLowerCase().contains(q);
  }

  void _openExecutiveReportSheet(BuildContext context, String schoolName) {
    final collected = asDouble(_summary['fee_collected']);
    final outstanding = asDouble(_summary['fee_outstanding']);
    final totalBilled = collected + outstanding;
    final pct =
        totalBilled > 0 ? ((collected / totalBilled) * 100).round() : 0;

    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      builder: (ctx) => Padding(
        padding: const EdgeInsets.fromLTRB(24, 16, 24, 32),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Center(
              child: Container(
                width: 40,
                height: 4,
                decoration: BoxDecoration(
                  color: Colors.grey.shade300,
                  borderRadius: BorderRadius.circular(999),
                ),
              ),
            ),
            const SizedBox(height: 18),
            Text(
              'Executive Institutional Report',
              style: const TextStyle(
                fontSize: 19,
                fontWeight: FontWeight.w800,
                color: AppColors.textPrimary,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              schoolName,
              style: const TextStyle(
                fontSize: 13,
                color: AppColors.textSecondary,
              ),
            ),
            const SizedBox(height: 18),
            _reportRow('Fees Collected', formatCompactNumber(collected, prefix: '₦')),
            _reportRow('Fees Outstanding', formatCompactNumber(outstanding, prefix: '₦')),
            _reportRow('Collection Rate', '$pct%'),
            _reportRow('Enrolled Students', '${asInt(_summary['students'], _students.length)}'),
            _reportRow('Active Staff', '${_staff.length}'),
            _reportRow('Active Classes', '${asInt(_summary['classes'], _classes.length)}'),
            _reportRow('Published Notices', '${_notices.length}'),
            const SizedBox(height: 18),
            SizedBox(
              width: double.infinity,
              height: 48,
              child: ElevatedButton(
                onPressed: () {
                  Navigator.pop(ctx);
                  Navigator.push(
                    context,
                    MaterialPageRoute(builder: (_) => const ReportsAnalyticsPage()),
                  );
                },
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF146EF5),
                  foregroundColor: Colors.white,
                  elevation: 0,
                  shape: const StadiumBorder(),
                ),
                child: const Text(
                  'Open Full Analytics',
                  style: TextStyle(fontWeight: FontWeight.w700),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _reportRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 7),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            label,
            style: const TextStyle(
              fontSize: 13,
              color: AppColors.textSecondary,
              fontWeight: FontWeight.w600,
            ),
          ),
          Text(
            value,
            style: const TextStyle(
              fontSize: 14,
              color: AppColors.textPrimary,
              fontWeight: FontWeight.w800,
            ),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    switch (widget.activeTabIndex) {
      case 1:
        return _buildClassroomOversight(context);
      case 2:
        return _buildTutorsOversight(context);
      case 3:
        return PuzzleProHubView(mode: 'teacher', summaryData: _summary);
      case 4:
        return _buildResultsOversight(context);
      case 0:
      default:
        return _buildOverviewTab(context);
    }
  }

  Widget _buildOverviewTab(BuildContext context) {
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

    final studentsCount = asInt(_summary['students'], _students.length);
    final inquiriesCount = asInt(_summary['inquiries']);
    final parentsCount = asInt(_summary['parents']);
    final classesCount = asInt(_summary['classes'], _classes.length);
    final avgGpa = (_summary['average_gpa'] ?? '').toString();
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
                    style: TextStyle(
                      fontSize: 26,
                      fontWeight: FontWeight.w800,
                      color: AppColors.textPrimary,
                    ),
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
                        onPressed: () => _openExecutiveReportSheet(context, schoolName),
                        icon: const Icon(Icons.description_outlined, size: 16),
                        label: const Text('Generate Report'),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: const Color(0xFF146EF5),
                          foregroundColor: Colors.white,
                          elevation: 0,
                          shape: const StadiumBorder(),
                          textStyle: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                        ),
                      ),
                      OutlinedButton.icon(
                        onPressed: () => Navigator.push(
                          context,
                          MaterialPageRoute(builder: (_) => const ReportsAnalyticsPage()),
                        ),
                        icon: const Icon(Icons.analytics_outlined, size: 16, color: Color(0xFF146EF5)),
                        label: const Text('View Analytics'),
                        style: OutlinedButton.styleFrom(
                          foregroundColor: const Color(0xFF146EF5),
                          side: const BorderSide(color: Color(0xFF146EF5)),
                          shape: const StadiumBorder(),
                          textStyle: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                        ),
                      ),
                      OutlinedButton.icon(
                        onPressed: () => Navigator.push(
                          context,
                          MaterialPageRoute(builder: (_) => const SubscriptionBillingPage()),
                        ),
                        icon: const Icon(Icons.receipt_long_outlined, size: 16, color: AppColors.textPrimary),
                        label: const Text('Billing & Plan'),
                        style: OutlinedButton.styleFrom(
                          foregroundColor: AppColors.textPrimary,
                          side: const BorderSide(color: AppColors.borderLight),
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
                  onTap: () => Navigator.push(
                    context,
                    MaterialPageRoute(builder: (_) => const SubscriptionBillingPage()),
                  ),
                ),
                PulseMetricItem(
                  title: 'Total Enrollment',
                  value: hasSummary ? formatCompactNumber(studentsCount) : '--',
                  badge: '+$inquiriesCount inquiries',
                  subtitle: 'Active students',
                  icon: Icons.people_outline,
                  accentColor: const Color(0xFF146EF5),
                  onTap: () => Navigator.push(
                    context,
                    MaterialPageRoute(builder: (_) => const StudentManagementPage()),
                  ),
                ),
                PulseMetricItem(
                  title: 'Academic Health',
                  value: avgGpa.isNotEmpty
                      ? avgGpa
                      : (hasSummary ? '$classesCount' : '--'),
                  badge: _resultInstances.isNotEmpty
                      ? '${_resultInstances.length} terms'
                      : null,
                  subtitle: avgGpa.isNotEmpty ? 'School-wide GPA' : 'Active classes',
                  icon: Icons.bolt_outlined,
                  accentColor: const Color(0xFF7C3AED),
                  onTap: () => widget.onSelectTab(4),
                ),
                PulseMetricItem(
                  title: 'Parent Logins',
                  value: hasSummary ? formatCompactNumber(parentsCount) : '--',
                  subtitle: 'Guardian portal',
                  icon: Icons.check_circle_outline,
                  accentColor: AppColors.success,
                  onTap: () => Navigator.push(
                    context,
                    MaterialPageRoute(builder: (_) => const CommunicationCenterPage()),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 16),
            _buildFleetActivityInsightCard(context),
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
            const SizedBox(height: 10),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(20),
                border: Border.all(color: AppColors.borderLight),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: _bursaryFigure(
                      'Collected',
                      hasSummary ? formatCompactNumber(collected, prefix: '₦') : '--',
                      const Color(0xFF146EF5),
                    ),
                  ),
                  Container(width: 1, height: 28, color: AppColors.borderLight),
                  Expanded(
                    child: _bursaryFigure(
                      'Outstanding',
                      hasSummary ? formatCompactNumber(outstanding, prefix: '₦') : '--',
                      const Color(0xFFF59E0B),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
            _buildCampusOsGrid(context),
            const SizedBox(height: 16),
            _buildStaffList(context, filteredStaff),
            const SizedBox(height: 16),
            _buildNoticesList(context, filteredNotices),
            const SizedBox(height: 16),
            const FocusTimerCard(title: 'Time Tracker'),
          ],
        ),
      ),
    );
  }

  Widget _bursaryFigure(String label, String amount, Color color) {
    return Column(
      children: [
        Text(
          label,
          style: const TextStyle(
            fontSize: 11,
            fontWeight: FontWeight.w600,
            color: AppColors.textSecondary,
          ),
        ),
        const SizedBox(height: 4),
        Text(
          amount,
          style: TextStyle(
            fontSize: 16,
            fontWeight: FontWeight.w800,
            color: color,
          ),
        ),
      ],
    );
  }

  Widget _buildFleetActivityInsightCard(BuildContext context) {
    final activeBuses = asInt(_transportActivity['active_trips_count']);
    final completedToday = asInt(_transportActivity['completed_today_count']);
    final boardedToday = asInt(_transportActivity['boarded_today']);
    final droppedToday = asInt(_transportActivity['dropped_off_today']);

    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(22),
        border: Border.all(color: AppColors.borderLight),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: const Color(0xFF0284C7).withValues(alpha: 0.1),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: const Icon(
                  Icons.directions_bus_filled_outlined,
                  color: Color(0xFF0284C7),
                  size: 20,
                ),
              ),
              const SizedBox(width: 10),
              const Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Fleet & Trip Activity',
                      style: TextStyle(
                        fontSize: 15.5,
                        fontWeight: FontWeight.w800,
                        color: AppColors.darkBlue,
                      ),
                    ),
                    Text(
                      'Live bus runs & student boarding oversight',
                      style: TextStyle(
                        fontSize: 11.5,
                        color: AppColors.textSecondary,
                      ),
                    ),
                  ],
                ),
              ),
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: (activeBuses > 0
                          ? const Color(0xFF059669)
                          : Colors.blueGrey)
                      .withValues(alpha: 0.1),
                  borderRadius: BorderRadius.circular(999),
                ),
                child: Text(
                  activeBuses > 0 ? '$activeBuses Live' : '0 Active',
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w800,
                    color: activeBuses > 0
                        ? const Color(0xFF059669)
                        : Colors.blueGrey,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              _bursaryFigure('Trips Today', '$completedToday', AppColors.skyBlue),
              const Spacer(),
              _bursaryFigure('Boarded', '$boardedToday', const Color(0xFF059669)),
              const Spacer(),
              _bursaryFigure('Dropped Off', '$droppedToday', const Color(0xFF7C3AED)),
            ],
          ),
          const SizedBox(height: 12),
          SizedBox(
            width: double.infinity,
            child: OutlinedButton.icon(
              onPressed: () => Navigator.push(
                context,
                MaterialPageRoute(
                  builder: (_) => const PrincipalTransportActivityPage(),
                ),
              ),
              icon: const Icon(Icons.map_outlined, size: 16),
              label: const Text('View Live Fleet & Trips'),
              style: OutlinedButton.styleFrom(
                foregroundColor: const Color(0xFF0284C7),
                side: const BorderSide(color: Color(0xFF0284C7)),
                shape: const StadiumBorder(),
                textStyle: const TextStyle(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildCampusOsGrid(BuildContext context) {
    final activeBuses = asInt(_transportActivity['active_trips_count']);
    final actions = [
      ('Students', '${asInt(_summary['students'], _students.length)}', Icons.people_outline, const Color(0xFF146EF5), const StudentManagementPage()),
      ('Staff', '${_staff.length}', Icons.badge_outlined, const Color(0xFF7C3AED), const StaffManagementPage()),
      ('Broadsheets', '${_resultInstances.length}', Icons.fact_check_outlined, const Color(0xFF059669), const ResultsManagerPage()),
      ('Comms', 'Broadcast', Icons.campaign_outlined, const Color(0xFFEA580C), const CommunicationCenterPage()),
      ('Events', '${_notices.length}', Icons.event_note_outlined, Colors.indigo, const EventsManagementPage()),
      ('Transport', activeBuses > 0 ? '$activeBuses Live' : 'Fleet Ops', Icons.directions_bus_outlined, const Color(0xFF0284C7), const PrincipalTransportActivityPage()),
      ('Tutors', '${_schoolTutors.length}', Icons.cast_for_education_outlined, Colors.deepPurple, const SchoolTutorRosterPage()),
      ('Billing', 'Plan', Icons.receipt_long_outlined, Colors.blueGrey, const SubscriptionBillingPage()),
      ('Settings', 'School', Icons.settings_outlined, const Color(0xFF374151), const SchoolSettingsPage()),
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
          const Text(
            'CampusOS Operations',
            style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 12),
          GridView.builder(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            itemCount: actions.length,
            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
              crossAxisCount: 3,
              crossAxisSpacing: 10,
              mainAxisSpacing: 10,
              childAspectRatio: 1.05,
            ),
            itemBuilder: (ctx, idx) {
              final a = actions[idx];
              return InkWell(
                onTap: () => Navigator.push(
                  context,
                  MaterialPageRoute(builder: (_) => a.$5),
                ),
                borderRadius: BorderRadius.circular(16),
                child: Container(
                  padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 8),
                  decoration: BoxDecoration(
                    color: const Color(0xFFF9FAFB),
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(color: AppColors.borderLight),
                  ),
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(a.$3, color: a.$4, size: 22),
                      const SizedBox(height: 6),
                      Text(
                        a.$1,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        a.$2,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontSize: 10, color: AppColors.textSecondary),
                      ),
                    ],
                  ),
                ),
              );
            },
          ),
        ],
      ),
    );
  }

  Widget _buildStaffList(BuildContext context, List<Map<String, dynamic>> staff) {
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
              TextButton(
                onPressed: () => Navigator.push(
                  context,
                  MaterialPageRoute(builder: (_) => const StaffManagementPage()),
                ),
                child: const Text('View All'),
              ),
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

  Widget _buildNoticesList(BuildContext context, List<Map<String, dynamic>> notices) {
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
              const Text('Campus Notices', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
              TextButton(
                onPressed: () => Navigator.push(
                  context,
                  MaterialPageRoute(builder: (_) => const EventsManagementPage()),
                ),
                child: const Text('Manage'),
              ),
            ],
          ),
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

  Widget _buildClassroomOversight(BuildContext context) {
    return SpecialistHubShell(
      badge: 'ClassroomPRO',
      title: 'ClassroomPRO Oversight',
      subtitle: 'Monitor active class arms and NERDC curriculum coverage.',
      desktopIcon: DesktopIconName.academicCap,
      accentColor: const Color(0xFF146EF5),
      tabs: [
        SpecialistSubtab(
          id: 'classes',
          label: 'Classes & Arms',
          icon: Icons.class_outlined,
          child: RefreshIndicator(
            onRefresh: _loadDashboard,
            child: ListView(
              padding: const EdgeInsets.fromLTRB(20, 4, 20, 100),
              children: [
                if (_classes.isEmpty)
                  _emptyCard('No classes loaded yet. Connect CampusPRO to inspect class arms.')
                else
                  ..._classes.map(
                    (c) => _listTileCard(
                      title: (c['name'] ?? c['class_name'] ?? 'Class').toString(),
                      subtitle: 'Teacher: ${c['teacher_name'] ?? c['form_teacher'] ?? 'Assigned'}',
                      trailing: '${c['student_count'] ?? c['students_count'] ?? '--'} students',
                      icon: Icons.meeting_room_outlined,
                      color: const Color(0xFF146EF5),
                    ),
                  ),
              ],
            ),
          ),
        ),
        SpecialistSubtab(
          id: 'subjects',
          label: 'Curriculum Subjects',
          icon: Icons.menu_book_outlined,
          child: RefreshIndicator(
            onRefresh: _loadDashboard,
            child: ListView(
              padding: const EdgeInsets.fromLTRB(20, 4, 20, 100),
              children: [
                if (_subjects.isEmpty)
                  _emptyCard('No curriculum subjects synced yet.')
                else
                  ..._subjects.map(
                    (s) => _listTileCard(
                      title: (s['name'] ?? s['title'] ?? 'Subject').toString(),
                      subtitle: (s['code'] ?? s['level'] ?? 'NERDC Curriculum').toString(),
                      trailing: '${s['topics_count'] ?? s['lessons_count'] ?? 0} modules',
                      icon: Icons.auto_stories_outlined,
                      color: const Color(0xFF146EF5),
                    ),
                  ),
              ],
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildTutorsOversight(BuildContext context) {
    return SpecialistHubShell(
      badge: 'TutorsPRO',
      title: 'TutorsPRO School Roster',
      subtitle: 'Approve verified mentors and oversee institutional tutoring.',
      desktopIcon: DesktopIconName.userGroup,
      accentColor: const Color(0xFF7C3AED),
      tabs: [
        SpecialistSubtab(
          id: 'roster',
          label: 'School Tutors',
          icon: Icons.cast_for_education_outlined,
          child: RefreshIndicator(
            onRefresh: _loadDashboard,
            child: ListView(
              padding: const EdgeInsets.fromLTRB(20, 4, 20, 100),
              children: [
                if (_schoolTutors.isEmpty)
                  _emptyCard('No school tutors assigned yet.')
                else
                  ..._schoolTutors.map(
                    (t) => _listTileCard(
                      title: (t['full_name'] ?? t['name'] ?? 'Tutor').toString(),
                      subtitle: (t['subject'] ?? 'Specialist').toString(),
                      trailing: (t['status'] ?? 'Active').toString(),
                      icon: Icons.person_outline,
                      color: const Color(0xFF7C3AED),
                    ),
                  ),
                const SizedBox(height: 12),
                SizedBox(
                  height: 48,
                  child: ElevatedButton.icon(
                    onPressed: () => Navigator.push(
                      context,
                      MaterialPageRoute(builder: (_) => const SchoolTutorRosterPage()),
                    ),
                    icon: const Icon(Icons.open_in_new_rounded, size: 18),
                    label: const Text('Manage Full Tutor Roster'),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFF7C3AED),
                      foregroundColor: Colors.white,
                      elevation: 0,
                      shape: const StadiumBorder(),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
        SpecialistSubtab(
          id: 'governance',
          label: 'Governance',
          icon: Icons.verified_user_outlined,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(20, 4, 20, 100),
            children: [
              _listTileCard(
                title: 'Subscription & Tutor Quotas',
                subtitle: 'Review active TutorsPRO seats and school billing plan.',
                trailing: 'Open',
                icon: Icons.receipt_long_outlined,
                color: const Color(0xFF7C3AED),
                onTap: () => Navigator.push(
                  context,
                  MaterialPageRoute(builder: (_) => const SubscriptionBillingPage()),
                ),
              ),
              _listTileCard(
                title: 'Staff & Mentor Permissions',
                subtitle: 'Assign faculty roles and review verification status.',
                trailing: 'Open',
                icon: Icons.badge_outlined,
                color: const Color(0xFF7C3AED),
                onTap: () => Navigator.push(
                  context,
                  MaterialPageRoute(builder: (_) => const StaffManagementPage()),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildResultsOversight(BuildContext context) {
    return SpecialistHubShell(
      badge: 'ResultsPRO',
      title: 'ResultsPRO Institutional Hub',
      subtitle: 'Approve term broadsheets, OCR marksheets, and academic analytics.',
      desktopIcon: DesktopIconName.chartPie,
      accentColor: const Color(0xFF059669),
      tabs: [
        SpecialistSubtab(
          id: 'terms',
          label: 'Result Terms',
          icon: Icons.fact_check_outlined,
          child: RefreshIndicator(
            onRefresh: _loadDashboard,
            child: ListView(
              padding: const EdgeInsets.fromLTRB(20, 4, 20, 100),
              children: [
                if (_resultInstances.isEmpty)
                  _emptyCard('No result terms published yet.')
                else
                  ..._resultInstances.map(
                    (r) => _listTileCard(
                      title: (r['title'] ?? r['name'] ?? 'Result Instance').toString(),
                      subtitle: '${r['term'] ?? 'Term'} · ${r['session'] ?? 'Active'}',
                      trailing: (r['status'] ?? 'Active').toString(),
                      icon: Icons.assignment_turned_in_outlined,
                      color: const Color(0xFF059669),
                    ),
                  ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: ElevatedButton.icon(
                        onPressed: () => Navigator.push(
                          context,
                          MaterialPageRoute(builder: (_) => const ResultsManagerPage()),
                        ),
                        icon: const Icon(Icons.table_chart_outlined, size: 17),
                        label: const Text('Broadsheets'),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: const Color(0xFF059669),
                          foregroundColor: Colors.white,
                          elevation: 0,
                          shape: const StadiumBorder(),
                          padding: const EdgeInsets.symmetric(vertical: 14),
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: OutlinedButton.icon(
                        onPressed: () => Navigator.push(
                          context,
                          MaterialPageRoute(builder: (_) => const AiMarksheetOcrPage()),
                        ),
                        icon: const Icon(Icons.document_scanner_outlined, size: 17),
                        label: const Text('OCR Audit'),
                        style: OutlinedButton.styleFrom(
                          foregroundColor: const Color(0xFF059669),
                          side: const BorderSide(color: Color(0xFF059669)),
                          shape: const StadiumBorder(),
                          padding: const EdgeInsets.symmetric(vertical: 14),
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
        SpecialistSubtab(
          id: 'analytics',
          label: 'Analytics',
          icon: Icons.analytics_outlined,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(20, 4, 20, 100),
            children: [
              _listTileCard(
                title: 'Institutional Performance Report',
                subtitle: 'Inspect class averages, pass rates, and term comparisons.',
                trailing: '${_resultInstances.length} terms',
                icon: Icons.insights_outlined,
                color: const Color(0xFF059669),
                onTap: () => Navigator.push(
                  context,
                  MaterialPageRoute(builder: (_) => const ReportsAnalyticsPage()),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _emptyCard(String message) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: AppColors.borderLight),
      ),
      child: Text(
        message,
        style: const TextStyle(fontSize: 13, color: AppColors.textSecondary),
      ),
    );
  }

  Widget _listTileCard({
    required String title,
    required String subtitle,
    required String trailing,
    required IconData icon,
    required Color color,
    VoidCallback? onTap,
  }) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(20),
        child: Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(20),
            border: Border.all(color: AppColors.borderLight),
          ),
          child: Row(
            children: [
              CircleAvatar(
                radius: 20,
                backgroundColor: color.withValues(alpha: 0.10),
                child: Icon(icon, color: color, size: 20),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      subtitle,
                      style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
                    ),
                  ],
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                decoration: BoxDecoration(
                  color: color.withValues(alpha: 0.10),
                  borderRadius: BorderRadius.circular(999),
                ),
                child: Text(
                  trailing,
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w700,
                    color: color,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
