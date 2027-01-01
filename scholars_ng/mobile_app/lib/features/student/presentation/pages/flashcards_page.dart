import 'package:flutter/material.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/math_text.dart';
import '../../../../core/widgets/modern_page_chrome.dart';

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
  String _selectedSubject = 'All';
  String _sortBy = 'Default';
  final Map<String, double> _ease = {};
  final Map<String, int> _intervalDays = {};
  final Map<String, int> _reps = {};

  List<Map<String, String>> _cards = [
    {
      'id': 'fc-1',
      'subject': 'Physics',
      'q': 'State Newton’s Second Law of Motion.',
      'a': r'The rate of change of momentum is proportional to applied force ($F = ma$).',
      'hint': 'Force equals mass times acceleration.',
    },
    {
      'id': 'fc-2',
      'subject': 'Mathematics',
      'q': 'What is the quadratic formula?',
      'a': r'$x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}$',
      'hint': 'Derived by completing the square.',
    },
    {
      'id': 'fc-3',
      'subject': 'Biology',
      'q': 'Which organelle is the powerhouse of the cell?',
      'a': 'Mitochondrion — produces ATP via cellular respiration.',
      'hint': 'Site of aerobic respiration.',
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
            final subj =
                (m['subject'] ?? m['subject_name'] ?? m['subject_id'] ?? 'General')
                    .toString();
            final prettySubj = subj.isEmpty
                ? 'General'
                : subj[0].toUpperCase() + subj.substring(1);
            return {
              'id': (m['id'] ?? m['card_id'] ?? '').toString(),
              'subject': prettySubj,
              'q': (m['question'] ?? m['front'] ?? m['q'] ?? '').toString(),
              'a': (m['answer'] ?? m['back'] ?? m['a'] ?? '').toString(),
              'hint': (m['hint'] ?? '').toString(),
            };
          }).toList();
          _index = 0;
          _showAnswer = false;
        });
      }
    } catch (_) {}
  }

  List<String> get _subjects {
    final s = _cards
        .map((c) => c['subject'] ?? 'General')
        .where((v) => v.isNotEmpty)
        .toSet()
        .toList()
      ..sort();
    return ['All', ...s];
  }

  List<Map<String, String>> get _visibleCards {
    final list = _selectedSubject == 'All'
        ? List<Map<String, String>>.from(_cards)
        : _cards.where((c) => c['subject'] == _selectedSubject).toList();
    if (_sortBy == 'Subject A–Z') {
      list.sort((a, b) => (a['subject'] ?? '').compareTo(b['subject'] ?? ''));
    }
    return list;
  }

  Future<void> _rateCard(String rating, int quality) async {
    final visible = _visibleCards;
    if (visible.isEmpty) return;
    final safeIdx = _index.clamp(0, visible.length - 1);
    final card = visible[safeIdx];
    final cardKey = card['id'] ?? '$safeIdx';
    final prevEase = _ease[cardKey] ?? 2.5;
    final prevReps = _reps[cardKey] ?? 0;
    final prevInterval = _intervalDays[cardKey] ?? 1;

    final nextReps = quality < 3 ? 0 : prevReps + 1;
    final nextInterval = nextReps <= 1
        ? 1
        : (nextReps == 2 ? 6 : (prevInterval * prevEase).round());
    final nextEase =
        (prevEase + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)))
            .clamp(1.3, 3.0);

    _reps[cardKey] = nextReps;
    _intervalDays[cardKey] = nextInterval;
    _ease[cardKey] = nextEase;

    setState(() {
      _showAnswer = false;
      _index = (safeIdx + 1) % visible.length;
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
    final subjects = _subjects;
    final visible = _visibleCards;
    final safeIdx = visible.isEmpty ? 0 : _index.clamp(0, visible.length - 1);
    final card = visible.isEmpty ? null : visible[safeIdx];

    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: widget.embedded
          ? null
          : const ModernSubpageAppBar(
              title: 'Flashcards (SRS)',
            ),
      body: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          children: [
            Row(
              children: [
                Expanded(
                  child: SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    child: Row(
                      children: subjects.map((subj) {
                        return Padding(
                          padding: const EdgeInsets.only(right: 6),
                          child: ChoiceChip(
                            label: Text(subj),
                            selected: _selectedSubject == subj,
                            onSelected: (_) => setState(() {
                              _selectedSubject = subj;
                              _index = 0;
                              _showAnswer = false;
                            }),
                          ),
                        );
                      }).toList(),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                DropdownButtonHideUnderline(
                  child: DropdownButton<String>(
                    value: _sortBy,
                    isDense: true,
                    style: const TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: AppColors.darkBlue,
                    ),
                    items: const [
                      DropdownMenuItem(value: 'Default', child: Text('Default')),
                      DropdownMenuItem(
                          value: 'Subject A–Z', child: Text('Subject A–Z')),
                    ],
                    onChanged: (v) => setState(() {
                      _sortBy = v ?? 'Default';
                      _index = 0;
                    }),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            if (card == null)
              const Expanded(
                child: Center(child: Text('No flashcards in this subject.')),
              )
            else ...[
              Text(
                'Card ${safeIdx + 1} of ${visible.length} • ${card['subject']}',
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
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        MathText(
                          _showAnswer ? (card['a'] ?? '') : (card['q'] ?? ''),
                          textAlign: TextAlign.center,
                          style: const TextStyle(
                            fontSize: 20,
                            fontWeight: FontWeight.w800,
                            color: AppColors.darkBlue,
                          ),
                        ),
                        if (!_showAnswer &&
                            (card['hint'] ?? '').isNotEmpty) ...[
                          const SizedBox(height: 14),
                          MathText(
                            'Hint: ${card['hint']}',
                            textAlign: TextAlign.center,
                            style: const TextStyle(
                              fontSize: 12.5,
                              color: Colors.black54,
                            ),
                          ),
                        ],
                      ],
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
          ],
        ),
      ),
    );
  }
}
