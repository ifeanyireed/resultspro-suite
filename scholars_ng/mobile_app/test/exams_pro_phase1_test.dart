import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:school_hub_flutter/core/network/api_client.dart';
import 'package:school_hub_flutter/core/services/suite_services.dart';
import 'package:school_hub_flutter/core/session/session_context.dart';
import 'package:school_hub_flutter/core/widgets/user_avatar.dart';
import 'package:school_hub_flutter/features/exams/presentation/pages/exam_subject_browser_page.dart';
import 'package:school_hub_flutter/features/exams/presentation/pages/exams_battle_match_page.dart';
import 'package:school_hub_flutter/features/exams/presentation/pages/exams_cbt_runner_page.dart';
import 'package:school_hub_flutter/features/home/presentation/pages/dashboard_page.dart';
import 'package:school_hub_flutter/features/student/presentation/pages/exam_center_page.dart';

void main() {
  test('ExamsService Phase 1 routes match service_examspro contracts', () async {
    final paths = <String>[];
    final session = SessionContext.forTest()..updateSession(accessToken: 'jwt');
    final mockHttp = MockClient((req) async {
      paths.add('${req.method} ${req.url.path}');
      return http.Response(jsonEncode({'ok': true}), 200);
    });

    final exams = ExamsService(
      ApiClient(baseUrl: 'https://exams.test', httpClient: mockHttp, session: session),
    );

    await exams.listExams();
    await exams.getExamSubjects('waec');
    await exams.getExamSyllabus('waec');
    await exams.getSubjectYears('1');
    await exams.getSubjectTopics('1');
    await exams.getAvailableQuestionTypes(topicId: '10', subjectId: '1', year: 2024);
    await exams.getSubjectQuestions('1', year: 2024);
    await exams.getTopicQuestions('10', type: 'mcq', limit: 0);
    await exams.getCoinBalance();
    await exams.startExamSession({'examId': 'waec'});
    await exams.getSessionTimer('sess-1');
    await exams.submitExamSession('sess-1', {});
    await exams.submitQuizAnswer(
      questionId: 'q-1',
      selectedOptionId: 'opt-1',
      timeTakenMs: 1200,
      sessionId: 'sess-1',
    );
    await exams.getQuizHint(questionId: 'q-1', excludedIds: ['opt-2']);
    await exams.getStudyAssistantDashboard();
    await exams.sendStudyAssistantMessage(message: 'Explain quadratic equations');
    await exams.getStudySessionMessages('study-1');
    await exams.getAnalytics();
    await exams.getLeaderboard(type: 'coins');
    await exams.getRank();
    await exams.getCoinHistory();

    expect(paths, [
      'GET /api/exams',
      'GET /api/exams/waec/subjects',
      'GET /api/exams/waec/syllabus',
      'GET /api/exams/subjects/1/years',
      'GET /api/exams/subjects/1/topics',
      'GET /api/quiz/available-types',
      'GET /api/exams/subjects/1/questions',
      'GET /api/quiz/topics/10/questions',
      'GET /api/user/dashboard',
      'POST /api/exams/session/start',
      'GET /api/exams/session/sess-1/timer',
      'POST /api/exams/session/sess-1/submit',
      'POST /api/quiz/submit',
      'POST /api/quiz/hint',
      'GET /api/study-assistant/dashboard',
      'POST /api/study-assistant/chat',
      'GET /api/study-assistant/sessions/study-1/messages',
      'GET /api/user/analytics',
      'GET /api/user/leaderboard',
      'GET /api/user/rank',
      'GET /api/user/coin-history',
    ]);
  });

  testWidgets('ExamCenterPage switches across Practice, AI Tutor, Analytics, and Leaderboard tabs', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: ExamCenterPage(),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('ExamsPRO'), findsOneWidget);
    expect(find.text('Total Coins'), findsOneWidget);
    expect(find.text('Study Streak'), findsOneWidget);
    expect(find.text('🔥 Keep it up!'), findsOneWidget);
    expect(find.text('Overall Readiness'), findsOneWidget);
    expect(find.text('Based on practice'), findsOneWidget);
    expect(find.text('Referral Wallet'), findsOneWidget);
    expect(find.text('₦0'), findsOneWidget);

    final analyticsList = find.byType(ListView).first;
    await tester.drag(analyticsList, const Offset(0, -350));
    await tester.pumpAndSettle();
    expect(find.text('Your Subjects'), findsOneWidget);
    expect(find.text('Recent Battles'), findsOneWidget);

    await tester.drag(analyticsList, const Offset(0, -450));
    await tester.pumpAndSettle();
    expect(find.text('Recent Activities'), findsOneWidget);

    await tester.drag(analyticsList, const Offset(0, -450));
    await tester.pumpAndSettle();
    expect(find.text('Leaderboard'), findsOneWidget);
    expect(find.textContaining('Your Rank:'), findsOneWidget);

    await tester.tap(find.text('Practice'));
    await tester.pumpAndSettle();
    expect(find.text('WAEC, JAMB, NECO & ICAN CBT'), findsOneWidget);

    await tester.ensureVisible(find.text('AI Tutor'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('AI Tutor'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Ask your ExamsPRO AI Study Assistant'), findsOneWidget);
  });

  testWidgets('ExamsCbtRunnerPage renders preloaded questions, options, and hint action', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: ExamsCbtRunnerPage(
          title: 'WAEC Math 2024',
          examId: 'waec',
          initialQuestions: [
            {
              'id': 'q-1',
              'type': 'mcq',
              'bodyText': 'Evaluate log10(1000) + log10(10).',
              'year': 2024,
              'options': [
                {'id': 'o-1', 'optionText': '2', 'orderIndex': 0},
                {'id': 'o-2', 'optionText': '4', 'orderIndex': 1},
              ],
            },
          ],
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Evaluate log10(1000) + log10(10).'), findsOneWidget);
    expect(find.text('Hint (-3)'), findsOneWidget);
    expect(find.text('Check Answer'), findsOneWidget);

    await tester.tap(find.text('4'));
    await tester.pump();
    expect(find.text('Check Answer'), findsOneWidget);
  });

  test('ExamsService Phase 2 Arena & UsersService SSO routes match contracts', () async {
    final paths = <String>[];
    final session = SessionContext.forTest()..updateSession(accessToken: 'jwt');
    final mockHttp = MockClient((req) async {
      paths.add('${req.method} ${req.url.path}');
      return http.Response(jsonEncode({'ok': true}), 200);
    });

    final client = ApiClient(baseUrl: 'https://exams.test', httpClient: mockHttp, session: session);
    final exams = ExamsService(client);
    final users = UsersService(client);

    await exams.listBattleReadyExams();
    await exams.getActiveBattles();
    await exams.getBattleHistory();
    await exams.getBattleById('b-1');
    await exams.createBotBattle(subjectId: 9, stake: 10);
    await exams.joinBattleQueue(subjectId: 9, stake: 25);
    await exams.createBattle({'subjectId': 9, 'stake': 10});
    await exams.joinBattle('b-1');
    await exams.startBattle('b-1');
    await exams.leaveBattle('b-1');
    await exams.submitBattleScore(battleId: 'b-1', score: 200, botScore: 100);
    await exams.getCurrentTournament();
    await exams.registerForTournament('t-1');
    await exams.getTournamentRankings('t-1');
    await exams.getActiveLiveRooms();
    await exams.joinLiveRoom('r-1');
    await users.createSsoCode();
    await users.getAccountOverview();

    expect(paths, [
      'GET /api/exams',
      'GET /api/battles/active',
      'GET /api/battles/history',
      'GET /api/battles/b-1',
      'POST /api/battles/create-bot',
      'POST /api/battles/queue',
      'POST /api/battles/create',
      'POST /api/battles/join/b-1',
      'POST /api/battles/b-1/start',
      'POST /api/battles/b-1/leave',
      'POST /api/battles/submit-score',
      'GET /api/tournaments/current',
      'POST /api/battles/tournament/register/t-1',
      'GET /api/tournaments/t-1/rankings',
      'GET /api/live/active',
      'POST /api/live/join/r-1',
      'POST /api/v1/auth/sso-code',
      'GET /api/v1/account/overview',
    ]);
  });

  testWidgets('ExamCenterPage shows Battle Mode subtab (no Arena) and Buy Coins action', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: ExamCenterPage(),
      ),
    );
    await tester.pumpAndSettle();

    await tester.tap(find.text('Practice'));
    await tester.pumpAndSettle();
    expect(find.text('Buy Coins'), findsOneWidget);
    expect(find.text('Arena'), findsNothing);
    expect(find.text('Battle Mode'), findsOneWidget);
    await tester.ensureVisible(find.text('Battle Mode'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Battle Mode'));
    await tester.pumpAndSettle();

    expect(find.text('Battle Computer'), findsOneWidget);
    expect(find.text('1v1 Quick Match'), findsOneWidget);
    expect(find.text('Create Room'), findsOneWidget);
    expect(find.text('Join by Room Code'), findsOneWidget);
  });

  testWidgets('ExamsBattleMatchPage completes E2E bot battle and renders result', (tester) async {
    int? submittedScore;
    int? submittedBotScore;

    await tester.pumpWidget(
      MaterialApp(
        home: ExamsBattleMatchPage(
          battleId: 'battle-e2e-1',
          initialBattle: {
            'id': 'battle-e2e-1',
            'isBot': true,
            'duration': 60,
            'stakePerPlayer': 10,
            'questions': [
              {
                'id': 'q1',
                'bodyText': 'What is 2 + 2?',
                'options': [
                  {'id': 'a1', 'optionText': '3', 'isCorrect': false},
                  {'id': 'a2', 'optionText': '4', 'isCorrect': true},
                ],
              },
              {
                'id': 'q2',
                'bodyText': 'Capital of Nigeria?',
                'options': [
                  {'id': 'b1', 'optionText': 'Abuja', 'isCorrect': true},
                  {'id': 'b2', 'optionText': 'Lagos', 'isCorrect': false},
                ],
              },
            ],
          },
          onSubmitScore: (score, botScore) async {
            submittedScore = score;
            submittedBotScore = botScore;
          },
        ),
      ),
    );
    await tester.pump();

    expect(find.text('What is 2 + 2?'), findsOneWidget);
    await tester.tap(find.text('4'));
    await tester.pump(const Duration(milliseconds: 800));

    expect(find.text('Capital of Nigeria?'), findsOneWidget);
    await tester.tap(find.text('Abuja'));
    await tester.pump(const Duration(milliseconds: 800));

    expect(submittedScore, greaterThan(0));
    expect(submittedBotScore, 0);
    expect(find.text('Victory!'), findsOneWidget);
    expect(find.text('Your Score'), findsOneWidget);
    expect(find.text('Back to Battle Mode'), findsOneWidget);
  });

  testWidgets('Student DashboardPage gates bottom nav by subscribed modules including Exams', (tester) async {
    const allModules = {
      'CAMPUSPRO',
      'CLASSROOMPRO',
      'RESULTSPRO',
      'TUTORSPRO',
      'PUZZLEPRO',
      'EXAMSPRO',
    };
    addTearDown(() {
      SessionContext.instance.updateSession(
        enabledModules: allModules,
        entitlementsHydrated: false,
      );
    });

    // 1. Default modules include EXAMSPRO -> Exams tab visible
    SessionContext.instance.updateSession(
      enabledModules: allModules,
      entitlementsHydrated: true,
    );
    await tester.pumpWidget(
      const MaterialApp(
        home: DashboardPage(role: 'Student'),
      ),
    );
    await tester.pump();
    expect(find.text('Exams'), findsOneWidget);
    expect(find.text('Classroom'), findsOneWidget);

    // 2. Restrict to CAMPUSPRO + EXAMSPRO -> Classroom/Results hidden, Exams visible
    SessionContext.instance.updateSession(
      enabledModules: {'CAMPUSPRO', 'EXAMSPRO'},
      entitlementsHydrated: true,
    );
    await tester.pump();
    expect(find.text('Exams'), findsOneWidget);
    expect(find.text('Classroom'), findsNothing);
    expect(find.text('Results'), findsNothing);

    // 3. Restrict to CAMPUSPRO + CLASSROOMPRO -> Exams hidden
    SessionContext.instance.updateSession(
      enabledModules: {'CAMPUSPRO', 'CLASSROOMPRO'},
      entitlementsHydrated: true,
    );
    await tester.pump();
    expect(find.text('Exams'), findsNothing);
    expect(find.text('Classroom'), findsOneWidget);
  });

  testWidgets('Student Exams bottom tab renders uniform SpecialistHubShell header', (tester) async {
    const allModules = {
      'CAMPUSPRO',
      'CLASSROOMPRO',
      'RESULTSPRO',
      'TUTORSPRO',
      'PUZZLEPRO',
      'EXAMSPRO',
    };
    addTearDown(() {
      SessionContext.instance.updateSession(
        enabledModules: allModules,
        entitlementsHydrated: false,
      );
    });
    SessionContext.instance.updateSession(
      enabledModules: allModules,
      entitlementsHydrated: true,
    );

    await tester.pumpWidget(
      const MaterialApp(
        home: DashboardPage(role: 'Student'),
      ),
    );
    await tester.pump();

    await tester.tap(find.text('Exams'));
    await tester.pump();

    expect(find.text('EXAMSPRO'), findsWidgets);
    expect(find.text('ExamsPRO Hub'), findsOneWidget);
    expect(find.text('Analytics'), findsOneWidget);
    expect(find.text('Practice'), findsOneWidget);
    expect(find.text('Battle Mode'), findsOneWidget);
    expect(find.text('AI Tutor'), findsOneWidget);
    expect(find.text('Arena'), findsNothing);
  });

  test('SuiteEndpoints defaults point to deployed Vercel backends', () {
    expect(
      SuiteEndpoints.exams,
      'https://resultspro-service-examspro.vercel.app',
    );
    expect(
      SuiteEndpoints.users,
      'https://resultspro-service-users.vercel.app',
    );
  });

  testWidgets('ExamSubjectBrowserPage shows completion rate and Syllabus action', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: ExamSubjectBrowserPage(
          examId: '2',
          examName: 'WAEC',
          initialSubjects: [
            {
              'id': 9,
              'name': 'Literature in English',
              'questions': 1393,
              'mcqCount': 1200,
              'theoryCount': 193,
              'completed': 68,
            },
          ],
        ),
      ),
    );
    await tester.pump();

    expect(find.text('Literature in English'), findsOneWidget);
    expect(find.text('68%'), findsOneWidget);
    expect(find.byType(LinearProgressIndicator), findsOneWidget);
    expect(find.text('Syllabus'), findsOneWidget);
  });

  testWidgets('ExamSubjectDetailPage renders Syllabus & Notes tab and opens topic study notes', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: ExamSubjectDetailPage(
          examId: '2',
          subjectId: '9',
          subjectName: 'Mathematics',
          initialTopics: [
            {
              'id': 1,
              'name': 'Quadratic Equations',
              'questions': 45,
              'difficulty': 'Medium',
              'mastery': 80,
              'syllabusContent': 'Solve quadratic equations by factorization and formula.',
              'aiLessonNotes': 'A quadratic equation has the form ax^2 + bx + c = 0.',
            },
          ],
        ),
      ),
    );
    await tester.pump();

    expect(find.text('Syllabus & Notes'), findsOneWidget);
    await tester.tap(find.text('Syllabus & Notes'));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Quadratic Equations'));
    await tester.pumpAndSettle();

    expect(find.text('Syllabus Objectives'), findsOneWidget);
    expect(find.text('Study Notes'), findsOneWidget);
    expect(
      find.text('Solve quadratic equations by factorization and formula.'),
      findsOneWidget,
    );
    expect(
      find.text('A quadratic equation has the form ax^2 + bx + c = 0.'),
      findsOneWidget,
    );
  });

  testWidgets('ExamsCbtRunnerPage walks through Mode, Type, Length, and Time setup', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: ExamsCbtRunnerPage(
          title: 'WAEC Math Practice',
          examId: '2',
          subjectId: '9',
          year: 2024,
        ),
      ),
    );
    await tester.pump();

    expect(find.text('Choose Your Mode'), findsOneWidget);
    await tester.tap(find.text('Study Mode'));
    await tester.pump();

    expect(find.text('Question Type'), findsOneWidget);
    await tester.tap(find.text('Multiple Choice'));
    await tester.pump();

    expect(find.text('Select Length'), findsOneWidget);
    await tester.tap(find.text('20'));
    await tester.pump();

    expect(find.text('Time Per Question'), findsOneWidget);
    await tester.tap(find.text('1m'));
    await tester.pump();
  });

  testWidgets('Student DashboardPage places Exams as second tab right after Home and resolves character avatars', (tester) async {
    const allModules = {
      'CAMPUSPRO',
      'CLASSROOMPRO',
      'RESULTSPRO',
      'TUTORSPRO',
      'PUZZLEPRO',
      'EXAMSPRO',
    };
    addTearDown(() {
      SessionContext.instance.updateSession(
        enabledModules: allModules,
        entitlementsHydrated: false,
      );
    });
    SessionContext.instance.updateSession(
      enabledModules: allModules,
      entitlementsHydrated: true,
    );

    await tester.pumpWidget(
      const MaterialApp(
        home: DashboardPage(role: 'Student'),
      ),
    );
    await tester.pump();

    final bar = tester.widget<BottomNavigationBar>(find.byType(BottomNavigationBar));
    expect(bar.items[0].label, 'Home');
    expect(bar.items[1].label, 'Exams');
    expect(resolveCharacterAvatarAsset('user-1'), startsWith('assets/avatars/character'));
    expect(resolveCharacterAvatarAsset('user-1'), endsWith('.jpg'));
  });
}
