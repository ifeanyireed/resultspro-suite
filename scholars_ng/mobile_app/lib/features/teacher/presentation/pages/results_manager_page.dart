import 'package:flutter/material.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/scroll_reveal.dart';

class ResultsManagerPage extends StatefulWidget {
  final bool embedded;
  const ResultsManagerPage({super.key, this.embedded = false});

  @override
  State<ResultsManagerPage> createState() => _ResultsManagerPageState();
}

class _ResultsManagerPageState extends State<ResultsManagerPage> {
  bool _loading = false;
  List<Map<String, dynamic>> _instances = [
    {
      'id': 'inst-1',
      'title': 'Mathematics Mid-Term',
      'subtitle': 'Grade 8A • Completed',
      'status': 'Ready to Publish',
      'color': Colors.orange,
    },
    {
      'id': 'inst-2',
      'title': 'English Grammar Quiz',
      'subtitle': 'Grade 10C • Published',
      'status': 'Published',
      'color': Colors.green,
    },
    {
      'id': 'inst-3',
      'title': 'Physics Lab Report',
      'subtitle': 'Grade 11B • Marking in Progress',
      'status': 'Continue',
      'color': Colors.blue,
    },
  ];

  @override
  void initState() {
    super.initState();
    if (SessionContext.instance.isAuthenticated) {
      _loadInstances();
    }
  }

  Future<void> _loadInstances() async {
    setState(() => _loading = true);
    try {
      final resp = await SuiteServices.instance.results.getResultInstances();
      final raw = resp['instances'] ?? resp['data'];
      if (raw is List && raw.isNotEmpty && mounted) {
        setState(() {
          _instances = raw.map((e) {
            final m = Map<String, dynamic>.from(e as Map);
            final status = (m['status'] ?? 'Draft').toString();
            return {
              'id': (m['id'] ?? '').toString(),
              'title': (m['title'] ?? m['name'] ?? 'Result Instance').toString(),
              'subtitle':
                  '${m['class_name'] ?? 'Class'} • ${m['term_name'] ?? status}',
              'status': status,
              'color': status.toLowerCase().contains('pub')
                  ? Colors.green
                  : Colors.orange,
            };
          }).toList();
        });
      }
    } catch (_) {}
    if (mounted) setState(() => _loading = false);
  }

  Future<void> _openEnterScoresDialog(Map<String, dynamic> instance) async {
    final studentIdCtrl = TextEditingController();
    final subjectCtrl = TextEditingController(text: 'Mathematics');
    final ca1Ctrl = TextEditingController(text: '18');
    final ca2Ctrl = TextEditingController(text: '18');
    final examCtrl = TextEditingController(text: '54');

    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Enter Scores — ${instance['title']}'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: studentIdCtrl,
                decoration: const InputDecoration(labelText: 'Student ID'),
              ),
              TextField(
                controller: subjectCtrl,
                decoration: const InputDecoration(labelText: 'Subject'),
              ),
              TextField(
                controller: ca1Ctrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'CA1 Score'),
              ),
              TextField(
                controller: ca2Ctrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'CA2 Score'),
              ),
              TextField(
                controller: examCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'Exam Score'),
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Save'),
          ),
        ],
      ),
    );

    if (confirmed != true || !mounted) return;
    try {
      await SuiteServices.instance.results.enterStudentMarks({
        'instance_id': instance['id'],
        'student_id': studentIdCtrl.text.trim(),
        'subject': subjectCtrl.text.trim(),
        'ca1': int.tryParse(ca1Ctrl.text.trim()) ?? 0,
        'ca2': int.tryParse(ca2Ctrl.text.trim()) ?? 0,
        'exam': int.tryParse(examCtrl.text.trim()) ?? 0,
      });
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Scores saved to ResultsPRO.')),
      );
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(e.message)));
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text('Save failed: $e')));
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: widget.embedded ? null : AppBar(
        backgroundColor: Colors.transparent,
        elevation: 0,
        centerTitle: true,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_ios_new_rounded,
              color: AppColors.darkBlue, size: 20),
          onPressed: () => Navigator.pop(context),
        ),
        title: const Text('Results Manager',
            style: TextStyle(
                color: AppColors.darkBlue,
                fontSize: 18,
                fontWeight: FontWeight.w900)),
      ),
      body: Column(
        children: [
          if (_loading) const LinearProgressIndicator(),
          Expanded(
            child: ListView(
              physics: const BouncingScrollPhysics(),
              padding: const EdgeInsets.all(24),
              children: [
                const Text('Recent Assessments',
                    style: TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.w900,
                        color: AppColors.darkBlue)),
                const SizedBox(height: 16),
                ..._instances.map((inst) => Padding(
                      padding: const EdgeInsets.only(bottom: 16),
                      child: _buildResultEntryCard(inst),
                    )),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildResultEntryCard(Map<String, dynamic> inst) {
    final color = inst['color'] as Color;
    return ScrollReveal(
      child: Container(
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(24),
            boxShadow: [
              BoxShadow(
                  color: Colors.black.withOpacity(0.02),
                  blurRadius: 15,
                  offset: const Offset(0, 5))
            ]),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(inst['title'] as String,
                style: const TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.bold,
                    color: AppColors.darkBlue)),
            const SizedBox(height: 4),
            Text(inst['subtitle'] as String,
                style: TextStyle(
                    fontSize: 12, color: AppColors.darkBlue.withOpacity(0.5))),
            const SizedBox(height: 20),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Row(
                  children: [
                    Container(
                        width: 8,
                        height: 8,
                        decoration:
                            BoxDecoration(color: color, shape: BoxShape.circle)),
                    const SizedBox(width: 8),
                    Text(inst['status'] as String,
                        style: TextStyle(
                            color: color,
                            fontSize: 12,
                            fontWeight: FontWeight.bold)),
                  ],
                ),
                ElevatedButton(
                  onPressed: () => _openEnterScoresDialog(inst),
                  style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.skyBlue,
                      foregroundColor: Colors.white,
                      elevation: 0,
                      shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12))),
                  child: const Text('Enter Scores',
                      style: TextStyle(fontSize: 12)),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
