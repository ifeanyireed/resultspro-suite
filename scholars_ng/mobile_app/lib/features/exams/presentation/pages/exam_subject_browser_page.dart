import 'package:flutter/material.dart';
import '../../../../core/offline/exams_offline_sync_engine.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/math_text.dart';
import '../../../../core/widgets/modern_page_chrome.dart';
import 'exams_cbt_runner_page.dart';

/// Displays all subjects for an exam (`GET /api/exams/:examId/subjects`).
class ExamSubjectBrowserPage extends StatefulWidget {
  final String examId;
  final String examName;
  final List<Map<String, dynamic>>? initialSubjects;

  const ExamSubjectBrowserPage({
    super.key,
    required this.examId,
    required this.examName,
    this.initialSubjects,
  });

  @override
  State<ExamSubjectBrowserPage> createState() => _ExamSubjectBrowserPageState();
}

class _ExamSubjectBrowserPageState extends State<ExamSubjectBrowserPage> {
  bool _loading = true;
  String _search = '';
  List<Map<String, dynamic>> _subjects = const [];

  @override
  void initState() {
    super.initState();
    if (widget.initialSubjects != null) {
      _subjects = widget.initialSubjects!
          .map((e) => Map<String, dynamic>.from(e))
          .toList();
      _loading = false;
    } else {
      _loadSubjects();
    }
  }

  Future<void> _loadSubjects() async {
    if (!mounted) return;
    setState(() => _loading = true);
    try {
      final resp =
          await SuiteServices.instance.exams.getExamSubjects(widget.examId);
      final raw = resp['subjects'] ?? resp['data'];
      if (raw is List && mounted) {
        setState(() {
          _subjects = raw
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

  Future<void> _openExamSyllabus() async {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
      ),
      builder: (ctx) => FutureBuilder<Map<String, dynamic>>(
        future: SuiteServices.instance.exams
            .getExamSyllabus(widget.examId)
            .catchError((_) => <String, dynamic>{}),
        builder: (ctx, snap) {
          final data = snap.data ?? const {};
          final exam = data['exam'] is Map ? data['exam'] as Map : const {};
          final subjects = exam['subjects'] is List
              ? (exam['subjects'] as List).whereType<Map>().toList()
              : const <Map>[];

          return DraggableScrollableSheet(
            expand: false,
            initialChildSize: 0.72,
            maxChildSize: 0.92,
            builder: (_, scrollCtrl) => Padding(
              padding: const EdgeInsets.all(20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '${widget.examName} Official Syllabus',
                    style: const TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w900,
                      color: AppColors.darkBlue,
                    ),
                  ),
                  const SizedBox(height: 12),
                  if (snap.connectionState == ConnectionState.waiting)
                    const Expanded(
                      child: Center(child: CircularProgressIndicator()),
                    )
                  else if (subjects.isEmpty)
                    const Expanded(
                      child: Center(
                        child: Text('No syllabus entries indexed for this exam yet.'),
                      ),
                    )
                  else
                    Expanded(
                      child: ListView.builder(
                        controller: scrollCtrl,
                        itemCount: subjects.length,
                        itemBuilder: (_, idx) {
                          final s = subjects[idx];
                          final sName = (s['name'] ?? 'Subject').toString();
                          final topics = s['topics'] is List
                              ? (s['topics'] as List).whereType<Map>().toList()
                              : const <Map>[];
                          return ExpansionTile(
                            title: Text(
                              sName,
                              style: const TextStyle(fontWeight: FontWeight.w800),
                            ),
                            subtitle: Text('${topics.length} syllabus topics'),
                            children: topics.map((t) {
                              final tName = (t['name'] ?? 'Topic').toString();
                              final content =
                                  (t['syllabusContent'] ?? 'Core curriculum objectives.')
                                      .toString();
                              return ListTile(
                                title: Text(
                                  tName,
                                  style: const TextStyle(
                                      fontWeight: FontWeight.w700, fontSize: 13.5),
                                ),
                                subtitle: Text(
                                  content,
                                  style: const TextStyle(fontSize: 12),
                                ),
                              );
                            }).toList(),
                          );
                        },
                      ),
                    ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final q = _search.trim().toLowerCase();
    final filtered = _subjects.where((s) {
      if (q.isEmpty) return true;
      return (s['name'] ?? '').toString().toLowerCase().contains(q);
    }).toList();

    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: ModernSubpageAppBar(
        title: widget.examName,
        subtitle: 'Select a subject to practice',
        actions: [
          TextButton.icon(
            onPressed: _openExamSyllabus,
            icon: const Icon(
              Icons.menu_book_outlined,
              color: Colors.white,
              size: 18,
            ),
            label: const Text(
              'Syllabus',
              style: TextStyle(
                color: Colors.white,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
        ],
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
            child: TextField(
              onChanged: (v) => setState(() => _search = v),
              decoration: InputDecoration(
                hintText: 'Filter subjects...',
                prefixIcon: const Icon(Icons.search, color: AppColors.skyBlue),
                filled: true,
                fillColor: Colors.white,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(14),
                  borderSide: const BorderSide(color: AppColors.borderLight),
                ),
              ),
            ),
          ),
          if (_loading) const LinearProgressIndicator(),
          Expanded(
            child: RefreshIndicator(
              onRefresh: _loadSubjects,
              child: filtered.isEmpty && !_loading
                  ? ListView(
                      padding: const EdgeInsets.all(24),
                      children: const [
                        Text(
                          'No subjects available for this exam.',
                          textAlign: TextAlign.center,
                        ),
                      ],
                    )
                  : ListView.separated(
                      padding: const EdgeInsets.all(16),
                      itemCount: filtered.length,
                      separatorBuilder: (_, __) => const SizedBox(height: 10),
                      itemBuilder: (context, idx) {
                        final subj = filtered[idx];
                        final name = (subj['name'] ?? 'Subject').toString();
                        final totalQ = (subj['questions'] as num?)?.toInt() ?? 0;
                        final mcq = (subj['mcqCount'] as num?)?.toInt() ?? 0;
                        final theory =
                            (subj['theoryCount'] as num?)?.toInt() ?? 0;
                        final locked = subj['isLocked'] == true;
                        final completed =
                            ((subj['completed'] as num?)?.toInt() ?? 0)
                                .clamp(0, 100);
                        final subjectId =
                            (subj['id'] ?? subj['slug'] ?? '').toString();

                        return Card(
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(18),
                          ),
                          child: ListTile(
                            contentPadding: const EdgeInsets.symmetric(
                                horizontal: 16, vertical: 10),
                            leading: CircleAvatar(
                              backgroundColor:
                                  const Color(0xFF146EF5).withValues(alpha: 0.12),
                              child: Icon(
                                locked
                                    ? Icons.lock_outline_rounded
                                    : Icons.menu_book_rounded,
                                color: const Color(0xFF146EF5),
                              ),
                            ),
                            title: Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    name,
                                    style: const TextStyle(
                                      fontWeight: FontWeight.w800,
                                      color: AppColors.darkBlue,
                                    ),
                                  ),
                                ),
                                Container(
                                  padding: const EdgeInsets.symmetric(
                                      horizontal: 8, vertical: 3),
                                  decoration: BoxDecoration(
                                    color: completed >= 70
                                        ? const Color(0xFFDCFCE7)
                                        : const Color(0xFFEFF6FF),
                                    borderRadius: BorderRadius.circular(999),
                                  ),
                                  child: Text(
                                    '$completed%',
                                    style: TextStyle(
                                      fontSize: 11,
                                      fontWeight: FontWeight.w800,
                                      color: completed >= 70
                                          ? const Color(0xFF16A34A)
                                          : const Color(0xFF146EF5),
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            subtitle: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const SizedBox(height: 2),
                                Text(
                                  '$totalQ Questions • $mcq MCQ • $theory Theory',
                                  style: const TextStyle(fontSize: 12),
                                ),
                                const SizedBox(height: 6),
                                ClipRRect(
                                  borderRadius: BorderRadius.circular(999),
                                  child: LinearProgressIndicator(
                                    value: completed / 100.0,
                                    minHeight: 6,
                                    backgroundColor: const Color(0xFFE2E8F0),
                                    valueColor: AlwaysStoppedAnimation<Color>(
                                      completed >= 70
                                          ? const Color(0xFF16A34A)
                                          : const Color(0xFF146EF5),
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            trailing: const Icon(Icons.chevron_right_rounded),
                            onTap: locked
                                ? () {
                                    ScaffoldMessenger.of(context).showSnackBar(
                                      const SnackBar(
                                        content: Text(
                                            'This subject requires an active exam plan.'),
                                      ),
                                    );
                                  }
                                : () {
                                    Navigator.push(
                                      context,
                                      MaterialPageRoute(
                                        builder: (_) => ExamSubjectDetailPage(
                                          examId: widget.examId,
                                          subjectId: subjectId,
                                          subjectName: name,
                                        ),
                                      ),
                                    );
                                  },
                          ),
                        );
                      },
                    ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Subject detail page with Past Years, Topics & Syllabus/Study Notes tabs + Timed Mock CBT launcher.
class ExamSubjectDetailPage extends StatefulWidget {
  final String examId;
  final String subjectId;
  final String subjectName;
  final List<Map<String, dynamic>>? initialTopics;
  final ExamsOfflineSyncEngine? offlineEngine;

  const ExamSubjectDetailPage({
    super.key,
    required this.examId,
    required this.subjectId,
    required this.subjectName,
    this.initialTopics,
    this.offlineEngine,
  });

  @override
  State<ExamSubjectDetailPage> createState() => _ExamSubjectDetailPageState();
}

class _ExamSubjectDetailPageState extends State<ExamSubjectDetailPage>
    with SingleTickerProviderStateMixin {
  late final TabController _tabController;
  ExamsOfflineSyncEngine get _offline =>
      widget.offlineEngine ?? ExamsOfflineSyncEngine.instance;

  bool _loading = true;
  bool _downloadingPack = false;
  bool _syncingAnswers = false;
  bool _usingOfflinePack = false;
  Map<String, dynamic>? _offlinePack;
  int _pendingSyncCount = 0;
  List<Map<String, dynamic>> _years = const [];
  List<Map<String, dynamic>> _topics = const [];

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 3, vsync: this);
    _loadOfflineStatus();
    if (widget.initialTopics != null) {
      _topics = widget.initialTopics!
          .map((e) => Map<String, dynamic>.from(e))
          .toList();
      _loading = false;
    } else {
      _loadData();
    }
  }

  Future<void> _loadOfflineStatus() async {
    try {
      final pack = await _offline.getSubjectPack(widget.subjectId);
      final pending = await _offline.pendingAnswerCount();
      if (!mounted) return;
      setState(() {
        _offlinePack = pack;
        _pendingSyncCount = pending;
      });
    } catch (_) {}
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  Future<void> _loadData() async {
    if (!mounted) return;
    setState(() {
      _loading = true;
      _usingOfflinePack = false;
    });
    try {
      final results = await Future.wait([
        SuiteServices.instance.exams
            .getSubjectYears(widget.subjectId)
            .catchError((_) => <String, dynamic>{}),
        SuiteServices.instance.exams
            .getSubjectTopics(widget.subjectId)
            .catchError((_) => <String, dynamic>{}),
      ]);
      final rawYears = results[0]['years'] ?? results[0]['data'];
      final rawTopics = results[1]['topics'] ?? results[1]['data'];
      var parsedYears = rawYears is List
          ? rawYears
              .whereType<Map>()
              .map((e) => Map<String, dynamic>.from(e))
              .toList()
          : <Map<String, dynamic>>[];
      var parsedTopics = rawTopics is List
          ? rawTopics
              .whereType<Map>()
              .map((e) => Map<String, dynamic>.from(e))
              .toList()
          : <Map<String, dynamic>>[];

      var usedOffline = false;
      if (parsedTopics.isEmpty) {
        final cachedTopics = await _offline.loadOfflineTopics(widget.subjectId);
        if (cachedTopics.isNotEmpty) {
          parsedTopics = cachedTopics;
          usedOffline = true;
        }
      }
      if (parsedYears.isEmpty) {
        final cachedYears = await _offline.loadOfflineYears(widget.subjectId);
        if (cachedYears.isNotEmpty) {
          parsedYears = cachedYears;
          usedOffline = true;
        }
      }

      if (!mounted) return;
      setState(() {
        _years = parsedYears;
        _topics = parsedTopics;
        _usingOfflinePack = usedOffline;
      });
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _downloadOfflinePack() async {
    if (_downloadingPack) return;
    setState(() => _downloadingPack = true);
    try {
      final pack = await _offline.downloadSubjectPack(
        examId: widget.examId,
        examName: '',
        subjectId: widget.subjectId,
        subjectName: widget.subjectName,
      );
      if (!mounted) return;
      setState(() => _offlinePack = pack);
      final qCount = (pack['questions_count'] as num?)?.toInt() ?? 0;
      final tCount = (pack['topics_count'] as num?)?.toInt() ?? 0;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            'Offline Pack saved: $tCount topics & $qCount questions ready for offline CBT.',
          ),
        ),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Failed to download offline pack: $e')),
      );
    } finally {
      if (mounted) setState(() => _downloadingPack = false);
    }
  }

  Future<void> _confirmRemoveOfflinePack() async {
    final confirm = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Remove Offline Pack?'),
        content: Text(
          'Delete cached offline questions for ${widget.subjectName} from this device?',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Keep'),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: Colors.redAccent),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Remove', style: TextStyle(color: Colors.white)),
          ),
        ],
      ),
    );
    if (confirm != true) return;
    await _offline.removeSubjectPack(widget.subjectId);
    if (!mounted) return;
    setState(() {
      _offlinePack = null;
      _usingOfflinePack = false;
    });
  }

  Future<void> _syncPendingOfflineAnswers() async {
    if (_syncingAnswers) return;
    setState(() => _syncingAnswers = true);
    try {
      final res = await _offline.synchronizePendingAnswers();
      if (!mounted) return;
      setState(() => _pendingSyncCount = res['remaining'] ?? 0);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            'Synced ${res['synced'] ?? 0} offline answers (${res['remaining'] ?? 0} remaining).',
          ),
        ),
      );
    } finally {
      if (mounted) setState(() => _syncingAnswers = false);
    }
  }

  void _launchCbt({int? year, String? topicId, required String label}) {
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => ExamsCbtRunnerPage(
          title: label,
          examId: widget.examId,
          subjectId: topicId == null ? widget.subjectId : null,
          topicId: topicId,
          year: year,
          offlineEngine: _offline,
        ),
      ),
    ).then((_) => _loadOfflineStatus());
  }

  void _openTopicNotesSheet(Map<String, dynamic> topic) {
    final topicId = (topic['id'] ?? '').toString();
    final name = (topic['name'] ?? 'Topic').toString();
    final mastery = (topic['mastery'] as num?)?.toInt() ?? 0;
    final syllabus = (topic['syllabusContent'] ??
            'Review core exam objectives, key definitions, and formula applications for $name.')
        .toString();
    final notes = (topic['aiLessonNotes'] ??
            'Study notes for $name are ready for review alongside past-question drills.')
        .toString();

    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
      ),
      builder: (ctx) => DraggableScrollableSheet(
        expand: false,
        initialChildSize: 0.72,
        maxChildSize: 0.92,
        builder: (_, scrollCtrl) => Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      name,
                      style: const TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.w900,
                        color: AppColors.darkBlue,
                      ),
                    ),
                  ),
                  Chip(label: Text('Mastery $mastery%')),
                ],
              ),
              const SizedBox(height: 12),
              Expanded(
                child: ListView(
                  controller: scrollCtrl,
                  children: [
                    const Text(
                      'Syllabus Objectives',
                      style: TextStyle(
                        fontWeight: FontWeight.w800,
                        fontSize: 14,
                        color: Color(0xFF146EF5),
                      ),
                    ),
                    const SizedBox(height: 6),
                    MathText(
                      syllabus,
                      style: const TextStyle(fontSize: 13.5, height: 1.5),
                    ),
                    const SizedBox(height: 18),
                    const Text(
                      'Study Notes',
                      style: TextStyle(
                        fontWeight: FontWeight.w800,
                        fontSize: 14,
                        color: Color(0xFF146EF5),
                      ),
                    ),
                    const SizedBox(height: 6),
                    MathText(
                      notes,
                      style: const TextStyle(fontSize: 13.5, height: 1.5),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 12),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton.icon(
                  onPressed: () {
                    Navigator.pop(ctx);
                    _launchCbt(topicId: topicId, label: name);
                  },
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFF146EF5),
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(vertical: 14),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(14),
                    ),
                  ),
                  icon: const Icon(Icons.play_arrow_rounded),
                  label: const Text(
                    'Practice This Topic',
                    style: TextStyle(fontWeight: FontWeight.w800),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: ModernSubpageAppBar(
        title: widget.subjectName,
        bottom: TabBar(
          controller: _tabController,
          indicatorColor: Colors.white,
          labelColor: Colors.white,
          unselectedLabelColor: Colors.white70,
          tabs: const [
            Tab(text: 'Past Years'),
            Tab(text: 'Topics'),
            Tab(text: 'Syllabus & Notes'),
          ],
        ),
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 6),
            child: SizedBox(
              width: double.infinity,
              child: ElevatedButton.icon(
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF146EF5),
                  foregroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(vertical: 14),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(14),
                  ),
                ),
                onPressed: () =>
                    _launchCbt(label: '${widget.subjectName} Mock CBT'),
                icon: const Icon(Icons.play_arrow_rounded),
                label: const Text(
                  'Start Subject Practice Quiz',
                  style: TextStyle(fontWeight: FontWeight.w800),
                ),
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
            child: Column(
              children: [
                Row(
                  children: [
                    if (_offlinePack == null)
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed:
                              _downloadingPack ? null : _downloadOfflinePack,
                          icon: _downloadingPack
                              ? const SizedBox(
                                  width: 16,
                                  height: 16,
                                  child: CircularProgressIndicator(strokeWidth: 2),
                                )
                              : const Icon(Icons.download_for_offline_outlined),
                          label: Text(
                            _downloadingPack
                                ? 'Downloading Offline Pack...'
                                : 'Download Offline Pack',
                            style: const TextStyle(fontWeight: FontWeight.w700),
                          ),
                        ),
                      )
                    else ...[
                      Expanded(
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 12, vertical: 10),
                          decoration: BoxDecoration(
                            color: const Color(0xFFECFDF5),
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(color: const Color(0xFF10B981)),
                          ),
                          child: Row(
                            children: [
                              const Icon(
                                Icons.offline_pin_rounded,
                                color: Color(0xFF059669),
                                size: 18,
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Text(
                                  'Offline Ready (${(_offlinePack!['questions_count'] as num?)?.toInt() ?? 0} Qs)${_usingOfflinePack ? ' · Cached' : ''}',
                                  style: const TextStyle(
                                    color: Color(0xFF065F46),
                                    fontWeight: FontWeight.w800,
                                    fontSize: 12.5,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      IconButton(
                        tooltip: 'Refresh Offline Pack',
                        onPressed:
                            _downloadingPack ? null : _downloadOfflinePack,
                        icon: const Icon(Icons.refresh_rounded,
                            color: Color(0xFF146EF5)),
                      ),
                      IconButton(
                        tooltip: 'Remove Offline Pack',
                        onPressed: _confirmRemoveOfflinePack,
                        icon: const Icon(Icons.delete_outline_rounded,
                            color: Colors.redAccent),
                      ),
                    ],
                  ],
                ),
                if (_pendingSyncCount > 0) ...[
                  const SizedBox(height: 6),
                  SizedBox(
                    width: double.infinity,
                    child: OutlinedButton.icon(
                      style: OutlinedButton.styleFrom(
                        foregroundColor: const Color(0xFFB45309),
                        side: const BorderSide(color: Color(0xFFF59E0B)),
                      ),
                      onPressed:
                          _syncingAnswers ? null : _syncPendingOfflineAnswers,
                      icon: const Icon(Icons.sync_rounded, size: 18),
                      label: Text(
                        _syncingAnswers
                            ? 'Syncing Offline Answers...'
                            : 'Sync $_pendingSyncCount Offline Answers',
                        style: const TextStyle(fontWeight: FontWeight.w700),
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
          if (_loading) const LinearProgressIndicator(),
          Expanded(
            child: TabBarView(
              controller: _tabController,
              children: [
                _buildYearsTab(),
                _buildTopicsTab(),
                _buildSyllabusNotesTab(),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildYearsTab() {
    if (_years.isEmpty && !_loading) {
      return const Center(child: Text('No past-year papers indexed yet.'));
    }
    return ListView.separated(
      padding: const EdgeInsets.all(16),
      itemCount: _years.length,
      separatorBuilder: (_, __) => const SizedBox(height: 10),
      itemBuilder: (_, idx) {
        final y = _years[idx];
        final yearNum = (y['year'] as num?)?.toInt();
        final qCount = (y['questions'] as num?)?.toInt() ?? 0;
        final mastery = (y['mastery'] as num?)?.toInt() ?? 0;
        return Card(
          shape:
              RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
          child: ListTile(
            title: Text(
              '${widget.subjectName} ${yearNum ?? ''}',
              style: const TextStyle(fontWeight: FontWeight.w800),
            ),
            subtitle: Text('$qCount questions • Mastery: $mastery%'),
            trailing: const Icon(Icons.play_circle_outline_rounded,
                color: Color(0xFF146EF5)),
            onTap: () => _launchCbt(
              year: yearNum,
              label: '${widget.subjectName} ${yearNum ?? ''}',
            ),
          ),
        );
      },
    );
  }

  Widget _buildTopicsTab() {
    if (_topics.isEmpty && !_loading) {
      return const Center(child: Text('No topics indexed yet.'));
    }
    return ListView.separated(
      padding: const EdgeInsets.all(16),
      itemCount: _topics.length,
      separatorBuilder: (_, __) => const SizedBox(height: 10),
      itemBuilder: (_, idx) {
        final t = _topics[idx];
        final topicId = (t['id'] ?? '').toString();
        final name = (t['name'] ?? 'Topic').toString();
        final qCount = (t['questions'] as num?)?.toInt() ?? 0;
        final difficulty = (t['difficulty'] ?? 'medium').toString();
        final mastery = (t['mastery'] as num?)?.toInt() ?? 0;
        return Card(
          shape:
              RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
          child: ListTile(
            title:
                Text(name, style: const TextStyle(fontWeight: FontWeight.w800)),
            subtitle:
                Text('$qCount questions • $difficulty • Mastery: $mastery%'),
            trailing: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                IconButton(
                  tooltip: 'Syllabus & Study Notes',
                  icon: const Icon(Icons.menu_book_outlined,
                      color: Color(0xFF146EF5)),
                  onPressed: () => _openTopicNotesSheet(t),
                ),
                const Icon(Icons.play_circle_outline_rounded,
                    color: Color(0xFF146EF5)),
              ],
            ),
            onTap: () => _launchCbt(topicId: topicId, label: name),
          ),
        );
      },
    );
  }

  Widget _buildSyllabusNotesTab() {
    if (_topics.isEmpty && !_loading) {
      return const Center(
        child: Text('No syllabus or study notes indexed yet.'),
      );
    }
    return ListView.separated(
      padding: const EdgeInsets.all(16),
      itemCount: _topics.length,
      separatorBuilder: (_, __) => const SizedBox(height: 10),
      itemBuilder: (_, idx) {
        final t = _topics[idx];
        final name = (t['name'] ?? 'Topic').toString();
        final mastery = (t['mastery'] as num?)?.toInt() ?? 0;
        final hasNotes = (t['aiLessonNotes'] ?? '').toString().trim().isNotEmpty;
        return Card(
          shape:
              RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
          child: ListTile(
            leading: CircleAvatar(
              backgroundColor: const Color(0xFF146EF5).withValues(alpha: 0.12),
              child: const Icon(Icons.menu_book_rounded,
                  color: Color(0xFF146EF5)),
            ),
            title: Text(name, style: const TextStyle(fontWeight: FontWeight.w800)),
            subtitle: Text(
              hasNotes
                  ? 'Study Notes & Syllabus available • Mastery: $mastery%'
                  : 'Syllabus Objectives • Mastery: $mastery%',
            ),
            trailing: const Icon(Icons.chevron_right_rounded),
            onTap: () => _openTopicNotesSheet(t),
          ),
        );
      },
    );
  }
}
