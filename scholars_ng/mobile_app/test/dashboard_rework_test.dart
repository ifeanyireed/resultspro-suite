import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:school_hub_flutter/features/home/presentation/pages/dashboard_page.dart';
import 'package:school_hub_flutter/features/home/presentation/widgets/focus_timer_card.dart';
import 'package:school_hub_flutter/features/home/presentation/widgets/semi_circle_gauge.dart';

void main() {
  testWidgets('SemiCircleGauge renders percentage and legend labels', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(
          body: SemiCircleGauge(
            title: 'Bursary Collection',
            percentage: 84,
            centerSubtitle: 'Term Fees Settled',
            completedLabel: 'Collected',
            inProgressLabel: 'Invoiced',
            pendingLabel: 'Pending',
          ),
        ),
      ),
    );

    expect(find.text('Bursary Collection'), findsOneWidget);
    expect(find.text('84%'), findsOneWidget);
    expect(find.text('Term Fees Settled'), findsOneWidget);
    expect(find.text('Collected'), findsOneWidget);
    expect(find.text('Invoiced'), findsOneWidget);
    expect(find.text('Pending'), findsOneWidget);
  });

  testWidgets('FocusTimerCard starts, increments, pauses, and resets cleanly', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(
          body: FocusTimerCard(),
        ),
      ),
    );

    expect(find.text('00:00:00'), findsOneWidget);
    expect(find.text('READY'), findsOneWidget);

    await tester.tap(find.byIcon(Icons.play_arrow_rounded));
    await tester.pump(const Duration(seconds: 2));

    expect(find.text('ACTIVE'), findsOneWidget);
    expect(find.text('00:00:02'), findsOneWidget);

    await tester.tap(find.byIcon(Icons.stop_rounded));
    await tester.pump();

    expect(find.text('READY'), findsOneWidget);
    expect(find.text('00:00:00'), findsOneWidget);
  });

  testWidgets('Student Dashboard renders Pulse pillars without legacy hardcoded placeholders', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: DashboardPage(role: 'Student'),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Student Pulse'), findsOneWidget);
    expect(find.text('Overview'), findsOneWidget);
    expect(find.text('Modular Suite'), findsOneWidget);
    expect(find.text('CampusPRO'), findsOneWidget);
    expect(find.text('Focus Timer'), findsOneWidget);

    // Ensure no legacy hardcoded strings remain
    expect(find.textContaining('Mar 28, 2024'), findsNothing);
    expect(find.textContaining('RoboFest'), findsNothing);
    expect(find.textContaining('English accents'), findsNothing);
    expect(find.textContaining('Termii'), findsNothing);
    expect(find.textContaining('Paystack'), findsNothing);

    await tester.tap(find.text('Modular Suite'));
    await tester.pumpAndSettle();
    expect(find.text('ClassroomPRO'), findsOneWidget);

    await tester.tap(find.text('CampusPRO'));
    await tester.pumpAndSettle();
    expect(find.text('Open Full CampusPRO Workspace'), findsOneWidget);
  });

  testWidgets('Parent Dashboard renders Guardian Command Hub and 3-pillar navigation', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: DashboardPage(role: 'Parent'),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.textContaining('Welcome back,'), findsOneWidget);
    expect(find.text('Pay Tuition'), findsOneWidget);
    expect(find.text('Overview'), findsOneWidget);
    expect(find.text('Modular Suite'), findsOneWidget);
    expect(find.text('CampusPRO'), findsOneWidget);
    expect(find.textContaining('Sarah Smith'), findsNothing);
  });

  testWidgets('Teacher Dashboard renders Faculty Academic Command and Biometric Clock-In', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: DashboardPage(role: 'Teacher'),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Faculty Academic Command'), findsOneWidget);
    expect(find.text('Biometric Clock-In'), findsOneWidget);
    expect(find.text('New Assignment'), findsOneWidget);
  });

  testWidgets('School Admin Dashboard renders Principal Pulse and Bursary Collection gauge', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: DashboardPage(role: 'School Admin'),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Principal Pulse'), findsOneWidget);
    expect(find.text('Bursary Collection'), findsOneWidget);
    expect(find.textContaining(r'$42.5k'), findsNothing);
  });

  testWidgets('Tutor Dashboard renders Tutor Hub and Tutor Workspace', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: DashboardPage(role: 'Tutor'),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Tutor Hub'), findsOneWidget);
    expect(find.text('Tutor Workspace'), findsOneWidget);
  });
}
