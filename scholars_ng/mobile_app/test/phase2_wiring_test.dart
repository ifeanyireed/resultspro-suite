import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:school_hub_flutter/core/network/api_client.dart';
import 'package:school_hub_flutter/core/services/suite_services.dart';
import 'package:school_hub_flutter/core/session/session_context.dart';

void main() {
  group('Phase 2 SuiteServices Route Contracts', () {
    test('CampusService hits verified /api/v1/campus/* endpoints', () async {
      final paths = <String>[];
      final session = SessionContext.forTest()..updateSession(accessToken: 'jwt');
      final mockHttp = MockClient((req) async {
        paths.add('${req.method} ${req.url.path}');
        return http.Response(jsonEncode({'data': []}), 200);
      });

      final campus = CampusService(
        ApiClient(baseUrl: 'https://campus.test', httpClient: mockHttp, session: session),
      );

      await campus.submitRollcall({'records': []});
      await campus.getFees();
      await campus.getTransportRoutes();
      await campus.getTimetable();
      await campus.getHomework();
      await campus.sendMessage({'body': 'Hello'});

      expect(paths, [
        'POST /api/v1/campus/attendance/rollcall',
        'GET /api/v1/campus/fees',
        'GET /api/v1/campus/transport',
        'GET /api/v1/campus/timetable',
        'GET /api/v1/campus/homework',
        'POST /api/v1/campus/messages',
      ]);
    });

    test('ResultsService hits verified /api/v1/cards/verify and /api/v1/results/*', () async {
      final paths = <String>[];
      final session = SessionContext.forTest()..updateSession(accessToken: 'jwt');
      final mockHttp = MockClient((req) async {
        paths.add('${req.method} ${req.url.path}');
        if (req.url.path == '/api/v1/results/instances') {
          return http.Response(
            jsonEncode({
              'instances': [
                {'id': 'inst-42'}
              ]
            }),
            200,
          );
        }
        return http.Response(jsonEncode({'ok': true}), 200);
      });

      final results = ResultsService(
        ApiClient(baseUrl: 'https://results.test', httpClient: mockHttp, session: session),
      );

      await results.verifyScratchCard(pin: '123456789012', studentCode: 'STU-1', termId: 'term-1');
      await results.getStudentResults(studentId: 'stu-7');
      await results.getBroadsheets();
      await results.enterStudentMarks({'instance_id': 'inst-42', 'score': 88});

      expect(paths, [
        'POST /api/v1/cards/verify',
        'GET /api/v1/results/instances',
        'GET /api/v1/results/instances/inst-42/students/stu-7',
        'GET /api/v1/results/instances',
        'GET /api/v1/results/instances/inst-42/broadsheet',
        'POST /api/v1/results/scores',
      ]);
    });

    test('ExamsService hits verified /api/exams and /api/user/dashboard', () async {
      final paths = <String>[];
      final session = SessionContext.forTest()..updateSession(accessToken: 'jwt');
      final mockHttp = MockClient((req) async {
        paths.add('${req.method} ${req.url.path}');
        return http.Response(jsonEncode({'coin_balance': 50}), 200);
      });

      final exams = ExamsService(
        ApiClient(baseUrl: 'https://exams.test', httpClient: mockHttp, session: session),
      );

      await exams.listExams();
      await exams.getCoinBalance();
      await exams.startExamSession({'exam_id': 'waec-math'});

      expect(paths, [
        'GET /api/exams',
        'GET /api/user/dashboard',
        'POST /api/exams/session/start',
      ]);
    });

    test('UsersService checkout and ClassroomService gap/flashcard routes match backend', () async {
      final paths = <String>[];
      final session = SessionContext.forTest()..updateSession(accessToken: 'jwt');
      final mockHttp = MockClient((req) async {
        paths.add('${req.method} ${req.url.path}');
        return http.Response(jsonEncode({'ok': true}), 200);
      });

      final client = ApiClient(
        baseUrl: 'https://suite.test',
        httpClient: mockHttp,
        session: session,
      );
      final users = UsersService(client);
      final classroom = ClassroomService(client);

      await users.createCheckoutSession({'amount': 5000});
      await users.verifyCheckoutSession('ref-99');
      await classroom.getLearningGaps('stu-1');
      await classroom.reviewFlashcard({'card_id': 'fc-1', 'quality': 4});

      expect(paths, [
        'POST /api/v1/checkout/sessions',
        'POST /api/v1/checkout/sessions/ref-99/verify',
        'GET /api/learning-gaps/student/stu-1',
        'POST /api/flashcards/review',
      ]);
    });

    test('TutorsService, CampusService tutors/notices, and Agent payout routes match backend', () async {
      final paths = <String>[];
      final session = SessionContext.forTest()..updateSession(accessToken: 'jwt');
      final mockHttp = MockClient((req) async {
        paths.add('${req.method} ${req.url.path}');
        return http.Response(jsonEncode({'ok': true}), 200);
      });

      final client = ApiClient(
        baseUrl: 'https://suite.test',
        httpClient: mockHttp,
        session: session,
      );
      final tutors = TutorsService(client);
      final campus = CampusService(client);
      final users = UsersService(client);

      await tutors.listTutors(subject: 'Mathematics');
      await tutors.submitOnboarding({'bio': 'Math tutor', 'hourly_rate': 5000});
      await tutors.createBooking({'tutor_id': 't-1', 'student_id': 's-1'});
      await tutors.getTutorSessions();
      await tutors.getTutorEarnings();
      await tutors.getAvailability();
      await tutors.updateAvailability([
        {'day_of_week': 1, 'start_time': '16:00', 'end_time': '18:00', 'is_active': true},
      ]);
      await tutors.requestPayout(
        amount: 5000,
        bankName: 'Zenith Bank',
        accountNumber: '1029384756',
        accountName: 'Dr. Adaeze Nwosu',
      );
      await campus.getTutors();
      await campus.createNotice({'title': 'PTA Meeting'});
      await users.requestAgentPayout('ag-1', {'agent_id': 'ag-1', 'amount': 5000});

      expect(paths, [
        'GET /api/public/tutors',
        'POST /api/tutor/onboarding',
        'POST /api/bookings',
        'GET /api/tutor/sessions',
        'GET /api/tutor/earnings',
        'GET /api/tutor/availability',
        'POST /api/tutor/availability',
        'POST /api/tutor/payouts',
        'GET /api/v1/campus/tutors',
        'POST /api/v1/campus/notices',
        'POST /api/v1/agents/ag-1/payout',
      ]);
    });
  });
}
