import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/desktop_icons.dart';
import '../../../../core/widgets/framer_motion.dart';
import '../../../parent/presentation/pages/fee_management_page.dart';
import '../../../parent/presentation/pages/transport_tracking_page.dart';
import '../../../student/presentation/pages/scratch_card_page.dart';
import '../../../tutors/presentation/pages/tutor_marketplace_page.dart';
import 'dashboard_helpers.dart';
import 'pillar_tab_bar.dart';
import 'pulse_metric_card.dart';
import 'puzzlepro_hub_view.dart';
import 'specialist_hub_shell.dart';

class ParentHomeView extends StatefulWidget {
  final ValueChanged<int> onSelectTab;
  final String searchQuery;
  final int activeTabIndex;

  const ParentHomeView({
    super.key,
    required this.onSelectTab,
    this.searchQuery = '',
    this.activeTabIndex = 0,
  });

  @override
  State<ParentHomeView> createState() => _ParentHomeViewState();
}

class _ParentHomeViewState extends State<ParentHomeView> {
  String _activePillar = 'overview';
  String _campusSubtab = 'bursary';
  bool _loading = true;
  String? _error;
  String _selectedWardId = '';
  Map<String, dynamic> _data = const {};

  @override
  void initState() {
    super.initState();
    _loadDashboard();
  }

  Future<void> _loadDashboard() async {
    if (!mounted) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await SuiteServices.instance.campus.getParentDashboard(
        studentId: _selectedWardId.isNotEmpty ? _selectedWardId : null,
      );
      if (!mounted) return;
      final activeWard = asMap(res['active_ward']);
      setState(() {
        _data = res;
        if (_selectedWardId.isEmpty && (activeWard['id'] ?? '').toString().isNotEmpty) {
          _selectedWardId = activeWard['id'].toString();
        }
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = 'Unable to sync guardian command data right now.';
      });
    }
  }

  bool _matchesQuery(String text) {
    final q = widget.searchQuery.trim().toLowerCase();
    if (q.isEmpty) return true;
    return text.toLowerCase().contains(q);
  }

  @override
  Widget build(BuildContext context) {
    final school = asMap(_data['school']);
    final parent = asMap(_data['parent']);
    final wards = extractMapList(_data['wards']);
    final activeWard = asMap(_data['active_ward']);
    final todayAtt = asMap(_data['today_attendance']);
    final schedule = extractMapList(_data['schedule']);
    final notices = extractMapList(_data['notices']);
    final modular = asMap(_data['modular_suite']);
    final campusOps = asMap(_data['campus_operations']);

    if (widget.activeTabIndex != 0) {
      return _buildModularSuiteByIndex(widget.activeTabIndex, activeWard, modular);
    }

    final parentName = SessionContext.instance.fullName.isNotEmpty
        ? SessionContext.instance.fullName
        : (parent['name'] ?? 'Parent / Guardian').toString();
    final schoolName = (school['name'] ?? SessionContext.instance.tenantSlug).toString();
    final wardName = (activeWard['name'] ?? 'Select Ward').toString();
    final wardClass = [activeWard['class_name'], activeWard['arm_name']]
        .where((e) => e != null && e.toString().isNotEmpty)
        .join(' · ');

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
              child: _buildHeader(
                schoolName: schoolName.isNotEmpty ? schoolName : 'Guardian Command Hub',
                parentName: parentName,
                wardName: wardName,
                wardClass: wardClass,
                wards: wards,
              ),
            ),
            if (_error != null) ...[
              const SizedBox(height: 12),
              _buildRetryBanner(_error!),
            ],
            if (_loading && _data.isEmpty) ...[
              const SizedBox(height: 12),
              const LinearProgressIndicator(
                minHeight: 3,
                color: Color(0xFF146EF5),
                backgroundColor: Color(0xFFE5E7EB),
              ),
            ],
            const SizedBox(height: 16),
            PillarTabBar(
              activeId: _activePillar,
              activeColor: AppColors.navy,
              onChanged: (id) => setState(() => _activePillar = id),
              tabs: const [
                PillarTabItem(id: 'overview', label: 'Overview', desktopIcon: DesktopIconName.squares2x2),
                PillarTabItem(
                  id: 'campuspro',
                  label: 'CampusPRO',
                  desktopIcon: DesktopIconName.homeModern,
                  badge: 'Live ERP',
                ),
              ],
            ),
            const SizedBox(height: 20),
            MotionTabSwitcher(
              switchKey: _activePillar,
              child: _activePillar == 'overview'
                  ? _buildOverviewPillar(activeWard, todayAtt, schedule, notices, campusOps)
                  : _buildCampusProPillar(activeWard, campusOps),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildHeader({
    required String schoolName,
    required String parentName,
    required String wardName,
    required String wardClass,
    required List<Map<String, dynamic>> wards,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
          decoration: BoxDecoration(
            color: const Color(0xFFEFF6FF),
            borderRadius: BorderRadius.circular(999),
            border: Border.all(color: const Color(0xFFBFDBFE)),
          ),
          child: Text(
            'GUARDIAN COMMAND HUB · ${schoolName.toUpperCase()}',
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              fontSize: 10,
              fontWeight: FontWeight.w800,
              color: Color(0xFF1D4ED8),
              letterSpacing: 0.4,
            ),
          ),
        ),
        const SizedBox(height: 8),
        Text(
          'Welcome back, $parentName',
          style: const TextStyle(
            fontSize: 24,
            fontWeight: FontWeight.w800,
            color: AppColors.textPrimary,
            letterSpacing: -0.4,
          ),
        ),
        const SizedBox(height: 4),
        const Text(
          'Real-time academic standings, transit telemetry, bursary billing, and safeguarding.',
          style: TextStyle(fontSize: 13, color: AppColors.textSecondary),
        ),
        const SizedBox(height: 14),
        Wrap(
          spacing: 10,
          runSpacing: 8,
          children: [
            if (wards.isNotEmpty)
              OutlinedButton.icon(
                onPressed: () => _showWardSwitcher(wards),
                icon: const Icon(Icons.family_restroom_outlined, size: 16, color: AppColors.navy),
                label: Text(wardClass.isNotEmpty ? '$wardName ($wardClass)' : wardName),
                style: OutlinedButton.styleFrom(
                  foregroundColor: AppColors.textPrimary,
                  backgroundColor: Colors.white,
                  side: const BorderSide(color: AppColors.borderLight),
                  shape: const StadiumBorder(),
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                  textStyle: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                ),
              ),
            ElevatedButton.icon(
              onPressed: () => Navigator.push(
                context,
                MaterialPageRoute(builder: (_) => const FeeManagementPage()),
              ),
              icon: const Icon(Icons.credit_card_outlined, size: 16),
              label: const Text('Pay Tuition'),
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF146EF5),
                foregroundColor: Colors.white,
                elevation: 0,
                shape: const StadiumBorder(),
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                textStyle: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
              ),
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildOverviewPillar(
    Map<String, dynamic> activeWard,
    Map<String, dynamic> todayAtt,
    List<Map<String, dynamic>> schedule,
    List<Map<String, dynamic>> notices,
    Map<String, dynamic> campusOps,
  ) {
    final hasData = _data.isNotEmpty;
    final feesDue = asDouble(activeWard['outstanding_fees']);
    final attRate = hasData ? '${asDouble(activeWard['attendance_rate']).toStringAsFixed(1)}%' : '--';
    final gpa = hasData ? asDouble(activeWard['average_gpa']).toStringAsFixed(2) : '--';
    final avgScore = hasData ? '${asDouble(activeWard['average_score']).toStringAsFixed(1)}%' : '--';
    final wallet = formatNaira(asDouble(activeWard['wallet_balance']));
    final pin = (activeWard['pickup_pin'] ?? '----').toString();
    final firstName = (activeWard['first_name'] ?? 'Ward').toString();

    final transport = asMap(campusOps['transportation']);
    final security = asMap(campusOps['security']);
    final clinic = asMap(campusOps['clinic']);
    final authPickups = extractMapList(security['authorized_pickups']);

    final filteredSchedule = schedule
        .where((s) => _matchesQuery('${s['subject']} ${s['teacher_name']} ${s['room']}'))
        .toList();
    final filteredNotices = notices
        .where((n) => _matchesQuery('${n['title']} ${n['summary']} ${n['category']}'))
        .toList();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        PulseMetricGrid(
          items: [
            PulseMetricItem(
              eyebrow: 'Bursary Ledger',
              title: 'Outstanding Fees',
              value: hasData ? formatNaira(feesDue) : '--',
              badge: hasData ? (feesDue <= 0 ? 'Cleared' : 'Balance Due') : 'Syncing',
              subtitle: "$firstName's Term Balance",
              icon: Icons.north_east_rounded,
              isPrimaryGradient: true,
              onTap: () => Navigator.push(
                context,
                MaterialPageRoute(builder: (_) => const FeeManagementPage()),
              ),
            ),
            PulseMetricItem(
              eyebrow: 'Gate Turnstile',
              title: 'Attendance Rate',
              value: attRate,
              badge: (todayAtt['time_in'] ?? 'Recorded').toString(),
              subtitle: (todayAtt['terminal'] ?? 'Campus Gate').toString(),
              icon: Icons.fingerprint_rounded,
              accentColor: AppColors.success,
            ),
            PulseMetricItem(
              eyebrow: 'ResultsPRO',
              title: 'Term Grade / GPA',
              value: gpa,
              badge: 'Avg $avgScore',
              subtitle: 'Academic Standing',
              icon: Icons.school_outlined,
              accentColor: const Color(0xFF146EF5),
            ),
            PulseMetricItem(
              eyebrow: 'Tuck & Safety',
              title: 'Tuck Wallet',
              value: hasData ? wallet : '--',
              badge: 'PIN: $pin',
              subtitle: 'Tap to top up',
              icon: Icons.storefront_outlined,
              accentColor: AppColors.warning,
              onTap: () => _showWalletTopUpSheet(activeWard),
            ),
          ],
        ),
        const SizedBox(height: 16),
        _buildWardTimetableCard(firstName, filteredSchedule),
        const SizedBox(height: 16),
        _buildTransitRadarCard(transport),
        const SizedBox(height: 16),
        _buildSafeguardingCard(pin, authPickups),
        const SizedBox(height: 16),
        _buildHealthPassportCard(clinic),
        const SizedBox(height: 16),
        _buildCircularsCard(filteredNotices),
      ],
    );
  }

  Widget _buildWardTimetableCard(String firstName, List<Map<String, dynamic>> schedule) {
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
          Text(
            "$firstName's Timetable Today",
            style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700, color: AppColors.textPrimary),
          ),
          const SizedBox(height: 12),
          if (schedule.isEmpty)
            const Text('No timetable entries available yet.', style: TextStyle(fontSize: 13, color: AppColors.textSecondary))
          else
            ...schedule.take(4).map((item) {
              final status = (item['status'] ?? 'UPCOMING').toString().toUpperCase();
              final isLive = status == 'ACTIVE';
              return Container(
                margin: const EdgeInsets.only(bottom: 10),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: isLive ? const Color(0xFFEFF6FF) : const Color(0xFFF9FAFB),
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: isLive ? const Color(0xFFBFDBFE) : AppColors.borderLight),
                ),
                child: Row(
                  children: [
                    Container(
                      width: 34,
                      height: 34,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: isLive ? const Color(0xFF146EF5) : Colors.white,
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Text(
                        'P${item['period_index'] ?? 1}',
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w800,
                          color: isLive ? Colors.white : AppColors.textPrimary,
                        ),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            (item['subject'] ?? '').toString(),
                            style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: AppColors.textPrimary),
                          ),
                          Text(
                            '${item['teacher_name'] ?? ''} · ${item['room'] ?? ''}',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(fontSize: 11, color: AppColors.textSecondary),
                          ),
                        ],
                      ),
                    ),
                    Text(
                      (item['time'] ?? '').toString(),
                      style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: AppColors.textSecondary),
                    ),
                  ],
                ),
              );
            }),
        ],
      ),
    );
  }

  Widget _buildTransitRadarCard(Map<String, dynamic> transport) {
    final driverPhone = (transport['driver_phone'] ?? '').toString();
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
          const Row(
            children: [
              Icon(Icons.directions_bus_outlined, size: 18, color: AppColors.warning),
              SizedBox(width: 8),
              Text(
                'LIVE TRANSIT TELEMETRY',
                style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: AppColors.warning, letterSpacing: 0.6),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            (transport['route_name'] ?? 'School Bus Route').toString(),
            style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: AppColors.textPrimary),
          ),
          const SizedBox(height: 8),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: const Color(0xFFECFDF5),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Text(
              (transport['status'] ?? 'Awaiting route telemetry').toString(),
              style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: AppColors.success),
            ),
          ),
          const SizedBox(height: 10),
          Text(
            'Vehicle: ${transport['bus_number'] ?? '-'} · Driver: ${transport['driver_name'] ?? '-'}',
            style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
          ),
          Text(
            'Pickup: ${transport['pickup_time'] ?? '-'} · Dropoff: ${transport['dropoff_time'] ?? '-'}',
            style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
          ),
          if (driverPhone.isNotEmpty) ...[
            const SizedBox(height: 12),
            SizedBox(
              width: double.infinity,
              child: OutlinedButton.icon(
                onPressed: () async {
                  final uri = Uri(scheme: 'tel', path: driverPhone);
                  if (await canLaunchUrl(uri)) {
                    await launchUrl(uri);
                  }
                },
                icon: const Icon(Icons.phone_outlined, size: 16),
                label: const Text('Call Bus Driver'),
                style: OutlinedButton.styleFrom(shape: const StadiumBorder()),
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildSafeguardingCard(String pin, List<Map<String, dynamic>> authPickups) {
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
          const Row(
            children: [
              Icon(Icons.verified_user_outlined, size: 18, color: AppColors.success),
              SizedBox(width: 8),
              Text(
                'CHILD SAFEGUARDING',
                style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: AppColors.textSecondary, letterSpacing: 0.6),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              gradient: const LinearGradient(colors: [Color(0xFF1E3A8A), Color(0xFF0D1060)]),
              borderRadius: BorderRadius.circular(18),
            ),
            child: Column(
              children: [
                const Text(
                  'SINGLE-USE DISMISSAL PIN',
                  style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: Color(0xFFBFDBFE), letterSpacing: 0.7),
                ),
                const SizedBox(height: 4),
                Text(
                  pin,
                  style: const TextStyle(fontSize: 30, fontWeight: FontWeight.w900, color: Colors.white, letterSpacing: 4),
                ),
                const SizedBox(height: 4),
                Text(
                  'Show this PIN to gate marshals at pickup',
                  style: TextStyle(fontSize: 11, color: Colors.white.withOpacity(0.8)),
                ),
              ],
            ),
          ),
          if (authPickups.isNotEmpty) ...[
            const SizedBox(height: 12),
            const Text('Approved Guardians', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: AppColors.textSecondary)),
            const SizedBox(height: 6),
            ...authPickups.map(
              (p) => Padding(
                padding: const EdgeInsets.only(bottom: 6),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text('${p['name'] ?? ''} (${p['relationship'] ?? ''})', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
                    if (p['is_primary'] == true)
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                        decoration: BoxDecoration(color: const Color(0xFFEFF6FF), borderRadius: BorderRadius.circular(6)),
                        child: const Text('Primary', style: TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: Color(0xFF1D4ED8))),
                      ),
                  ],
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildHealthPassportCard(Map<String, dynamic> clinic) {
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
          const Row(
            children: [
              Icon(Icons.favorite_border, size: 18, color: Colors.redAccent),
              SizedBox(width: 8),
              Text('MEDICAL & HEALTH PASSPORT', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: Colors.redAccent)),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(color: const Color(0xFFFEF2F2), borderRadius: BorderRadius.circular(14)),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('Blood Group', style: TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: Colors.red)),
                      Text((clinic['blood_group'] ?? '--').toString(), style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900)),
                    ],
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(color: const Color(0xFFF5F3FF), borderRadius: BorderRadius.circular(14)),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('Genotype', style: TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: Colors.purple)),
                      Text((clinic['genotype'] ?? '--').toString(), style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900)),
                    ],
                  ),
                ),
              ),
            ],
          ),
          if ((clinic['known_allergies'] ?? '').toString().isNotEmpty) ...[
            const SizedBox(height: 10),
            Text('Allergies: ${clinic['known_allergies']}', style: const TextStyle(fontSize: 12, color: AppColors.textSecondary)),
          ],
        ],
      ),
    );
  }

  Widget _buildCircularsCard(List<Map<String, dynamic>> notices) {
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
          const Text('Institutional Circulars', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700, color: AppColors.textPrimary)),
          const SizedBox(height: 10),
          if (notices.isEmpty)
            const Text('No active school circulars.', style: TextStyle(fontSize: 13, color: AppColors.textSecondary))
          else
            ...notices.take(3).map(
              (n) => Container(
                margin: const EdgeInsets.only(bottom: 10),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(color: const Color(0xFFF9FAFB), borderRadius: BorderRadius.circular(14)),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text((n['category'] ?? 'NOTICE').toString(), style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: Color(0xFF146EF5))),
                        Text((n['date'] ?? '').toString(), style: const TextStyle(fontSize: 11, color: AppColors.textSecondary)),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text((n['title'] ?? '').toString(), style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                    if ((n['summary'] ?? '').toString().isNotEmpty)
                      Text((n['summary'] ?? '').toString(), style: const TextStyle(fontSize: 12, color: AppColors.textSecondary)),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildModularSuiteByIndex(
    int tabIndex,
    Map<String, dynamic> activeWard,
    Map<String, dynamic> modular,
  ) {
    final firstName = (activeWard['first_name'] ?? 'Ward').toString();
    final classroom = asMap(modular['classroompro']);
    final tutors = asMap(modular['tutorspro']);
    final puzzle = asMap(modular['puzzlepro']);
    final results = asMap(modular['resultspro']);

    final hwList = extractMapList(classroom['homework_due']);
    final tutorList = extractMapList(tutors['assigned_tutors']);
    final subjectList = extractMapList(results['subjects']);

    if (tabIndex == 1) {
      return SpecialistHubShell(
        badge: 'ClassroomPRO',
        title: 'ClassroomPRO Hub',
        subtitle: "$firstName's syllabus progress (${asDouble(classroom['syllabus_completion']).toStringAsFixed(1)}%) & homework.",
        desktopIcon: DesktopIconName.academicCap,
        accentColor: const Color(0xFF146EF5),
        tabs: [
          SpecialistSubtab(
            id: 'homework',
            label: 'Homework & Syllabus',
            icon: Icons.menu_book_outlined,
            child: SingleChildScrollView(
              padding: const EdgeInsets.fromLTRB(20, 0, 20, 100),
              child: _buildInfoPanel(
                title: "$firstName's Homework & Syllabus",
                subtitle: 'Syllabus completion: ${asDouble(classroom['syllabus_completion']).toStringAsFixed(1)}%',
                rows: hwList.map((h) => '${h['subject']}: ${h['title']} (${h['status']})').toList(),
              ),
            ),
          ),
        ],
      );
    }

    if (tabIndex == 2) {
      return SpecialistHubShell(
        badge: 'TutorsPRO',
        title: 'TutorsPRO Hub',
        subtitle: "$firstName's assigned mentors & private tutor marketplace.",
        desktopIcon: DesktopIconName.userGroup,
        accentColor: AppColors.success,
        tabs: [
          SpecialistSubtab(
            id: 'mentors',
            label: 'Assigned Mentors',
            icon: Icons.people_outline,
            child: SingleChildScrollView(
              padding: const EdgeInsets.fromLTRB(20, 0, 20, 100),
              child: _buildInfoPanel(
                title: 'Assigned Mentors & Remarks',
                subtitle: (tutors['tutor_remarks'] ?? 'Mentorship progress updates').toString(),
                rows: tutorList.map((t) => '${t['name']} · ${t['subject']} (${t['next_session']})').toList(),
              ),
            ),
          ),
          const SpecialistSubtab(
            id: 'find-tutor',
            label: 'Find a Tutor',
            icon: Icons.search_rounded,
            child: TutorMarketplacePage(isTab: true, embedded: true),
          ),
        ],
      );
    }

    if (tabIndex == 3) {
      return PuzzleProHubView(
        mode: 'parent',
        wardName: firstName,
        summaryData: puzzle,
      );
    }

    return SpecialistHubShell(
      badge: 'ResultsPRO',
      title: 'ResultsPRO Hub',
      subtitle: '${results['latest_term'] ?? 'Latest Report'} · ${results['percentile'] ?? ''}',
      desktopIcon: DesktopIconName.chartPie,
      accentColor: const Color(0xFF7C3AED),
      tabs: [
        SpecialistSubtab(
          id: 'broadsheet',
          label: 'Term Broadsheet',
          icon: Icons.auto_graph_rounded,
          child: SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(20, 0, 20, 100),
            child: _buildInfoPanel(
              title: 'Term Broadsheet',
              subtitle: '${results['latest_term'] ?? 'Latest Report'} · ${results['percentile'] ?? ''}',
              rows: subjectList.map((s) => '${s['subject']}: ${s['total']}% (${s['grade']})').toList(),
            ),
          ),
        ),
        const SpecialistSubtab(
          id: 'checker',
          label: 'PIN Checker',
          icon: Icons.pin_outlined,
          child: ScratchCardPage(embedded: true),
        ),
      ],
    );
  }

  Widget _buildCampusProPillar(Map<String, dynamic> activeWard, Map<String, dynamic> campusOps) {
    final bursary = asMap(campusOps['bursary']);
    final transport = asMap(campusOps['transportation']);
    final security = asMap(campusOps['security']);
    final clinic = asMap(campusOps['clinic']);
    final hostel = asMap(campusOps['hostel']);
    final cafeteria = asMap(campusOps['cafeteria']);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SubtabPillBar(
          activeId: _campusSubtab,
          onChanged: (id) => setState(() => _campusSubtab = id),
          tabs: const [
            PillarTabItem(id: 'bursary', label: 'Bursary', icon: Icons.payments_outlined),
            PillarTabItem(id: 'transport', label: 'Transport', icon: Icons.directions_bus_outlined),
            PillarTabItem(id: 'security', label: 'Security', icon: Icons.verified_user_outlined),
            PillarTabItem(id: 'clinic', label: 'Clinic', icon: Icons.favorite_border),
            PillarTabItem(id: 'hostel', label: 'Hostel', icon: Icons.home_work_outlined),
            PillarTabItem(id: 'cafeteria', label: 'Cafeteria', icon: Icons.storefront_outlined),
          ],
        ),
        const SizedBox(height: 16),
        if (_campusSubtab == 'bursary')
          _buildInfoPanel(
            title: 'Bursary & Tuition Ledger',
            subtitle: 'Invoice ${bursary['invoice_no'] ?? '-'} · ${bursary['status'] ?? 'PENDING'}',
            rows: [
              'Total Billed: ${formatNaira(asDouble(bursary['total_billed']))}',
              'Amount Paid: ${formatNaira(asDouble(bursary['amount_paid']))}',
              'Outstanding: ${formatNaira(asDouble(bursary['outstanding_balance']))}',
            ],
            ctaLabel: 'Pay Tuition Online',
            onCta: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const FeeManagementPage())),
          )
        else if (_campusSubtab == 'transport')
          _buildInfoPanel(
            title: 'School Bus & Transit',
            subtitle: (transport['route_name'] ?? 'Route details').toString(),
            rows: [
              'Vehicle: ${transport['bus_number'] ?? '-'}',
              'Driver: ${transport['driver_name'] ?? '-'}',
              'Pickup Stop: ${transport['pickup_stop'] ?? '-'}',
            ],
            ctaLabel: 'Open Live Transit Map',
            onCta: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const TransportTrackingPage())),
          )
        else if (_campusSubtab == 'security')
          _buildInfoPanel(
            title: 'Gate Security & Dismissal',
            subtitle: (security['gate_status'] ?? 'Gate Marshals On Duty').toString(),
            rows: [
              'Dismissal PIN: ${security['dismissal_pin'] ?? activeWard['pickup_pin'] ?? '----'}',
            ],
          )
        else if (_campusSubtab == 'clinic')
          _buildInfoPanel(
            title: 'Sick Bay & Medical Records',
            subtitle: 'Duty Nurse: ${clinic['duty_nurse'] ?? 'School Nurse'}',
            rows: [
              'Blood Group: ${clinic['blood_group'] ?? '-'}',
              'Genotype: ${clinic['genotype'] ?? '-'}',
              'Allergies: ${clinic['known_allergies'] ?? 'None reported'}',
            ],
          )
        else if (_campusSubtab == 'hostel')
          _buildInfoPanel(
            title: 'Boarding & Digital Exeat',
            subtitle: hostel['is_boarder'] == true
                ? '${hostel['hall_name'] ?? ''} · ${hostel['room_number'] ?? ''}'
                : 'Day Student',
            rows: [
              'Housemaster: ${hostel['housemaster'] ?? 'Assigned Matron'}',
            ],
            ctaLabel: 'Request Digital Exeat',
            onCta: () => _showExeatRequestSheet(activeWard),
          )
        else
          _buildInfoPanel(
            title: 'Cafeteria RFID Wallet',
            subtitle: 'Card: ${cafeteria['rfid_card_number'] ?? 'RFID Active'}',
            rows: [
              'Balance: ${formatNaira(asDouble(cafeteria['wallet_balance'] ?? activeWard['wallet_balance']))}',
              'Daily Spend Limit: ${formatNaira(asDouble(cafeteria['daily_spend_limit'], 3000))}',
            ],
            ctaLabel: 'Top Up Tuck Wallet',
            onCta: () => _showWalletTopUpSheet(activeWard),
          ),
      ],
    );
  }

  Widget _buildInfoPanel({
    required String title,
    required String subtitle,
    required List<String> rows,
    String? ctaLabel,
    VoidCallback? onCta,
  }) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: AppColors.borderLight),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(title, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700, color: AppColors.textPrimary)),
          const SizedBox(height: 4),
          Text(subtitle, style: const TextStyle(fontSize: 12, color: AppColors.textSecondary)),
          const SizedBox(height: 12),
          if (rows.isEmpty)
            const Text('No records available yet.', style: TextStyle(fontSize: 13, color: AppColors.textSecondary))
          else
            ...rows.map(
              (r) => Padding(
                padding: const EdgeInsets.only(bottom: 6),
                child: Text('• $r', style: const TextStyle(fontSize: 13, color: AppColors.textPrimary)),
              ),
            ),
          if (ctaLabel != null && onCta != null) ...[
            const SizedBox(height: 14),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: onCta,
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF146EF5),
                  foregroundColor: Colors.white,
                  elevation: 0,
                  shape: const StadiumBorder(),
                  padding: const EdgeInsets.symmetric(vertical: 12),
                ),
                child: Text(ctaLabel, style: const TextStyle(fontWeight: FontWeight.w700)),
              ),
            ),
          ],
        ],
      ),
    );
  }

  void _showWardSwitcher(List<Map<String, dynamic>> wards) {
    showModalBottomSheet<void>(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('Select Child / Ward', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
            const SizedBox(height: 12),
            ...wards.map((w) {
              final id = (w['student_id'] ?? w['id'] ?? '').toString();
              final fees = asDouble(w['outstanding_fees']);
              return ListTile(
                title: Text((w['name'] ?? '').toString(), style: const TextStyle(fontWeight: FontWeight.w700)),
                subtitle: Text('${w['class_name'] ?? ''} · ${w['arm_name'] ?? ''}'),
                trailing: Chip(
                  label: Text(fees > 0 ? 'Fee Due' : 'Cleared', style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700)),
                  backgroundColor: fees > 0 ? const Color(0xFFFEF3C7) : const Color(0xFFDCFCE7),
                ),
                onTap: () {
                  Navigator.pop(ctx);
                  setState(() => _selectedWardId = id);
                  _loadDashboard();
                },
              );
            }),
          ],
        ),
      ),
    );
  }

  void _showWalletTopUpSheet(Map<String, dynamic> activeWard) {
    final controller = TextEditingController(text: '5000');
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => Padding(
        padding: EdgeInsets.fromLTRB(20, 20, 20, MediaQuery.of(ctx).viewInsets.bottom + 20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('Top Up Tuck Shop Wallet', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
            const SizedBox(height: 12),
            TextField(
              controller: controller,
              keyboardType: TextInputType.number,
              decoration: const InputDecoration(
                labelText: 'Amount (₦)',
                border: OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 14),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: () async {
                  final amount = asInt(controller.text, 5000);
                  Navigator.pop(ctx);
                  try {
                    await SuiteServices.instance.campus.topUpCafeteriaWallet({
                      'action': 'topup_wallet',
                      'student_id': activeWard['student_id'] ?? activeWard['id'],
                      'amount': amount,
                    });
                    if (!mounted) return;
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(content: Text('Wallet topped up by ${formatNaira(amount)}')),
                    );
                    _loadDashboard();
                  } catch (_) {
                    if (!mounted) return;
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(content: Text('Unable to process wallet top-up right now.')),
                    );
                  }
                },
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF146EF5),
                  foregroundColor: Colors.white,
                  shape: const StadiumBorder(),
                ),
                child: const Text('Confirm Top Up'),
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _showExeatRequestSheet(Map<String, dynamic> activeWard) {
    final reasonController = TextEditingController(text: 'Weekend Home Visit');
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => Padding(
        padding: EdgeInsets.fromLTRB(20, 20, 20, MediaQuery.of(ctx).viewInsets.bottom + 20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('Request Digital Exeat', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
            const SizedBox(height: 12),
            TextField(
              controller: reasonController,
              decoration: const InputDecoration(
                labelText: 'Reason',
                border: OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 14),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: () async {
                  Navigator.pop(ctx);
                  try {
                    await SuiteServices.instance.campus.requestHostelExeat({
                      'action': 'request_exeat',
                      'student_id': activeWard['student_id'] ?? activeWard['id'],
                      'student_name': activeWard['name'] ?? 'Ward',
                      'reason': reasonController.text.trim(),
                    });
                    if (!mounted) return;
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(content: Text('Exeat request submitted to Housemaster.')),
                    );
                    _loadDashboard();
                  } catch (_) {
                    if (!mounted) return;
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(content: Text('Unable to submit exeat request right now.')),
                    );
                  }
                },
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF146EF5),
                  foregroundColor: Colors.white,
                  shape: const StadiumBorder(),
                ),
                child: const Text('Submit Exeat Request'),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildRetryBanner(String message) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        color: const Color(0xFFFFFBEB),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: const Color(0xFFFDE68A)),
      ),
      child: Row(
        children: [
          const Icon(Icons.info_outline, size: 18, color: AppColors.warning),
          const SizedBox(width: 10),
          Expanded(child: Text(message, style: const TextStyle(fontSize: 12, color: Color(0xFF92400E)))),
          TextButton(onPressed: _loadDashboard, child: const Text('Retry', style: TextStyle(fontWeight: FontWeight.w700))),
        ],
      ),
    );
  }
}
