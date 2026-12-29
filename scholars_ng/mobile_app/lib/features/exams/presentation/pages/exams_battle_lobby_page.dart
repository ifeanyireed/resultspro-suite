import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../../core/network/api_client.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/modern_page_chrome.dart';
import 'exams_battle_match_page.dart';

/// Waiting room lobby for created/joined custom Battle Mode rooms.
class ExamsBattleLobbyPage extends StatefulWidget {
  final String battleId;
  final bool isHost;

  const ExamsBattleLobbyPage({
    super.key,
    required this.battleId,
    this.isHost = false,
  });

  @override
  State<ExamsBattleLobbyPage> createState() => _ExamsBattleLobbyPageState();
}

class _ExamsBattleLobbyPageState extends State<ExamsBattleLobbyPage> {
  bool _loading = true;
  bool _busy = false;
  Map<String, dynamic> _battle = const {};
  Timer? _pollTimer;

  @override
  void initState() {
    super.initState();
    _fetchBattle();
    _pollTimer = Timer.periodic(
      const Duration(milliseconds: 2500),
      (_) => _fetchBattle(silent: true),
    );
  }

  @override
  void dispose() {
    _pollTimer?.cancel();
    super.dispose();
  }

  Future<void> _fetchBattle({bool silent = false}) async {
    if (!silent && mounted) setState(() => _loading = true);
    try {
      final resp =
          await SuiteServices.instance.exams.getBattleById(widget.battleId);
      if (!mounted) return;
      final status = (resp['status'] ?? 'waiting').toString();
      if (status == 'active') {
        _pollTimer?.cancel();
        Navigator.pushReplacement(
          context,
          MaterialPageRoute(
            builder: (_) => ExamsBattleMatchPage(
              battleId: (resp['id'] ?? widget.battleId).toString(),
              initialBattle: resp,
            ),
          ),
        );
        return;
      }
      setState(() {
        _battle = resp;
        _loading = false;
      });
    } catch (_) {
      if (mounted && !silent) setState(() => _loading = false);
    }
  }

  Future<void> _startBattle() async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      final id = (_battle['id'] ?? widget.battleId).toString();
      await SuiteServices.instance.exams.startBattle(id);
      if (!mounted) return;
      await _fetchBattle(silent: true);
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.message)),
      );
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _leaveRoom() async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      final id = (_battle['id'] ?? widget.battleId).toString();
      await SuiteServices.instance.exams.leaveBattle(id);
    } catch (_) {
      // Allow pop even if room already closed
    } finally {
      if (mounted) {
        setState(() => _busy = false);
        Navigator.pop(context, true);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final roomCode = (_battle['roomCode'] ?? '------').toString();
    final stake = (_battle['stakePerPlayer'] ?? 0).toString();
    final maxP = (_battle['maxParticipants'] as num?)?.toInt() ?? 2;
    final subj = _battle['subject'] is Map ? _battle['subject'] as Map : const {};
    final subjName = (subj['name'] ?? 'Battle Subject').toString();
    final participants = _battle['participants'] is List
        ? (_battle['participants'] as List).whereType<Map>().toList()
        : const <Map>[];

    return Scaffold(
      backgroundColor: AppColors.surfaceLight,
      appBar: const ModernSubpageAppBar(
        title: 'Battle Lobby',
        subtitle: 'Waiting for players to join',
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              padding: const EdgeInsets.all(20),
              children: [
                Container(
                  padding: const EdgeInsets.all(20),
                  decoration: BoxDecoration(
                    gradient: const LinearGradient(
                      colors: [Color(0xFF0A154A), Color(0xFF146EF5)],
                    ),
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: Column(
                    children: [
                      const Text(
                        'ROOM CODE',
                        style: TextStyle(
                          color: Colors.white70,
                          fontSize: 11,
                          fontWeight: FontWeight.w800,
                          letterSpacing: 1.1,
                        ),
                      ),
                      const SizedBox(height: 6),
                      InkWell(
                        onTap: () {
                          Clipboard.setData(ClipboardData(text: roomCode));
                          ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(content: Text('Room code copied!')),
                          );
                        },
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text(
                              roomCode,
                              style: const TextStyle(
                                color: Color(0xFFFBBF24),
                                fontSize: 32,
                                fontWeight: FontWeight.w900,
                                letterSpacing: 4,
                              ),
                            ),
                            const SizedBox(width: 8),
                            const Icon(Icons.copy_rounded,
                                color: Colors.white70, size: 18),
                          ],
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        '$subjName • Stake: $stake Coins',
                        style: const TextStyle(
                          color: Colors.white,
                          fontWeight: FontWeight.w700,
                          fontSize: 13,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 18),
                Card(
                  shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(18)),
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Players (${participants.length}/$maxP)',
                          style: const TextStyle(
                            fontWeight: FontWeight.w800,
                            fontSize: 15,
                            color: AppColors.textPrimary,
                          ),
                        ),
                        const SizedBox(height: 10),
                        if (participants.isEmpty)
                          const Text('Waiting for participants...')
                        else
                          ...participants.map((p) {
                            final u = p['user'] is Map
                                ? p['user'] as Map
                                : const {};
                            final name =
                                (u['full_name'] ?? u['name'] ?? 'Scholar')
                                    .toString();
                            return ListTile(
                              dense: true,
                              contentPadding: EdgeInsets.zero,
                              leading: const CircleAvatar(
                                radius: 16,
                                child: Icon(Icons.person_rounded, size: 18),
                              ),
                              title: Text(name,
                                  style: const TextStyle(
                                      fontWeight: FontWeight.w700)),
                              trailing: const Text('Ready',
                                  style: TextStyle(
                                      color: AppColors.success,
                                      fontWeight: FontWeight.w700,
                                      fontSize: 12)),
                            );
                          }),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 20),
                if (widget.isHost)
                  ElevatedButton.icon(
                    onPressed:
                        (_busy || participants.length < 2) ? null : _startBattle,
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.royalBlue,
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(vertical: 14),
                      shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(14)),
                    ),
                    icon: const Icon(Icons.play_arrow_rounded),
                    label: Text(
                      participants.length < 2
                          ? 'Need at least 2 players to start'
                          : 'Start Battle Now',
                      style: const TextStyle(fontWeight: FontWeight.w800),
                    ),
                  ),
                const SizedBox(height: 10),
                OutlinedButton.icon(
                  onPressed: _busy ? null : _leaveRoom,
                  icon: const Icon(Icons.exit_to_app_rounded),
                  label: const Text('Leave Room & Refund'),
                ),
              ],
            ),
    );
  }
}
