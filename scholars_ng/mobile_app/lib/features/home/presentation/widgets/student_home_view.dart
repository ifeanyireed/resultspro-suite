import 'package:flutter/material.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/desktop_icons.dart';
import '../../../../core/widgets/framer_motion.dart';
import '../../../notifications/presentation/pages/notifications_page.dart';
import '../../../student/presentation/pages/assignments_page.dart';
import '../../../student/presentation/pages/campus_services_page.dart';
import '../../../student/presentation/pages/exam_center_page.dart';
import '../../../student/presentation/pages/flashcards_page.dart';
import '../../../student/presentation/pages/my_learning_page.dart';
import '../../../student/presentation/pages/my_results_page.dart';
import '../../../student/presentation/pages/offline_packs_page.dart';
import '../../../student/presentation/pages/quizzes_page.dart';
import '../../../student/presentation/pages/scratch_card_page.dart';
import '../../../student/presentation/pages/timetable_page.dart';
import '../../../student/presentation/pages/topic_mastery_page.dart';
import '../../../tutors/presentation/pages/tutor_marketplace_page.dart';
import '../../../tutors/presentation/pages/tutor_sessions_page.dart';
import 'dashboard_helpers.dart';
import 'focus_timer_card.dart';
import 'pillar_tab_bar.dart';
import 'pulse_metric_card.dart';
import 'puzzlepro_hub_view.dart';
import 'semi_circle_gauge.dart';
import 'specialist_hub_shell.dart';

class StudentHomeView extends StatefulWidget {
  final ValueChanged<int> onSelectTab;
  final String searchQuery;
  final int activeTabIndex;

  const StudentHomeView({
    super.key,
    required this.onSelectTab,
    this.searchQuery = '',
    this.activeTabIndex = 0,
  });

  @override
  State<StudentHomeView> createState() => _StudentHomeViewState();
}

class _StudentHomeViewState extends State<StudentHomeView> {
  String _activePillar = 'overview';
  bool _loading = true;
  String? _error;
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
      final res = await SuiteServices.instance.campus.getStudentDashboard(
        studentId: SessionContext.instance.userId.isNotEmpty
            ? SessionContext.instance.userId
            : null,
      );
      if (!mounted) return;
      setState(() {
        _data = res;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = 'Unable to sync live student telemetry right now.';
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
    final student = asMap(_data['student']);
    final metrics = asMap(_data['metrics']);
    final modular = asMap(_data['modular_suite']);
    final campusOps = asMap(_data['campus_operations']);
    final schedule = extractMapList(_data['schedule']);
    final notices = extractMapList(campusOps['notices']);

    if (widget.activeTabIndex != 0) {
      return _buildModularSuiteByIndex(widget.activeTabIndex, metrics, modular);
    }

    final sessionName = SessionContext.instance.fullName.isNotEmpty
        ? SessionContext.instance.fullName
        : (student['name'] ?? 'Student').toString();
    final className = (student['class_name'] ?? '').toString();
    final armName = (student['arm_name'] ?? '').toString();
    final campusName = (student['campus_name'] ?? SessionContext.instance.tenantSlug).toString();
    final academicSession = (student['academic_session'] ?? '').toString();
    final term = (student['term'] ?? '').toString();

    final subtitleParts = <String>[
      'Welcome back, $sessionName',
      if (campusName.isNotEmpty) campusName,
      if (academicSession.isNotEmpty)
        term.isNotEmpty ? '$academicSession ($term)' : academicSession,
    ];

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
                subtitle: subtitleParts.join(' · '),
                classBadge: [className, armName].where((s) => s.isNotEmpty).join(' · '),
              ),
            ),
            if (_error != null) ...[
              const SizedBox(height: 12),
              _buildStatusBanner(_error!),
            ],
            if (_loading && _data.isEmpty) ...[
              const SizedBox(height: 14),
              const LinearProgressIndicator(
                minHeight: 3,
                color: Color(0xFF146EF5),
                backgroundColor: Color(0xFFE5E7EB),
              ),
            ],
            const SizedBox(height: 16),
            PillarTabBar(
              activeId: _activePillar,
              onChanged: (id) => setState(() => _activePillar = id),
              tabs: const [
                PillarTabItem(id: 'overview', label: 'Overview', desktopIcon: DesktopIconName.squares2x2),
                PillarTabItem(
                  id: 'campus-os',
                  label: 'CampusPRO',
                  desktopIcon: DesktopIconName.homeModern,
                  badge: 'Ops',
                ),
              ],
            ),
            const SizedBox(height: 20),
            MotionTabSwitcher(
              switchKey: _activePillar,
              child: _activePillar == 'overview'
                  ? _buildOverviewPillar(metrics, schedule, modular, notices)
                  : _buildCampusProPillar(campusOps),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildHeader({required String subtitle, required String classBadge}) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Wrap(
          spacing: 8,
          runSpacing: 6,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            const Text(
              'Student Pulse',
              style: TextStyle(
                fontSize: 26,
                fontWeight: FontWeight.w800,
                color: AppColors.textPrimary,
                letterSpacing: -0.5,
              ),
            ),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
              decoration: BoxDecoration(
                color: const Color(0xFFEFF6FF),
                borderRadius: BorderRadius.circular(999),
                border: Border.all(color: const Color(0xFFBFDBFE)),
              ),
              child: const Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(Icons.auto_awesome, size: 12, color: Color(0xFF146EF5)),
                  SizedBox(width: 4),
                  Text(
                    'ACADEMIC HUB',
                    style: TextStyle(
                      fontSize: 10,
                      fontWeight: FontWeight.w800,
                      color: Color(0xFF146EF5),
                      letterSpacing: 0.5,
                    ),
                  ),
                ],
              ),
            ),
            if (classBadge.isNotEmpty)
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: const Color(0xFFF3F4F6),
                  borderRadius: BorderRadius.circular(999),
                ),
                child: Text(
                  classBadge,
                  style: const TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w600,
                    color: AppColors.textSecondary,
                  ),
                ),
              ),
          ],
        ),
        const SizedBox(height: 6),
        Text(
          subtitle,
          style: const TextStyle(
            fontSize: 13,
            color: AppColors.textSecondary,
            height: 1.35,
          ),
        ),
        const SizedBox(height: 14),
        Wrap(
          spacing: 10,
          runSpacing: 8,
          children: [
            ElevatedButton.icon(
              onPressed: () => widget.onSelectTab(1),
              icon: const Icon(Icons.play_arrow_rounded, size: 16),
              label: const Text('Join Next Class'),
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF146EF5),
                foregroundColor: Colors.white,
                elevation: 0,
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                shape: const StadiumBorder(),
                textStyle: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
              ),
            ),
            OutlinedButton.icon(
              onPressed: () {
                if (widget.activeTabIndex != 0) widget.onSelectTab(0);
                setState(() => _activePillar = 'campus-os');
              },
              icon: const DesktopIcon(DesktopIconName.homeModern, size: 16, color: Color(0xFF146EF5)),
              label: const Text('CampusPRO Desk'),
              style: OutlinedButton.styleFrom(
                foregroundColor: AppColors.textPrimary,
                backgroundColor: Colors.white,
                side: const BorderSide(color: AppColors.borderLight),
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                shape: const StadiumBorder(),
                textStyle: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
              ),
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildOverviewPillar(
    Map<String, dynamic> metrics,
    List<Map<String, dynamic>> schedule,
    Map<String, dynamic> modular,
    List<Map<String, dynamic>> notices,
  ) {
    final hasData = _data.isNotEmpty;
    final avgScore = hasData ? '${asDouble(metrics['average_score']).toStringAsFixed(1)}%' : '--';
    final avgGpa = hasData ? 'GPA ${asDouble(metrics['average_gpa']).toStringAsFixed(2)}' : 'Syncing';
    final gpaGrowth = (metrics['gpa_growth'] ?? '').toString();
    final attRate = hasData ? '${asDouble(metrics['attendance_rate']).toStringAsFixed(1)}%' : '--';
    final streak = hasData ? '${asInt(metrics['punctual_streak'])}-Day Streak' : 'Awaiting log';
    final hwPct = hasData ? '${asDouble(metrics['homework_completion']).toStringAsFixed(0)}%' : '--';
    final pendingTasks = hasData ? '${asInt(metrics['pending_tasks'])} Pending' : 'Tasks';
    final focusHours = hasData ? '${asDouble(metrics['study_hours_week']).toStringAsFixed(1)}h' : '--';
    final rankLabel = (metrics['percentile_rank'] ?? 'Weekly focus').toString();

    final filteredSchedule = schedule
        .where((item) => _matchesQuery('${item['subject']} ${item['room']} ${item['teacher_name']}'))
        .toList();
    final filteredNotices = notices
        .where((n) => _matchesQuery('${n['title']} ${n['category']}'))
        .toList();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        PulseMetricGrid(
          items: [
            PulseMetricItem(
              title: 'Academic Average',
              value: avgScore,
              badge: avgGpa,
              subtitle: gpaGrowth.isNotEmpty ? '$gpaGrowth vs Last Term' : 'Term standing',
              icon: Icons.north_east_rounded,
              isPrimaryGradient: true,
              onTap: () => Navigator.push(
                context,
                MaterialPageRoute(builder: (_) => const MyResultsPage()),
              ),
            ),
            PulseMetricItem(
              title: 'Attendance',
              value: attRate,
              badge: streak,
              subtitle: 'On-time arrivals',
              icon: Icons.fingerprint_rounded,
              accentColor: AppColors.success,
              onTap: () => Navigator.push(
                context,
                MaterialPageRoute(builder: (_) => const CampusServicesPage()),
              ),
            ),
            PulseMetricItem(
              title: 'Coursework',
              value: hwPct,
              badge: pendingTasks,
              subtitle: 'Due this week',
              icon: Icons.menu_book_outlined,
              accentColor: const Color(0xFF146EF5),
              onTap: () => Navigator.push(
                context,
                MaterialPageRoute(builder: (_) => const AssignmentsPage()),
              ),
            ),
            PulseMetricItem(
              title: 'Focus Hours',
              value: focusHours,
              subtitle: rankLabel,
              icon: Icons.schedule_rounded,
              accentColor: const Color(0xFF7C3AED),
            ),
          ],
        ),
        const SizedBox(height: 16),
        _buildScheduleCard(filteredSchedule),
        const SizedBox(height: 16),
        SemiCircleGauge(
          title: 'Syllabus Progress',
          percentage: hasData ? asDouble(metrics['homework_completion'], 45) : 0,
          inProgressPercentage: hasData ? (asDouble(metrics['homework_completion'], 45) + 20).clamp(0, 100) : 0,
          centerSubtitle: 'Curriculum Covered',
        ),
        const SizedBox(height: 16),
        _buildModularLaunchpadCard(modular),
        const SizedBox(height: 16),
        _buildNoticesCard(filteredNotices),
        const SizedBox(height: 16),
        const FocusTimerCard(title: 'Focus Timer'),
      ],
    );
  }

  Widget _buildScheduleCard(List<Map<String, dynamic>> schedule) {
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
              const Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      "Today's Schedule",
                      style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: AppColors.textPrimary),
                    ),
                    SizedBox(height: 2),
                    Text(
                      'Live period timetable',
                      style: TextStyle(fontSize: 12, color: AppColors.textSecondary),
                    ),
                  ],
                ),
              ),
              TextButton(
                onPressed: () => Navigator.push(
                  context,
                  MaterialPageRoute(builder: (_) => const TimetablePage()),
                ),
                child: const Text('View All', style: TextStyle(fontWeight: FontWeight.w700)),
              ),
            ],
          ),
          const SizedBox(height: 12),
          if (schedule.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 16),
              child: Text(
                'No classes scheduled for today yet. Pull down to refresh.',
                style: TextStyle(fontSize: 13, color: AppColors.textSecondary),
              ),
            )
          else
            ...schedule.take(4).toList().asMap().entries.map((entry) {
              final idx = entry.key;
              final item = entry.value;
              final status = (item['status'] ?? 'UPCOMING').toString().toUpperCase();
              final isLive = status == 'ACTIVE';
              return Padding(
                padding: EdgeInsets.only(bottom: idx == schedule.take(4).length - 1 ? 0 : 12),
                child: Row(
                  children: [
                    Container(
                      width: 40,
                      height: 40,
                      decoration: BoxDecoration(
                        color: idx.isEven ? const Color(0xFFEFF6FF) : const Color(0xFFF5F3FF),
                        shape: BoxShape.circle,
                      ),
                      child: Icon(
                        Icons.school_outlined,
                        size: 20,
                        color: idx.isEven ? const Color(0xFF146EF5) : const Color(0xFF7C3AED),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            (item['subject'] ?? 'Subject').toString(),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.w700,
                              color: AppColors.textPrimary,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            '${item['time'] ?? ''} · ${item['room'] ?? ''}',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 8),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                      decoration: BoxDecoration(
                        color: isLive ? const Color(0xFFECFDF5) : const Color(0xFFF3F4F6),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Text(
                        isLive ? 'Live Now' : 'Period ${item['period_index'] ?? idx + 1}',
                        style: TextStyle(
                          fontSize: 10,
                          fontWeight: FontWeight.w700,
                          color: isLive ? AppColors.success : AppColors.textSecondary,
                        ),
                      ),
                    ),
                  ],
                ),
              );
            }),
        ],
      ),
    );
  }

  Widget _buildModularLaunchpadCard(Map<String, dynamic> modular) {
    final classroom = asMap(modular['classroompro']);
    final tutors = asMap(modular['tutorspro']);
    final puzzle = asMap(modular['puzzlepro']);
    final results = asMap(modular['resultspro']);

    final cards = <_LaunchpadItem>[
      if (SessionContext.instance.hasModule('CLASSROOMPRO'))
        _LaunchpadItem(
          eyebrow: 'CLASSROOMPRO',
          title: 'Learning Stream',
          subtitle: '${asInt(classroom['active_notes'], 0)} notes · ${asInt(classroom['flashcard_decks'], 0)} decks',
          accent: const Color(0xFF146EF5),
          onTap: () => widget.onSelectTab(1),
        ),
      if (SessionContext.instance.hasModule('TUTORSPRO'))
        _LaunchpadItem(
          eyebrow: 'TUTORSPRO',
          title: '1-on-1 Mentorship',
          subtitle: '${asInt(tutors['vetted_tutors'], 0)} vetted tutors',
          accent: AppColors.success,
          onTap: () => widget.onSelectTab(2),
        ),
      _LaunchpadItem(
        eyebrow: 'PUZZLEPRO',
        title: 'Future Skills & Code',
        subtitle: '${asInt(puzzle['badges_earned'], 0)} badges · ${puzzle['leaderboard_rank'] ?? 'Active'}',
        accent: AppColors.warning,
        onTap: () => widget.onSelectTab(3),
      ),
      if (SessionContext.instance.hasModule('RESULTSPRO'))
        _LaunchpadItem(
          eyebrow: 'RESULTSPRO',
          title: 'Academic Standings',
          subtitle: 'Verified Term Broadsheets',
          accent: const Color(0xFF7C3AED),
          onTap: () => widget.onSelectTab(4),
        ),
      if (SessionContext.instance.hasModule('EXAMSPRO'))
        _LaunchpadItem(
          eyebrow: 'EXAMSPRO',
          title: 'CBT Exam Center',
          subtitle: 'WAEC, JAMB & Mock Tests',
          accent: Colors.deepOrange,
          onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const ExamCenterPage())),
        ),
    ].where((c) => _matchesQuery('${c.eyebrow} ${c.title} ${c.subtitle}')).toList();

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
              const Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Modular Suite Launchpad',
                      style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700, color: AppColors.textPrimary),
                    ),
                    SizedBox(height: 2),
                    Text(
                      'Quick access to your core learning modules',
                      style: TextStyle(fontSize: 12, color: AppColors.textSecondary),
                    ),
                  ],
                ),
              ),
              TextButton(
                onPressed: () => widget.onSelectTab(1),
                child: const Text('Explore →', style: TextStyle(fontWeight: FontWeight.w700)),
              ),
            ],
          ),
          const SizedBox(height: 12),
          GridView.builder(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            itemCount: cards.length,
            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
              crossAxisCount: 2,
              crossAxisSpacing: 10,
              mainAxisSpacing: 10,
              childAspectRatio: 1.45,
            ),
            itemBuilder: (context, index) {
              final item = cards[index];
              return InkWell(
                onTap: item.onTap,
                borderRadius: BorderRadius.circular(18),
                child: Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: const Color(0xFFF9FAFB),
                    borderRadius: BorderRadius.circular(18),
                    border: Border.all(color: AppColors.borderLight),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Flexible(
                            child: Text(
                              item.eyebrow,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                fontSize: 10,
                                fontWeight: FontWeight.w800,
                                color: item.accent,
                              ),
                            ),
                          ),
                          Icon(Icons.open_in_new_rounded, size: 14, color: AppColors.textSecondary),
                        ],
                      ),
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            item.title,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              fontSize: 13,
                              fontWeight: FontWeight.w700,
                              color: AppColors.textPrimary,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            item.subtitle,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(fontSize: 11, color: AppColors.textSecondary),
                          ),
                        ],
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

  Widget _buildNoticesCard(List<Map<String, dynamic>> notices) {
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
              const Text(
                'Recent Reports & Notices',
                style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700, color: AppColors.textPrimary),
              ),
              TextButton(
                onPressed: () => Navigator.push(
                  context,
                  MaterialPageRoute(builder: (_) => const NotificationsPage()),
                ),
                child: const Text('All Alerts', style: TextStyle(fontWeight: FontWeight.w700)),
              ),
            ],
          ),
          const SizedBox(height: 8),
          if (notices.isEmpty)
            const Text(
              'No recent campus notices.',
              style: TextStyle(fontSize: 13, color: AppColors.textSecondary),
            )
          else
            ...notices.take(3).map(
              (notice) => Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Container(
                      width: 34,
                      height: 34,
                      decoration: const BoxDecoration(
                        color: Color(0xFFEFF6FF),
                        shape: BoxShape.circle,
                      ),
                      child: const Icon(Icons.check_circle_outline, size: 18, color: Color(0xFF146EF5)),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            (notice['title'] ?? 'Campus Bulletin').toString(),
                            style: const TextStyle(
                              fontSize: 13,
                              fontWeight: FontWeight.w700,
                              color: AppColors.textPrimary,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            '${notice['category'] ?? 'GENERAL'} · ${notice['date'] ?? ''}',
                            style: const TextStyle(fontSize: 11, color: AppColors.textSecondary),
                          ),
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

  Widget _buildModularSuiteByIndex(
    int tabIndex,
    Map<String, dynamic> metrics,
    Map<String, dynamic> modular,
  ) {
    final results = asMap(modular['resultspro']);

    if (tabIndex == 1) {
      return SpecialistHubShell(
        badge: 'ClassroomPRO',
        title: 'ClassroomPRO Hub',
        subtitle: 'NERDC digital learning stream, offline Study Packs, quizzes, flashcards & CBT.',
        desktopIcon: DesktopIconName.academicCap,
        accentColor: const Color(0xFF146EF5),
        tabs: [
          const SpecialistSubtab(
            id: 'subjects',
            label: 'Subjects & Notes',
            icon: Icons.menu_book_outlined,
            child: MyLearningPage(isTab: true, embedded: true),
          ),
          const SpecialistSubtab(
            id: 'packs',
            label: 'Study Packs',
            icon: Icons.download_for_offline_outlined,
            child: OfflinePacksPage(embedded: true),
          ),
          const SpecialistSubtab(
            id: 'quizzes',
            label: 'Quizzes',
            icon: Icons.quiz_outlined,
            child: QuizzesPage(embedded: true),
          ),
          const SpecialistSubtab(
            id: 'flashcards',
            label: 'Flashcards',
            icon: Icons.style_outlined,
            child: FlashcardsPage(embedded: true),
          ),
          const SpecialistSubtab(
            id: 'mastery',
            label: 'Mastery',
            icon: Icons.insights_outlined,
            child: TopicMasteryPage(embedded: true),
          ),
          if (SessionContext.instance.hasModule('EXAMSPRO'))
            const SpecialistSubtab(
              id: 'exams',
              label: 'CBT Exams',
              icon: Icons.assignment_turned_in_outlined,
              child: ExamCenterPage(embedded: true, showShellHeader: false),
            ),
        ],
      );
    }

    if (tabIndex == 2) {
      return const SpecialistHubShell(
        badge: 'TutorsPRO',
        title: 'TutorsPRO Hub',
        subtitle: 'Find vetted 1-on-1 mentors and manage your scheduled tutoring sessions.',
        desktopIcon: DesktopIconName.userGroup,
        accentColor: AppColors.success,
        tabs: [
          SpecialistSubtab(
            id: 'marketplace',
            label: 'Find a Tutor',
            icon: Icons.search_rounded,
            child: TutorMarketplacePage(isTab: true, embedded: true),
          ),
          SpecialistSubtab(
            id: 'sessions',
            label: 'My Sessions',
            icon: Icons.video_call_outlined,
            child: TutorSessionsPage(isTab: true, embedded: true),
          ),
        ],
      );
    }

    if (tabIndex == 3) {
      return PuzzleProHubView(
        mode: 'student',
        summaryData: asMap(modular['puzzlepro']),
      );
    }

    if (tabIndex == 5) {
      return const ExamCenterPage(embedded: true);
    }

    final gpa = asDouble(metrics['average_gpa']).toStringAsFixed(2);
    final best = (results['best_subject'] ?? 'Published term broadsheets').toString();
    return SpecialistHubShell(
      badge: 'ResultsPRO',
      title: 'ResultsPRO Hub',
      subtitle: 'GPA $gpa · $best',
      desktopIcon: DesktopIconName.chartPie,
      accentColor: const Color(0xFF7C3AED),
      tabs: const [
        SpecialistSubtab(
          id: 'report-card',
          label: 'Report Card',
          icon: Icons.auto_graph_rounded,
          child: MyResultsPage(embedded: true),
        ),
        SpecialistSubtab(
          id: 'checker',
          label: 'PIN Checker',
          icon: Icons.pin_outlined,
          child: ScratchCardPage(embedded: true),
        ),
      ],
    );
  }

  Widget _buildCampusProPillar(Map<String, dynamic> campusOps) {
    final att = asMap(campusOps['attendance_today']);
    final transport = asMap(campusOps['transport']);
    final library = asMap(campusOps['library']);
    final cafeteria = asMap(campusOps['cafeteria']);
    final clinic = asMap(campusOps['clinic']);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _buildOpsCard(
          icon: Icons.fingerprint_rounded,
          title: "Today's Biometric Log",
          lines: [
            'Clock-in: ${att['time_in'] ?? 'Not recorded'}',
            'Terminal: ${att['terminal_name'] ?? 'Main Gate'}',
            'Status: ${att['status'] ?? 'PENDING'}',
          ],
        ),
        const SizedBox(height: 12),
        _buildOpsCard(
          icon: Icons.directions_bus_outlined,
          title: 'Transport Fleet',
          lines: [
            'Route: ${transport['route_name'] ?? 'Unassigned'}',
            'Pickup Stop: ${transport['pickup_stop'] ?? '-'}',
            'Morning Departure: ${transport['morning_time'] ?? '-'}',
          ],
        ),
        const SizedBox(height: 12),
        _buildOpsCard(
          icon: Icons.local_library_outlined,
          title: 'Library Books on Loan',
          lines: [
            'Issued: ${asInt(library['borrowed_count'], 0)} Books',
            'Next Due Date: ${library['next_due_date'] ?? 'None'}',
          ],
        ),
        const SizedBox(height: 12),
        _buildOpsCard(
          icon: Icons.storefront_outlined,
          title: 'Tuck Shop & Health Bay',
          lines: [
            'Wallet Balance: ${formatNaira(asDouble(cafeteria['balance']))}',
            'Blood Group: ${clinic['blood_group'] ?? '-'} · Genotype: ${clinic['genotype'] ?? '-'}',
          ],
        ),
        const SizedBox(height: 16),
        SizedBox(
          width: double.infinity,
          child: ElevatedButton.icon(
            onPressed: () => Navigator.push(
              context,
              MaterialPageRoute(builder: (_) => const CampusServicesPage()),
            ),
            icon: const Icon(Icons.apartment_outlined, size: 18),
            label: const Text('Open Full CampusPRO Workspace'),
            style: ElevatedButton.styleFrom(
              backgroundColor: const Color(0xFF146EF5),
              foregroundColor: Colors.white,
              elevation: 0,
              padding: const EdgeInsets.symmetric(vertical: 14),
              shape: const StadiumBorder(),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildOpsCard({
    required IconData icon,
    required String title,
    required List<String> lines,
  }) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: AppColors.borderLight),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(icon, size: 18, color: const Color(0xFF146EF5)),
              const SizedBox(width: 8),
              Text(title, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: AppColors.textPrimary)),
            ],
          ),
          const SizedBox(height: 8),
          ...lines.map(
            (line) => Padding(
              padding: const EdgeInsets.only(bottom: 3),
              child: Text(line, style: const TextStyle(fontSize: 13, color: AppColors.textSecondary)),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildStatusBanner(String message) {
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
          Expanded(
            child: Text(message, style: const TextStyle(fontSize: 12, color: Color(0xFF92400E))),
          ),
          TextButton(
            onPressed: _loadDashboard,
            child: const Text('Retry', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
          ),
        ],
      ),
    );
  }
}

class _LaunchpadItem {
  final String eyebrow;
  final String title;
  final String subtitle;
  final Color accent;
  final VoidCallback onTap;

  const _LaunchpadItem({
    required this.eyebrow,
    required this.title,
    required this.subtitle,
    required this.accent,
    required this.onTap,
  });
}
