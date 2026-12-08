import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../tutors/presentation/pages/tutor_marketplace_page.dart';

/// SCR-207: Topic Mastery & Learning Gaps (`clp_student_topic_mastery`)
/// with direct remediation bridge to TutorsPRO (`SCR-401`).
class TopicMasteryPage extends StatelessWidget {
  const TopicMasteryPage({super.key});

  @override
  Widget build(BuildContext context) {
    final topics = const [
      {'subject': 'Mathematics', 'topic': 'Quadratic Equations', 'score': 0.92},
      {'subject': 'Physics', 'topic': 'Electrostatics', 'score': 0.54},
      {'subject': 'Chemistry', 'topic': 'Stoichiometry', 'score': 0.61},
      {'subject': 'Biology', 'topic': 'Cell Respiration', 'score': 0.86},
    ];

    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        iconTheme: const IconThemeData(color: AppColors.darkBlue),
        title: const Text(
          'Topic Mastery',
          style: TextStyle(color: AppColors.darkBlue, fontWeight: FontWeight.w900),
        ),
      ),
      body: ListView.separated(
        padding: const EdgeInsets.all(16),
        itemCount: topics.length,
        separatorBuilder: (_, __) => const SizedBox(height: 12),
        itemBuilder: (context, index) {
          final t = topics[index];
          final pct = t['score'] as double;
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
                    Text(
                      '${t['subject']} • ${t['topic']}',
                      style: const TextStyle(
                        fontWeight: FontWeight.w800,
                        color: AppColors.darkBlue,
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
                            builder: (_) => const TutorMarketplacePage(),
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
    );
  }
}
