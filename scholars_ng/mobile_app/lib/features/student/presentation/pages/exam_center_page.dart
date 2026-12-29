import 'package:flutter/material.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/scroll_reveal.dart';

class ExamCenterPage extends StatefulWidget {
  final bool embedded;
  const ExamCenterPage({super.key, this.embedded = false});

  @override
  State<ExamCenterPage> createState() => _ExamCenterPageState();
}

class _ExamCenterPageState extends State<ExamCenterPage> {
  int _coinBalance = 120;
  bool _loading = false;
  List<Map<String, String>> _exams = [
    {
      'id': 'waec-math',
      'title': 'WAEC Mathematics Prep',
      'subtitle': '40 Questions • 30 mins',
    },
    {
      'id': 'jamb-phys',
      'title': 'JAMB Physics Mock',
      'subtitle': '50 Questions • 45 mins',
    },
  ];

  @override
  void initState() {
    super.initState();
    if (SessionContext.instance.isAuthenticated) {
      _loadExamsData();
    }
  }

  Future<void> _loadExamsData() async {
    setState(() => _loading = true);
    try {
      final dash = await SuiteServices.instance.exams.getCoinBalance();
      final user = dash['user'] is Map ? dash['user'] as Map : const {};
      final bal =
          dash['coin_balance'] ?? dash['coins'] ?? user['coin_balance'];
      if (bal is num && mounted) {
        setState(() => _coinBalance = bal.toInt());
      }
      final examsResp = await SuiteServices.instance.exams.listExams();
      final raw = examsResp['exams'] ?? examsResp['data'];
      if (raw is List && raw.isNotEmpty && mounted) {
        setState(() {
          _exams = raw.map((e) {
            final m = Map<String, dynamic>.from(e as Map);
            return {
              'id': (m['id'] ?? '').toString(),
              'title': (m['name'] ?? m['title'] ?? 'Exam').toString(),
              'subtitle':
                  (m['description'] ?? 'WAEC / JAMB / NECO CBT').toString(),
            };
          }).toList();
        });
      }
    } catch (_) {}
    if (mounted) setState(() => _loading = false);
  }

  void _openCbtRunner(String examId, String title) {
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => _CbtRunnerPage(examId: examId, title: title),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: widget.embedded
          ? null
          : AppBar(
              backgroundColor: Colors.transparent,
              elevation: 0,
              centerTitle: true,
              leading: IconButton(
                icon: const Icon(Icons.arrow_back_ios_new_rounded,
                    color: AppColors.darkBlue, size: 20),
                onPressed: () => Navigator.pop(context),
              ),
              title: const Text('Exam Center',
            style: TextStyle(
                color: AppColors.darkBlue,
                fontSize: 18,
                fontWeight: FontWeight.w900)),
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 16),
            child: Chip(
              backgroundColor: AppColors.gold.withOpacity(0.2),
              label: Text(
                '$_coinBalance Coins',
                style: const TextStyle(
                  color: AppColors.navy,
                  fontWeight: FontWeight.w800,
                  fontSize: 12,
                ),
              ),
            ),
          ),
        ],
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
                  ScrollReveal(
                    child: Container(
                      padding: const EdgeInsets.all(24),
                      decoration: BoxDecoration(
                        gradient: const LinearGradient(
                            colors: [Colors.redAccent, Colors.orangeAccent]),
                        borderRadius: BorderRadius.circular(24),
                        boxShadow: [
                          BoxShadow(
                              color: Colors.red.withOpacity(0.3),
                              blurRadius: 20,
                              offset: const Offset(0, 10))
                        ],
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Container(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 12, vertical: 6),
                            decoration: BoxDecoration(
                                color: Colors.white.withOpacity(0.2),
                                borderRadius: BorderRadius.circular(20)),
                            child: const Text('LIVE CBT NOW',
                                style: TextStyle(
                                    color: Colors.white,
                                    fontSize: 11,
                                    fontWeight: FontWeight.bold,
                                    letterSpacing: 1)),
                          ),
                          const SizedBox(height: 16),
                          const Text('Mid-Term Mathematics',
                              style: TextStyle(
                                  color: Colors.white,
                                  fontSize: 24,
                                  fontWeight: FontWeight.w900)),
                          const SizedBox(height: 8),
                          const Text('Time remaining: 45:20',
                              style: TextStyle(
                                  color: Colors.white,
                                  fontSize: 14,
                                  fontWeight: FontWeight.bold)),
                          const SizedBox(height: 24),
                          SizedBox(
                            width: double.infinity,
                            height: 48,
                            child: ElevatedButton(
                              onPressed: () => _openCbtRunner(
                                  'live-math', 'Mid-Term Mathematics'),
                              style: ElevatedButton.styleFrom(
                                  backgroundColor: Colors.white,
                                  foregroundColor: Colors.redAccent,
                                  shape: RoundedRectangleBorder(
                                      borderRadius: BorderRadius.circular(16))),
                              child: const Text('Join Exam',
                                  style:
                                      TextStyle(fontWeight: FontWeight.bold)),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 32),
                  const Text('Practice Tests',
                      style: TextStyle(
                          fontSize: 18,
                          fontWeight: FontWeight.w900,
                          color: AppColors.darkBlue)),
                  const SizedBox(height: 16),
                  ..._exams.map((ex) => Padding(
                        padding: const EdgeInsets.only(bottom: 12),
                        child: InkWell(
                          borderRadius: BorderRadius.circular(20),
                          onTap: () =>
                              _openCbtRunner(ex['id']!, ex['title']!),
                          child: _buildTestCard(
                            ex['title']!,
                            ex['subtitle']!,
                            Icons.menu_book,
                            Colors.blue,
                          ),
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

  Widget _buildTestCard(
      String title, String subtitle, IconData icon, Color color) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(20),
          boxShadow: [
            BoxShadow(
                color: Colors.black.withOpacity(0.02),
                blurRadius: 10,
                offset: const Offset(0, 4))
          ]),
      child: Row(
        children: [
          Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                  color: color.withOpacity(0.1), shape: BoxShape.circle),
              child: Icon(icon, color: color)),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title,
                    style: const TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.bold,
                        color: AppColors.darkBlue)),
                const SizedBox(height: 4),
                Text(subtitle,
                    style: TextStyle(
                        fontSize: 12,
                        color: AppColors.darkBlue.withOpacity(0.5))),
              ],
            ),
          ),
          const Icon(Icons.play_arrow_rounded,
              color: AppColors.skyBlue, size: 28),
        ],
      ),
    );
  }
}

class _CbtRunnerPage extends StatefulWidget {
  final String examId;
  final String title;
  const _CbtRunnerPage({required this.examId, required this.title});

  @override
  State<_CbtRunnerPage> createState() => _CbtRunnerPageState();
}

class _CbtRunnerPageState extends State<_CbtRunnerPage> {
  String _sessionId = '';
  int _qIdx = 0;
  final Map<int, int> _selected = {};
  bool _submitting = false;

  final List<Map<String, dynamic>> _questions = [
    {
      'q': 'Evaluate log₁₀(1000) + log₁₀(10).',
      'options': ['2', '3', '4', '5'],
      'correct': 2,
    },
    {
      'q': 'Which Nigerian institution conducts the UTME?',
      'options': ['WAEC', 'JAMB', 'NECO', 'NABTEB'],
      'correct': 1,
    },
  ];

  @override
  void initState() {
    super.initState();
    _startSession();
  }

  Future<void> _startSession() async {
    try {
      final resp = await SuiteServices.instance.exams.startExamSession({
        'exam_id': widget.examId,
      });
      final sid = (resp['session_id'] ?? resp['id'] ?? '').toString();
      if (sid.isNotEmpty && mounted) {
        setState(() => _sessionId = sid);
      }
    } catch (_) {}
  }

  Future<void> _submit() async {
    setState(() => _submitting = true);
    int score = 0;
    for (int i = 0; i < _questions.length; i++) {
      if (_selected[i] == _questions[i]['correct']) score++;
    }
    if (_sessionId.isNotEmpty) {
      try {
        await SuiteServices.instance.exams.submitExamSession(
          _sessionId,
          {'answers': _selected.map((k, v) => MapEntry('$k', v))},
        );
      } catch (_) {}
    }
    if (!mounted) return;
    setState(() => _submitting = false);
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('CBT Submitted'),
        content: Text('You scored $score / ${_questions.length}.'),
        actions: [
          ElevatedButton(
            onPressed: () {
              Navigator.pop(ctx);
              Navigator.pop(context);
            },
            child: const Text('Done'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final q = _questions[_qIdx];
    final opts = (q['options'] as List).cast<String>();
    final isLast = _qIdx == _questions.length - 1;

    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        iconTheme: const IconThemeData(color: AppColors.darkBlue),
        title: Text(widget.title,
            style: const TextStyle(
                color: AppColors.darkBlue, fontWeight: FontWeight.w900)),
      ),
      body: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Question ${_qIdx + 1} of ${_questions.length}',
                style: const TextStyle(
                    color: AppColors.skyBlue, fontWeight: FontWeight.w800)),
            const SizedBox(height: 12),
            Text(q['q'] as String,
                style: const TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w800,
                    color: AppColors.darkBlue)),
            const SizedBox(height: 16),
            ...List.generate(opts.length, (i) {
              return Card(
                child: RadioListTile<int>(
                  value: i,
                  groupValue: _selected[_qIdx],
                  title: Text(opts[i]),
                  onChanged: (v) => setState(() => _selected[_qIdx] = v!),
                ),
              );
            }),
            const Spacer(),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.skyBlue,
                  foregroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(vertical: 16),
                ),
                onPressed: _submitting
                    ? null
                    : () {
                        if (isLast) {
                          _submit();
                        } else {
                          setState(() => _qIdx++);
                        }
                      },
                child: Text(isLast ? 'Submit CBT' : 'Next'),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
