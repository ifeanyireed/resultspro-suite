import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/desktop_icons.dart';
import '../../../../core/widgets/framer_motion.dart';
import '../../../../core/widgets/modern_page_chrome.dart';
import '../../../exams/presentation/pages/exam_subject_browser_page.dart';
import '../../../exams/presentation/pages/exams_battle_mode_view.dart';
import '../../../home/presentation/widgets/pillar_tab_bar.dart';
import '../../../home/presentation/widgets/specialist_hub_shell.dart';

class ExamCenterPage extends StatefulWidget {
  final bool embedded;
  final bool showShellHeader;
  const ExamCenterPage({
    super.key,
    this.embedded = false,
    this.showShellHeader = true,
  });

  @override
  State<ExamCenterPage> createState() => _ExamCenterPageState();
}

class _ExamCenterPageState extends State<ExamCenterPage> {
  int _activeTab = 0; // 0: Practice, 1: AI Tutor, 2: Analytics, 3: Leaderboard
  bool _loading = false;

  // Practice & header state
  int _coinBalance = 0;
  String? _catalogError;
  List<Map<String, dynamic>> _examCategories = const [];

  // AI Study Assistant state
  int _aiQueryCost = 2;
  List<Map<String, dynamic>> _weakTopics = const [];
  List<Map<String, dynamic>> _recentSessions = const [];
  String? _activeSessionId;
  String? _selectedTopicId;
  final List<Map<String, String>> _chatMessages = [];
  final TextEditingController _chatController = TextEditingController();
  bool _sendingAi = false;

  // Analytics & Coin History state
  int _studyStreak = 0;
  int _overallReadiness = 0;
  int _referralWallet = 0;
  int _coinsThisWeek = 0;
  List<Map<String, dynamic>> _practicedSubjects = const [];
  List<Map<String, dynamic>> _recentBattles = const [];
  List<Map<String, dynamic>> _recentActivities = const [];
  List<Map<String, dynamic>> _coinHistory = const [];

  // Leaderboard & Rank state
  String _leaderboardType = 'elo';
  Map<String, dynamic> _myRank = const {};
  List<Map<String, dynamic>> _leaderboard = const [];

  @override
  void initState() {
    super.initState();
    _loadAll();
  }

  @override
  void dispose() {
    _chatController.dispose();
    super.dispose();
  }

  Future<void> _loadAll() async {
    if (!mounted) return;
    setState(() {
      _loading = true;
      _catalogError = null;
    });
    final exams = SuiteServices.instance.exams;
    final isAuthed = SessionContext.instance.isAuthenticated;

    String? catalogErr;
    final examsFuture = exams.listExams().catchError((Object e) {
      catalogErr = e is ApiException ? e.message : 'Unable to load exams ($e)';
      return <String, dynamic>{};
    });
    final lbFuture = exams
        .getLeaderboard(type: _leaderboardType)
        .catchError((_) => <String, dynamic>{});

    final results = await Future.wait([
      examsFuture,
      lbFuture,
      if (isAuthed)
        exams.getCoinBalance().catchError((_) => <String, dynamic>{})
      else
        Future.value(<String, dynamic>{}),
      if (isAuthed)
        exams
            .getStudyAssistantDashboard()
            .catchError((_) => <String, dynamic>{})
      else
        Future.value(<String, dynamic>{}),
      if (isAuthed)
        exams.getAnalytics().catchError((_) => <String, dynamic>{})
      else
        Future.value(<String, dynamic>{}),
      if (isAuthed)
        exams.getCoinHistory().catchError((_) => <String, dynamic>{})
      else
        Future.value(<String, dynamic>{}),
      if (isAuthed)
        exams.getRank().catchError((_) => <String, dynamic>{})
      else
        Future.value(<String, dynamic>{}),
      if (isAuthed)
        exams.getBattleHistory().catchError((_) => <String, dynamic>{})
      else
        Future.value(<String, dynamic>{}),
    ]);

    if (!mounted) return;

    // 1. Exam Categories (public)
    final rawExams = results[0]['data'] ?? results[0]['exams'];
    if (rawExams is List && rawExams.isNotEmpty) {
      final first = rawExams.first;
      if (first is Map && first['exams'] is List) {
        _examCategories = rawExams
            .whereType<Map>()
            .map((e) => Map<String, dynamic>.from(e))
            .toList();
      } else {
        _examCategories = [
          {
            'name': 'Available Exams',
            'exams': rawExams
                .whereType<Map>()
                .map((e) => Map<String, dynamic>.from(e))
                .toList(),
          }
        ];
      }
      _catalogError = null;
    } else if (catalogErr != null) {
      _catalogError = catalogErr;
    }

    // 2. Leaderboard (public)
    final rawLb = results[1]['data'] ?? results[1]['users'];
    if (rawLb is List) {
      _leaderboard = rawLb
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();
    }

    // 3. Dashboard User Stats (authenticated)
    final dash = results[2];
    final user = dash['user'] is Map ? dash['user'] as Map : const {};
    final bal =
        user['coins'] ?? dash['coin_balance'] ?? dash['coins'] ?? user['coin_balance'];
    if (bal is num) _coinBalance = bal.toInt();
    if (user['streak'] is num) _studyStreak = (user['streak'] as num).toInt();
    if (user['overallReadiness'] is num) {
      _overallReadiness = (user['overallReadiness'] as num).toInt();
    }
    if (user['walletBalance'] is num) {
      _referralWallet = (user['walletBalance'] as num).toInt();
    }
    if (dash['subjects'] is List) {
      _practicedSubjects = (dash['subjects'] as List)
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();
    }
    if (dash['recentActivity'] is List) {
      _recentActivities = (dash['recentActivity'] as List)
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();
    }

    // 4. AI Study Assistant (authenticated)
    final studyDash = results[3];
    if (studyDash['queryCost'] is num) {
      _aiQueryCost = (studyDash['queryCost'] as num).toInt();
    }
    if (studyDash['weakTopics'] is List) {
      _weakTopics = (studyDash['weakTopics'] as List)
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();
    }
    if (studyDash['recentSessions'] is List) {
      _recentSessions = (studyDash['recentSessions'] as List)
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();
    }

    // 5. Analytics & Coin History (authenticated)
    final analytics = results[4];
    final analyticsStats =
        analytics['stats'] is Map ? analytics['stats'] as Map : const {};
    if (user['streak'] is! num && analyticsStats['streak'] is num) {
      _studyStreak = (analyticsStats['streak'] as num).toInt();
    }
    final rawHistory = results[5]['data'] ?? results[5]['history'];
    if (rawHistory is List) {
      _coinHistory = rawHistory
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();
      final cutoff = DateTime.now().subtract(const Duration(days: 7));
      var weekly = 0;
      for (final tx in _coinHistory) {
        final amt = (tx['amount'] as num?)?.toInt() ?? 0;
        if (amt <= 0) continue;
        final dt = DateTime.tryParse(
            (tx['createdAt'] ?? tx['created_at'] ?? '').toString());
        if (dt == null || dt.isAfter(cutoff)) {
          weekly += amt;
        }
      }
      _coinsThisWeek = weekly;
    }

    // 6. Rank & Recent Battles (authenticated)
    _myRank = results[6];
    final rawBattles =
        results[7]['data'] ?? results[7]['history'] ?? results[7]['battles'];
    if (rawBattles is List) {
      _recentBattles = rawBattles
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();
    }

    setState(() => _loading = false);
  }

  Future<void> _loadLeaderboard(String type) async {
    setState(() => _leaderboardType = type);
    try {
      final resp =
          await SuiteServices.instance.exams.getLeaderboard(type: type);
      final raw = resp['data'] ?? resp['users'];
      if (raw is List && mounted) {
        setState(() {
          _leaderboard = raw
              .whereType<Map>()
              .map((e) => Map<String, dynamic>.from(e))
              .toList();
        });
      }
    } catch (_) {}
  }

  Future<void> _openStudySession(String sessionId) async {
    setState(() => _activeSessionId = sessionId);
    try {
      final resp =
          await SuiteServices.instance.exams.getStudySessionMessages(sessionId);
      final raw = resp['data'] ?? resp['messages'];
      if (raw is List && mounted) {
        setState(() {
          _chatMessages
            ..clear()
            ..addAll(raw.whereType<Map>().map((m) => {
                  'role': (m['role'] ?? 'assistant').toString(),
                  'content': (m['content'] ?? '').toString(),
                }));
        });
      }
    } catch (_) {}
  }

  Future<void> _sendAiMessage() async {
    final text = _chatController.text.trim();
    if (text.isEmpty || _sendingAi) return;
    _chatController.clear();
    setState(() {
      _chatMessages.add({'role': 'user', 'content': text});
      _sendingAi = true;
    });
    try {
      final resp = await SuiteServices.instance.exams.sendStudyAssistantMessage(
        message: text,
        sessionId: _activeSessionId,
        topicId: _selectedTopicId,
      );
      final sid = (resp['sessionId'] ?? '').toString();
      final msgObj = resp['message'] is Map
          ? Map<String, dynamic>.from(resp['message'] as Map)
          : const <String, dynamic>{};
      final botContent =
          (msgObj['content'] ?? resp['reply'] ?? 'No response.').toString();
      if (!mounted) return;
      setState(() {
        if (sid.isNotEmpty) _activeSessionId = sid;
        _chatMessages.add({'role': 'assistant', 'content': botContent});
        if (_coinBalance >= _aiQueryCost) _coinBalance -= _aiQueryCost;
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('AI Tutor error: $e')),
      );
    } finally {
      if (mounted) setState(() => _sendingAi = false);
    }
  }

  Future<void> _openBuyCoins() async {
    String url = 'https://exams.resultspro.ng/shop';
    if (SessionContext.instance.isAuthenticated) {
      try {
        final sso = await SuiteServices.instance.users.createSsoCode();
        final code = (sso['code'] ?? sso['sso_code'] ?? '').toString();
        if (code.isNotEmpty) {
          url = '$url?sso_code=${Uri.encodeComponent(code)}';
        }
      } catch (_) {
        // Fallback to direct shop URL
      }
    }
    if (!mounted) return;
    if (defaultTargetPlatform == TargetPlatform.iOS) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Redirecting to ExamsPRO Web Shop to buy coins...'),
          duration: Duration(seconds: 2),
        ),
      );
    }
    await launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);
  }

  void _openQuickPractice() {
    Map<String, dynamic>? targetExam;
    for (final cat in _examCategories) {
      final list = cat['exams'];
      if (list is List) {
        for (final item in list.whereType<Map>()) {
          final m = Map<String, dynamic>.from(item);
          if (m['isPopular'] == true) {
            targetExam = m;
            break;
          }
          targetExam ??= m;
        }
      }
      if (targetExam != null && targetExam['isPopular'] == true) break;
    }

    if (targetExam == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Loading available exams...')),
      );
      _loadAll();
      return;
    }

    final examId =
        (targetExam['dbId'] ?? targetExam['id'] ?? '').toString().trim();
    final examName =
        (targetExam['name'] ?? targetExam['title'] ?? 'Exam').toString();
    if (examId.isEmpty) return;

    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => ExamSubjectBrowserPage(
          examId: examId,
          examName: examName,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final subtabs = <SpecialistSubtab>[
      SpecialistSubtab(
        id: 'analytics',
        label: 'Analytics',
        icon: Icons.insights_outlined,
        child: RefreshIndicator(
          onRefresh: _loadAll,
          child: _buildAnalyticsTab(),
        ),
      ),
      SpecialistSubtab(
        id: 'practice',
        label: 'Practice',
        icon: Icons.assignment_outlined,
        child: RefreshIndicator(
          onRefresh: _loadAll,
          child: _buildPracticeTab(),
        ),
      ),
      SpecialistSubtab(
        id: 'battle-mode',
        label: 'Battle Mode',
        icon: Icons.sports_kabaddi_rounded,
        child: ExamsBattleModeView(
          coinBalance: _coinBalance,
          onBuyCoins: _openBuyCoins,
          onRefreshParent: _loadAll,
        ),
      ),
      SpecialistSubtab(
        id: 'ai-tutor',
        label: 'AI Tutor',
        icon: Icons.auto_awesome_outlined,
        child: _buildAiTutorTab(),
      ),
    ];

    if (widget.embedded && widget.showShellHeader) {
      return Column(
        children: [
          if (_loading) const LinearProgressIndicator(),
          Expanded(
            child: SpecialistHubShell(
              badge: 'ExamsPRO',
              title: 'ExamsPRO Hub',
              subtitle:
                  'WAEC, JAMB, NECO & ICAN past questions, AI Study Tutor, Battle Mode & Rankings.',
              desktopIcon: DesktopIconName.academicCap,
              iconData: Icons.quiz_outlined,
              accentColor: const Color(0xFF4F46E5),
              tabs: subtabs,
            ),
          ),
        ],
      );
    }

    if (widget.embedded && !widget.showShellHeader) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (_loading) const LinearProgressIndicator(),
          _buildSubtabBar(subtabs),
          Expanded(
            child: IndexedStack(
              index: _activeTab,
              children: subtabs.map((t) => t.child).toList(),
            ),
          ),
        ],
      );
    }

    return Scaffold(
      backgroundColor: AppColors.surfaceLight,
      appBar: ModernSubpageAppBar(
        title: 'ExamsPRO',
        subtitle: 'Practice, AI Tutor & Rankings',
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 14),
            child: ActionChip(
              onPressed: _openBuyCoins,
              backgroundColor: Colors.white.withValues(alpha: 0.18),
              avatar: const Icon(
                Icons.add_circle_outline_rounded,
                color: Color(0xFFFDE68A),
                size: 16,
              ),
              label: Text(
                '$_coinBalance Coins',
                style: const TextStyle(
                  color: Colors.white,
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
          _buildSubtabBar(subtabs),
          Expanded(
            child: IndexedStack(
              index: _activeTab,
              children: subtabs.map((t) => t.child).toList(),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSubtabBar(List<SpecialistSubtab> subtabs) {
    final activeId = subtabs[_activeTab.clamp(0, subtabs.length - 1)].id;
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 12, 20, 8),
      child: SubtabPillBar(
        activeId: activeId,
        onChanged: (id) {
          final idx = subtabs.indexWhere((t) => t.id == id);
          if (idx >= 0) setState(() => _activeTab = idx);
        },
        tabs: subtabs
            .map(
              (t) => PillarTabItem(
                id: t.id,
                label: t.label,
                icon: t.icon,
              ),
            )
            .toList(),
      ),
    );
  }

  Widget _buildPracticeTab() {
    return SingleChildScrollView(
      physics:
          const AlwaysScrollableScrollPhysics(parent: BouncingScrollPhysics()),
      padding: const EdgeInsets.fromLTRB(20, 16, 20, 32),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          MotionRise(
            child: Container(
              padding: const EdgeInsets.all(22),
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [Color(0xFF0A154A), Color(0xFF146EF5)],
                ),
                borderRadius: BorderRadius.circular(24),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Container(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 10, vertical: 5),
                        decoration: BoxDecoration(
                          color: Colors.white.withValues(alpha: 0.18),
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: const Text(
                          'TIMED CBT PRACTICE',
                          style: TextStyle(
                            color: Colors.white,
                            fontSize: 10.5,
                            fontWeight: FontWeight.w800,
                            letterSpacing: 0.8,
                          ),
                        ),
                      ),
                      InkWell(
                        onTap: _openBuyCoins,
                        borderRadius: BorderRadius.circular(999),
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 10, vertical: 5),
                          decoration: BoxDecoration(
                            color: Colors.white.withValues(alpha: 0.16),
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                '$_coinBalance Coins',
                                style: const TextStyle(
                                  color: Color(0xFFFDE68A),
                                  fontWeight: FontWeight.w800,
                                  fontSize: 12.5,
                                ),
                              ),
                              const SizedBox(width: 6),
                              const Text(
                                'Buy Coins',
                                style: TextStyle(
                                  color: Colors.white,
                                  fontWeight: FontWeight.w700,
                                  fontSize: 11,
                                  decoration: TextDecoration.underline,
                                  decorationColor: Colors.white70,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  const Text(
                    'WAEC, JAMB, NECO & ICAN CBT',
                    style: TextStyle(
                      color: Colors.white,
                      fontSize: 20,
                      fontWeight: FontWeight.w900,
                    ),
                  ),
                  const SizedBox(height: 6),
                  const Text(
                    'Practice real past questions with server-timed CBT, -3 coin hints, and instant explanations.',
                    style: TextStyle(color: Colors.white70, fontSize: 12.5),
                  ),
                  const SizedBox(height: 16),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: Colors.white,
                        foregroundColor: const Color(0xFF0A154A),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(14),
                        ),
                      ),
                      onPressed: _openQuickPractice,
                      child: const Text(
                        'Start Quick Practice',
                        style: TextStyle(fontWeight: FontWeight.w800),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 24),
          if (_examCategories.isEmpty && _catalogError != null)
            Card(
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(18),
              ),
              child: Padding(
                padding: const EdgeInsets.all(20),
                child: Column(
                  children: [
                    const Icon(
                      Icons.cloud_off_rounded,
                      color: Color(0xFFDC2626),
                      size: 32,
                    ),
                    const SizedBox(height: 8),
                    Text(
                      _catalogError!,
                      textAlign: TextAlign.center,
                      style: const TextStyle(color: AppColors.textSecondary),
                    ),
                    const SizedBox(height: 12),
                    ElevatedButton.icon(
                      onPressed: _loadAll,
                      icon: const Icon(Icons.refresh_rounded, size: 18),
                      label: const Text('Retry'),
                    ),
                  ],
                ),
              ),
            )
          else if (_examCategories.isEmpty && !_loading)
            Card(
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(18),
              ),
              child: Padding(
                padding: const EdgeInsets.all(20),
                child: Column(
                  children: [
                    const Text(
                      'No exams loaded yet.',
                      style: TextStyle(fontWeight: FontWeight.w700),
                    ),
                    const SizedBox(height: 10),
                    OutlinedButton.icon(
                      onPressed: _loadAll,
                      icon: const Icon(Icons.refresh_rounded, size: 18),
                      label: const Text('Refresh Exams'),
                    ),
                  ],
                ),
              ),
            ),
          ..._examCategories.map((cat) {
            final catName = (cat['name'] ?? 'Exams').toString();
            final examsList = cat['exams'] is List
                ? (cat['exams'] as List)
                    .whereType<Map>()
                    .map((e) => Map<String, dynamic>.from(e))
                    .toList()
                : <Map<String, dynamic>>[];

            return Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  catName,
                  style: const TextStyle(
                    fontSize: 17,
                    fontWeight: FontWeight.w900,
                    color: AppColors.darkBlue,
                  ),
                ),
                const SizedBox(height: 10),
                ...examsList.map((ex) {
                  final id = (ex['dbId'] ?? ex['id'] ?? '').toString().trim();
                  final name = (ex['name'] ?? ex['title'] ?? 'Exam').toString();
                  final subjCount = (ex['subjects'] as num?)?.toInt() ?? 0;
                  final years = (ex['yearRange'] ?? 'Past Papers').toString();
                  return Card(
                    margin: const EdgeInsets.only(bottom: 10),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(18),
                    ),
                    child: ListTile(
                      contentPadding: const EdgeInsets.symmetric(
                          horizontal: 16, vertical: 8),
                      leading: CircleAvatar(
                        backgroundColor:
                            const Color(0xFF146EF5).withValues(alpha: 0.12),
                        child: const Icon(Icons.school_outlined,
                            color: Color(0xFF146EF5)),
                      ),
                      title: Text(
                        name,
                        style: const TextStyle(
                          fontWeight: FontWeight.w800,
                          color: AppColors.darkBlue,
                        ),
                      ),
                      subtitle: Text('$subjCount subjects • $years'),
                      trailing: const Icon(Icons.chevron_right_rounded),
                      onTap: () {
                        Navigator.push(
                          context,
                          MaterialPageRoute(
                            builder: (_) => ExamSubjectBrowserPage(
                              examId: id,
                              examName: name,
                            ),
                          ),
                        );
                      },
                    ),
                  );
                }),
                const SizedBox(height: 14),
              ],
            );
          }),
        ],
      ),
    );
  }

  Widget _buildAiTutorTab() {
    return Column(
      children: [
        if (_weakTopics.isNotEmpty || _recentSessions.isNotEmpty)
          Container(
            width: double.infinity,
            color: Colors.white,
            padding: const EdgeInsets.fromLTRB(16, 10, 16, 10),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (_weakTopics.isNotEmpty) ...[
                  Text(
                    'Weak Topics (Tap to focus • $_aiQueryCost coins/msg)',
                    style: const TextStyle(
                      fontSize: 11.5,
                      fontWeight: FontWeight.w700,
                      color: AppColors.textSecondary,
                    ),
                  ),
                  const SizedBox(height: 6),
                  SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    child: Row(
                      children: _weakTopics.map((t) {
                        final tid = (t['id'] ?? '').toString();
                        final tName = (t['name'] ?? 'Topic').toString();
                        final selected = _selectedTopicId == tid;
                        return Padding(
                          padding: const EdgeInsets.only(right: 8),
                          child: ChoiceChip(
                            label: Text(tName),
                            selected: selected,
                            onSelected: (_) => setState(() {
                              _selectedTopicId = selected ? null : tid;
                            }),
                          ),
                        );
                      }).toList(),
                    ),
                  ),
                ],
                if (_recentSessions.isNotEmpty) ...[
                  const SizedBox(height: 6),
                  SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    child: Row(
                      children: _recentSessions.map((s) {
                        final sid = (s['id'] ?? '').toString();
                        final title = (s['title'] ?? 'Session').toString();
                        return Padding(
                          padding: const EdgeInsets.only(right: 8),
                          child: ActionChip(
                            label: Text(title, overflow: TextOverflow.ellipsis),
                            onPressed: () => _openStudySession(sid),
                          ),
                        );
                      }).toList(),
                    ),
                  ),
                ],
              ],
            ),
          ),
        Expanded(
          child: _chatMessages.isEmpty
              ? const Center(
                  child: Padding(
                    padding: EdgeInsets.all(24),
                    child: Text(
                      'Ask your ExamsPRO AI Study Assistant any WAEC, JAMB, or NECO question.',
                      textAlign: TextAlign.center,
                      style: TextStyle(color: AppColors.textSecondary),
                    ),
                  ),
                )
              : ListView.builder(
                  padding: const EdgeInsets.all(16),
                  itemCount: _chatMessages.length,
                  itemBuilder: (_, idx) {
                    final msg = _chatMessages[idx];
                    final isUser = msg['role'] == 'user';
                    return Align(
                      alignment:
                          isUser ? Alignment.centerRight : Alignment.centerLeft,
                      child: Container(
                        margin: const EdgeInsets.only(bottom: 10),
                        padding: const EdgeInsets.all(14),
                        constraints: const BoxConstraints(maxWidth: 300),
                        decoration: BoxDecoration(
                          color: isUser
                              ? const Color(0xFF146EF5)
                              : Colors.white,
                          borderRadius: BorderRadius.circular(16),
                          border: isUser
                              ? null
                              : Border.all(color: AppColors.borderLight),
                        ),
                        child: Text(
                          msg['content'] ?? '',
                          style: TextStyle(
                            color: isUser ? Colors.white : AppColors.darkBlue,
                            fontSize: 13.5,
                            height: 1.4,
                          ),
                        ),
                      ),
                    );
                  },
                ),
        ),
        SafeArea(
          top: false,
          child: Container(
            color: Colors.white,
            padding: const EdgeInsets.fromLTRB(12, 8, 12, 10),
            child: Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _chatController,
                    textInputAction: TextInputAction.send,
                    onSubmitted: (_) => _sendAiMessage(),
                    decoration: InputDecoration(
                      hintText: 'Ask AI Study Assistant (-$_aiQueryCost coins)...',
                      filled: true,
                      fillColor: const Color(0xFFF4F7FC),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(24),
                        borderSide: BorderSide.none,
                      ),
                      contentPadding: const EdgeInsets.symmetric(
                          horizontal: 16, vertical: 10),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                IconButton.filled(
                  style: IconButton.styleFrom(
                    backgroundColor: const Color(0xFF146EF5),
                  ),
                  onPressed: _sendingAi ? null : _sendAiMessage,
                  icon: _sendingAi
                      ? const SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(
                              strokeWidth: 2, color: Colors.white),
                        )
                      : const Icon(Icons.send_rounded, color: Colors.white),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildAnalyticsTab() {
    final myRankNum = _myRank['rank']?.toString() ?? '-';
    final nextGap = _myRank['nextRankGap']?.toString() ?? '0';

    return ListView(
      physics:
          const AlwaysScrollableScrollPhysics(parent: BouncingScrollPhysics()),
      padding: const EdgeInsets.all(20),
      children: [
        GridView.count(
          crossAxisCount: 2,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          mainAxisSpacing: 12,
          crossAxisSpacing: 12,
          childAspectRatio: 1.32,
          children: [
            _statTile(
              'Total Coins',
              '$_coinBalance',
              '+$_coinsThisWeek this week',
              Icons.monetization_on_rounded,
              const Color(0xFFF59E0B),
            ),
            _statTile(
              'Study Streak',
              '$_studyStreak Days',
              '🔥 Keep it up!',
              Icons.local_fire_department_rounded,
              Colors.orange,
            ),
            _statTile(
              'Overall Readiness',
              '$_overallReadiness%',
              'Based on practice',
              Icons.track_changes_rounded,
              const Color(0xFF10B981),
            ),
            _statTile(
              'Referral Wallet',
              '₦$_referralWallet',
              'Available balance',
              Icons.account_balance_wallet_outlined,
              const Color(0xFF146EF5),
            ),
          ],
        ),
        const SizedBox(height: 22),
        const Text(
          'Your Subjects',
          style: TextStyle(
            fontSize: 16,
            fontWeight: FontWeight.w900,
            color: AppColors.darkBlue,
          ),
        ),
        const SizedBox(height: 10),
        if (_practicedSubjects.isEmpty)
          const Card(
            child: Padding(
              padding: EdgeInsets.all(16),
              child: Text(
                'Start practicing any exam subject to track your progress here.',
                textAlign: TextAlign.center,
              ),
            ),
          )
        else
          ..._practicedSubjects.map((sub) {
            final subId = (sub['id'] ?? '').toString();
            final examSlug = (sub['examSlug'] ?? 'waec').toString();
            final name = (sub['name'] ?? 'Subject').toString();
            final progress =
                ((sub['progress'] as num?)?.toInt() ?? 0).clamp(0, 100);
            final qCount = (sub['questions'] as num?)?.toInt() ?? 0;
            return Card(
              margin: const EdgeInsets.only(bottom: 10),
              shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(14)),
              child: ListTile(
                title: Row(
                  children: [
                    Expanded(
                      child: Text(
                        name,
                        style: const TextStyle(
                          fontWeight: FontWeight.w800,
                          fontSize: 14,
                          color: AppColors.darkBlue,
                        ),
                      ),
                    ),
                    Text(
                      '$progress%',
                      style: const TextStyle(
                        fontWeight: FontWeight.w800,
                        fontSize: 12.5,
                        color: Color(0xFF146EF5),
                      ),
                    ),
                  ],
                ),
                subtitle: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const SizedBox(height: 4),
                    ClipRRect(
                      borderRadius: BorderRadius.circular(999),
                      child: LinearProgressIndicator(
                        value: progress / 100.0,
                        minHeight: 6,
                        backgroundColor: const Color(0xFFE2E8F0),
                        valueColor: const AlwaysStoppedAnimation<Color>(
                            Color(0xFF146EF5)),
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text('$qCount questions',
                        style: const TextStyle(fontSize: 11.5)),
                  ],
                ),
                trailing: const Icon(Icons.chevron_right_rounded),
                onTap: subId.isEmpty
                    ? null
                    : () {
                        Navigator.push(
                          context,
                          MaterialPageRoute(
                            builder: (_) => ExamSubjectDetailPage(
                              examId: examSlug,
                              subjectId: subId,
                              subjectName: name,
                            ),
                          ),
                        );
                      },
              ),
            );
          }),
        const SizedBox(height: 22),
        const Text(
          'Recent Battles',
          style: TextStyle(
            fontSize: 16,
            fontWeight: FontWeight.w900,
            color: AppColors.darkBlue,
          ),
        ),
        const SizedBox(height: 10),
        if (_recentBattles.isEmpty)
          const Card(
            child: Padding(
              padding: EdgeInsets.all(16),
              child: Text(
                'No recent battles yet. Jump into Battle Mode to compete!',
                textAlign: TextAlign.center,
              ),
            ),
          )
        else
          ..._recentBattles.take(5).map((b) {
            final battle = b['battle'] is Map ? b['battle'] as Map : const {};
            final subj = battle['subject'] is Map
                ? (battle['subject']['name'] ?? 'Battle').toString()
                : 'Battle';
            final score = (b['score'] ?? 0).toString();
            final status =
                (b['status'] ?? battle['status'] ?? 'Completed').toString();
            return Card(
              margin: const EdgeInsets.only(bottom: 8),
              shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(14)),
              child: ListTile(
                leading: const CircleAvatar(
                  backgroundColor: Color(0xFFEFF6FF),
                  child: Icon(Icons.sports_kabaddi_rounded,
                      color: Color(0xFF146EF5), size: 18),
                ),
                title: Text(subj,
                    style: const TextStyle(
                        fontWeight: FontWeight.w700, fontSize: 13.5)),
                subtitle: Text('Score: $score'),
                trailing: Text(
                  status.toUpperCase(),
                  style: const TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 11,
                    color: AppColors.darkBlue,
                  ),
                ),
              ),
            );
          }),
        const SizedBox(height: 22),
        const Text(
          'Recent Activities',
          style: TextStyle(
            fontSize: 16,
            fontWeight: FontWeight.w900,
            color: AppColors.darkBlue,
          ),
        ),
        const SizedBox(height: 10),
        if (_recentActivities.isEmpty)
          const Card(
            child: Padding(
              padding: EdgeInsets.all(16),
              child: Text(
                'No recent study activities recorded yet.',
                textAlign: TextAlign.center,
              ),
            ),
          )
        else
          ..._recentActivities.take(6).map((act) {
            final title = (act['title'] ?? 'Study Activity').toString();
            final type = (act['type'] ?? 'study').toString();
            final date = (act['timestamp'] ?? '')
                .toString()
                .split('T')
                .first;
            final reward = (act['reward'] as num?)?.toInt();
            final amount = (act['amount'] as num?)?.toInt();
            final status = (act['status'] ?? '').toString();
            final icon = type == 'study'
                ? Icons.menu_book_rounded
                : type == 'plan'
                    ? Icons.workspace_premium_rounded
                    : Icons.monetization_on_outlined;
            final trailingText = amount != null
                ? '${amount >= 0 ? '+' : ''}$amount'
                : (reward != null && reward > 0)
                    ? '+$reward'
                    : status;
            return Card(
              margin: const EdgeInsets.only(bottom: 8),
              shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(14)),
              child: ListTile(
                leading: CircleAvatar(
                  backgroundColor: const Color(0xFFEFF6FF),
                  child: Icon(icon, color: const Color(0xFF146EF5), size: 18),
                ),
                title: Text(title,
                    style: const TextStyle(
                        fontWeight: FontWeight.w700, fontSize: 13.5)),
                subtitle: Text(date.isNotEmpty ? date : 'Recent'),
                trailing: trailingText.isNotEmpty
                    ? Text(
                        trailingText,
                        style: const TextStyle(
                          fontWeight: FontWeight.w800,
                          fontSize: 12,
                          color: Color(0xFF10B981),
                        ),
                      )
                    : null,
              ),
            );
          }),
        const SizedBox(height: 22),
        const Text(
          'Coin Ledger',
          style: TextStyle(
            fontSize: 16,
            fontWeight: FontWeight.w900,
            color: AppColors.darkBlue,
          ),
        ),
        const SizedBox(height: 10),
        if (_coinHistory.isEmpty)
          const Card(
            child: Padding(
              padding: EdgeInsets.all(16),
              child: Text('No coin transactions recorded yet.',
                  textAlign: TextAlign.center),
            ),
          )
        else
          ..._coinHistory.map((tx) {
            final amt = (tx['amount'] as num?)?.toInt() ?? 0;
            final desc =
                (tx['description'] ?? tx['type'] ?? 'Coin Activity').toString();
            final date = (tx['createdAt'] ?? tx['created_at'] ?? '')
                .toString()
                .split('T')
                .first;
            final isPos = amt >= 0;
            return Card(
              margin: const EdgeInsets.only(bottom: 8),
              shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(14)),
              child: ListTile(
                title: Text(desc,
                    style: const TextStyle(
                        fontWeight: FontWeight.w700, fontSize: 13.5)),
                subtitle: Text(date.isNotEmpty ? date : 'Recent'),
                trailing: Text(
                  '${isPos ? '+' : ''}$amt',
                  style: TextStyle(
                    fontWeight: FontWeight.w900,
                    color: isPos ? const Color(0xFF10B981) : Colors.redAccent,
                  ),
                ),
              ),
            );
          }),
        const SizedBox(height: 24),
        const Text(
          'Leaderboard',
          style: TextStyle(
            fontSize: 16,
            fontWeight: FontWeight.w900,
            color: AppColors.darkBlue,
          ),
        ),
        const SizedBox(height: 8),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              for (final entry in const [
                ('elo', 'ELO Rating'),
                ('coins', 'Coins'),
                ('streak', 'Streak'),
              ])
                Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: ChoiceChip(
                    label: Text(entry.$2),
                    selected: _leaderboardType == entry.$1,
                    onSelected: (_) => _loadLeaderboard(entry.$1),
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(height: 8),
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: const Color(0xFF0A154A),
            borderRadius: BorderRadius.circular(16),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'Your Rank: #$myRankNum',
                style: const TextStyle(
                  color: Colors.white,
                  fontWeight: FontWeight.w800,
                ),
              ),
              Text(
                '$nextGap pts to next rank',
                style: const TextStyle(
                  color: Color(0xFFFDE68A),
                  fontWeight: FontWeight.w700,
                  fontSize: 12,
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        if (_leaderboard.isEmpty)
          const Card(
            child: Padding(
              padding: EdgeInsets.all(16),
              child: Text('No leaderboard entries yet.',
                  textAlign: TextAlign.center),
            ),
          )
        else
          ListView.separated(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            itemCount: _leaderboard.length,
            separatorBuilder: (_, __) => const SizedBox(height: 8),
            itemBuilder: (_, idx) {
              final u = _leaderboard[idx];
              final name =
                  (u['full_name'] ?? u['name'] ?? 'Scholar').toString();
              final metric = _leaderboardType == 'coins'
                  ? '${u['coin_balance'] ?? 0} coins'
                  : _leaderboardType == 'streak'
                      ? '${u['streak_current'] ?? 0}d streak'
                      : '${u['elo_rating'] ?? 1000} ELO';
              return Card(
                shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(14)),
                child: ListTile(
                  leading: CircleAvatar(
                    backgroundColor: const Color(0xFFEFF6FF),
                    child: Text(
                      '#${idx + 1}',
                      style: const TextStyle(
                        fontWeight: FontWeight.w800,
                        fontSize: 12,
                        color: Color(0xFF146EF5),
                      ),
                    ),
                  ),
                  title: Text(name,
                      style: const TextStyle(fontWeight: FontWeight.w700)),
                  trailing: Text(
                    metric,
                    style: const TextStyle(
                      fontWeight: FontWeight.w800,
                      color: AppColors.darkBlue,
                    ),
                  ),
                ),
              );
            },
          ),
      ],
    );
  }

  Widget _statTile(
    String label,
    String value,
    String subtitle,
    IconData icon,
    Color color,
  ) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: AppColors.borderLight),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: AppColors.textSecondary,
                  ),
                ),
              ),
              Icon(icon, color: color, size: 18),
            ],
          ),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                value,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  fontSize: 20,
                  fontWeight: FontWeight.w900,
                  color: AppColors.darkBlue,
                ),
              ),
              const SizedBox(height: 2),
              Text(
                subtitle,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  fontSize: 11,
                  color: AppColors.textSecondary,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
