import 'dart:async';
import 'dart:math';

import 'package:flutter/material.dart';

import '../../../../core/network/api_client.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/math_text.dart';
import '../../../../core/widgets/modern_page_chrome.dart';

/// Native Battle Mode E2E match screen & result view.
/// Supports Bot Battles and PvP rooms backed by `service_examspro`.
class ExamsBattleMatchPage extends StatefulWidget {
  final String battleId;
  final Map<String, dynamic>? initialBattle;
  final Future<void> Function(int score, int botScore)? onSubmitScore;

  const ExamsBattleMatchPage({
    super.key,
    required this.battleId,
    this.initialBattle,
    this.onSubmitScore,
  });

  @override
  State<ExamsBattleMatchPage> createState() => _ExamsBattleMatchPageState();
}

class _ExamsBattleMatchPageState extends State<ExamsBattleMatchPage> {
  final Random _rng = Random();
  bool _loading = true;
  String? _error;

  Map<String, dynamic> _battle = const {};
  List<Map<String, dynamic>> _questions = const [];
  int _qIdx = 0;

  int _durationSeconds = 60;
  int _remainingSeconds = 60;
  Timer? _countdownTimer;
  Timer? _botTimer;
  Timer? _pvpPollTimer;

  String? _selectedOptionId;
  bool _answeredCurrent = false;
  int _score = 0;
  int _streak = 0;

  bool _isBot = false;
  int _botScore = 0;
  int _botAnsweredCount = 0;
  int _opponentScore = 0;
  double _opponentProgress = 0;
  String _opponentName = 'Opponent';

  bool _submitting = false;
  bool _finished = false;
  int _stakePerPlayer = 0;

  @override
  void initState() {
    super.initState();
    if (widget.initialBattle != null) {
      _hydrateBattle(widget.initialBattle!);
    } else {
      _loadBattle();
    }
  }

  @override
  void dispose() {
    _countdownTimer?.cancel();
    _botTimer?.cancel();
    _pvpPollTimer?.cancel();
    super.dispose();
  }

  Future<void> _loadBattle() async {
    if (!mounted) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final resp =
          await SuiteServices.instance.exams.getBattleById(widget.battleId);
      if (!mounted) return;
      _hydrateBattle(resp);
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = e.message;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = 'Could not load battle: $e';
      });
    }
  }

  void _hydrateBattle(Map<String, dynamic> raw) {
    final data = raw['data'] is Map<String, dynamic>
        ? raw['data'] as Map<String, dynamic>
        : raw;

    final rawQuestions = data['questions'] ?? data['Questions'];
    final parsedQuestions = rawQuestions is List
        ? rawQuestions
            .whereType<Map>()
            .map((e) => Map<String, dynamic>.from(e))
            .toList()
        : <Map<String, dynamic>>[];

    final duration = (data['duration'] as num?)?.toInt() ?? 60;
    int remaining = duration;
    final startedAtStr = data['startedAt']?.toString();
    if (startedAtStr != null && startedAtStr.isNotEmpty) {
      final startedAt = DateTime.tryParse(startedAtStr);
      if (startedAt != null) {
        final elapsed = DateTime.now().difference(startedAt).inSeconds;
        remaining = max(0, duration - elapsed);
      }
    }

    final isBot = data['isBot'] == true;
    final stake = (data['stakePerPlayer'] as num?)?.toInt() ??
        (data['stake'] as num?)?.toInt() ??
        0;

    String oppName = isBot ? 'Scholars AI Bot' : 'Opponent';
    final participants = data['participants'];
    if (!isBot && participants is List) {
      final myId = SessionContext.instance.userId;
      for (final p in participants.whereType<Map>()) {
        final uid = (p['userId'] ?? '').toString();
        if (uid.isNotEmpty && uid != myId) {
          final u = p['user'] is Map ? p['user'] as Map : const {};
          oppName = (u['full_name'] ?? u['name'] ?? 'Opponent').toString();
          _opponentScore = (p['score'] as num?)?.toInt() ?? _opponentScore;
          break;
        }
      }
    }

    setState(() {
      _battle = data;
      _questions = parsedQuestions;
      _durationSeconds = duration;
      _remainingSeconds = remaining;
      _isBot = isBot;
      _stakePerPlayer = stake;
      _opponentName = oppName;
      _loading = false;
    });

    if (parsedQuestions.isNotEmpty && !_finished) {
      _startTimers();
    }
  }

  void _startTimers() {
    _countdownTimer?.cancel();
    _countdownTimer = Timer.periodic(const Duration(seconds: 1), (t) {
      if (!mounted || _finished) {
        t.cancel();
        return;
      }
      if (_remainingSeconds <= 1) {
        setState(() => _remainingSeconds = 0);
        t.cancel();
        _finishBattle();
      } else {
        setState(() => _remainingSeconds -= 1);
      }
    });

    if (_isBot) {
      _scheduleBotMove();
    } else if (widget.initialBattle == null) {
      _pvpPollTimer?.cancel();
      _pvpPollTimer = Timer.periodic(const Duration(seconds: 3), (_) async {
        if (!mounted || _finished) return;
        try {
          final resp =
              await SuiteServices.instance.exams.getBattleById(widget.battleId);
          if (!mounted || _finished) return;
          final participants = resp['participants'];
          if (participants is List) {
            final myId = SessionContext.instance.userId;
            for (final p in participants.whereType<Map>()) {
              if ((p['userId'] ?? '').toString() != myId) {
                setState(() {
                  _opponentScore = (p['score'] as num?)?.toInt() ?? 0;
                  if (p['status'] == 'completed') {
                    _opponentProgress = 1.0;
                  }
                });
                break;
              }
            }
          }
        } catch (_) {}
      });
    }
  }

  void _scheduleBotMove() {
    _botTimer?.cancel();
    if (!mounted || _finished || _botAnsweredCount >= _questions.length) return;
    final delaySec = 4 + _rng.nextInt(5);
    _botTimer = Timer(Duration(seconds: delaySec), () {
      if (!mounted || _finished) return;
      final botCorrect = _rng.nextDouble() > 0.3;
      setState(() {
        if (botCorrect) {
          _botScore += 100 + (max(10, _remainingSeconds - 4) * 2);
        }
        _botAnsweredCount += 1;
        _opponentScore = _botScore;
        _opponentProgress = _questions.isEmpty
            ? 0
            : _botAnsweredCount / _questions.length;
      });
      if (_botAnsweredCount < _questions.length) {
        _scheduleBotMove();
      }
    });
  }

  void _selectAndSubmitOption(Map<String, dynamic> option) {
    if (_answeredCurrent || _finished) return;
    final optId = (option['id'] ?? '').toString();
    final isCorrect = option['isCorrect'] == true;

    setState(() {
      _selectedOptionId = optId;
      _answeredCurrent = true;
      if (isCorrect) {
        _score += 100 + (_remainingSeconds * 2);
        _streak += 1;
      } else {
        _streak = 0;
      }
    });

    Future.delayed(const Duration(milliseconds: 700), () {
      if (!mounted || _finished) return;
      if (_qIdx + 1 < _questions.length) {
        setState(() {
          _qIdx += 1;
          _selectedOptionId = null;
          _answeredCurrent = false;
        });
      } else {
        _finishBattle();
      }
    });
  }

  Future<void> _finishBattle() async {
    if (_finished || _submitting) return;
    _countdownTimer?.cancel();
    _botTimer?.cancel();
    _pvpPollTimer?.cancel();

    setState(() {
      _submitting = true;
      _finished = true;
    });

    try {
      if (widget.onSubmitScore != null) {
        await widget.onSubmitScore!(_score, _botScore);
      } else {
        await SuiteServices.instance.exams.submitBattleScore(
          battleId: (_battle['id'] ?? widget.battleId).toString(),
          score: _score,
          botScore: _isBot ? _botScore : 0,
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Score sync warning: $e')),
        );
      }
    } finally {
      if (mounted) {
        setState(() => _submitting = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.surfaceLight,
      appBar: ModernSubpageAppBar(
        title: _finished ? 'Battle Result' : 'Battle Match',
        subtitle: _isBot ? 'vs Scholars AI Bot' : 'vs $_opponentName',
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? _buildErrorState()
              : _finished
                  ? _buildResultView()
                  : _questions.isEmpty
                      ? _buildEmptyQuestions()
                      : _buildMatchBody(),
    );
  }

  Widget _buildErrorState() {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.error_outline_rounded,
                color: Color(0xFFDC2626), size: 40),
            const SizedBox(height: 12),
            Text(_error!, textAlign: TextAlign.center),
            const SizedBox(height: 14),
            ElevatedButton(
              onPressed: _loadBattle,
              child: const Text('Retry'),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildEmptyQuestions() {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Text('No questions available for this battle yet.'),
            const SizedBox(height: 12),
            ElevatedButton(
              onPressed: () => Navigator.pop(context),
              child: const Text('Back to Battle Mode'),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildMatchBody() {
    final q = _questions[_qIdx];
    final bodyText =
        (q['bodyText'] ?? q['questionText'] ?? q['text'] ?? 'Question')
            .toString();
    final rawOptions = q['options'];
    final options = rawOptions is List
        ? rawOptions
            .whereType<Map>()
            .map((e) => Map<String, dynamic>.from(e))
            .toList()
        : <Map<String, dynamic>>[];

    final myProgress = _questions.isEmpty ? 0.0 : (_qIdx + 1) / _questions.length;

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 14, 16, 32),
      children: [
        // Timer & Stake bar
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            gradient: const LinearGradient(
              colors: [Color(0xFF0A154A), Color(0xFF146EF5)],
            ),
            borderRadius: BorderRadius.circular(18),
          ),
          child: Column(
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Row(
                    children: [
                      const Icon(Icons.timer_outlined,
                          color: Color(0xFFFBBF24), size: 18),
                      const SizedBox(width: 6),
                      Text(
                        '${_remainingSeconds}s',
                        style: const TextStyle(
                          color: Colors.white,
                          fontWeight: FontWeight.w900,
                          fontSize: 16,
                        ),
                      ),
                    ],
                  ),
                  Text(
                    'Question ${_qIdx + 1}/${_questions.length}',
                    style: const TextStyle(
                      color: Colors.white70,
                      fontWeight: FontWeight.w700,
                      fontSize: 12.5,
                    ),
                  ),
                  Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                    decoration: BoxDecoration(
                      color: Colors.white.withValues(alpha: 0.16),
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Text(
                      '$_stakePerPlayer Coins',
                      style: const TextStyle(
                        color: Color(0xFFFDE68A),
                        fontWeight: FontWeight.w800,
                        fontSize: 11.5,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: _buildPlayerHud(
                      label: 'You',
                      score: _score,
                      progress: myProgress,
                      accent: const Color(0xFF34D399),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: _buildPlayerHud(
                      label: _opponentName,
                      score: _isBot ? _botScore : _opponentScore,
                      progress: _opponentProgress,
                      accent: const Color(0xFFFBBF24),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        if (_streak >= 2)
          Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: Row(
              children: [
                const Icon(Icons.local_fire_department_rounded,
                    color: Color(0xFFEA580C), size: 18),
                const SizedBox(width: 4),
                Text(
                  '$_streak Streak!',
                  style: const TextStyle(
                    color: Color(0xFFEA580C),
                    fontWeight: FontWeight.w800,
                    fontSize: 12.5,
                  ),
                ),
              ],
            ),
          ),
        Card(
          shape:
              RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
          child: Padding(
            padding: const EdgeInsets.all(18),
            child: MathText(
              bodyText,
              style: const TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.w700,
                color: AppColors.textPrimary,
                height: 1.4,
              ),
            ),
          ),
        ),
        const SizedBox(height: 14),
        ...options.asMap().entries.map((entry) {
          final idx = entry.key;
          final opt = entry.value;
          final optId = (opt['id'] ?? '$idx').toString();
          final optText = (opt['optionText'] ?? opt['text'] ?? '').toString();
          final letter = String.fromCharCode(65 + idx);
          final isSelected = _selectedOptionId == optId;
          final isCorrect = opt['isCorrect'] == true;

          Color bg = Colors.white;
          Color border = AppColors.borderLight;
          if (_answeredCurrent) {
            if (isCorrect) {
              bg = const Color(0xFFDCFCE7);
              border = const Color(0xFF16A34A);
            } else if (isSelected) {
              bg = const Color(0xFFFEE2E2);
              border = const Color(0xFFDC2626);
            }
          } else if (isSelected) {
            bg = const Color(0xFFEFF6FF);
            border = AppColors.royalBlue;
          }

          return Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: InkWell(
              onTap: () => _selectAndSubmitOption(opt),
              borderRadius: BorderRadius.circular(14),
              child: Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: bg,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: border, width: 1.4),
                ),
                child: Row(
                  children: [
                    CircleAvatar(
                      radius: 14,
                      backgroundColor: border.withValues(alpha: 0.18),
                      child: Text(
                        letter,
                        style: const TextStyle(
                          fontWeight: FontWeight.w800,
                          fontSize: 12,
                          color: AppColors.textPrimary,
                        ),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: MathText(
                        optText,
                        style: const TextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.w600,
                          color: AppColors.textPrimary,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          );
        }),
      ],
    );
  }

  Widget _buildPlayerHud({
    required String label,
    required int score,
    required double progress,
    required Color accent,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Flexible(
              child: Text(
                label,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  color: Colors.white70,
                  fontSize: 11.5,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
            Text(
              '$score pts',
              style: TextStyle(
                color: accent,
                fontSize: 12.5,
                fontWeight: FontWeight.w900,
              ),
            ),
          ],
        ),
        const SizedBox(height: 5),
        ClipRRect(
          borderRadius: BorderRadius.circular(999),
          child: LinearProgressIndicator(
            value: progress.clamp(0.0, 1.0),
            minHeight: 6,
            backgroundColor: Colors.white.withValues(alpha: 0.16),
            valueColor: AlwaysStoppedAnimation<Color>(accent),
          ),
        ),
      ],
    );
  }

  Widget _buildResultView() {
    final oppFinal = _isBot ? _botScore : _opponentScore;
    final won = _score > oppFinal;
    final draw = _score == oppFinal;
    final headline = won ? 'Victory!' : (draw ? 'Draw Match!' : 'Good Effort!');
    final rewardCoins = won ? _stakePerPlayer * 2 : (draw ? _stakePerPlayer : 0);

    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Card(
          shape:
              RoundedRectangleBorder(borderRadius: BorderRadius.circular(22)),
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  won ? Icons.emoji_events_rounded : Icons.sports_kabaddi_rounded,
                  size: 54,
                  color: won ? const Color(0xFFF59E0B) : AppColors.royalBlue,
                ),
                const SizedBox(height: 12),
                Text(
                  headline,
                  style: const TextStyle(
                    fontSize: 24,
                    fontWeight: FontWeight.w900,
                    color: AppColors.textPrimary,
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  _submitting
                      ? 'Syncing battle score...'
                      : 'Time left: ${_remainingSeconds}s / ${_durationSeconds}s',
                  style: const TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 12.5,
                  ),
                ),
                const SizedBox(height: 20),
                Row(
                  children: [
                    Expanded(
                      child: _buildScoreBox('Your Score', '$_score'),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: _buildScoreBox(_opponentName, '$oppFinal'),
                    ),
                  ],
                ),
                if (rewardCoins > 0) ...[
                  const SizedBox(height: 14),
                  Chip(
                    backgroundColor: const Color(0xFFFEF3C7),
                    avatar: const Icon(Icons.monetization_on_rounded,
                        color: Color(0xFFD97706), size: 18),
                    label: Text(
                      '+$rewardCoins Coins Earned',
                      style: const TextStyle(
                        fontWeight: FontWeight.w800,
                        color: Color(0xFF92400E),
                      ),
                    ),
                  ),
                ],
                const SizedBox(height: 22),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    onPressed: () => Navigator.pop(context, true),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.royalBlue,
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(vertical: 14),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(14),
                      ),
                    ),
                    child: const Text(
                      'Back to Battle Mode',
                      style: TextStyle(fontWeight: FontWeight.w800),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildScoreBox(String label, String value) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.surfaceLight,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.borderLight),
      ),
      child: Column(
        children: [
          Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              color: AppColors.textSecondary,
              fontSize: 12,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            value,
            style: const TextStyle(
              fontSize: 22,
              fontWeight: FontWeight.w900,
              color: AppColors.textPrimary,
            ),
          ),
        ],
      ),
    );
  }
}
