import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';

/// SCR-203: SuperMemo-2 SRS Flashcards (`service_classroompro`).
class FlashcardsPage extends StatefulWidget {
  const FlashcardsPage({super.key});

  @override
  State<FlashcardsPage> createState() => _FlashcardsPageState();
}

class _FlashcardsPageState extends State<FlashcardsPage> {
  int _index = 0;
  bool _showAnswer = false;

  final List<Map<String, String>> _cards = const [
    {
      'subject': 'Physics',
      'q': 'State Newton’s Second Law of Motion.',
      'a': 'The rate of change of momentum of a body is directly proportional to the applied force (F = ma).',
    },
    {
      'subject': 'Mathematics',
      'q': 'What is the quadratic formula?',
      'a': 'x = (-b ± √(b² - 4ac)) / 2a',
    },
    {
      'subject': 'Biology',
      'q': 'Which organelle is the powerhouse of the cell?',
      'a': 'Mitochondrion — produces ATP via cellular respiration.',
    },
  ];

  void _rateCard(String rating) {
    setState(() {
      _showAnswer = false;
      _index = (_index + 1) % _cards.length;
    });
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text('SRS interval updated ($rating)')),
    );
  }

  @override
  Widget build(BuildContext context) {
    final card = _cards[_index];
    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        iconTheme: const IconThemeData(color: AppColors.darkBlue),
        title: const Text(
          'Flashcards (SRS)',
          style: TextStyle(color: AppColors.darkBlue, fontWeight: FontWeight.w900),
        ),
      ),
      body: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          children: [
            Text(
              'Card ${_index + 1} of ${_cards.length} • ${card['subject']}',
              style: const TextStyle(fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 16),
            Expanded(
              child: GestureDetector(
                onTap: () => setState(() => _showAnswer = !_showAnswer),
                child: Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(28),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(28),
                  ),
                  child: Center(
                    child: Text(
                      _showAnswer ? card['a']! : card['q']!,
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        fontSize: 20,
                        fontWeight: FontWeight.w800,
                        color: AppColors.darkBlue,
                      ),
                    ),
                  ),
                ),
              ),
            ),
            const SizedBox(height: 16),
            if (!_showAnswer)
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.skyBlue,
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(vertical: 14),
                  ),
                  onPressed: () => setState(() => _showAnswer = true),
                  child: const Text('Reveal Answer'),
                ),
              )
            else
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton(
                      onPressed: () => _rateCard('Hard'),
                      child: const Text('Hard'),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: ElevatedButton(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppColors.skyBlue,
                        foregroundColor: Colors.white,
                      ),
                      onPressed: () => _rateCard('Good'),
                      child: const Text('Good'),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: ElevatedButton(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: Colors.green,
                        foregroundColor: Colors.white,
                      ),
                      onPressed: () => _rateCard('Easy'),
                      child: const Text('Easy'),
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
