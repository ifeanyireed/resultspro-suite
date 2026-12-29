import 'package:flutter/material.dart';

import '../../../../core/network/api_client.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/framer_motion.dart';
import 'exams_battle_lobby_page.dart';
import 'exams_battle_match_page.dart';

/// Native ExamsPRO Battle Mode E2E Hub:
/// - Live battle-ready exam & integer subject selection
/// - Battle Computer (instant native match + result)
/// - 1v1 Quick Match queue
/// - Create Custom Room -> Lobby -> Live Match
/// - Join by 6-digit Room Code, Active Public Battles, and Battle History
class ExamsBattleModeView extends StatefulWidget {
  final int coinBalance;
  final VoidCallback? onBuyCoins;
  final VoidCallback? onRefreshParent;

  const ExamsBattleModeView({
    super.key,
    required this.coinBalance,
    this.onBuyCoins,
    this.onRefreshParent,
  });

  @override
  State<ExamsBattleModeView> createState() => _ExamsBattleModeViewState();
}

class _ExamsBattleModeViewState extends State<ExamsBattleModeView> {
  bool _loading = false;
  bool _busy = false;
  bool _searchingQueue = false;

  List<Map<String, dynamic>> _exams = const [];
  String? _selectedExamId;
  List<Map<String, dynamic>> _subjects = const [];
  int? _selectedSubjectId;
  int _selectedStake = 10;

  List<Map<String, dynamic>> _activeBattles = const [];
  List<Map<String, dynamic>> _battleHistory = const [];
  final TextEditingController _roomCodeController = TextEditingController();

  static const _stakes = <int>[0, 10, 25, 50, 100];

  @override
  void initState() {
    super.initState();
    _loadBattleMode();
  }

  @override
  void dispose() {
    _roomCodeController.dispose();
    super.dispose();
  }

  Future<void> _loadBattleMode() async {
    if (!mounted) return;
    setState(() => _loading = true);
    final exams = SuiteServices.instance.exams;
    final isAuthed = SessionContext.instance.isAuthenticated;

    final results = await Future.wait([
      exams
          .listBattleReadyExams()
          .catchError((_) => exams.listExams().catchError((_) => <String, dynamic>{})),
      exams.getActiveBattles().catchError((_) => <String, dynamic>{}),
      if (isAuthed)
        exams.getBattleHistory().catchError((_) => <String, dynamic>{})
      else
        Future.value(<String, dynamic>{}),
    ]);

    if (!mounted) return;

    final flatExams = <Map<String, dynamic>>[];
    final rawExams = results[0]['data'] ?? results[0]['exams'];
    if (rawExams is List) {
      for (final item in rawExams.whereType<Map>()) {
        if (item['exams'] is List) {
          for (final ex in (item['exams'] as List).whereType<Map>()) {
            flatExams.add(Map<String, dynamic>.from(ex));
          }
        } else {
          flatExams.add(Map<String, dynamic>.from(item));
        }
      }
    }

    final activeRaw =
        results[1]['data'] ?? results[1]['battles'] ?? results[1]['items'];
    final historyRaw =
        results[2]['data'] ?? results[2]['history'] ?? results[2]['battles'];

    setState(() {
      _exams = flatExams;
      if (_selectedExamId == null && flatExams.isNotEmpty) {
        _selectedExamId =
            (flatExams.first['dbId'] ?? flatExams.first['id'] ?? '')
                .toString()
                .trim();
      }
      _activeBattles = activeRaw is List
          ? activeRaw
              .whereType<Map>()
              .map((e) => Map<String, dynamic>.from(e))
              .toList()
          : const [];
      _battleHistory = historyRaw is List
          ? historyRaw
              .whereType<Map>()
              .map((e) => Map<String, dynamic>.from(e))
              .toList()
          : const [];
      _loading = false;
    });

    if (_selectedExamId != null && _selectedExamId!.isNotEmpty) {
      await _loadSubjectsForExam(_selectedExamId!);
    }
  }

  Future<void> _loadSubjectsForExam(String examId) async {
    try {
      final resp = await SuiteServices.instance.exams.getExamSubjects(examId);
      final raw = resp['subjects'] ?? resp['data'];
      if (raw is List && mounted) {
        final list = raw
            .whereType<Map>()
            .map((e) => Map<String, dynamic>.from(e))
            .where((e) => (e['id'] as num?) != null)
            .toList();
        setState(() {
          _subjects = list;
          _selectedSubjectId =
              list.isNotEmpty ? (list.first['id'] as num).toInt() : null;
        });
      }
    } catch (_) {}
  }

  Future<void> _startBotBattle() async {
    if (_busy) return;
    if (_selectedSubjectId == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Select an exam and subject first.')),
      );
      return;
    }
    setState(() => _busy = true);
    try {
      final resp = await SuiteServices.instance.exams.createBotBattle(
        subjectId: _selectedSubjectId!,
        stake: _selectedStake,
      );
      if (!mounted) return;
      final battleId = (resp['id'] ?? resp['battleId'] ?? '').toString();
      if (battleId.isEmpty) {
        throw ApiException(500, 'Battle ID missing in server response');
      }
      await Navigator.push(
        context,
        MaterialPageRoute(
          builder: (_) => ExamsBattleMatchPage(battleId: battleId),
        ),
      );
      if (!mounted) return;
      await _loadBattleMode();
      widget.onRefreshParent?.call();
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.message)),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Could not start battle: $e')),
      );
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _joinQuickMatch() async {
    if (_busy) return;
    if (_selectedSubjectId == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Select an exam and subject first.')),
      );
      return;
    }
    setState(() {
      _busy = true;
      _searchingQueue = true;
    });
    try {
      final resp = await SuiteServices.instance.exams.joinBattleQueue(
        subjectId: _selectedSubjectId!,
        stake: _selectedStake,
      );
      if (!mounted) return;
      final status = (resp['status'] ?? '').toString();
      final battleId = (resp['battleId'] ?? '').toString();
      if (status == 'found' && battleId.isNotEmpty) {
        setState(() => _searchingQueue = false);
        await Navigator.push(
          context,
          MaterialPageRoute(
            builder: (_) => ExamsBattleMatchPage(battleId: battleId),
          ),
        );
        await _loadBattleMode();
        widget.onRefreshParent?.call();
      } else {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text(
              'Queued for 1v1 match! Waiting for an opponent at this stake.',
            ),
          ),
        );
      }
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _searchingQueue = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.message)),
      );
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _openCreateRoomSheet() async {
    if (_selectedSubjectId == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Select an exam and subject first.')),
      );
      return;
    }
    int maxPlayers = 2;
    int qCount = 10;
    int duration = 60;
    bool isPublic = true;

    final created = await showModalBottomSheet<Map<String, dynamic>>(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
      ),
      builder: (ctx) {
        return StatefulBuilder(
          builder: (ctx, setSheetState) {
            return Padding(
              padding: EdgeInsets.fromLTRB(
                  20, 20, 20, 24 + MediaQuery.of(ctx).viewInsets.bottom),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Create Battle Room',
                    style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900),
                  ),
                  const SizedBox(height: 14),
                  const Text('Max Players',
                      style: TextStyle(fontWeight: FontWeight.w700)),
                  const SizedBox(height: 6),
                  Wrap(
                    spacing: 8,
                    children: [2, 4, 6].map((n) {
                      return ChoiceChip(
                        label: Text('$n Players'),
                        selected: maxPlayers == n,
                        onSelected: (_) => setSheetState(() => maxPlayers = n),
                      );
                    }).toList(),
                  ),
                  const SizedBox(height: 12),
                  const Text('Questions & Time',
                      style: TextStyle(fontWeight: FontWeight.w700)),
                  const SizedBox(height: 6),
                  Wrap(
                    spacing: 8,
                    children: [5, 10, 15].map((q) {
                      return ChoiceChip(
                        label: Text('$q Qs'),
                        selected: qCount == q,
                        onSelected: (_) => setSheetState(() => qCount = q),
                      );
                    }).toList(),
                  ),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 8,
                    children: [60, 90, 120].map((d) {
                      return ChoiceChip(
                        label: Text('${d}s'),
                        selected: duration == d,
                        onSelected: (_) => setSheetState(() => duration = d),
                      );
                    }).toList(),
                  ),
                  SwitchListTile(
                    contentPadding: EdgeInsets.zero,
                    title: const Text('Public Lobby Room'),
                    value: isPublic,
                    onChanged: (v) => setSheetState(() => isPublic = v),
                  ),
                  const SizedBox(height: 10),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton(
                      onPressed: () => Navigator.pop(ctx, {
                        'subjectId': _selectedSubjectId!,
                        'stake': _selectedStake,
                        'maxParticipants': maxPlayers,
                        'questionCount': qCount,
                        'duration': duration,
                        'isPublic': isPublic,
                        'randomizeOrder': true,
                        'soundActivated': true,
                      }),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppColors.royalBlue,
                        foregroundColor: Colors.white,
                        padding: const EdgeInsets.symmetric(vertical: 14),
                      ),
                      child: const Text('Create Room',
                          style: TextStyle(fontWeight: FontWeight.w800)),
                    ),
                  ),
                ],
              ),
            );
          },
        );
      },
    );

    if (created == null || !mounted) return;
    setState(() => _busy = true);
    try {
      final resp = await SuiteServices.instance.exams.createBattle(created);
      if (!mounted) return;
      final id = (resp['id'] ?? '').toString();
      if (id.isEmpty) return;
      await Navigator.push(
        context,
        MaterialPageRoute(
          builder: (_) => ExamsBattleLobbyPage(battleId: id, isHost: true),
        ),
      );
      await _loadBattleMode();
      widget.onRefreshParent?.call();
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.message)),
      );
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _joinByCodeOrId(String idOrCode) async {
    final code = idOrCode.trim();
    if (_busy || code.isEmpty) return;
    setState(() => _busy = true);
    try {
      await SuiteServices.instance.exams.joinBattle(code);
      if (!mounted) return;
      _roomCodeController.clear();
      await Navigator.push(
        context,
        MaterialPageRoute(
          builder: (_) => ExamsBattleLobbyPage(battleId: code, isHost: false),
        ),
      );
      await _loadBattleMode();
      widget.onRefreshParent?.call();
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.message)),
      );
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return RefreshIndicator(
      onRefresh: _loadBattleMode,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 32),
        children: [
          _buildSetupCard(),
          const SizedBox(height: 16),
          _buildJoinCodeCard(),
          const SizedBox(height: 16),
          _buildActiveBattlesCard(),
          if (_battleHistory.isNotEmpty) ...[
            const SizedBox(height: 16),
            _buildHistoryCard(),
          ],
          if (_loading)
            const Padding(
              padding: EdgeInsets.only(top: 16),
              child: Center(child: CircularProgressIndicator()),
            ),
        ],
      ),
    );
  }

  Widget _buildSetupCard() {
    return MotionRise(
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          gradient: const LinearGradient(
            colors: [Color(0xFF1E1B4B), Color(0xFF4338CA)],
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
          ),
          borderRadius: BorderRadius.circular(18),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Icon(Icons.sports_kabaddi_rounded,
                    color: Color(0xFFFBBF24)),
                const SizedBox(width: 8),
                const Expanded(
                  child: Text(
                    'Battle Mode',
                    style: TextStyle(
                      color: Colors.white,
                      fontWeight: FontWeight.w800,
                      fontSize: 17,
                    ),
                  ),
                ),
                if (widget.onBuyCoins != null)
                  TextButton.icon(
                    onPressed: widget.onBuyCoins,
                    icon: const Icon(
                      Icons.monetization_on_rounded,
                      color: Color(0xFFFDE68A),
                      size: 16,
                    ),
                    label: Text(
                      '${widget.coinBalance} Coins',
                      style: const TextStyle(
                        color: Color(0xFFFDE68A),
                        fontWeight: FontWeight.w700,
                        fontSize: 12,
                      ),
                    ),
                  ),
              ],
            ),
            const SizedBox(height: 6),
            Text(
              'Challenge Scholars AI Bot, queue 1v1, or host a custom quiz room.',
              style: TextStyle(
                color: Colors.white.withValues(alpha: 0.85),
                fontSize: 12.5,
              ),
            ),
            if (_exams.isNotEmpty) ...[
              const SizedBox(height: 12),
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: _exams.map((ex) {
                    final id = (ex['dbId'] ?? ex['id'] ?? '').toString().trim();
                    final name = (ex['name'] ?? 'Exam').toString();
                    final selected = _selectedExamId == id;
                    return Padding(
                      padding: const EdgeInsets.only(right: 6),
                      child: ChoiceChip(
                        label: Text(name),
                        selected: selected,
                        onSelected: (_) {
                          setState(() => _selectedExamId = id);
                          _loadSubjectsForExam(id);
                        },
                        selectedColor: const Color(0xFFFBBF24),
                        backgroundColor: Colors.white.withValues(alpha: 0.14),
                        labelStyle: TextStyle(
                          color:
                              selected ? const Color(0xFF1E1B4B) : Colors.white,
                          fontWeight: FontWeight.w700,
                          fontSize: 11.5,
                        ),
                      ),
                    );
                  }).toList(),
                ),
              ),
            ],
            if (_subjects.isNotEmpty) ...[
              const SizedBox(height: 10),
              DropdownButtonFormField<int>(
                value: _selectedSubjectId,
                dropdownColor: const Color(0xFF1E1B4B),
                style: const TextStyle(
                    color: Colors.white, fontWeight: FontWeight.w700),
                decoration: InputDecoration(
                  filled: true,
                  fillColor: Colors.white.withValues(alpha: 0.14),
                  contentPadding:
                      const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(12),
                    borderSide: BorderSide.none,
                  ),
                ),
                items: _subjects.map((s) {
                  final id = (s['id'] as num).toInt();
                  final name = (s['name'] ?? 'Subject').toString();
                  return DropdownMenuItem<int>(value: id, child: Text(name));
                }).toList(),
                onChanged: (v) => setState(() => _selectedSubjectId = v),
              ),
            ],
            const SizedBox(height: 10),
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  const Text(
                    'Stake:',
                    style: TextStyle(
                      color: Colors.white,
                      fontWeight: FontWeight.w700,
                      fontSize: 12,
                    ),
                  ),
                  const SizedBox(width: 8),
                  ..._stakes.map((s) {
                    final selected = _selectedStake == s;
                    return Padding(
                      padding: const EdgeInsets.only(right: 6),
                      child: ChoiceChip(
                        label: Text(s == 0 ? 'Free' : '$s Coins'),
                        selected: selected,
                        onSelected: (_) => setState(() => _selectedStake = s),
                        selectedColor: Colors.white,
                        backgroundColor: Colors.white.withValues(alpha: 0.14),
                        labelStyle: TextStyle(
                          color:
                              selected ? const Color(0xFF1E1B4B) : Colors.white,
                          fontWeight: FontWeight.w700,
                          fontSize: 11,
                        ),
                      ),
                    );
                  }),
                ],
              ),
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: ElevatedButton.icon(
                    onPressed: _busy ? null : _startBotBattle,
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFFFBBF24),
                      foregroundColor: const Color(0xFF1E1B4B),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                    icon: const Icon(Icons.smart_toy_rounded, size: 18),
                    label: const Text(
                      'Battle Computer',
                      style: TextStyle(fontWeight: FontWeight.w800),
                    ),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: _busy ? null : _joinQuickMatch,
                    style: OutlinedButton.styleFrom(
                      foregroundColor: Colors.white,
                      side: BorderSide(
                          color: Colors.white.withValues(alpha: 0.55)),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                    icon: const Icon(Icons.people_alt_rounded, size: 18),
                    label: Text(
                      _searchingQueue ? 'Searching...' : '1v1 Quick Match',
                      style: const TextStyle(fontWeight: FontWeight.w700),
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 8),
            SizedBox(
              width: double.infinity,
              child: OutlinedButton.icon(
                onPressed: _busy ? null : _openCreateRoomSheet,
                style: OutlinedButton.styleFrom(
                  foregroundColor: Colors.white,
                  side: BorderSide(color: Colors.white.withValues(alpha: 0.35)),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                ),
                icon: const Icon(Icons.add_box_outlined, size: 18),
                label: const Text(
                  'Create Room',
                  style: TextStyle(fontWeight: FontWeight.w700),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildJoinCodeCard() {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.borderLight),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Join by Room Code',
            style: TextStyle(
              fontWeight: FontWeight.w800,
              fontSize: 15,
              color: AppColors.textPrimary,
            ),
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _roomCodeController,
                  decoration: InputDecoration(
                    hintText: 'Enter 6-digit code',
                    isDense: true,
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 10),
              ElevatedButton(
                onPressed:
                    _busy ? null : () => _joinByCodeOrId(_roomCodeController.text),
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.royalBlue,
                  foregroundColor: Colors.white,
                ),
                child: const Text('Join'),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildActiveBattlesCard() {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.borderLight),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Active Public Battles',
            style: TextStyle(
              fontWeight: FontWeight.w800,
              fontSize: 15,
              color: AppColors.textPrimary,
            ),
          ),
          const SizedBox(height: 8),
          if (_activeBattles.isEmpty)
            const Text(
              'No open public rooms right now. Start a Computer Battle or Create Room above.',
              style: TextStyle(color: AppColors.textSecondary, fontSize: 12.5),
            )
          else
            ..._activeBattles.take(6).map((b) {
              final id = (b['id'] ?? '').toString();
              final subj = b['subject'] is Map
                  ? (b['subject']['name'] ?? 'Subject').toString()
                  : 'Battle';
              final stake = (b['stakePerPlayer'] ?? b['stake'] ?? 0).toString();
              final parts = b['participants'] is List
                  ? (b['participants'] as List).length
                  : 1;
              final maxP = (b['maxParticipants'] ?? 2).toString();
              return ListTile(
                contentPadding: EdgeInsets.zero,
                title: Text(
                  '$subj Duel',
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
                subtitle: Text('$parts/$maxP players • $stake Coins'),
                trailing: OutlinedButton(
                  onPressed: _busy ? null : () => _joinByCodeOrId(id),
                  child: const Text('Join'),
                ),
              );
            }),
        ],
      ),
    );
  }

  Widget _buildHistoryCard() {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.borderLight),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Recent Battle History',
            style: TextStyle(
              fontWeight: FontWeight.w800,
              fontSize: 15,
              color: AppColors.textPrimary,
            ),
          ),
          const SizedBox(height: 8),
          ..._battleHistory.take(5).map((h) {
            final battle = h['battle'] is Map ? h['battle'] as Map : const {};
            final subj = battle['subject'] is Map
                ? (battle['subject']['name'] ?? 'Battle').toString()
                : 'Battle';
            final score = (h['score'] ?? 0).toString();
            final status =
                (h['status'] ?? battle['status'] ?? 'Completed').toString();
            return ListTile(
              dense: true,
              contentPadding: EdgeInsets.zero,
              leading: const Icon(Icons.history_rounded, size: 18),
              title: Text(subj),
              subtitle: Text('Score: $score'),
              trailing: Text(
                status.toUpperCase(),
                style:
                    const TextStyle(fontWeight: FontWeight.w700, fontSize: 11),
              ),
            );
          }),
        ],
      ),
    );
  }
}
