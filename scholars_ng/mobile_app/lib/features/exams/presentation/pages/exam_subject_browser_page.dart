import 'package:flutter/material.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/modern_page_chrome.dart';
import 'exams_cbt_runner_page.dart';

/// Displays all subjects for an exam (`GET /api/exams/:examId/subjects`).
class ExamSubjectBrowserPage extends StatefulWidget {
  final String examId;
  final String examName;

  const ExamSubjectBrowserPage({
    super.key,
    required this.examId,
    required this.examName,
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
    _loadSubjects();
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
                        final subjectId =
                            (subj['id'] ?? subj['slug'] ?? '').toString();

                        return Card(
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(18),
                          ),
                          child: ListTile(
                            contentPadding: const EdgeInsets.symmetric(
                                horizontal: 16, vertical: 8),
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
                            title: Text(
                              name,
                              style: const TextStyle(
                                fontWeight: FontWeight.w800,
                                color: AppColors.darkBlue,
                              ),
                            ),
                            subtitle: Text(
                              '$totalQ Questions • $mcq MCQ • $theory Theory',
                              style: const TextStyle(fontSize: 12),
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

/// Subject detail page with Past Years & Topics tabs + Timed Mock CBT launcher.
class ExamSubjectDetailPage extends StatefulWidget {
  final String examId;
  final String subjectId;
  final String subjectName;

  const ExamSubjectDetailPage({
    super.key,
    required this.examId,
    required this.subjectId,
    required this.subjectName,
  });

  @override
  State<ExamSubjectDetailPage> createState() => _ExamSubjectDetailPageState();
}

class _ExamSubjectDetailPageState extends State<ExamSubjectDetailPage>
    with SingleTickerProviderStateMixin {
  late final TabController _tabController;
  bool _loading = true;
  List<Map<String, dynamic>> _years = const [];
  List<Map<String, dynamic>> _topics = const [];

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 2, vsync: this);
    _loadData();
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  Future<void> _loadData() async {
    if (!mounted) return;
    setState(() => _loading = true);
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
      if (!mounted) return;
      setState(() {
        _years = rawYears is List
            ? rawYears
                .whereType<Map>()
                .map((e) => Map<String, dynamic>.from(e))
                .toList()
            : const [];
        _topics = rawTopics is List
            ? rawTopics
                .whereType<Map>()
                .map((e) => Map<String, dynamic>.from(e))
                .toList()
            : const [];
      });
    } finally {
      if (mounted) setState(() => _loading = false);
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
                  'Start Timed Mock CBT (20 Qs)',
                  style: TextStyle(fontWeight: FontWeight.w800),
                ),
              ),
            ),
          ),
          if (_loading) const LinearProgressIndicator(),
          Expanded(
            child: TabBarView(
              controller: _tabController,
              children: [
                _buildYearsTab(),
                _buildTopicsTab(),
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
            trailing: const Icon(Icons.play_circle_outline_rounded,
                color: Color(0xFF146EF5)),
            onTap: () => _launchCbt(topicId: topicId, label: name),
          ),
        );
      },
    );
  }
}
