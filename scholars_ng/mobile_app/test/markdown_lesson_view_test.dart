import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:school_hub_flutter/core/offline/mobile_sync_engine.dart';
import 'package:school_hub_flutter/core/offline/sqlite_offline_store.dart';
import 'package:school_hub_flutter/core/widgets/markdown_lesson_view.dart';

void main() {
  test('stripYamlFrontmatter removes multi-line frontmatter cleanly', () {
    const raw = '''---
content_id: nerdc-jss-1-mathematics-t1-w01
curriculum: NERDC
assets:
  - asset://cld-jss-1-math
---

# Whole Numbers
Place value is \$10^3 = 1,000\$.''';

    final stripped = stripYamlFrontmatter(raw);
    expect(stripped.startsWith('# Whole Numbers'), isTrue);
    expect(stripped.contains('content_id:'), isFalse);
  });

  testWidgets('MarkdownLessonView renders headings, lists, tables, and LaTeX without leaking frontmatter', (tester) async {
    const md = '''---
content_id: nerdc-jss-1-mathematics-t1-w01
week: 1
---

# Whole Numbers

## 1. Key Concepts
- Units (\$10^0 = 1\$)
- Thousands (\$10^3 = 1,000\$)

| Column | Power |
| --- | --- |
| Tens | 10 |
''';

    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(
          body: SingleChildScrollView(
            child: MarkdownLessonView(content: md),
          ),
        ),
      ),
    );

    expect(find.text('Whole Numbers'), findsOneWidget);
    expect(find.text('1. Key Concepts'), findsOneWidget);
    expect(find.text('Column'), findsOneWidget);
    expect(find.textContaining('content_id:'), findsNothing);
  });

  test('MobileSyncEngine downloads resolved_markdown and string asset://cld-* entries', () async {
    final mockClient = MockClient((req) async {
      if (req.url.path.endsWith('/api/content/packages/pkg-test')) {
        return http.Response(
          jsonEncode({
            'asset_registry': {
              'asset://cld-test': {
                'delivery_url': 'https://res.cloudinary.com/demo/image/upload/test.webp',
              },
            },
            'package': {
              'package_id': 'pkg-test',
              'class_code': 'jss-1',
              'subject_id': 'mathematics',
              'term': 'first-term',
              'lessons': [
                {
                  'content_id': 'nerdc-jss-1-mathematics-t1-w01',
                  'week': 1,
                  'topic': 'Whole Numbers',
                  'subtopic': 'Place value',
                  'version': 1,
                  'checksum_sha256': 'sha256:abc',
                  'assets': ['asset://cld-test'],
                  'markdown_content': '![Chart](asset://cld-test)',
                  'resolved_markdown': '![Chart](https://res.cloudinary.com/demo/image/upload/test.webp)',
                },
              ],
            },
          }),
          200,
        );
      }
      if (req.url.host == 'res.cloudinary.com') {
        return http.Response.bytes([1, 2, 3, 4], 200);
      }
      return http.Response('{}', 404);
    });

    final store = SqliteOfflineStore(appDocumentsDirectory: '');
    final engine = MobileSyncEngine(
      store: store,
      httpClient: mockClient,
      apiBaseUrl: 'https://example.test',
    );

    await engine.downloadCurriculumPackage('pkg-test');
    final lessons = await store.getLessonsForPackage('pkg-test');
    expect(lessons.length, 1);
    expect(lessons.first.markdownContent, contains('https://res.cloudinary.com/demo/image/upload/test.webp'));
  });
}
