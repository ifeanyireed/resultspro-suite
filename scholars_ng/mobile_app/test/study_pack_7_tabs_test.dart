import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:school_hub_flutter/core/offline/sqlite_offline_store.dart';
import 'package:school_hub_flutter/features/student/presentation/pages/offline_packs_page.dart';
import 'package:school_hub_flutter/features/student/presentation/pages/quizzes_page.dart';
import 'package:school_hub_flutter/features/student/presentation/pages/study_pack_preview_sheet.dart';

void main() {
  test('SqliteOfflineStore saves and retrieves full 7-modality pack bundle',
      () async {
    final store = SqliteOfflineStore(appDocumentsDirectory: '');
    await store.savePackBundle('pkg-1', {
      'package_id': 'pkg-1',
      'title': 'JSS 1 Mathematics — First Term',
      'scheme_of_work': [
        {'week': 1, 'topic': 'Whole Numbers'}
      ],
      'lessons': [
        {'content_id': 'c1', 'week': 1, 'markdown_content': '# Whole Numbers'}
      ],
      'videos': [
        {'id': 'v1', 'title': 'Video 1', 'youtube_id': 'NybHckSEQBI'}
      ],
      'flashcards': [
        {'id': 'f1', 'front': 'Q', 'back': 'A'}
      ],
      'quizzes': [
        {'id': 'q1', 'title': 'Quiz 1'}
      ],
      'exams': [
        {'id': 'e1', 'title': 'Mock Exam'}
      ],
      'badges': [
        {'badge_id': 'b1', 'name': 'Gold Badge'}
      ],
    });

    final loaded = await store.getPackBundle('pkg-1');
    expect(loaded, isNotNull);
    expect((loaded!['lessons'] as List).length, 1);
    expect((loaded['badges'] as List).length, 1);

    await store.removeOfflinePackage('pkg-1');
    expect(await store.getPackBundle('pkg-1'), isNull);
  });

  test('parseQuizQuestions decodes JSON-string questions from GET /api/quizzes',
      () {
    final jsonStr = jsonEncode([
      {
        'id': 'q1',
        'question': r'What is $2 + 3$?',
        'options': ['4', '5', '6', '7'],
        'correct_index': 1,
        'explanation': r'$2 + 3 = 5$',
      },
    ]);

    final parsed = parseQuizQuestions(jsonStr);
    expect(parsed.length, 1);
    expect(parsed.first['correct'], 1);
    expect((parsed.first['options'] as List).length, 4);
  });

  testWidgets('StudyPackPreviewSheet renders all 7 content tabs',
      (tester) async {
    final bundle = {
      'package_id': 'pkg-nerdc-jss-1-mathematics-t1',
      'title': 'JSS 1 Mathematics — First Term',
      'class_label': 'JSS 1',
      'subject_name': 'Mathematics',
      'term_label': 'First Term',
      'scheme_of_work': [
        {'week': 1, 'topic': 'Whole Numbers', 'subtopic': 'Place value', 'is_preview': true},
      ],
      'lessons': [
        {
          'content_id': 'nerdc-jss-1-mathematics-t1-w01',
          'week': 1,
          'topic': 'Whole Numbers',
          'markdown_content': r'---' '\n' r'content_id: test' '\n' r'---' '\n' r'# Whole Numbers' '\n' r'Place value $10^3$.',
        },
      ],
      'videos': [
        {
          'id': 'v1',
          'title': 'Whole Numbers Video',
          'youtube_id': 'NybHckSEQBI',
          'offline_summary_markdown': '# Summary\n- Units and Tens',
        },
      ],
      'flashcards': [
        {'id': 'f1', 'front': 'Place value?', 'back': 'Position value'},
      ],
      'quizzes': [
        {
          'id': 'qz1',
          'title': 'Whole Numbers Quiz',
          'questions': [
            {
              'question': 'Value of 5 in 50?',
              'options': ['5', '50', '500', '5000'],
              'correct_index': 1,
              'explanation': '5 is in tens column.',
            },
          ],
        },
      ],
      'exams': [
        {
          'id': 'ex1',
          'title': 'First Term Mock CBT Exam',
          'exam_type': 'TERMINAL_MOCK',
          'duration_min': 30,
          'pass_score_pct': 60,
        },
      ],
      'badges': [
        {
          'badge_id': 'b1',
          'name': 'JSS 1 Math Grandmaster',
          'tier': 'GOLD',
          'xp_bonus': 300,
          'description': 'Master all weeks.',
        },
      ],
    };

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: StudyPackPreviewSheet(bundle: bundle, isOffline: true),
        ),
      ),
    );

    expect(find.text('Scheme (1)'), findsOneWidget);
    expect(find.text('Notes (1)'), findsOneWidget);
    expect(find.text('Videos (1)'), findsOneWidget);
    expect(find.text('Flashcards (1)'), findsOneWidget);
    expect(find.text('Quizzes (1)'), findsOneWidget);
    expect(find.text('Exams (1)'), findsOneWidget);
    expect(find.text('Badges (1)'), findsOneWidget);

    await tester.tap(find.text('Notes (1)'));
    await tester.pumpAndSettle();
    expect(find.text('Whole Numbers'), findsOneWidget);
    expect(find.textContaining('content_id:'), findsNothing);
  });

  testWidgets('OfflinePacksPage renders search, filters, and sort controls',
      (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: OfflinePacksPage(),
      ),
    );
    await tester.pump();

    expect(find.text('Offline Study Packs'), findsOneWidget);
    expect(find.text('JSS 1 Mathematics — First Term'), findsOneWidget);
    expect(find.text('Sort: Name (A–Z)'), findsOneWidget);
  });
}
