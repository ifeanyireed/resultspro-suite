import 'package:flutter/material.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../tutors/presentation/pages/tutor_marketplace_page.dart';

/// SCR-207: Topic Mastery & Learning Gaps (`clp_student_topic_mastery`)
/// with direct remediation bridge to TutorsPRO (`SCR-401`).
class TopicMasteryPage extends StatefulWidget {
  final bool embedded;
  const TopicMasteryPage({super.key, this.embedded = false});

  @override
  State<TopicMasteryPage> createState() => _TopicMasteryPageState();
}

class _TopicMasteryPageState extends State<TopicMasteryPage> {
  bool _loading = false;
  List<Map<String, dynamic>> _topics = [
    {'subject': 'Mathematics', 'topic': 'Quadratic Equations', 'score': 0.92},
    {'subject': 'Physics', 'topic': 'Electrostatics', 'score': 0.54},
    {'subject': 'Chemistry', 'topic': 'Stoichiometry', 'score': 0.61},
    {'subject': 'Biology', 'topic': 'Cell Respiration', 'score': 0.86},
  ];

  @override
  void initState() {
    super.initState();
    if (SessionContext.instance.isAuthenticated &&
        SessionContext.instance.userId.isNotEmpty) {
      _loadGaps();
    }
  }

  Future<void> _loadGaps() async {
    setState(() => _loading = true);
    try {
      final resp = await SuiteServices.instance.classroom
          .getLearningGaps(SessionContext.instance.userId);
      final raw = resp['topics'] ?? resp['gaps'] ?? resp['data'];
      if (raw is List && raw.isNotEmpty && mounted) {
        setState(() {
          _topics = raw.map((e) {
            final m = Map<String, dynamic>.from(e as Map);
            final rawScore = (m['score'] ?? m['mastery_score'] ?? 0.5) as num;
            return {
              'subject':
                  (m['subject'] ?? m['subject_name'] ?? 'Subject').toString(),
              'topic': (m['topic'] ?? m['topic_name'] ?? 'Topic').toString(),
              'score':
                  rawScore > 1 ? rawScore.toDouble() / 100.0 : rawScore.toDouble(),
            };
          }).toList();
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
        backgroundColor: Colors.white,
        elevation: 0,
        iconTheme: const IconThemeData(color: AppColors.darkBlue),
        title: const Text(
          'Topic Mastery',
          style:
              TextStyle(color: AppColors.darkBlue, fontWeight: FontWeight.w900),
        ),
      ),
      body: Column(
        children: [
          if (_loading) const LinearProgressIndicator(),
          Expanded(
            child: ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: _topics.length,
              separatorBuilder: (_, __) => const SizedBox(height: 12),
              itemBuilder: (context, index) {
                final t = _topics[index];
                final pct = (t['score'] as double).clamp(0.0, 1.0);
                final needsHelp = pct < 0.65;
                return Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(18),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Expanded(
                            child: Text(
                              '${t['subject']} • ${t['topic']}',
                              style: const TextStyle(
                                fontWeight: FontWeight.w800,
                                color: AppColors.darkBlue,
                              ),
                            ),
                          ),
                          Text(
                            '${(pct * 100).round()}%',
                            style: TextStyle(
                              fontWeight: FontWeight.w900,
                              color: needsHelp ? Colors.orange : Colors.green,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      LinearProgressIndicator(
                        value: pct,
                        color: needsHelp ? Colors.orange : Colors.green,
                        backgroundColor: Colors.grey.shade200,
                      ),
                      if (needsHelp) ...[
                        const SizedBox(height: 10),
                        Align(
                          alignment: Alignment.centerRight,
                          child: TextButton.icon(
                            onPressed: () {
                              Navigator.push(
                                context,
                                MaterialPageRoute(
                                  builder: (_) => TutorMarketplacePage(
                                    initialSubject: t['subject'] as String,
                                  ),
                                ),
                              );
                            },
                            icon: const Icon(Icons.person_search, size: 18),
                            label: const Text('Find a TutorsPRO Mentor'),
                          ),
                        ),
                      ],
                    ],
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}
