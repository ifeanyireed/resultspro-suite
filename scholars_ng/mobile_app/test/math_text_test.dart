import 'package:flutter/material.dart';
import 'package:flutter_math_fork/flutter_math.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:school_hub_flutter/core/widgets/math_text.dart';
import 'package:school_hub_flutter/features/exams/presentation/pages/exams_cbt_runner_page.dart';

void main() {
  group('parseMathSegments', () {
    test('parses inline, display, and dollar LaTeX delimiters', () {
      const sample =
          r'Solve \(\frac{x^2 - 1}{x - 1}\) given $x \neq 1$ and \[y = \sqrt{4}\] or $$a^2 + b^2 = c^2$$.';
      final segs = parseMathSegments(sample);
      final mathSegs = segs.where((s) => s.isMath).toList();
      expect(mathSegs.length, 4);
      expect(mathSegs[0].content, r'\frac{x^2 - 1}{x - 1}');
      expect(mathSegs[0].isDisplay, isFalse);
      expect(mathSegs[1].content, r'x \neq 1');
      expect(mathSegs[1].isDisplay, isFalse);
      expect(mathSegs[2].content, r'y = \sqrt{4}');
      expect(mathSegs[2].isDisplay, isTrue);
      expect(mathSegs[3].content, r'a^2 + b^2 = c^2');
      expect(mathSegs[3].isDisplay, isTrue);
    });

    test('preserves currency amounts like \$50 as plain text', () {
      final segs = parseMathSegments('The book costs \$50 today.');
      expect(segs.any((s) => s.isMath), isFalse);
    });
  });

  group('MathText widget', () {
    testWidgets('renders Math.tex for valid LaTeX and falls back gracefully on malformed LaTeX', (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: Column(
              children: [
                MathText(r'Evaluate \(\frac{x^2 - 1}{x - 1}\)'),
                MathText(r'Broken \(\frac{1}{\invalidcommand{}\)'),
              ],
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.byType(Math), findsNWidgets(2));
    });
  });

  group('ExamsCbtRunnerPage LaTeX rendering', () {
    testWidgets('renders LaTeX in question bodyText and optionText', (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: ExamsCbtRunnerPage(
            title: 'Math LaTeX Quiz',
            examId: '1',
            initialQuestions: [
              {
                'id': 'q-math-1',
                'type': 'mcq',
                'bodyText': r'Simplify \(\frac{2}{3} + \frac{1}{6}\)',
                'options': [
                  {
                    'id': 'o-1',
                    'optionText': r'\(\frac{5}{6}\)',
                    'orderIndex': 0,
                  },
                  {
                    'id': 'o-2',
                    'optionText': r'\(\frac{1}{2}\)',
                    'orderIndex': 1,
                  },
                ],
              },
            ],
          ),
        ),
      );
      await tester.pumpAndSettle();

      // 1 Math widget in question + 2 Math widgets in options = 3
      expect(find.byType(Math), findsNWidgets(3));
    });
  });
}
