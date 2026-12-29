import 'package:flutter/material.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';

/// SCR-203: SuperMemo-2 SRS Flashcards (`service_classroompro`).
class FlashcardsPage extends StatefulWidget {
  final bool embedded;
  const FlashcardsPage({super.key, this.embedded = false});

  @override
  State<FlashcardsPage> createState() => _FlashcardsPageState();
}

class _FlashcardsPageState extends State<FlashcardsPage> {
  int _index = 0;
  bool _showAnswer = false;
  final Map<int, double> _ease = {};
  final Map<int, int> _intervalDays = {};
  final Map<int, int> _reps = {};

  List<Map<String, String>> _cards = [
    {
      'id': 'fc-1',
      'subject': 'Physics',
      'q': 'State Newton’s Second Law of Motion.',
      'a':
          'The rate of change of momentum of a body is directly proportional to the applied force (F = ma).',
    },
    {
      'id': 'fc-2',
      'subject': 'Mathematics',
      'q': 'What is the quadratic formula?',
      'a': 'x = (-b ± √(b² - 4ac)) / 2a',
    },
    {
      'id': 'fc-3',
      'subject': 'Biology',
      'q': 'Which organelle is the powerhouse of the cell?',
      'a': 'Mitochondrion — produces ATP via cellular respiration.',
    },
  ];

  @override
  void initState() {
    super.initState();
    if (SessionContext.instance.isAuthenticated) {
      _loadFlashcards();
    }
  }

  Future<void> _loadFlashcards() async {
    try {
      final resp = await SuiteServices.instance.classroom.getFlashcards();
      final raw = resp['flashcards'] ?? resp['cards'] ?? resp['data'];
      if (raw is List && raw.isNotEmpty && mounted) {
        setState(() {
          _cards = raw.map((e) {
            final m = Map<String, dynamic>.from(e as Map);
            return {
              'id': (m['id'] ?? m['card_id'] ?? '').toString(),
              'subject': (m['subject'] ?? m['subject_name'] ?? 'General')
                  .toString(),
              'q': (m['question'] ?? m['front'] ?? m['q'] ?? '').toString(),
              'a': (m['answer'] ?? m['back'] ?? m['a'] ?? '').toString(),
            };
          }).toList();
          _index = 0;
          _showAnswer = false;
        });
      }
    } catch (_) {}
  }

  Future<void> _rateCard(String rating, int quality) async {
    final idx = _index;
    final card = _cards[idx];
    final prevEase = _ease[idx] ?? 2.5;
    final prevReps = _reps[idx] ?? 0;
    final prevInterval = _intervalDays[idx] ?? 1;

    final nextReps = quality < 3 ? 0 : prevReps + 1;
    final nextInterval = nextReps <= 1
        ? 1
        : (nextReps == 2 ? 6 : (prevInterval * prevEase).round());
    final nextEase =
        (prevEase + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)))
            .clamp(1.3, 3.0);

    _reps[idx] = nextReps;
    _intervalDays[idx] = nextInterval;
    _ease[idx] = nextEase;

    setState(() {
      _showAnswer = false;
      _index = (_index + 1) % _cards.length;
    });

    try {
      await SuiteServices.instance.classroom.reviewFlashcard({
        'card_id': card['id'],
        'quality': quality,
        'interval_days': nextInterval,
        'ease_factor': nextEase,
      });
    } catch (_) {}

    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(
          'SRS updated ($rating): next review in $nextInterval day${nextInterval == 1 ? '' : 's'}.',
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final card = _cards[_index];
    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: widget.embedded ? null : AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        iconTheme: const IconThemeData(color: AppColors.darkBlue),
        title: const Text(
          'Flashcards (SRS)',
          style:
              TextStyle(color: AppColors.darkBlue, fontWeight: FontWeight.w900),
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
                      onPressed: () => _rateCard('Hard', 3),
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
                      onPressed: () => _rateCard('Good', 4),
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
                      onPressed: () => _rateCard('Easy', 5),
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
