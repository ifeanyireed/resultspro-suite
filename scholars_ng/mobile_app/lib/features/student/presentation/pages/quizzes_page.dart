import 'dart:convert';
import 'package:flutter/material.dart';
import '../../../../core/offline/mobile_sync_engine.dart';
import '../../../../core/offline/sqlite_offline_store.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/math_text.dart';
import '../../../../core/widgets/modern_page_chrome.dart';

/// Parses quiz questions from either a List or a JSON-encoded String
/// (as returned by `service_classroompro` `GET /api/quizzes`).
List<Map<String, dynamic>> parseQuizQuestions(dynamic rawQuestions) {
  dynamic decoded = rawQuestions;
  if (rawQuestions is String && rawQuestions.trim().isNotEmpty) {
    try {
      decoded = jsonDecode(rawQuestions);
    } catch (_) {
      return const [];
    }
  }
  if (decoded is! List) return const [];
  return decoded.whereType<Map>().map((q) {
    final m = Map<String, dynamic>.from(q);
    return {
      'prompt': (m['prompt'] ?? m['question'] ?? '').toString(),
      'options':
          (m['options'] as List? ?? []).map((o) => o.toString()).toList(),
      'correct': (m['correct_index'] as num?)?.toInt() ?? 0,
      'explanation': (m['explanation'] ?? '').toString(),
    };
  }).where((q) => (q['prompt'] as String).isNotEmpty && (q['options'] as List).isNotEmpty).toList();
}

/// SCR-204: Formative Quizzes & CBT Practice (`service_classroompro`).
class QuizzesPage extends StatefulWidget {
  final bool embedded;
  const QuizzesPage({super.key, this.embedded = false});

  @override
  State<QuizzesPage> createState() => _QuizzesPageState();
}

class _QuizzesPageState extends State<QuizzesPage> {
  String _quizId = 'quiz-math-quadratics';
  String _subject = 'Mathematics';
  int _currentIdx = 0;
  final Map<int, int> _answers = {};
  bool _finished = false;
  bool _syncing = false;
  String? _syncStatusMsg;
  List<Map<String, dynamic>> _availableQuizzes = [];

  List<Map<String, dynamic>> _questions = [
    {
      'prompt': r'Solve the quadratic equation: $x^2 - 5x + 6 = 0$',
      'options': [
        r'$x = 2$ or $x = 3$',
        r'$x = -2$ or $x = -3$',
        r'$x = 1$ or $x = 6$',
        r'$x = -1$ or $x = -6$',
      ],
      'correct': 0,
      'explanation': r'Factoring gives $(x - 2)(x - 3) = 0$.',
    },
    {
      'prompt': r'What is the gradient of the line $y = 3x - 7$?',
      'options': ['-7', '3', '7', '-3'],
      'correct': 1,
      'explanation': r'In $y = mx + c$, the gradient is $m = 3$.',
    },
    {
      'prompt': r'Simplify: $(2x^3) \times (3x^2)$',
      'options': [r'$5x^5$', r'$6x^6$', r'$6x^5$', r'$5x^6$'],
      'correct': 2,
      'explanation': r'Multiply coefficients ($2 \times 3 = 6$) and add powers ($3 + 2 = 5$).',
    },
  ];

  @override
  void initState() {
    super.initState();
    if (SessionContext.instance.isAuthenticated) {
      _loadQuiz();
    }
  }

  Future<void> _loadQuiz() async {
    try {
      final resp = await SuiteServices.instance.classroom.getQuizzes();
      final raw = resp['quizzes'] ?? resp['data'];
      if (raw is List && raw.isNotEmpty) {
        final parsed = <Map<String, dynamic>>[];
        for (final item in raw.whereType<Map>()) {
          final m = Map<String, dynamic>.from(item);
          final qs = parseQuizQuestions(m['questions'] ?? m['Questions']);
          if (qs.isNotEmpty) {
            parsed.add({
              'id': (m['id'] ?? m['quiz_id'] ?? '').toString(),
              'title': (m['title'] ?? m['subject'] ?? 'Quiz').toString(),
              'questions': qs,
            });
          }
        }
        if (parsed.isNotEmpty && mounted) {
          setState(() {
            _availableQuizzes = parsed;
            _selectQuiz(parsed.first);
          });
        }
      }
    } catch (_) {}
  }

  void _selectQuiz(Map<String, dynamic> quiz) {
    _quizId = quiz['id'].toString();
    _subject = quiz['title'].toString();
    _questions = List<Map<String, dynamic>>.from(quiz['questions'] as List);
    _currentIdx = 0;
    _answers.clear();
    _finished = false;
    _syncStatusMsg = null;
  }

  Future<void> _submitQuiz() async {
    setState(() {
      _finished = true;
      _syncing = true;
    });

    int score = 0;
    final payloadAnswers = <String, int>{};
    for (int i = 0; i < _questions.length; i++) {
      final chosen = _answers[i] ?? -1;
      payloadAnswers['q$i'] = chosen;
      if (chosen == (_questions[i]['correct'] as int)) {
        score++;
      }
    }

    SqliteOfflineStore store;
    try {
      store = await SqliteOfflineStore.open();
    } catch (_) {
      store = SqliteOfflineStore(appDocumentsDirectory: '');
    }
    final engine = MobileSyncEngine(store: store);

    await engine.recordOfflineQuizAttempt(
      quizId: _quizId,
      score: score.toDouble(),
      maxScore: _questions.length.toDouble(),
      answers: payloadAnswers,
    );

    String statusText =
        'Scored $score/${_questions.length}. Queued offline for sync.';
    try {
      final pushed = await engine.synchronizePendingOperations();
      if (pushed > 0) {
        statusText =
            'Scored $score/${_questions.length}. Synced to ClassroomPRO!';
      }
    } catch (_) {}

    if (!mounted) return;
    setState(() {
      _syncing = false;
      _syncStatusMsg = statusText;
    });
  }

  @override
  Widget build(BuildContext context) {
    final q = _questions[_currentIdx];
    final options = (q['options'] as List).cast<String>();
    final selected = _answers[_currentIdx];
    final isLast = _currentIdx == _questions.length - 1;
    final explanation = (q['explanation'] ?? '').toString();

    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: widget.embedded
          ? null
          : const ModernSubpageAppBar(
              title: 'Formative Quiz',
            ),
      body: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (_availableQuizzes.length > 1) ...[
              SizedBox(
                height: 40,
                child: ListView.separated(
                  scrollDirection: Axis.horizontal,
                  itemCount: _availableQuizzes.length,
                  separatorBuilder: (_, __) => const SizedBox(width: 8),
                  itemBuilder: (ctx, idx) {
                    final qz = _availableQuizzes[idx];
                    return ChoiceChip(
                      label: Text(
                        qz['title'].toString(),
                        overflow: TextOverflow.ellipsis,
                      ),
                      selected: qz['id'] == _quizId,
                      onSelected: (_) => setState(() => _selectQuiz(qz)),
                    );
                  },
                ),
              ),
              const SizedBox(height: 12),
            ],
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(20),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '$_subject • Question ${_currentIdx + 1} of ${_questions.length}',
                    style: const TextStyle(
                      color: AppColors.skyBlue,
                      fontWeight: FontWeight.w800,
                      fontSize: 12,
                    ),
                  ),
                  const SizedBox(height: 8),
                  MathText(
                    q['prompt'] as String,
                    style: const TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w800,
                      color: AppColors.darkBlue,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
            Expanded(
              child: ListView(
                children: [
                  ...List.generate(options.length, (i) {
                    return Card(
                      margin: const EdgeInsets.only(bottom: 10),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(14),
                      ),
                      child: RadioListTile<int>(
                        value: i,
                        groupValue: selected,
                        activeColor: AppColors.skyBlue,
                        title: MathText(
                          options[i],
                          style: const TextStyle(fontWeight: FontWeight.w700),
                        ),
                        onChanged: _finished
                            ? null
                            : (v) => setState(() => _answers[_currentIdx] = v!),
                      ),
                    );
                  }),
                  if (_finished && explanation.isNotEmpty)
                    Container(
                      margin: const EdgeInsets.only(top: 6),
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: const Color(0xFFF3F6FC),
                        borderRadius: BorderRadius.circular(14),
                      ),
                      child: MathText(
                        explanation,
                        style: const TextStyle(fontSize: 13),
                      ),
                    ),
                  if (_syncStatusMsg != null)
                    Container(
                      margin: const EdgeInsets.only(top: 10),
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: Colors.green.withOpacity(0.12),
                        borderRadius: BorderRadius.circular(14),
                      ),
                      child: Text(
                        _syncStatusMsg!,
                        style: const TextStyle(fontWeight: FontWeight.w700),
                      ),
                    ),
                ],
              ),
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                if (_currentIdx > 0) ...[
                  Expanded(
                    child: OutlinedButton(
                      onPressed: () => setState(() => _currentIdx--),
                      child: const Text('Previous'),
                    ),
                  ),
                  const SizedBox(width: 12),
                ],
                Expanded(
                  flex: 2,
                  child: ElevatedButton(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.skyBlue,
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(vertical: 16),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(16),
                      ),
                    ),
                    onPressed: selected == null || _syncing || _finished
                        ? null
                        : () {
                            if (isLast) {
                              _submitQuiz();
                            } else {
                              setState(() => _currentIdx++);
                            }
                          },
                    child: _syncing
                        ? const SizedBox(
                            width: 18,
                            height: 18,
                            child: CircularProgressIndicator(
                                strokeWidth: 2, color: Colors.white),
                          )
                        : Text(
                            isLast ? 'Submit Quiz' : 'Next Question',
                            style: const TextStyle(fontWeight: FontWeight.w800),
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
