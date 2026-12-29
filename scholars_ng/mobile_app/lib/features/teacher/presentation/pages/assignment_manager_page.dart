import 'package:flutter/material.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/framer_motion.dart';
import '../../../home/presentation/widgets/dashboard_helpers.dart';
import 'results_manager_page.dart';

import '../../../../core/widgets/modern_page_chrome.dart';
class AssignmentManagerPage extends StatefulWidget {
  final bool embedded;
  const AssignmentManagerPage({super.key, this.embedded = false});

  @override
  State<AssignmentManagerPage> createState() => _AssignmentManagerPageState();
}

class _AssignmentManagerPageState extends State<AssignmentManagerPage>
    with SingleTickerProviderStateMixin {
  late final TabController _tabController;
  bool _loading = false;
  List<Map<String, dynamic>> _assignments = const [];

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 2, vsync: this);
    if (SessionContext.instance.isAuthenticated) {
      _loadAssignments();
    }
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  Future<void> _loadAssignments() async {
    if (!mounted) return;
    setState(() => _loading = true);
    try {
      final resp = await SuiteServices.instance.campus.getHomework();
      if (!mounted) return;
      setState(() {
        _assignments = extractMapList(resp, ['homework', 'assignments', 'data']);
      });
    } catch (_) {
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _openCreateAssignmentSheet() {
    final titleCtrl = TextEditingController();
    final classCtrl = TextEditingController();
    final dueCtrl = TextEditingController();

    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      builder: (ctx) => Padding(
        padding: EdgeInsets.fromLTRB(
          24,
          20,
          24,
          MediaQuery.of(ctx).viewInsets.bottom + 28,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'New Assignment',
              style: TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.w800,
                color: AppColors.darkBlue,
              ),
            ),
            const SizedBox(height: 14),
            TextField(
              controller: titleCtrl,
              decoration: const InputDecoration(
                labelText: 'Assignment Title',
                border: OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: classCtrl,
              decoration: const InputDecoration(
                labelText: 'Class (e.g. SSS 1A)',
                border: OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: dueCtrl,
              decoration: const InputDecoration(
                labelText: 'Due Date (e.g. Friday 4:00 PM)',
                border: OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 16),
            SizedBox(
              width: double.infinity,
              height: 48,
              child: ElevatedButton(
                onPressed: () async {
                  final title = titleCtrl.text.trim();
                  if (title.isEmpty) return;
                  final className = classCtrl.text.trim().isNotEmpty
                      ? classCtrl.text.trim()
                      : 'Assigned Class';
                  final due = dueCtrl.text.trim().isNotEmpty
                      ? dueCtrl.text.trim()
                      : 'Upcoming';
                  try {
                    await SuiteServices.instance.campus.createHomework({
                      'title': title,
                      'class_name': className,
                      'due_date': due,
                    });
                  } catch (_) {}
                  if (!ctx.mounted) return;
                  Navigator.pop(ctx);
                  setState(() {
                    _assignments = [
                      {
                        'title': title,
                        'class_name': className,
                        'due_date': due,
                        'status': 'active',
                      },
                      ..._assignments,
                    ];
                  });
                },
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF146EF5),
                  foregroundColor: Colors.white,
                  elevation: 0,
                  shape: const StadiumBorder(),
                ),
                child: const Text('Assign Homework'),
              ),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final tabBar = Container(
      margin: const EdgeInsets.symmetric(horizontal: 24, vertical: 8),
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(30),
      ),
      child: TabBar(
        controller: _tabController,
        indicator: BoxDecoration(
          borderRadius: BorderRadius.circular(26),
          color: AppColors.skyBlue,
        ),
        labelColor: Colors.white,
        unselectedLabelColor: AppColors.darkBlue.withValues(alpha: 0.5),
        labelStyle: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13),
        tabs: const [
          Tab(text: 'Active'),
          Tab(text: 'Review'),
        ],
      ),
    );

    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: widget.embedded
          ? null
          : ModernSubpageAppBar(
        title: 'Assignment Manager',
        bottom: PreferredSize(
                preferredSize: const Size.fromHeight(60),
                child: tabBar,
              ),
      ),
      body: Column(
        children: [
          if (widget.embedded) tabBar,
          if (_loading) const LinearProgressIndicator(),
          Expanded(
            child: TabBarView(
              controller: _tabController,
              children: [
                _buildList(isReview: false),
                _buildList(isReview: true),
              ],
            ),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton(
        onPressed: _openCreateAssignmentSheet,
        backgroundColor: AppColors.skyBlue,
        child: const Icon(Icons.add, color: Colors.white),
      ),
    );
  }

  Widget _buildList({required bool isReview}) {
    final items = _assignments.where((a) {
      final status = (a['status'] ?? 'active').toString().toLowerCase();
      final closed = status == 'closed' || status == 'graded' || status == 'review';
      return isReview ? closed : !closed;
    }).toList();

    return RefreshIndicator(
      onRefresh: _loadAssignments,
      child: ListView(
        padding: const EdgeInsets.all(24),
        physics: const AlwaysScrollableScrollPhysics(
          parent: BouncingScrollPhysics(),
        ),
        children: [
          if (items.isEmpty)
            Container(
              padding: const EdgeInsets.all(24),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(24),
              ),
              child: Text(
                isReview
                    ? 'No closed assignments awaiting grading.'
                    : 'No active homework assignments yet. Tap + to create one.',
                textAlign: TextAlign.center,
                style: const TextStyle(fontSize: 13, color: AppColors.textSecondary),
              ),
            )
          else
            ...items.asMap().entries.map((entry) {
              final a = entry.value;
              return Padding(
                padding: const EdgeInsets.only(bottom: 16),
                child: MotionRise(
                  delay: Duration(
                    milliseconds: (entry.key * 35).clamp(0, 180),
                  ),
                  child: _buildAssignmentCard(
                    (a['title'] ?? 'Assignment').toString(),
                    '${a['class_name'] ?? 'Class'} • ${a['due_date'] ?? 'Active'}',
                    '${a['submissions_count'] ?? 0} Submissions',
                    isReview ? Colors.orange : Colors.blue,
                    isReview: isReview,
                  ),
                ),
              );
            }),
        ],
      ),
    );
  }

  Widget _buildAssignmentCard(
    String title,
    String subtitle,
    String stats,
    Color color, {
    bool isReview = false,
  }) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(24),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.02),
            blurRadius: 15,
            offset: const Offset(0, 5),
          ),
        ],
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.bold,
                    color: AppColors.darkBlue,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  subtitle,
                  style: TextStyle(
                    fontSize: 12,
                    color: AppColors.darkBlue.withValues(alpha: 0.5),
                  ),
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Icon(Icons.people_outline, size: 14, color: color),
                    const SizedBox(width: 4),
                    Text(
                      stats,
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.bold,
                        color: color,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          if (isReview)
            ElevatedButton(
              onPressed: () => Navigator.push(
                context,
                MaterialPageRoute(builder: (_) => const ResultsManagerPage()),
              ),
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.skyBlue.withValues(alpha: 0.1),
                foregroundColor: AppColors.skyBlue,
                elevation: 0,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
              ),
              child: const Text('Grade'),
            )
          else
            const Icon(Icons.edit_outlined, color: Colors.grey, size: 20),
        ],
      ),
    );
  }
}
