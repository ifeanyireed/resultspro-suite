import 'dart:io';
import 'package:flutter/material.dart';
import 'package:path_provider/path_provider.dart';
import 'package:pdf/widgets.dart' as pw;
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/framer_motion.dart';

import '../../../../core/widgets/modern_page_chrome.dart';
class MyResultsPage extends StatefulWidget {
  final bool embedded;
  const MyResultsPage({super.key, this.embedded = false});

  @override
  State<MyResultsPage> createState() => _MyResultsPageState();
}

class _MyResultsPageState extends State<MyResultsPage> {
  bool _loading = false;
  bool _exporting = false;
  String _termLabel = 'Academic Performance';
  String _rank = '--';
  String _rankTotal = 'Current Term';
  String _average = '--';

  List<Map<String, dynamic>> _subjects = const [];

  @override
  void initState() {
    super.initState();
    if (SessionContext.instance.isAuthenticated) {
      _loadResults();
    }
  }

  Future<void> _loadResults() async {
    setState(() => _loading = true);
    try {
      final resp = await SuiteServices.instance.results
          .getStudentResults(studentId: SessionContext.instance.userId);
      final rawSubjects =
          resp['subjects'] ?? resp['results'] ?? resp['scores'];
      if (rawSubjects is List && rawSubjects.isNotEmpty && mounted) {
        final parsed = rawSubjects.map((e) {
          final m = Map<String, dynamic>.from(e as Map);
          final score = (m['total_score'] ?? m['score'] as num?)?.round() ?? 0;
          return {
            'subject':
                (m['subject'] ?? m['subject_name'] ?? 'Subject').toString(),
            'grade': (m['grade'] ?? (score >= 75 ? 'A' : 'B')).toString(),
            'score': score.clamp(0, 100),
            'improved': score >= 70,
          };
        }).toList();
        final avg = parsed.isEmpty
            ? 0
            : (parsed.fold<int>(0, (s, e) => s + (e['score'] as int)) /
                    parsed.length)
                .round();
        setState(() {
          _subjects = parsed;
          _average = '${resp['average_score'] ?? avg}%';
          if (resp['position'] != null) _rank = '${resp['position']}';
          if (resp['term_name'] != null) {
            _termLabel = '${resp['term_name']} Performance';
          }
        });
      }
    } catch (_) {}
    if (mounted) setState(() => _loading = false);
  }

  Future<void> _exportPdfReportCard() async {
    if (_exporting) return;
    setState(() => _exporting = true);
    try {
      final doc = pw.Document();
      final studentName = SessionContext.instance.fullName.isNotEmpty
          ? SessionContext.instance.fullName
          : 'Student';

      doc.addPage(
        pw.Page(
          build: (pw.Context ctx) => pw.Column(
            crossAxisAlignment: pw.CrossAxisAlignment.start,
            children: [
              pw.Text(
                'ResultsPro — Terminal Report Card',
                style: pw.TextStyle(fontSize: 20, fontWeight: pw.FontWeight.bold),
              ),
              pw.SizedBox(height: 6),
              pw.Text('Student: $studentName'),
              pw.Text('Term: $_termLabel'),
              pw.Text('Average: $_average   |   Position: $_rank ($_rankTotal)'),
              pw.SizedBox(height: 16),
              if (_subjects.isEmpty)
                pw.Text('No published subject scores for this term yet.')
              else
                pw.TableHelper.fromTextArray(
                  headers: const ['Subject', 'Score', 'Grade'],
                  data: _subjects
                      .map((s) => [
                            '${s['subject']}',
                            '${s['score']}%',
                            '${s['grade']}',
                          ])
                      .toList(),
                ),
            ],
          ),
        ),
      );

      final dir = await getApplicationDocumentsDirectory();
      final file = File('${dir.path}/scholars_report_card.pdf');
      await file.writeAsBytes(await doc.save());

      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('PDF report saved to ${file.path}')),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Unable to generate PDF: $e')),
      );
    } finally {
      if (mounted) setState(() => _exporting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: widget.embedded ? null : ModernSubpageAppBar(
        title: 'My Results',
      ),
      body: Column(
        children: [
          if (_loading) const LinearProgressIndicator(),
          Expanded(
            child: SingleChildScrollView(
              physics: const BouncingScrollPhysics(),
              padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Expanded(
                        child: Text(
                          _termLabel,
                          style: const TextStyle(
                            fontSize: 18,
                            fontWeight: FontWeight.w900,
                            color: AppColors.darkBlue,
                          ),
                        ),
                      ),
                      TextButton.icon(
                        onPressed: _exporting ? null : _exportPdfReportCard,
                        icon: const Icon(Icons.picture_as_pdf_outlined, size: 18),
                        label: Text(_exporting ? 'Exporting...' : 'Download PDF'),
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),
                  Row(
                    children: [
                      Expanded(
                          child: _buildMetricCard('Rank', _rank, _rankTotal,
                              Icons.leaderboard_outlined, Colors.orange)),
                      const SizedBox(width: 16),
                      Expanded(
                          child: _buildMetricCard('Avg Score', _average,
                              'Current Term', Icons.trending_up, Colors.green)),
                    ],
                  ),
                  const SizedBox(height: 32),
                  const Text('Subject Score Chart',
                      style: TextStyle(
                          fontSize: 18,
                          fontWeight: FontWeight.w900,
                          color: AppColors.darkBlue)),
                  const SizedBox(height: 16),
                  MotionRise(
                    child: Container(
                      height: 190,
                      width: double.infinity,
                      padding: const EdgeInsets.all(20),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(24),
                        boxShadow: [
                          BoxShadow(
                              color: Colors.black.withValues(alpha: 0.02),
                              blurRadius: 15,
                              offset: const Offset(0, 5))
                        ],
                      ),
                      child: _subjects.isEmpty
                          ? Center(
                              child: Text(
                                'No results published for this term yet.',
                                style: TextStyle(
                                  fontSize: 13,
                                  color: AppColors.darkBlue.withValues(alpha: 0.55),
                                ),
                              ),
                            )
                          : Row(
                              crossAxisAlignment: CrossAxisAlignment.end,
                              mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                              children: _subjects.take(6).map((s) {
                          final score = (s['score'] as int).clamp(0, 100);
                          final label = (s['subject'] as String);
                          final short = label.length > 5
                              ? label.substring(0, 5)
                              : label;
                          return Expanded(
                            child: Padding(
                              padding:
                                  const EdgeInsets.symmetric(horizontal: 4),
                              child: Column(
                                mainAxisAlignment: MainAxisAlignment.end,
                                children: [
                                  Text('$score%',
                                      style: const TextStyle(
                                          fontSize: 10,
                                          fontWeight: FontWeight.bold,
                                          color: AppColors.darkBlue)),
                                  const SizedBox(height: 4),
                                  Flexible(
                                    child: FractionallySizedBox(
                                      heightFactor:
                                          (score / 100).clamp(0.1, 1.0),
                                      child: Container(
                                        width: 24,
                                        decoration: BoxDecoration(
                                          color: AppColors.skyBlue,
                                          borderRadius:
                                              BorderRadius.circular(8),
                                        ),
                                      ),
                                    ),
                                  ),
                                  const SizedBox(height: 6),
                                  Text(short,
                                      overflow: TextOverflow.ellipsis,
                                      style: TextStyle(
                                          fontSize: 11,
                                          color: AppColors.darkBlue
                                              .withOpacity(0.6))),
                                ],
                              ),
                            ),
                          );
                        }).toList(),
                      ),
                    ),
                  ),
                  const SizedBox(height: 32),
                  const Text('Subject Breakdown',
                      style: TextStyle(
                          fontSize: 18,
                          fontWeight: FontWeight.w900,
                          color: AppColors.darkBlue)),
                  const SizedBox(height: 16),
                  ..._subjects.map((s) => Padding(
                        padding: const EdgeInsets.only(bottom: 12),
                        child: _buildSubjectCard(
                          s['subject'] as String,
                          s['grade'] as String,
                          s['score'] as int,
                          s['improved'] == true,
                        ),
                      )),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildMetricCard(String title, String value, String subtitle,
      IconData icon, Color color) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(24),
        boxShadow: [
          BoxShadow(
              color: Colors.black.withOpacity(0.02),
              blurRadius: 15,
              offset: const Offset(0, 5)),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: color, size: 28),
          const SizedBox(height: 12),
          Text(value,
              style: const TextStyle(
                  fontSize: 24,
                  fontWeight: FontWeight.w900,
                  color: AppColors.darkBlue)),
          const SizedBox(height: 4),
          Text(title,
              style: TextStyle(
                  fontSize: 13,
                  color: AppColors.darkBlue.withOpacity(0.5),
                  fontWeight: FontWeight.bold)),
          const SizedBox(height: 8),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
            decoration: BoxDecoration(
                color: color.withOpacity(0.1),
                borderRadius: BorderRadius.circular(8)),
            child: Text(subtitle,
                style: TextStyle(
                    color: color, fontSize: 10, fontWeight: FontWeight.bold)),
          ),
        ],
      ),
    );
  }

  Widget _buildSubjectCard(
      String subject, String grade, int score, bool improved) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(24),
        boxShadow: [
          BoxShadow(
              color: Colors.black.withOpacity(0.02),
              blurRadius: 15,
              offset: const Offset(0, 5)),
        ],
      ),
      child: Column(
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(subject,
                  style: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.bold,
                      color: AppColors.darkBlue)),
              Text(grade,
                  style: const TextStyle(
                      fontSize: 20,
                      fontWeight: FontWeight.w900,
                      color: AppColors.skyBlue)),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: LinearProgressIndicator(
                  value: score / 100,
                  backgroundColor: AppColors.skyBlue.withOpacity(0.1),
                  valueColor:
                      const AlwaysStoppedAnimation<Color>(AppColors.skyBlue),
                  borderRadius: BorderRadius.circular(4),
                  minHeight: 6,
                ),
              ),
              const SizedBox(width: 16),
              Text('$score%',
                  style: const TextStyle(
                      fontWeight: FontWeight.bold, color: AppColors.darkBlue)),
              const SizedBox(width: 8),
              Icon(improved ? Icons.arrow_upward : Icons.arrow_downward,
                  color: improved ? Colors.green : Colors.red, size: 16),
            ],
          ),
        ],
      ),
    );
  }
}
