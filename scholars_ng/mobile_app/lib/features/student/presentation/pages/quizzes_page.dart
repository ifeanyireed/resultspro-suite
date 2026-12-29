import 'package:flutter/material.dart';
import '../../../../core/offline/mobile_sync_engine.dart';
import '../../../../core/offline/sqlite_offline_store.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';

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

  List<Map<String, dynamic>> _questions = [
    {
      'prompt': 'Solve the quadratic equation: x² - 5x + 6 = 0',
      'options': [
        'x = 2 or x = 3',
        'x = -2 or x = -3',
        'x = 1 or x = 6',
        'x = -1 or x = -6',
      ],
      'correct': 0,
    },
    {
      'prompt': 'What is the gradient of the line y = 3x - 7?',
      'options': ['-7', '3', '7', '-3'],
      'correct': 1,
    },
    {
      'prompt': 'Simplify: (2x³) × (3x²)',
      'options': ['5x⁵', '6x⁶', '6x⁵', '5x⁶'],
      'correct': 2,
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
        final first = Map<String, dynamic>.from(raw.first as Map);
        final qs = first['questions'];
        if (qs is List && qs.isNotEmpty && mounted) {
          setState(() {
            _quizId = (first['id'] ?? first['quiz_id'] ?? _quizId).toString();
            _subject = (first['subject'] ?? first['title'] ?? _subject).toString();
            _questions = qs.map((q) {
              final m = Map<String, dynamic>.from(q as Map);
              return {
                'prompt': (m['prompt'] ?? m['question'] ?? '').toString(),
                'options': (m['options'] as List? ?? []).map((o) => o.toString()).toList(),
                'correct': (m['correct_index'] as num?)?.toInt() ?? 0,
              };
            }).toList();
          });
        }
      }
    } catch (_) {}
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

    String statusText = 'Scored $score/${_questions.length}. Queued offline for sync.';
    try {
      final pushed = await engine.synchronizePendingOperations();
      if (pushed > 0) {
        statusText = 'Scored $score/${_questions.length}. Synced to ClassroomPRO!';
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

    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: widget.embedded ? null : AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        iconTheme: const IconThemeData(color: AppColors.darkBlue),
        title: const Text(
          'Formative Quiz',
          style:
              TextStyle(color: AppColors.darkBlue, fontWeight: FontWeight.w900),
        ),
      ),
      body: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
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
                  Text(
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
                  title: Text(options[i],
                      style: const TextStyle(fontWeight: FontWeight.w700)),
                  onChanged: _finished
                      ? null
                      : (v) => setState(() => _answers[_currentIdx] = v!),
                ),
              );
            }),
            if (_syncStatusMsg != null)
              Container(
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
            const Spacer(),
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
