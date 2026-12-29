import 'package:flutter/material.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/scroll_reveal.dart';

class MyResultsPage extends StatefulWidget {
  final bool embedded;
  const MyResultsPage({super.key, this.embedded = false});

  @override
  State<MyResultsPage> createState() => _MyResultsPageState();
}

class _MyResultsPageState extends State<MyResultsPage> {
  bool _loading = false;
  String _termLabel = 'Term 2 Performance';
  String _rank = '3rd';
  String _rankTotal = 'out of 45';
  String _average = '90%';

  List<Map<String, dynamic>> _subjects = [
    {'subject': 'Mathematics', 'grade': 'A', 'score': 95, 'improved': true},
    {'subject': 'Science', 'grade': 'A-', 'score': 90, 'improved': true},
    {'subject': 'Literature', 'grade': 'B+', 'score': 85, 'improved': false},
    {'subject': 'History', 'grade': 'A', 'score': 92, 'improved': true},
  ];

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
        title: const Text('My Results',
            style: TextStyle(
                color: AppColors.darkBlue,
                fontSize: 18,
                fontWeight: FontWeight.w900)),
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
                  Text(_termLabel,
                      style: const TextStyle(
                          fontSize: 18,
                          fontWeight: FontWeight.w900,
                          color: AppColors.darkBlue)),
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
                  ScrollReveal(
                    child: Container(
                      height: 190,
                      width: double.infinity,
                      padding: const EdgeInsets.all(20),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(24),
                        boxShadow: [
                          BoxShadow(
                              color: Colors.black.withOpacity(0.02),
                              blurRadius: 15,
                              offset: const Offset(0, 5))
                        ],
                      ),
                      child: Row(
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
