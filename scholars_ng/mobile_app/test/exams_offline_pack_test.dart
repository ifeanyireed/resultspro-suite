import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:school_hub_flutter/core/network/api_client.dart';
import 'package:school_hub_flutter/core/offline/exams_offline_sync_engine.dart';
import 'package:school_hub_flutter/core/offline/mobile_sync_engine.dart';
import 'package:school_hub_flutter/core/offline/sqlite_offline_store.dart';
import 'package:school_hub_flutter/core/services/suite_services.dart';
import 'package:school_hub_flutter/features/exams/presentation/pages/exams_cbt_runner_page.dart';

void main() {
  group('SqliteOfflineStore ExamsPRO CRUD', () {
    test('saves, queries, and removes ExamsPRO offline pack with options', () async {
      final store = SqliteOfflineStore(appDocumentsDirectory: '');

      await store.saveExamsOfflinePack(
        examId: '1',
        examName: 'JAMB UTME',
        subjectId: '10',
        subjectName: 'Physics',
        topics: [
          {
            'id': '101',
            'name': 'Kinematics',
            'orderIndex': 1,
            'questions': 2,
            'difficulty': 'medium',
          },
        ],
        questions: [
          {
            'id': 'q-1',
            'topicId': 101,
            'year': 2022,
            'type': 'mcq',
            'bodyText': 'What is the SI unit of velocity?',
            'explanationStandard': 'Velocity is displacement per unit time (m/s).',
            'options': [
              {'id': 'o-1', 'optionText': 'm/s', 'orderIndex': 0, 'isCorrect': true},
              {'id': 'o-2', 'optionText': 'm/s^2', 'orderIndex': 1, 'isCorrect': false},
            ],
          },
          {
            'id': 'q-2',
            'topicId': 101,
            'year': 2021,
            'type': 'theory',
            'bodyText': 'State Newton second law of motion.',
            'options': [],
          },
        ],
      );

      final pack = await store.getExamsOfflinePack('10');
      expect(pack, isNotNull);
      expect(pack!['questions_count'], 2);

      final topics = await store.getExamsOfflineTopics('10');
      expect(topics.length, 1);
      expect(topics.first['name'], 'Kinematics');

      final years = await store.getExamsOfflineYears('10');
      expect(years.map((y) => y['year']).toList(), [2022, 2021]);

      final mcqs = await store.getExamsOfflineQuestions(
        subjectId: '10',
        topicId: '101',
        year: 2022,
        type: 'mcq',
      );
      expect(mcqs.length, 1);
      expect((mcqs.first['options'] as List).length, 2);

      await store.removeExamsOfflinePack('10');
      expect(await store.getExamsOfflinePack('10'), isNull);
      expect(await store.getExamsOfflineQuestions(subjectId: '10'), isEmpty);
    });
  });

  group('ExamsOfflineSyncEngine & MobileSyncEngine isolation', () {
    test('downloads subject pack, queues answers, syncs when online, and isolates ClassroomPRO', () async {
      final store = SqliteOfflineStore(appDocumentsDirectory: '');
      final submittedPaths = <String>[];
      final classroomPaths = <String>[];

      final examsMock = MockClient((req) async {
        if (req.url.path == '/api/exams/subjects/10/topics') {
          return http.Response(
            jsonEncode({
              'topics': [
                {'id': '101', 'name': 'Optics', 'orderIndex': 1, 'questions': 1},
              ],
            }),
            200,
          );
        }
        if (req.url.path == '/api/exams/subjects/10/questions') {
          return http.Response(
            jsonEncode({
              'questions': [
                {
                  'id': 'q-opt-1',
                  'topicId': 101,
                  'year': 2023,
                  'type': 'mcq',
                  'bodyText': 'Light travels fastest in?',
                  'options': [
                    {'id': 'opt-a', 'optionText': 'Vacuum', 'orderIndex': 0},
                    {'id': 'opt-b', 'optionText': 'Water', 'orderIndex': 1},
                  ],
                },
              ],
            }),
            200,
          );
        }
        if (req.url.path == '/api/quiz/submit') {
          submittedPaths.add('${req.method} ${req.url.path}');
          return http.Response(
            jsonEncode({'isCorrect': true, 'coinsEarned': 1}),
            200,
          );
        }
        return http.Response('{}', 404);
      });

      final classroomMock = MockClient((req) async {
        classroomPaths.add('${req.method} ${req.url.path}');
        return http.Response(jsonEncode({'results': []}), 200);
      });

      final examsEngine = ExamsOfflineSyncEngine(
        store: store,
        examsService: ExamsService(
          ApiClient(baseUrl: 'https://exams.test', httpClient: examsMock),
        ),
      );
      final classroomEngine = MobileSyncEngine(
        store: store,
        classroomService: ClassroomService(
          ApiClient(baseUrl: 'https://classroom.test', httpClient: classroomMock),
        ),
      );

      final pack = await examsEngine.downloadSubjectPack(
        examId: '1',
        examName: 'JAMB',
        subjectId: '10',
        subjectName: 'Physics',
      );
      expect(pack['questions_count'], 1);

      await examsEngine.enqueueQuizAnswer(
        questionId: 'q-opt-1',
        selectedOptionId: 'opt-a',
        timeTakenMs: 2400,
        sessionId: 'offline-local',
      );
      expect(await examsEngine.pendingAnswerCount(), 1);

      // ClassroomPRO sync must ignore EXAMSPRO_QUIZ_SUBMIT
      final classroomSynced = await classroomEngine.synchronizePendingOperations();
      expect(classroomSynced, 0);
      expect(classroomPaths, isEmpty);
      expect(await examsEngine.pendingAnswerCount(), 1);

      // ExamsPRO sync replays queued POST /api/quiz/submit and clears queue
      final syncRes = await examsEngine.synchronizePendingAnswers();
      expect(syncRes['synced'], 1);
      expect(syncRes['remaining'], 0);
      expect(submittedPaths, ['POST /api/quiz/submit']);
    });
  });

  group('ExamsCbtRunnerPage offline fallback & queueing', () {
    testWidgets('loads cached offline questions and queues answer when offline', (tester) async {
      final store = SqliteOfflineStore(appDocumentsDirectory: '');
      await store.saveExamsOfflinePack(
        examId: '1',
        examName: 'WAEC',
        subjectId: '20',
        subjectName: 'Chemistry',
        topics: [
          {'id': '201', 'name': 'Organic Chemistry', 'orderIndex': 1},
        ],
        questions: [
          {
            'id': 'q-chem-1',
            'topicId': 201,
            'year': 2020,
            'type': 'mcq',
            'bodyText': 'Which gas turns limewater milky?',
            'explanationStandard': 'Carbon(IV) oxide forms insoluble CaCO3.',
            'options': [
              {'id': 'c-1', 'optionText': 'CO2', 'orderIndex': 0, 'isCorrect': true},
              {'id': 'c-2', 'optionText': 'O2', 'orderIndex': 1, 'isCorrect': false},
            ],
          },
        ],
      );

      final failingHttp = MockClient((req) async {
        throw Exception('No internet connection');
      });
      final failingExams = ExamsService(
        ApiClient(baseUrl: 'https://exams.test', httpClient: failingHttp),
      );
      final offlineEngine = ExamsOfflineSyncEngine(
        store: store,
        examsService: failingExams,
      );

      await tester.pumpWidget(
        MaterialApp(
          home: ExamsCbtRunnerPage(
            title: 'Chemistry Offline CBT',
            examId: '1',
            subjectId: '20',
            offlineEngine: offlineEngine,
            examsService: failingExams,
          ),
        ),
      );
      await tester.pumpAndSettle();

      // Step 1: Study Mode
      await tester.tap(find.text('Study Mode'));
      await tester.pumpAndSettle();

      // Step 2: Multiple Choice
      await tester.tap(find.text('Multiple Choice'));
      await tester.pumpAndSettle();

      // Step 3: 10 Questions
      await tester.tap(find.text('10'));
      await tester.pumpAndSettle();

      // Step 4: 1m duration
      await tester.tap(find.text('1m'));
      await tester.pumpAndSettle();

      // Loaded from SQLite offline pack!
      expect(find.text('Offline Mode'), findsOneWidget);
      expect(find.text('Which gas turns limewater milky?'), findsOneWidget);
      expect(find.text('CO2'), findsOneWidget);

      await tester.tap(find.text('CO2'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Check Answer'));
      await tester.pumpAndSettle();

      expect(await offlineEngine.pendingAnswerCount(), 1);
      expect(
        find.text('Carbon(IV) oxide forms insoluble CaCO3.'),
        findsOneWidget,
      );
    });
  });
}
