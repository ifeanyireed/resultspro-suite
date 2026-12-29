import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:school_hub_flutter/core/network/api_client.dart';
import 'package:school_hub_flutter/core/services/suite_services.dart';
import 'package:school_hub_flutter/core/session/session_context.dart';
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
    await exams.getSubjectQuestions('1', year: 2024);
    await exams.getTopicQuestions('10');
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
    expect(find.text('WAEC, JAMB, NECO & ICAN CBT'), findsOneWidget);

    await tester.tap(find.text('AI Tutor'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Ask your ExamsPRO AI Study Assistant'), findsOneWidget);

    await tester.tap(find.text('Analytics'));
    await tester.pumpAndSettle();
    expect(find.text('Accuracy'), findsOneWidget);
    expect(find.text('Global Rank'), findsOneWidget);

    await tester.tap(find.text('Leaderboard'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Your Rank:'), findsOneWidget);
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

    await exams.getActiveBattles();
    await exams.getBattleHistory();
    await exams.createBotBattle(subjectId: 'mathematics', stake: 10);
    await exams.joinBattleQueue(subjectId: 'english', stake: 25);
    await exams.createBattle({'subjectId': 'physics', 'stake': 10});
    await exams.joinBattle('b-1');
    await exams.getCurrentTournament();
    await exams.registerForTournament('t-1');
    await exams.getTournamentRankings('t-1');
    await exams.getActiveLiveRooms();
    await exams.joinLiveRoom('r-1');
    await users.createSsoCode();
    await users.getAccountOverview();

    expect(paths, [
      'GET /api/battles/active',
      'GET /api/battles/history',
      'POST /api/battles/create-bot',
      'POST /api/battles/queue',
      'POST /api/battles/create',
      'POST /api/battles/join/b-1',
      'GET /api/tournaments/current',
      'POST /api/battles/tournament/register/t-1',
      'GET /api/tournaments/t-1/rankings',
      'GET /api/live/active',
      'POST /api/live/join/r-1',
      'POST /api/v1/auth/sso-code',
      'GET /api/v1/account/overview',
    ]);
  });

  testWidgets('ExamCenterPage shows Arena subtab and Buy Coins action', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: ExamCenterPage(),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Buy Coins'), findsOneWidget);
    await tester.tap(find.text('Arena'));
    await tester.pumpAndSettle();

    expect(find.text('1v1 Battle Arena'), findsOneWidget);
    expect(find.text('Battle AI Bot'), findsOneWidget);
    expect(find.text('1v1 Queue'), findsOneWidget);
    expect(find.text('Live Quiz Rooms'), findsOneWidget);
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
    expect(find.text('Practice'), findsOneWidget);
    expect(find.text('AI Tutor'), findsOneWidget);
    expect(find.text('Analytics'), findsOneWidget);
    expect(find.text('Leaderboard'), findsOneWidget);
    expect(find.text('Arena'), findsOneWidget);
  });

  test('SuiteEndpoints defaults point to deployed Render backends', () {
    expect(
      SuiteEndpoints.exams,
      'https://resultspro-service-examspro.onrender.com',
    );
    expect(
      SuiteEndpoints.users,
      'https://resultspro-service-users.onrender.com',
    );
  });
}
