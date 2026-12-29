import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/desktop_icons.dart';
import 'dashboard_helpers.dart';
import 'specialist_hub_shell.dart';

class PuzzleProHubView extends StatefulWidget {
  final String mode; // 'student', 'teacher', 'parent'
  final String wardName;
  final Map<String, dynamic> summaryData;

  const PuzzleProHubView({
    super.key,
    required this.mode,
    this.wardName = 'Ward',
    this.summaryData = const {},
  });

  @override
  State<PuzzleProHubView> createState() => _PuzzleProHubViewState();
}

class _PuzzleProHubViewState extends State<PuzzleProHubView> {
  static const Color _amber = Color(0xFFF59E0B);
  static const Map<int, String> _worldLabels = {
    1: 'World 1: Jungle Logic',
    2: 'World 2: Cyber Canyon',
    3: 'World 3: Deep Sea Rover',
    4: 'World 4: Orbital Station',
    5: 'World 5: Neural Nexus',
    6: 'World 6: Robotics Arena',
  };

  bool _loading = false;
  List<Map<String, dynamic>> _users = const [];

  @override
  void initState() {
    super.initState();
    _loadUsers();
  }

  Future<void> _loadUsers() async {
    final orgId = SessionContext.instance.tenantId;
    if (orgId.isEmpty) return;
    if (!mounted) return;
    setState(() => _loading = true);
    try {
      final resp = await SuiteServices.instance.users.getOrganisationUsers(orgId);
      if (!mounted) return;
      setState(() {
        _users = extractMapList(resp, ['users', 'data']);
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _loading = false);
    }
  }

  Future<void> _launchStudio() async {
    final uri = Uri.parse('https://puzzlepro.ng');
    if (await canLaunchUrl(uri)) {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isTeacher = widget.mode == 'teacher';
    final isParent = widget.mode == 'parent';

    final tabs = <SpecialistSubtab>[
      if (isTeacher)
        SpecialistSubtab(
          id: 'cohorts',
          label: 'Coding Cohorts',
          icon: Icons.groups_outlined,
          child: _buildCohortsTab(),
        )
      else if (isParent)
        SpecialistSubtab(
          id: 'cognitive',
          label: 'Cognitive Progress',
          icon: Icons.psychology_outlined,
          child: _buildParentCognitiveTab(),
        )
      else
        SpecialistSubtab(
          id: 'tracks',
          label: 'Learning Tracks',
          icon: Icons.code_rounded,
          child: _buildStudentTracksTab(),
        ),
      if (!isParent)
        SpecialistSubtab(
          id: 'adventures',
          label: 'PuzzlePRO Adventures',
          icon: Icons.extension_outlined,
          child: _buildAdventuresTab(),
        ),
      SpecialistSubtab(
        id: 'leaderboard',
        label: 'School XP Leaderboard',
        icon: Icons.emoji_events_outlined,
        child: _buildLeaderboardTab(),
      ),
    ];

    return SpecialistHubShell(
      badge: 'PuzzlePRO',
      title: isTeacher
          ? 'Coding Cohorts & School Progress'
          : 'Future Skills & Coding Path',
      subtitle:
          'Algorithmic problem solving, Blockly visual programming, and school coding leaderboards.',
      desktopIcon: DesktopIconName.puzzlePiece,
      accentColor: _amber,
      tabs: tabs,
    );
  }

  Widget _buildStudentTracksTab() {
    final track = (widget.summaryData['current_track'] ?? 'Visual Logic & Algorithms').toString();
    final stages = asInt(widget.summaryData['completed_stages'], 0);
    final badges = asInt(widget.summaryData['badges_earned'], 0);

    return RefreshIndicator(
      onRefresh: _loadUsers,
      color: _amber,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(parent: BouncingScrollPhysics()),
        padding: const EdgeInsets.fromLTRB(20, 4, 20, 100),
        children: [
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [Color(0xFFF59E0B), Color(0xFFEA580C)],
              ),
              borderRadius: BorderRadius.circular(24),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Row(
                  children: [
                    Icon(Icons.psychology_outlined, color: Colors.white, size: 22),
                    SizedBox(width: 8),
                    Text(
                      'ACTIVE CHALLENGE',
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w800,
                        color: Colors.white,
                        letterSpacing: 0.7,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                Text(
                  track,
                  style: const TextStyle(
                    fontSize: 19,
                    fontWeight: FontWeight.w800,
                    color: Colors.white,
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  '$stages stages completed · $badges badges earned across Worlds 1–6.',
                  style: TextStyle(
                    fontSize: 13,
                    color: Colors.white.withOpacity(0.9),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 18),
          const Text(
            'PuzzlePRO Worlds (1–6)',
            style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700, color: AppColors.textPrimary),
          ),
          const SizedBox(height: 10),
          ..._worldLabels.entries.map(
            (entry) => Container(
              margin: const EdgeInsets.only(bottom: 10),
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(18),
                border: Border.all(color: AppColors.borderLight),
              ),
              child: Row(
                children: [
                  Container(
                    width: 36,
                    height: 36,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: const Color(0xFFFFFBEB),
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Text(
                      'W${entry.key}',
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w800,
                        color: Color(0xFFD97706),
                      ),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      entry.value,
                      style: const TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w700,
                        color: AppColors.textPrimary,
                      ),
                    ),
                  ),
                  TextButton(
                    onPressed: _launchStudio,
                    child: const Text(
                      'Resume',
                      style: TextStyle(fontWeight: FontWeight.w700, color: Color(0xFFD97706)),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildParentCognitiveTab() {
    return ListView(
      physics: const BouncingScrollPhysics(),
      padding: const EdgeInsets.fromLTRB(20, 4, 20, 100),
      children: [
        Container(
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(24),
            border: Border.all(color: AppColors.borderLight),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                "${widget.wardName}'s Cognitive Progress",
                style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700, color: AppColors.textPrimary),
              ),
              const SizedBox(height: 4),
              Text(
                'Global standing: ${widget.summaryData['global_rank'] ?? 'Active'}',
                style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
              ),
              const SizedBox(height: 14),
              _metricLine('Cognitive Streak', '${asInt(widget.summaryData['cognitive_streak'], 0)} days'),
              _metricLine('Challenges Completed', '${asInt(widget.summaryData['challenges_completed'], 0)}'),
              _metricLine('Computational Score', '${asInt(widget.summaryData['computational_thinking_score'], 0)} XP'),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildCohortsTab() {
    final cohortsMap = <String, Map<String, dynamic>>{};
    var totalXp = 0;
    for (final u in _users) {
      final xp = asInt(u['total_xp'], 0);
      totalXp += xp;
      final group = (u['group_name'] ?? 'Default Cohort').toString().trim();
      final key = group.isEmpty ? 'Default Cohort' : group;
      final existing = cohortsMap[key] ??
          {
            'name': key,
            'worldId': asInt(u['assigned_world_id'], 1),
            'count': 0,
            'xp': 0,
          };
      existing['count'] = (existing['count'] as int) + 1;
      existing['xp'] = (existing['xp'] as int) + xp;
      cohortsMap[key] = existing;
    }

    return RefreshIndicator(
      onRefresh: _loadUsers,
      color: _amber,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(parent: BouncingScrollPhysics()),
        padding: const EdgeInsets.fromLTRB(20, 4, 20, 100),
        children: [
          if (_loading)
            const Padding(
              padding: EdgeInsets.only(bottom: 12),
              child: LinearProgressIndicator(minHeight: 3, color: _amber),
            ),
          Row(
            children: [
              _summaryChip('Learners', '${_users.length}'),
              const SizedBox(width: 8),
              _summaryChip('Total XP', formatCompactNumber(totalXp)),
              const SizedBox(width: 8),
              _summaryChip('Cohorts', '${cohortsMap.length}'),
            ],
          ),
          const SizedBox(height: 16),
          if (cohortsMap.isEmpty)
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(20),
                border: Border.all(color: AppColors.borderLight),
              ),
              child: const Text(
                'No coding cohorts synced for this campus yet. Pull down to refresh.',
                style: TextStyle(fontSize: 13, color: AppColors.textSecondary),
              ),
            )
          else
            ...cohortsMap.values.map((c) {
              final count = c['count'] as int;
              final avgXp = count > 0 ? ((c['xp'] as int) / count).round() : 0;
              final worldId = c['worldId'] as int;
              final pct = (avgXp / 3000).clamp(0.0, 1.0);
              return Container(
                margin: const EdgeInsets.only(bottom: 10),
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(18),
                  border: Border.all(color: AppColors.borderLight),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          c['name'].toString(),
                          style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
                        ),
                        Text(
                          '$count learners',
                          style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Color(0xFFD97706)),
                        ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text(
                      _worldLabels[worldId] ?? _worldLabels[1]!,
                      style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
                    ),
                    const SizedBox(height: 10),
                    LinearProgressIndicator(
                      value: pct,
                      minHeight: 6,
                      borderRadius: BorderRadius.circular(999),
                      color: _amber,
                      backgroundColor: const Color(0xFFFEF3C7),
                    ),
                  ],
                ),
              );
            }),
        ],
      ),
    );
  }

  Widget _buildAdventuresTab() {
    return ListView(
      physics: const BouncingScrollPhysics(),
      padding: const EdgeInsets.fromLTRB(20, 4, 20, 100),
      children: [
        Container(
          padding: const EdgeInsets.all(24),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(24),
            border: Border.all(color: AppColors.borderLight),
          ),
          child: Column(
            children: [
              Container(
                width: 60,
                height: 60,
                decoration: BoxDecoration(
                  color: const Color(0xFFFFFBEB),
                  borderRadius: BorderRadius.circular(18),
                ),
                child: const Icon(Icons.extension_outlined, color: _amber, size: 30),
              ),
              const SizedBox(height: 16),
              const Text(
                '636 Blockly Coding Adventures',
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 19, fontWeight: FontWeight.w800, color: AppColors.textPrimary),
              ),
              const SizedBox(height: 8),
              const Text(
                'Solve algorithmic puzzles, program autonomous sprites, dodge obstacles, and unlock worlds 1 through 6.',
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 13, color: AppColors.textSecondary, height: 1.45),
              ),
              const SizedBox(height: 20),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed: _launchStudio,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: _amber,
                    foregroundColor: Colors.white,
                    elevation: 0,
                    padding: const EdgeInsets.symmetric(vertical: 14),
                    shape: const StadiumBorder(),
                  ),
                  child: const Text(
                    'Launch Studio →',
                    style: TextStyle(fontWeight: FontWeight.w700, fontSize: 14),
                  ),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildLeaderboardTab() {
    final sorted = List<Map<String, dynamic>>.from(_users)
      ..sort((a, b) => asInt(b['total_xp'], 0).compareTo(asInt(a['total_xp'], 0)));

    return RefreshIndicator(
      onRefresh: _loadUsers,
      color: _amber,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(parent: BouncingScrollPhysics()),
        padding: const EdgeInsets.fromLTRB(20, 4, 20, 100),
        children: [
          if (_loading)
            const Padding(
              padding: EdgeInsets.only(bottom: 12),
              child: LinearProgressIndicator(minHeight: 3, color: _amber),
            ),
          if (sorted.isEmpty)
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(20),
                border: Border.all(color: AppColors.borderLight),
              ),
              child: const Text(
                'No school XP records synced yet. Complete coding adventures to appear on the leaderboard.',
                style: TextStyle(fontSize: 13, color: AppColors.textSecondary),
              ),
            )
          else
            ...sorted.take(15).toList().asMap().entries.map((entry) {
              final rank = entry.key + 1;
              final u = entry.value;
              final name = (u['username'] ?? u['full_name'] ?? 'Scholar').toString();
              final xp = asInt(u['total_xp'], 0);
              final worldId = asInt(u['assigned_world_id'], 1);
              return Container(
                margin: const EdgeInsets.only(bottom: 10),
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(18),
                  border: Border.all(color: AppColors.borderLight),
                ),
                child: Row(
                  children: [
                    CircleAvatar(
                      radius: 16,
                      backgroundColor: rank <= 3 ? const Color(0xFFFEF3C7) : const Color(0xFFF3F4F6),
                      child: Text(
                        '#$rank',
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w800,
                          color: rank <= 3 ? const Color(0xFFB45309) : AppColors.textSecondary,
                        ),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(name, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
                          Text(
                            _worldLabels[worldId] ?? _worldLabels[1]!,
                            style: const TextStyle(fontSize: 11, color: AppColors.textSecondary),
                          ),
                        ],
                      ),
                    ),
                    Text(
                      '$xp XP',
                      style: const TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w800,
                        color: Color(0xFFD97706),
                      ),
                    ),
                  ],
                ),
              );
            }),
        ],
      ),
    );
  }

  Widget _summaryChip(String label, String value) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: AppColors.borderLight),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(label, style: const TextStyle(fontSize: 11, color: AppColors.textSecondary)),
            const SizedBox(height: 2),
            Text(value, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
          ],
        ),
      ),
    );
  }

  Widget _metricLine(String label, String value) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label, style: const TextStyle(fontSize: 13, color: AppColors.textSecondary)),
          Text(value, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
        ],
      ),
    );
  }
}
