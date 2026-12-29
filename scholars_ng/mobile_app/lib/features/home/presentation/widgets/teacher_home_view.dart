import 'package:flutter/material.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/desktop_icons.dart';
import '../../../../core/widgets/framer_motion.dart';
import '../../../parent/presentation/pages/parent_messaging_page.dart';
import '../../../teacher/presentation/pages/ai_marksheet_ocr_page.dart';
import '../../../teacher/presentation/pages/assessment_manager_page.dart';
import '../../../teacher/presentation/pages/assignment_manager_page.dart';
import '../../../teacher/presentation/pages/attendance_register_page.dart';
import '../../../teacher/presentation/pages/class_management_page.dart';
import '../../../teacher/presentation/pages/resource_library_page.dart';
import '../../../teacher/presentation/pages/results_manager_page.dart';
import '../../../tutors/presentation/pages/tutor_marketplace_page.dart';
import 'dashboard_helpers.dart';
import 'pillar_tab_bar.dart';
import 'pulse_metric_card.dart';
import 'puzzlepro_hub_view.dart';
import 'specialist_hub_shell.dart';

class TeacherHomeView extends StatefulWidget {
  final ValueChanged<int> onSelectTab;
  final String searchQuery;
  final int activeTabIndex;

  const TeacherHomeView({
    super.key,
    required this.onSelectTab,
    this.searchQuery = '',
    this.activeTabIndex = 0,
  });

  @override
  State<TeacherHomeView> createState() => _TeacherHomeViewState();
}

class _TeacherHomeViewState extends State<TeacherHomeView> {
  String _activePillar = 'overview';
  String _campusSubtab = 'timetable';
  bool _loading = true;
  bool _clockSubmitting = false;
  String? _error;

  List<Map<String, dynamic>> _classes = const [];
  List<Map<String, dynamic>> _timetable = const [];
  List<Map<String, dynamic>> _homework = const [];
  List<Map<String, dynamic>> _attendanceLogs = const [];
  List<Map<String, dynamic>> _messages = const [];
  Map<String, dynamic>? _todayClockRecord;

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

    final campus = SuiteServices.instance.campus;
    final results = await Future.wait([
      campus.getClasses().catchError((_) => <String, dynamic>{}),
      campus.getTimetable().catchError((_) => <String, dynamic>{}),
      campus.getHomework().catchError((_) => <String, dynamic>{}),
      campus.getAttendanceLogs().catchError((_) => <String, dynamic>{}),
      campus.getMessages().catchError((_) => <String, dynamic>{}),
    ]);

    if (!mounted) return;
    final logs = extractMapList(results[3]);
    final todayStr = DateTime.now().toIso8601String().substring(0, 10);
    Map<String, dynamic>? todayLog;
    for (final l in logs) {
      if ((l['log_date'] ?? '').toString() == todayStr) {
        todayLog = l;
        break;
      }
    }

    setState(() {
      _classes = extractMapList(results[0], ['data', 'classes']);
      _timetable = extractMapList(results[1], ['data', 'slots']);
      _homework = extractMapList(results[2], ['data', 'homework']);
      _attendanceLogs = logs;
      _messages = extractMapList(results[4], ['data', 'messages']);
      _todayClockRecord = todayLog;
      _loading = false;
    });
  }

  Future<void> _handleClockEvent() async {
    if (_clockSubmitting) return;
    setState(() => _clockSubmitting = true);
    final teacherName = SessionContext.instance.fullName.isNotEmpty
        ? SessionContext.instance.fullName
        : 'Staff Member';
    final isClockedIn = (_todayClockRecord?['time_in'] ?? '').toString().isNotEmpty;
    try {
      await SuiteServices.instance.campus.submitAttendanceClock({
        'person_name': teacherName,
        'identifier': SessionContext.instance.userId.isNotEmpty
            ? SessionContext.instance.userId
            : 'SCH-TCH-001',
        'terminal_name': 'Teacher Mobile Terminal',
        'direction': isClockedIn ? 'OUT' : 'IN',
      });
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Biometric check-in recorded for $teacherName.')),
      );
      await _loadDashboard();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Unable to record biometric clock-in right now.')),
      );
    } finally {
      if (mounted) setState(() => _clockSubmitting = false);
    }
  }

  void _showNewAssignmentSheet() {
    final titleController = TextEditingController();
    final subjectController = TextEditingController(text: 'Mathematics');
    final classController = TextEditingController(text: 'SS 2 Science');
    final instructionsController = TextEditingController();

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
            const Text('New Assignment', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
            const SizedBox(height: 12),
            TextField(
              controller: titleController,
              decoration: const InputDecoration(labelText: 'Assignment Title', border: OutlineInputBorder()),
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: subjectController,
                    decoration: const InputDecoration(labelText: 'Subject', border: OutlineInputBorder()),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: TextField(
                    controller: classController,
                    decoration: const InputDecoration(labelText: 'Class', border: OutlineInputBorder()),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            TextField(
              controller: instructionsController,
              maxLines: 2,
              decoration: const InputDecoration(labelText: 'Instructions', border: OutlineInputBorder()),
            ),
            const SizedBox(height: 14),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: () async {
                  if (titleController.text.trim().isEmpty) return;
                  Navigator.pop(ctx);
                  try {
                    await SuiteServices.instance.campus.createHomework({
                      'title': titleController.text.trim(),
                      'subject_name': subjectController.text.trim(),
                      'class_name': classController.text.trim(),
                      'teacher_name': SessionContext.instance.fullName.isNotEmpty
                          ? SessionContext.instance.fullName
                          : 'Class Faculty',
                      'due_date': DateTime.now().add(const Duration(days: 3)).toIso8601String().substring(0, 10),
                      'max_score': 20,
                      'instructions': instructionsController.text.trim(),
                    });
                    if (!mounted) return;
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(content: Text('Assignment published to learners.')),
                    );
                    _loadDashboard();
                  } catch (_) {
                    if (!mounted) return;
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(content: Text('Failed to publish assignment.')),
                    );
                  }
                },
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF146EF5),
                  foregroundColor: Colors.white,
                  shape: const StadiumBorder(),
                ),
                child: const Text('Publish Assignment'),
              ),
            ),
          ],
        ),
      ),
    );
  }

  bool _matchesQuery(String text) {
    final q = widget.searchQuery.trim().toLowerCase();
    if (q.isEmpty) return true;
    return text.toLowerCase().contains(q);
  }

  @override
  Widget build(BuildContext context) {
    if (widget.activeTabIndex != 0) {
      return _buildModularSuiteByIndex(widget.activeTabIndex);
    }

    final teacherName = SessionContext.instance.fullName.isNotEmpty
        ? SessionContext.instance.fullName
        : 'Educator';
    final tenantName = SessionContext.instance.tenantSlug.isNotEmpty
        ? SessionContext.instance.tenantSlug
        : 'Academic Institution';

    int totalArms = 0;
    int totalLearners = 0;
    for (final c in _classes) {
      final arms = extractMapList(c['class_arms']);
      totalArms += arms.isNotEmpty ? arms.length : 1;
      for (final a in arms) {
        totalLearners += asInt(a['enrolled_count'], 0);
      }
    }

    int pendingGrading = 0;
    for (final hw in _homework) {
      pendingGrading += asInt(hw['submissions_count'], 0);
    }

    final clockIn = (_todayClockRecord?['time_in'] ?? '').toString();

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
              child: _buildHeader(teacherName: teacherName, tenantName: tenantName, clockIn: clockIn),
            ),
            if (_error != null) ...[
              const SizedBox(height: 12),
              Text(_error!, style: const TextStyle(color: AppColors.warning, fontSize: 12)),
            ],
            if (_loading && _classes.isEmpty && _timetable.isEmpty) ...[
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
              onChanged: (id) => setState(() => _activePillar = id),
              tabs: const [
                PillarTabItem(id: 'overview', label: 'Overview', desktopIcon: DesktopIconName.squares2x2),
                PillarTabItem(id: 'campuspro', label: 'CampusPRO', desktopIcon: DesktopIconName.homeModern),
              ],
            ),
            const SizedBox(height: 20),
            MotionTabSwitcher(
              switchKey: _activePillar,
              child: _activePillar == 'overview'
                  ? _buildOverview(
                      totalArms: totalArms,
                      totalLearners: totalLearners,
                      pendingGrading: pendingGrading,
                      clockIn: clockIn,
                    )
                  : _buildCampusProPillar(),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildHeader({
    required String teacherName,
    required String tenantName,
    required String clockIn,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Wrap(
          spacing: 8,
          runSpacing: 6,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            const Text(
              'Faculty Academic Command',
              style: TextStyle(fontSize: 23, fontWeight: FontWeight.w800, color: AppColors.textPrimary),
            ),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
              decoration: BoxDecoration(
                color: const Color(0xFFEFF6FF),
                borderRadius: BorderRadius.circular(999),
                border: Border.all(color: const Color(0xFFBFDBFE)),
              ),
              child: Text(
                tenantName,
                style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: Color(0xFF146EF5)),
              ),
            ),
          ],
        ),
        const SizedBox(height: 6),
        Text(
          'Welcome back, $teacherName. Overview, modular suites, and CampusPRO operations.',
          style: const TextStyle(fontSize: 13, color: AppColors.textSecondary),
        ),
        const SizedBox(height: 14),
        Wrap(
          spacing: 10,
          runSpacing: 8,
          children: [
            OutlinedButton.icon(
              onPressed: _clockSubmitting ? null : _handleClockEvent,
              icon: const Icon(Icons.fingerprint_rounded, size: 16),
              label: Text(clockIn.isNotEmpty ? 'Clocked In ($clockIn)' : 'Biometric Clock-In'),
              style: OutlinedButton.styleFrom(
                foregroundColor: clockIn.isNotEmpty ? AppColors.success : AppColors.textPrimary,
                backgroundColor: clockIn.isNotEmpty ? const Color(0xFFECFDF5) : Colors.white,
                side: BorderSide(color: clockIn.isNotEmpty ? const Color(0xFF86EFAC) : AppColors.borderLight),
                shape: const StadiumBorder(),
                textStyle: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
              ),
            ),
            ElevatedButton.icon(
              onPressed: _showNewAssignmentSheet,
              icon: const Icon(Icons.add_rounded, size: 16),
              label: const Text('New Assignment'),
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF146EF5),
                foregroundColor: Colors.white,
                elevation: 0,
                shape: const StadiumBorder(),
                textStyle: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
              ),
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildOverview({
    required int totalArms,
    required int totalLearners,
    required int pendingGrading,
    required String clockIn,
  }) {
    final filteredSlots = _timetable
        .where((s) => _matchesQuery('${s['subject_name']} ${s['class_name']} ${s['room_name']}'))
        .toList();
    final filteredHw = _homework
        .where((h) => _matchesQuery('${h['title']} ${h['subject_name']} ${h['class_name']}'))
        .toList();
    final filteredMsgs = _messages
        .where((m) => _matchesQuery('${m['subject']} ${m['body']} ${m['sender_name']}'))
        .toList();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        PulseMetricGrid(
          items: [
            PulseMetricItem(
              title: 'Assigned Classes',
              value: '$totalArms',
              subtitle: 'Active classroom arms',
              icon: Icons.school_outlined,
              isPrimaryGradient: true,
              onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const ClassManagementPage())),
            ),
            PulseMetricItem(
              title: 'Learners Taught',
              value: '$totalLearners',
              subtitle: 'Total enrolled pupils',
              icon: Icons.people_outline,
              accentColor: AppColors.success,
              onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const ClassManagementPage())),
            ),
            PulseMetricItem(
              title: 'Pending Submissions',
              value: '$pendingGrading',
              subtitle: 'CA & Homework to review',
              icon: Icons.assignment_turned_in_outlined,
              accentColor: AppColors.warning,
              onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const AssignmentManagerPage())),
            ),
            PulseMetricItem(
              title: 'Attendance Today',
              value: clockIn.isNotEmpty ? clockIn : 'Pending',
              subtitle: 'Late Cutoff: 07:45 AM',
              icon: Icons.fingerprint_rounded,
              accentColor: const Color(0xFF4F46E5),
              onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const AttendanceRegisterPage())),
            ),
          ],
        ),
        const SizedBox(height: 16),
        _buildScheduleSection(filteredSlots),
        const SizedBox(height: 16),
        _buildHomeworkSection(filteredHw),
        const SizedBox(height: 16),
        _buildCircularsSection(filteredMsgs),
      ],
    );
  }

  Widget _buildScheduleSection(List<Map<String, dynamic>> slots) {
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
              const Text("Today's Class Schedule", style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
              TextButton(
                onPressed: () => setState(() {
                  _activePillar = 'campuspro';
                  _campusSubtab = 'timetable';
                }),
                child: const Text('Full Timetable →', style: TextStyle(fontWeight: FontWeight.w700)),
              ),
            ],
          ),
          const SizedBox(height: 10),
          if (slots.isEmpty)
            const Text('No scheduled periods found yet.', style: TextStyle(fontSize: 13, color: AppColors.textSecondary))
          else
            ...slots.take(4).map(
              (s) => Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: Row(
                  children: [
                    Container(
                      width: 38,
                      height: 38,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(color: const Color(0xFFEFF6FF), borderRadius: BorderRadius.circular(10)),
                      child: Text('P${s['period_index'] ?? 1}', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: Color(0xFF146EF5))),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text((s['subject_name'] ?? s['subject'] ?? 'Subject').toString(), style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                          Text('${s['class_name'] ?? ''} · ${s['room_name'] ?? ''}', style: const TextStyle(fontSize: 11, color: AppColors.textSecondary)),
                        ],
                      ),
                    ),
                    Text('${s['start_time'] ?? ''} - ${s['end_time'] ?? ''}', style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700)),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildHomeworkSection(List<Map<String, dynamic>> hwList) {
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
                child: Text('Active Homework & CA', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
              ),
              TextButton(
                onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const AssignmentManagerPage())),
                child: const Text('Manage →', style: TextStyle(fontWeight: FontWeight.w700)),
              ),
            ],
          ),
          const SizedBox(height: 10),
          if (hwList.isEmpty)
            const Text('No active homework assignments.', style: TextStyle(fontSize: 13, color: AppColors.textSecondary))
          else
            ...hwList.take(4).map((hw) {
              final submitted = asInt(hw['submissions_count'], 0);
              final total = asInt(hw['total_students'], 28);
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
                          Text((hw['title'] ?? '').toString(), style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                          Text('${hw['subject_name'] ?? ''} · ${hw['class_name'] ?? ''} · Due ${hw['due_date'] ?? ''}', style: const TextStyle(fontSize: 11, color: AppColors.textSecondary)),
                        ],
                      ),
                    ),
                    Text('$submitted/$total', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: Color(0xFF146EF5))),
                  ],
                ),
              );
            }),
        ],
      ),
    );
  }

  Widget _buildCircularsSection(List<Map<String, dynamic>> msgs) {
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
          const Text('Institutional Circulars', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
          const SizedBox(height: 10),
          if (msgs.isEmpty)
            const Text('No active circulars.', style: TextStyle(fontSize: 13, color: AppColors.textSecondary))
          else
            ...msgs.take(3).map(
              (m) => Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text((m['subject'] ?? 'Bulletin').toString(), style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                    Text((m['body'] ?? '').toString(), maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 12, color: AppColors.textSecondary)),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildModularSuiteByIndex(int tabIndex) {
    if (tabIndex == 1) {
      return const SpecialistHubShell(
        badge: 'ClassroomPRO',
        title: 'ClassroomPRO Hub',
        subtitle: 'Assigned classes, NERDC lesson authoring, and resource library.',
        desktopIcon: DesktopIconName.academicCap,
        accentColor: Color(0xFF146EF5),
        tabs: [
          SpecialistSubtab(
            id: 'classes',
            label: 'Assigned Classes',
            icon: Icons.class_outlined,
            child: ClassManagementPage(embedded: true),
          ),
          SpecialistSubtab(
            id: 'library',
            label: 'Resource Library',
            icon: Icons.library_books_outlined,
            child: ResourceLibraryPage(embedded: true),
          ),
        ],
      );
    }

    if (tabIndex == 2) {
      return const SpecialistHubShell(
        badge: 'TutorsPRO',
        title: 'TutorsPRO Hub',
        subtitle: 'Manage assessments and browse the vetted tutors directory.',
        desktopIcon: DesktopIconName.userGroup,
        accentColor: AppColors.success,
        tabs: [
          SpecialistSubtab(
            id: 'assessments',
            label: 'Assessments',
            icon: Icons.task_alt_rounded,
            child: AssessmentManagerPage(embedded: true),
          ),
          SpecialistSubtab(
            id: 'directory',
            label: 'Tutors Directory',
            icon: Icons.search_rounded,
            child: TutorMarketplacePage(isTab: true, embedded: true),
          ),
        ],
      );
    }

    if (tabIndex == 3) {
      return const PuzzleProHubView(mode: 'teacher');
    }

    return const SpecialistHubShell(
      badge: 'ResultsPRO',
      title: 'ResultsPRO Hub',
      subtitle: 'AI marksheet OCR scanning, score entry, and class broadsheets.',
      desktopIcon: DesktopIconName.chartPie,
      accentColor: Color(0xFF7C3AED),
      tabs: [
        SpecialistSubtab(
          id: 'ocr',
          label: 'Marksheet OCR',
          icon: Icons.document_scanner_outlined,
          child: AiMarksheetOcrPage(embedded: true),
        ),
        SpecialistSubtab(
          id: 'broadsheets',
          label: 'Broadsheets',
          icon: Icons.grade_outlined,
          child: ResultsManagerPage(embedded: true),
        ),
      ],
    );
  }

  Widget _buildCampusProPillar() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SubtabPillBar(
          activeId: _campusSubtab,
          onChanged: (id) => setState(() => _campusSubtab = id),
          tabs: const [
            PillarTabItem(id: 'timetable', label: 'Timetable', icon: Icons.calendar_month_outlined),
            PillarTabItem(id: 'attendance', label: 'Attendance', icon: Icons.how_to_reg_outlined),
            PillarTabItem(id: 'classes', label: 'Classes', icon: Icons.class_outlined),
            PillarTabItem(id: 'homework', label: 'Homework', icon: Icons.assignment_outlined),
            PillarTabItem(id: 'messaging', label: 'Messaging', icon: Icons.message_outlined),
          ],
        ),
        const SizedBox(height: 16),
        if (_campusSubtab == 'timetable')
          _buildScheduleSection(_timetable)
        else if (_campusSubtab == 'attendance')
          _buildActionCard('Attendance Register', '${_attendanceLogs.length} attendance logs synced.', 'Open Attendance Register', const AttendanceRegisterPage())
        else if (_campusSubtab == 'classes')
          _buildActionCard('Class Management', '${_classes.length} classes configured.', 'Open Class Management', const ClassManagementPage())
        else if (_campusSubtab == 'homework')
          _buildActionCard('Homework & Grading', '${_homework.length} active assignments.', 'Open Assignment Manager', const AssignmentManagerPage())
        else
          _buildActionCard('Parent & Staff Messaging', '${_messages.length} recent messages.', 'Open Messaging Center', const ParentMessagingPage()),
      ],
    );
  }

  Widget _buildActionCard(String title, String subtitle, String cta, Widget page, {String? secondaryLabel, Widget? secondaryPage}) {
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
          Text(title, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
          const SizedBox(height: 4),
          Text(subtitle, style: const TextStyle(fontSize: 13, color: AppColors.textSecondary)),
          const SizedBox(height: 14),
          SizedBox(
            width: double.infinity,
            child: ElevatedButton(
              onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => page)),
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF146EF5),
                foregroundColor: Colors.white,
                elevation: 0,
                shape: const StadiumBorder(),
              ),
              child: Text(cta, style: const TextStyle(fontWeight: FontWeight.w700)),
            ),
          ),
          if (secondaryLabel != null && secondaryPage != null) ...[
            const SizedBox(height: 8),
            SizedBox(
              width: double.infinity,
              child: OutlinedButton(
                onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => secondaryPage)),
                style: OutlinedButton.styleFrom(shape: const StadiumBorder()),
                child: Text(secondaryLabel, style: const TextStyle(fontWeight: FontWeight.w700)),
              ),
            ),
          ],
        ],
      ),
    );
  }
}
