import 'package:flutter/material.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/framer_motion.dart';
import '../../../home/presentation/widgets/dashboard_helpers.dart';

import '../../../../core/widgets/modern_page_chrome.dart';
class AssessmentManagerPage extends StatefulWidget {
  final bool embedded;
  const AssessmentManagerPage({super.key, this.embedded = false});

  @override
  State<AssessmentManagerPage> createState() => _AssessmentManagerPageState();
}

class _AssessmentManagerPageState extends State<AssessmentManagerPage> {
  bool _loading = false;
  List<Map<String, dynamic>> _assessments = const [];

  @override
  void initState() {
    super.initState();
    if (SessionContext.instance.isAuthenticated) {
      _loadAssessments();
    }
  }

  Future<void> _loadAssessments() async {
    if (!mounted) return;
    setState(() => _loading = true);
    try {
      final resp = await SuiteServices.instance.classroom.getQuizzes();
      if (!mounted) return;
      setState(() {
        _assessments = extractMapList(resp, ['quizzes', 'data']);
      });
    } catch (_) {
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _openCreateAssessmentSheet() {
    final titleCtrl = TextEditingController();
    final classCtrl = TextEditingController();
    String mode = 'CBT';

    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => Padding(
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
                'Create Assessment',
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
                  labelText: 'Assessment Title',
                  border: OutlineInputBorder(),
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: classCtrl,
                decoration: const InputDecoration(
                  labelText: 'Class / Arm (e.g. JSS 2A)',
                  border: OutlineInputBorder(),
                ),
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                value: mode,
                decoration: const InputDecoration(
                  labelText: 'Delivery Mode',
                  border: OutlineInputBorder(),
                ),
                items: const [
                  DropdownMenuItem(value: 'CBT', child: Text('CBT')),
                  DropdownMenuItem(value: 'Online', child: Text('Online')),
                  DropdownMenuItem(value: 'Written', child: Text('Written')),
                ],
                onChanged: (v) {
                  if (v != null) setModalState(() => mode = v);
                },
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
                    try {
                      await SuiteServices.instance.campus.createHomework({
                        'title': title,
                        'class_name': className,
                        'type': mode,
                      });
                    } catch (_) {}
                    if (!ctx.mounted) return;
                    Navigator.pop(ctx);
                    setState(() {
                      _assessments = [
                        {
                          'title': title,
                          'class_name': className,
                          'mode': mode,
                          'questions_count': 20,
                        },
                        ..._assessments,
                      ];
                    });
                  },
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFF146EF5),
                    foregroundColor: Colors.white,
                    elevation: 0,
                    shape: const StadiumBorder(),
                  ),
                  child: const Text('Publish Assessment'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  void _showAssessmentDetails(Map<String, dynamic> item) {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => Padding(
        padding: const EdgeInsets.fromLTRB(24, 20, 24, 32),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              (item['title'] ?? 'Assessment').toString(),
              style: const TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.w800,
                color: AppColors.darkBlue,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              'Class: ${item['class_name'] ?? 'All Arms'}  ·  Mode: ${item['mode'] ?? 'CBT'}',
              style: const TextStyle(fontSize: 13, color: AppColors.textSecondary),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: widget.embedded
          ? null
          : ModernSubpageAppBar(
        title: 'Assessment Manager',
      ),
      body: RefreshIndicator(
        onRefresh: _loadAssessments,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(
            parent: BouncingScrollPhysics(),
          ),
          padding: const EdgeInsets.all(24),
          children: [
            if (_loading) const LinearProgressIndicator(),
            if (_assessments.isEmpty)
              Container(
                padding: const EdgeInsets.all(24),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(24),
                ),
                child: const Text(
                  'No assessments scheduled yet. Tap Create Assessment below to add one.',
                  textAlign: TextAlign.center,
                  style: TextStyle(fontSize: 13, color: AppColors.textSecondary),
                ),
              )
            else
              ..._assessments.asMap().entries.map((entry) {
                final item = entry.value;
                return Padding(
                  padding: const EdgeInsets.only(bottom: 16),
                  child: MotionRise(
                    delay: Duration(
                      milliseconds: (entry.key * 35).clamp(0, 180),
                    ),
                    child: _buildAssessmentCard(item),
                  ),
                );
              }),
          ],
        ),
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _openCreateAssessmentSheet,
        backgroundColor: AppColors.skyBlue,
        icon: const Icon(Icons.add_task, color: Colors.white),
        label: const Text(
          'Create Assessment',
          style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold),
        ),
      ),
    );
  }

  Widget _buildAssessmentCard(Map<String, dynamic> item) {
    final title = (item['title'] ?? 'Assessment').toString();
    final className = (item['class_name'] ?? 'Assigned Class').toString();
    final mode = (item['mode'] ?? 'CBT').toString();
    final qCount = item['questions_count'] ?? item['question_count'] ?? 20;
    const color = AppColors.skyBlue;

    return InkWell(
      onTap: () => _showAssessmentDetails(item),
      borderRadius: BorderRadius.circular(24),
      child: Container(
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
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Expanded(
                  child: Text(
                    title,
                    style: const TextStyle(
                      fontSize: 17,
                      fontWeight: FontWeight.bold,
                      color: AppColors.darkBlue,
                    ),
                  ),
                ),
                const Icon(Icons.more_vert, color: Colors.grey, size: 20),
              ],
            ),
            const SizedBox(height: 4),
            Text(
              className,
              style: TextStyle(
                fontSize: 13,
                color: AppColors.darkBlue.withValues(alpha: 0.5),
              ),
            ),
            const Divider(height: 28),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  '$mode • $qCount Questions',
                  style: const TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.bold,
                    color: color,
                  ),
                ),
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                  decoration: BoxDecoration(
                    color: color.withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: const Text(
                    'Inspect',
                    style: TextStyle(
                      color: color,
                      fontSize: 11,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
