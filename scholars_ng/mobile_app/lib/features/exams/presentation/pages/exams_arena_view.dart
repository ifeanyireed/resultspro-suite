import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../../core/network/api_client.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/framer_motion.dart';

/// ExamsPRO Phase 2 Arena tab:
/// - Quick 1v1 Queue & Bot Battles
/// - Active Battles & Recent Battle History
/// - Weekly Tournaments (registration + rankings)
/// - Live Quiz Rooms + SSO handoff to Web Arena
class ExamsArenaView extends StatefulWidget {
  final int coinBalance;
  final VoidCallback? onBuyCoins;
  final VoidCallback? onRefreshParent;

  const ExamsArenaView({
    super.key,
    required this.coinBalance,
    this.onBuyCoins,
    this.onRefreshParent,
  });

  @override
  State<ExamsArenaView> createState() => _ExamsArenaViewState();
}

class _ExamsArenaViewState extends State<ExamsArenaView> {
  bool _loading = false;
  bool _busyAction = false;

  String _selectedSubject = 'mathematics';
  int _selectedStake = 10;

  List<Map<String, dynamic>> _activeBattles = const [];
  List<Map<String, dynamic>> _battleHistory = const [];
  Map<String, dynamic>? _currentTournament;
  List<Map<String, dynamic>> _tournamentRankings = const [];
  List<Map<String, dynamic>> _liveRooms = const [];

  static const _subjects = <String>[
    'mathematics',
    'english',
    'physics',
    'chemistry',
    'biology',
  ];

  static const _stakes = <int>[10, 25, 50];

  @override
  void initState() {
    super.initState();
    if (SessionContext.instance.isAuthenticated) {
      _loadArena();
    }
  }

  Future<void> _loadArena() async {
    if (!mounted) return;
    setState(() => _loading = true);
    final exams = SuiteServices.instance.exams;

    final results = await Future.wait([
      exams.getActiveBattles().catchError((_) => <String, dynamic>{}),
      exams.getBattleHistory().catchError((_) => <String, dynamic>{}),
      exams.getCurrentTournament().catchError((_) => <String, dynamic>{}),
      exams.getActiveLiveRooms().catchError((_) => <String, dynamic>{}),
    ]);

    if (!mounted) return;

    final activeRaw =
        results[0]['data'] ?? results[0]['battles'] ?? results[0]['items'];
    final historyRaw =
        results[1]['data'] ?? results[1]['history'] ?? results[1]['battles'];
    final tourneyRaw = results[2]['tournament'] ?? results[2]['data'];
    final liveRaw =
        results[3]['data'] ?? results[3]['rooms'] ?? results[3]['liveRooms'];

    Map<String, dynamic>? tournament;
    if (tourneyRaw is Map) {
      tournament = Map<String, dynamic>.from(tourneyRaw);
    }

    List<Map<String, dynamic>> rankings = const [];
    final tid = (tournament?['id'] ?? '').toString();
    if (tid.isNotEmpty) {
      try {
        final rankResp = await exams.getTournamentRankings(tid);
        final rRaw = rankResp['rankings'] ?? rankResp['data'];
        if (rRaw is List) {
          rankings = rRaw
              .whereType<Map>()
              .map((e) => Map<String, dynamic>.from(e))
              .toList();
        }
      } catch (_) {}
    }

    if (!mounted) return;
    setState(() {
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
      _currentTournament = tournament;
      _tournamentRankings = rankings;
      _liveRooms = liveRaw is List
          ? liveRaw
              .whereType<Map>()
              .map((e) => Map<String, dynamic>.from(e))
              .toList()
          : const [];
      _loading = false;
    });
  }

  Future<void> _launchWebArena(String path) async {
    String url = 'https://exams.resultspro.ng$path';
    if (SessionContext.instance.isAuthenticated) {
      try {
        final sso = await SuiteServices.instance.users.createSsoCode();
        final code = (sso['code'] ?? sso['sso_code'] ?? '').toString();
        if (code.isNotEmpty) {
          final sep = url.contains('?') ? '&' : '?';
          url = '$url${sep}sso_code=${Uri.encodeComponent(code)}';
        }
      } catch (_) {
        // Launch without SSO code if offline/unavailable
      }
    }
    final uri = Uri.parse(url);
    await launchUrl(uri, mode: LaunchMode.externalApplication);
  }

  Future<void> _startBotBattle() async {
    if (_busyAction) return;
    setState(() => _busyAction = true);
    try {
      final resp = await SuiteServices.instance.exams.createBotBattle(
        subjectId: _selectedSubject,
        stake: _selectedStake,
      );
      if (!mounted) return;
      final battleId =
          (resp['battleId'] ?? resp['id'] ?? (resp['battle']?['id']) ?? '')
              .toString();
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            battleId.isNotEmpty
                ? 'Bot Battle ready ($battleId)!'
                : 'Bot Battle created!',
          ),
          action: SnackBarAction(
            label: 'Open Arena',
            onPressed: () => _launchWebArena('/battle-mode'),
          ),
        ),
      );
      await _loadArena();
      widget.onRefreshParent?.call();
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.message)),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Could not start bot battle: $e')),
      );
    } finally {
      if (mounted) setState(() => _busyAction = false);
    }
  }

  Future<void> _joinQueue() async {
    if (_busyAction) return;
    setState(() => _busyAction = true);
    try {
      final resp = await SuiteServices.instance.exams.joinBattleQueue(
        subjectId: _selectedSubject,
        stake: _selectedStake,
      );
      if (!mounted) return;
      final matched = resp['matched'] == true;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            matched
                ? 'Opponent matched! Launch Arena to play.'
                : 'Joined 1v1 matchmaking queue for $_selectedSubject.',
          ),
          action: SnackBarAction(
            label: 'Open Arena',
            onPressed: () => _launchWebArena('/battle-mode'),
          ),
        ),
      );
      await _loadArena();
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.message)),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Matchmaking failed: $e')),
      );
    } finally {
      if (mounted) setState(() => _busyAction = false);
    }
  }

  Future<void> _joinBattle(String battleId) async {
    if (_busyAction || battleId.isEmpty) return;
    setState(() => _busyAction = true);
    try {
      await SuiteServices.instance.exams.joinBattle(battleId);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Joined battle! Opening live arena...')),
      );
      await _launchWebArena('/battle-mode');
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.message)),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Could not join battle: $e')),
      );
    } finally {
      if (mounted) setState(() => _busyAction = false);
    }
  }

  Future<void> _registerTournament(String tournamentId) async {
    if (_busyAction || tournamentId.isEmpty) return;
    setState(() => _busyAction = true);
    try {
      await SuiteServices.instance.exams.registerForTournament(tournamentId);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Registered for tournament!')),
      );
      await _loadArena();
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.message)),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Registration failed: $e')),
      );
    } finally {
      if (mounted) setState(() => _busyAction = false);
    }
  }

  Future<void> _joinLiveRoom(String roomId) async {
    if (_busyAction || roomId.isEmpty) return;
    setState(() => _busyAction = true);
    try {
      await SuiteServices.instance.exams.joinLiveRoom(roomId);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Joined live room!')),
      );
      await _launchWebArena('/live');
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.message)),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Could not join live room: $e')),
      );
    } finally {
      if (mounted) setState(() => _busyAction = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return RefreshIndicator(
      onRefresh: _loadArena,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 32),
        children: [
          _buildQuickArenaCard(),
          const SizedBox(height: 16),
          _buildTournamentCard(),
          const SizedBox(height: 16),
          _buildLiveRoomsSection(),
          const SizedBox(height: 16),
          _buildActiveBattlesSection(),
          if (_battleHistory.isNotEmpty) ...[
            const SizedBox(height: 16),
            _buildHistorySection(),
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

  Widget _buildQuickArenaCard() {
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
                const Icon(Icons.bolt_rounded, color: Color(0xFFFBBF24)),
                const SizedBox(width: 8),
                const Expanded(
                  child: Text(
                    '1v1 Battle Arena',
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
              'Challenge an AI Bot or queue into a live 1v1 quiz duel.',
              style: TextStyle(
                color: Colors.white.withValues(alpha: 0.85),
                fontSize: 12.5,
              ),
            ),
            const SizedBox(height: 12),
            Wrap(
              spacing: 6,
              runSpacing: 6,
              children: _subjects.map((sub) {
                final selected = _selectedSubject == sub;
                return ChoiceChip(
                  label: Text(sub.toUpperCase()),
                  selected: selected,
                  onSelected: (_) => setState(() => _selectedSubject = sub),
                  selectedColor: const Color(0xFFFBBF24),
                  backgroundColor: Colors.white.withValues(alpha: 0.14),
                  labelStyle: TextStyle(
                    color: selected ? const Color(0xFF1E1B4B) : Colors.white,
                    fontWeight: FontWeight.w700,
                    fontSize: 11,
                  ),
                );
              }).toList(),
            ),
            const SizedBox(height: 10),
            Row(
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
                      label: Text('$s Coins'),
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
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: ElevatedButton.icon(
                    onPressed: _busyAction ? null : _startBotBattle,
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFFFBBF24),
                      foregroundColor: const Color(0xFF1E1B4B),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                    icon: const Icon(Icons.smart_toy_rounded, size: 18),
                    label: const Text(
                      'Battle AI Bot',
                      style: TextStyle(fontWeight: FontWeight.w800),
                    ),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: _busyAction ? null : _joinQueue,
                    style: OutlinedButton.styleFrom(
                      foregroundColor: Colors.white,
                      side: BorderSide(
                        color: Colors.white.withValues(alpha: 0.55),
                      ),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                    icon: const Icon(Icons.people_alt_rounded, size: 18),
                    label: const Text(
                      '1v1 Queue',
                      style: TextStyle(fontWeight: FontWeight.w700),
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 8),
            SizedBox(
              width: double.infinity,
              child: TextButton.icon(
                onPressed: () => _launchWebArena('/battle-mode'),
                icon: const Icon(
                  Icons.open_in_new_rounded,
                  color: Colors.white70,
                  size: 16,
                ),
                label: const Text(
                  'Open Full Web Arena',
                  style: TextStyle(
                    color: Colors.white,
                    fontWeight: FontWeight.w600,
                    fontSize: 12.5,
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildTournamentCard() {
    final t = _currentTournament;
    final title = (t?['title'] ?? t?['name'] ?? 'Weekly Scholars Tournament')
        .toString();
    final prize = (t?['prizePool'] ?? t?['prize'] ?? '500 Coins').toString();
    final tid = (t?['id'] ?? '').toString();
    final registered = t?['isRegistered'] == true || t?['registered'] == true;

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: const Color(0xFFFEF3C7),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: const Icon(
                  Icons.emoji_events_rounded,
                  color: Color(0xFFD97706),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: const TextStyle(
                        fontWeight: FontWeight.w800,
                        fontSize: 15,
                        color: AppColors.textPrimary,
                      ),
                    ),
                    Text(
                      'Prize Pool: $prize',
                      style: const TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 12,
                      ),
                    ),
                  ],
                ),
              ),
              if (tid.isNotEmpty)
                ElevatedButton(
                  onPressed:
                      registered || _busyAction ? null : () => _registerTournament(tid),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.royalBlue,
                    foregroundColor: Colors.white,
                  ),
                  child: Text(registered ? 'Joined' : 'Register'),
                ),
            ],
          ),
          if (_tournamentRankings.isNotEmpty) ...[
            const SizedBox(height: 12),
            const Text(
              'Top Rankings',
              style: TextStyle(
                fontWeight: FontWeight.w700,
                fontSize: 12.5,
                color: AppColors.textSecondary,
              ),
            ),
            const SizedBox(height: 6),
            ..._tournamentRankings.take(5).toList().asMap().entries.map((e) {
              final item = e.value;
              final name =
                  (item['name'] ?? item['username'] ?? 'Scholar').toString();
              final pts = (item['points'] ?? item['score'] ?? 0).toString();
              return Padding(
                padding: const EdgeInsets.symmetric(vertical: 3),
                child: Row(
                  children: [
                    Text(
                      '#${e.key + 1}',
                      style: const TextStyle(
                        fontWeight: FontWeight.w800,
                        color: AppColors.royalBlue,
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        name,
                        style: const TextStyle(fontWeight: FontWeight.w600),
                      ),
                    ),
                    Text(
                      '$pts pts',
                      style: const TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 12,
                      ),
                    ),
                  ],
                ),
              );
            }),
          ],
        ],
      ),
    );
  }

  Widget _buildLiveRoomsSection() {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(Icons.live_tv_rounded, color: Color(0xFFDC2626)),
              const SizedBox(width: 8),
              const Expanded(
                child: Text(
                  'Live Quiz Rooms',
                  style: TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 15,
                    color: AppColors.textPrimary,
                  ),
                ),
              ),
              TextButton(
                onPressed: () => _launchWebArena('/live'),
                child: const Text('Browse Live'),
              ),
            ],
          ),
          const SizedBox(height: 8),
          if (_liveRooms.isEmpty)
            const Text(
              'No live rooms active right now. Check back soon or open Live Lobby.',
              style: TextStyle(color: AppColors.textSecondary, fontSize: 12.5),
            )
          else
            ..._liveRooms.map((room) {
              final id = (room['id'] ?? '').toString();
              final title = (room['title'] ?? 'Live Quiz Room').toString();
              final host = (room['hostName'] ?? room['host'] ?? 'Host').toString();
              final count = (room['participantCount'] ?? 0).toString();
              return ListTile(
                contentPadding: EdgeInsets.zero,
                title: Text(
                  title,
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
                subtitle: Text('Host: $host • $count players'),
                trailing: ElevatedButton(
                  onPressed: _busyAction ? null : () => _joinLiveRoom(id),
                  child: const Text('Join'),
                ),
              );
            }),
        ],
      ),
    );
  }

  Widget _buildActiveBattlesSection() {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0)),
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
              'No open battles right now. Start a Bot Battle or join the 1v1 Queue above.',
              style: TextStyle(color: AppColors.textSecondary, fontSize: 12.5),
            )
          else
            ..._activeBattles.take(6).map((b) {
              final id = (b['id'] ?? '').toString();
              final subject =
                  (b['subjectId'] ?? b['subject'] ?? 'General').toString();
              final stake = (b['stake'] ?? 10).toString();
              return ListTile(
                contentPadding: EdgeInsets.zero,
                title: Text(
                  '${subject.toUpperCase()} Duel',
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
                subtitle: Text('Stake: $stake Coins'),
                trailing: OutlinedButton(
                  onPressed: _busyAction ? null : () => _joinBattle(id),
                  child: const Text('Join'),
                ),
              );
            }),
        ],
      ),
    );
  }

  Widget _buildHistorySection() {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0)),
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
            final subject =
                (h['subjectId'] ?? h['subject'] ?? 'Battle').toString();
            final result = (h['result'] ?? h['status'] ?? 'Completed').toString();
            return ListTile(
              dense: true,
              contentPadding: EdgeInsets.zero,
              leading: const Icon(Icons.history_rounded, size: 18),
              title: Text(subject.toUpperCase()),
              trailing: Text(
                result,
                style: const TextStyle(
                  fontWeight: FontWeight.w700,
                  fontSize: 12,
                ),
              ),
            );
          }),
        ],
      ),
    );
  }
}
