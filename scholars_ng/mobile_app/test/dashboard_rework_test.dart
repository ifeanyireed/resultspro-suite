import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import 'package:school_hub_flutter/core/theme/app_theme.dart';
import 'package:school_hub_flutter/core/widgets/desktop_icons.dart';
import 'package:school_hub_flutter/core/widgets/framer_motion.dart';
import 'package:school_hub_flutter/core/widgets/modern_page_chrome.dart';
import 'package:school_hub_flutter/main.dart';
import 'package:school_hub_flutter/features/admin/presentation/pages/communication_center_page.dart';
import 'package:school_hub_flutter/features/admin/presentation/pages/events_management_page.dart';
import 'package:school_hub_flutter/features/admin/presentation/pages/school_settings_page.dart';
import 'package:school_hub_flutter/features/admin/presentation/pages/subscription_billing_page.dart';
import 'package:school_hub_flutter/features/auth/presentation/pages/forgot_password_page.dart';
import 'package:school_hub_flutter/features/auth/presentation/pages/login_page.dart';
import 'package:school_hub_flutter/features/auth/presentation/pages/sign_up_page.dart';
import 'package:school_hub_flutter/features/auth/presentation/pages/verify_email_page.dart';
import 'package:school_hub_flutter/features/home/presentation/pages/dashboard_page.dart';
import 'package:school_hub_flutter/features/home/presentation/widgets/focus_timer_card.dart';
import 'package:school_hub_flutter/features/home/presentation/widgets/semi_circle_gauge.dart';
import 'package:school_hub_flutter/features/parent/presentation/pages/chat_page.dart';
import 'package:school_hub_flutter/features/parent/presentation/pages/fee_management_page.dart';
import 'package:school_hub_flutter/features/parent/presentation/pages/transport_tracking_page.dart';
import 'package:school_hub_flutter/features/splash/presentation/pages/splash_page.dart';
import 'package:school_hub_flutter/features/student/presentation/pages/my_results_page.dart';
import 'package:school_hub_flutter/features/teacher/presentation/pages/assessment_manager_page.dart';
import 'package:school_hub_flutter/features/teacher/presentation/pages/assignment_manager_page.dart';
import 'package:school_hub_flutter/features/teacher/presentation/pages/resource_library_page.dart';

void main() {
  testWidgets('DesktopIcon renders all 7 Heroicons SVG paths cleanly', (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: Row(
            children: DesktopIconName.values
                .map((name) => DesktopIcon(name, size: 22, color: Colors.blue))
                .toList(),
          ),
        ),
      ),
    );

    expect(find.byType(DesktopIcon), findsNWidgets(DesktopIconName.values.length));
  });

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

  testWidgets('Student Dashboard puts Overview (Home) and Modular Suite in bottom nav', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: DashboardPage(role: 'Student'),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Student Pulse'), findsOneWidget);
    expect(find.text('Overview'), findsOneWidget);
    expect(find.text('CampusPRO'), findsOneWidget);
    expect(find.text('Focus Timer'), findsOneWidget);

    // Bottom navigation items: Home, Classroom, Tutors, Puzzle, Results
    expect(find.text('Home'), findsOneWidget);
    expect(find.text('Classroom'), findsOneWidget);
    expect(find.text('Tutors'), findsWidgets);
    expect(find.text('Puzzle'), findsOneWidget);
    expect(find.text('Results'), findsOneWidget);

    // Ensure no legacy hardcoded strings remain
    expect(find.textContaining('Mar 28, 2024'), findsNothing);
    expect(find.textContaining('RoboFest'), findsNothing);
    expect(find.textContaining('English accents'), findsNothing);
    expect(find.textContaining('Termii'), findsNothing);
    expect(find.textContaining('Paystack'), findsNothing);

    await tester.tap(find.text('Classroom'));
    await tester.pumpAndSettle();
    expect(find.text('ClassroomPRO Hub'), findsOneWidget);
    expect(find.text('Subjects & Notes'), findsOneWidget);
    expect(find.text('Study Packs'), findsOneWidget);
    expect(find.text('Quizzes'), findsOneWidget);
    expect(find.text('Flashcards'), findsOneWidget);
    expect(find.text('Open Classroom Hub'), findsNothing);

    await tester.tap(find.text('Tutors'));
    await tester.pumpAndSettle();
    expect(find.text('TutorsPRO Hub'), findsOneWidget);
    expect(find.text('Find a Tutor'), findsOneWidget);
    expect(find.text('My Sessions'), findsOneWidget);

    await tester.tap(find.text('Puzzle'));
    await tester.pumpAndSettle();
    expect(find.text('Future Skills & Coding Path'), findsOneWidget);
    expect(find.text('Learning Tracks'), findsOneWidget);
    expect(find.text('PuzzlePRO Adventures'), findsOneWidget);
    expect(find.text('School XP Leaderboard'), findsOneWidget);

    await tester.tap(find.text('PuzzlePRO Adventures'));
    await tester.pumpAndSettle();
    expect(find.text('636 Blockly Coding Adventures'), findsOneWidget);
    expect(find.text('Launch Studio →'), findsOneWidget);

    await tester.tap(find.text('Results'));
    await tester.pumpAndSettle();
    expect(find.text('ResultsPRO Hub'), findsOneWidget);
    expect(find.text('Report Card'), findsOneWidget);
    expect(find.text('PIN Checker'), findsOneWidget);

    await tester.tap(find.text('Home'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('CampusPRO'));
    await tester.pumpAndSettle();
    expect(find.text('Open Full CampusPRO Workspace'), findsOneWidget);
  });

  testWidgets('Parent Dashboard renders Guardian Command Hub and Modular Suite bottom nav', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: DashboardPage(role: 'Parent'),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.textContaining('Welcome back,'), findsOneWidget);
    expect(find.text('Pay Tuition'), findsOneWidget);
    expect(find.text('Overview'), findsOneWidget);
    expect(find.text('CampusPRO'), findsOneWidget);
    expect(find.text('Classroom'), findsOneWidget);
    expect(find.text('Tutors'), findsOneWidget);
    expect(find.text('Puzzle'), findsOneWidget);
    expect(find.text('Results'), findsOneWidget);
    expect(find.textContaining('Sarah Smith'), findsNothing);

    await tester.tap(find.text('Results'));
    await tester.pumpAndSettle();
    expect(find.text('ResultsPRO Hub'), findsOneWidget);
    expect(find.text('Term Broadsheet'), findsWidgets);
    expect(find.text('PIN Checker'), findsOneWidget);
  });

  testWidgets('Teacher Dashboard renders Faculty Academic Command and Modular Suite bottom nav', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: DashboardPage(role: 'Teacher'),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Faculty Academic Command'), findsOneWidget);
    expect(find.text('Biometric Clock-In'), findsOneWidget);
    expect(find.text('New Assignment'), findsOneWidget);
    expect(find.text('Classroom'), findsOneWidget);
    expect(find.text('Tutors'), findsOneWidget);
    expect(find.text('Puzzle'), findsOneWidget);
    expect(find.text('Results'), findsOneWidget);

    await tester.tap(find.text('Puzzle'));
    await tester.pumpAndSettle();
    expect(find.text('Coding Cohorts & School Progress'), findsOneWidget);
    expect(find.text('Coding Cohorts'), findsOneWidget);
    expect(find.text('PuzzlePRO Adventures'), findsOneWidget);
    expect(find.text('School XP Leaderboard'), findsOneWidget);

    await tester.tap(find.text('Results'));
    await tester.pumpAndSettle();
    expect(find.text('ResultsPRO Hub'), findsOneWidget);
    expect(find.text('Marksheet OCR'), findsOneWidget);
    expect(find.text('Broadsheets'), findsOneWidget);
  });

  testWidgets('School Admin Dashboard renders Principal Pulse and Bursary Collection gauge', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: DashboardPage(role: 'School Admin'),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Principal Pulse'), findsOneWidget);
    expect(find.text('Generate Report'), findsOneWidget);
    expect(find.text('Bursary Collection'), findsOneWidget);
    expect(find.text('CampusOS Operations'), findsOneWidget);
    expect(find.text('Time Tracker'), findsOneWidget);
    expect(find.text('Home'), findsOneWidget);
    expect(find.text('Classroom'), findsOneWidget);
    expect(find.text('Tutors'), findsWidgets);
    expect(find.text('Puzzle'), findsOneWidget);
    expect(find.text('Results'), findsOneWidget);
    expect(find.textContaining(r'$42.5k'), findsNothing);

    await tester.tap(find.text('Classroom'));
    await tester.pumpAndSettle();
    expect(find.text('ClassroomPRO Oversight'), findsOneWidget);

    await tester.tap(find.text('Puzzle'));
    await tester.pumpAndSettle();
    expect(find.text('Coding Cohorts & School Progress'), findsOneWidget);

    await tester.tap(find.text('Results'));
    await tester.pumpAndSettle();
    expect(find.text('ResultsPRO Institutional Hub'), findsOneWidget);
  });

  testWidgets('Admin sub-pages render without hardcoded 2024 events or Termii/Paystack', (tester) async {
    await tester.pumpWidget(const MaterialApp(home: CommunicationCenterPage()));
    await tester.pumpAndSettle();
    expect(find.text('Communication Center'), findsOneWidget);
    expect(find.text('Parent Broadcast'), findsOneWidget);

    await tester.pumpWidget(const MaterialApp(home: EventsManagementPage()));
    await tester.pumpAndSettle();
    expect(find.text('Events & Notices'), findsOneWidget);
    expect(find.text('Open Day 2024'), findsNothing);

    await tester.pumpWidget(const MaterialApp(home: SchoolSettingsPage()));
    await tester.pumpAndSettle();
    expect(find.text('School Settings'), findsOneWidget);
    expect(find.textContaining('Termii'), findsNothing);
    expect(find.textContaining('Paystack'), findsNothing);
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

  testWidgets('LoginPage minimalizes text, displays logo, gradients, without role switcher', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: LoginPage(),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.byType(Image), findsOneWidget);
    expect(find.text('Sign In'), findsNWidgets(2)); // heading + CTA
    expect(find.text('Email or Admission No.'), findsOneWidget);
    expect(find.text('Forgot password?'), findsOneWidget);
    expect(find.text('Create Account'), findsOneWidget);
    expect(find.text('Parent'), findsNothing);
    expect(find.text('Admin'), findsNothing);

    await tester.tap(find.text('Phone'));
    await tester.pumpAndSettle();
    expect(find.text('Send Code'), findsOneWidget);
  });

  testWidgets('ForgotPasswordPage, SignUpPage, and VerifyEmailPage use unified minimal gradient auth chrome', (tester) async {
    await tester.pumpWidget(const MaterialApp(home: ForgotPasswordPage()));
    expect(find.text('Reset Password'), findsOneWidget);
    expect(find.text('Send Reset Link'), findsOneWidget);

    await tester.pumpWidget(const MaterialApp(home: SignUpPage()));
    expect(find.text('Create Account'), findsNWidgets(2));
    expect(find.text('Join School'), findsOneWidget);

    await tester.pumpWidget(const MaterialApp(home: VerifyEmailPage(email: 'a@b.ng')));
    await tester.pumpAndSettle();
    expect(find.text('Verify Email'), findsOneWidget);
    expect(find.text('Verify & Continue'), findsOneWidget);
  });

  testWidgets('Framer Motion primitives and global pageTransitionsTheme work cleanly', (tester) async {
    expect(
      AppTheme.lightTheme.pageTransitionsTheme.builders[TargetPlatform.android],
      isA<FramerPageTransitionsBuilder>(),
    );

    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(
          body: MotionTabSwitcher(
            switchKey: 'tab-1',
            child: MotionRise(
              delay: Duration(milliseconds: 50),
              child: Text('Animated Content'),
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Animated Content'), findsOneWidget);
  });

  testWidgets('FloatingAmbientOrbs animates smoothly without errors', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(
          body: SizedBox(
            width: 360,
            height: 240,
            child: Stack(
              children: [
                Positioned.fill(
                  child: FloatingAmbientOrbs(forceAnimate: true),
                ),
              ],
            ),
          ),
        ),
      ),
    );
    expect(find.byType(FloatingAmbientOrbs), findsOneWidget);
    await tester.pump(const Duration(seconds: 2));
    expect(find.byType(FloatingAmbientOrbs), findsOneWidget);
  });

  testWidgets('SplashPage matches gradient auth aesthetic with FloatingAmbientOrbs and pill CTA', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: SplashPage(),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.byType(FloatingAmbientOrbs), findsOneWidget);
    expect(find.text('Live School Bus Tracking'), findsOneWidget);
    expect(find.text('MOULDING FUTURE LEADERS'), findsOneWidget);
    expect(find.text('Get Started'), findsOneWidget);
  });

  testWidgets('TransportTrackingPage renders GoogleMap cleanly', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: TransportTrackingPage(),
      ),
    );
    await tester.pump();

    expect(find.byType(GoogleMap), findsOneWidget);
    expect(find.text('Transport Tracking'), findsOneWidget);
    expect(find.text('Bus #42 - Morning Route'), findsOneWidget);
  });

  testWidgets('Teacher, Results, Billing, Fees, and Chat pages render cleanly without legacy demo stubs', (tester) async {
    await tester.pumpWidget(const MaterialApp(home: AssessmentManagerPage()));
    await tester.pumpAndSettle();
    expect(find.text('Assessment Manager'), findsOneWidget);
    expect(find.text('Mid-Term Mathematics'), findsNothing);

    await tester.pumpWidget(const MaterialApp(home: AssignmentManagerPage()));
    await tester.pumpAndSettle();
    expect(find.text('Assignment Manager'), findsOneWidget);

    await tester.pumpWidget(const MaterialApp(home: ResourceLibraryPage()));
    await tester.pumpAndSettle();
    expect(find.text('Resource Library'), findsOneWidget);

    await tester.pumpWidget(const MaterialApp(home: SubscriptionBillingPage()));
    await tester.pumpAndSettle();
    expect(find.text('Subscription & Billing'), findsOneWidget);
    expect(find.textContaining('INV-2024'), findsNothing);
    expect(find.textContaining(r'$450.00'), findsNothing);

    await tester.pumpWidget(const MaterialApp(home: FeeManagementPage()));
    await tester.pumpAndSettle();
    expect(find.textContaining('Sarah Smith'), findsNothing);

    await tester.pumpWidget(const MaterialApp(home: MyResultsPage()));
    await tester.pumpAndSettle();
    expect(find.text('Download PDF'), findsOneWidget);

    await tester.pumpWidget(
      const MaterialApp(
        home: ChatPage(
          contactName: 'Mr. Ogunleye',
          contactRole: 'Teacher',
          avatarPath: 'assets/images/photo09.jpeg',
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.textContaining('How is Sarah doing'), findsNothing);
  });

  testWidgets('Agent Dashboard renders Field Agent Hub, Monthly Target, and bottom nav', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: DashboardPage(role: 'Agent'),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Field Agent Hub'), findsOneWidget);
    expect(find.text('Monthly Target'), findsOneWidget);
    expect(find.text('Schools'), findsOneWidget);
    expect(find.text('Ledger'), findsOneWidget);
    expect(find.text('Referral'), findsOneWidget);

    await tester.tap(find.text('Schools'));
    await tester.pumpAndSettle();
    expect(find.text('Referred Schools'), findsOneWidget);

    await tester.tap(find.text('Ledger'));
    await tester.pumpAndSettle();
    expect(find.text('Earnings & Payouts'), findsOneWidget);

    await tester.tap(find.text('Referral'));
    await tester.pumpAndSettle();
    expect(find.text('Referral Link'), findsOneWidget);
  });

  testWidgets('ResultsPro branding and ModernSubpageAppBar render cleanly', (tester) async {
    await tester.pumpWidget(const MyApp());
    final app = tester.widget<MaterialApp>(find.byType(MaterialApp));
    expect(app.title, 'ResultsPro');

    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(
          appBar: ModernSubpageAppBar(title: 'ResultsPro Hub'),
          body: SizedBox.shrink(),
        ),
      ),
    );
    expect(find.text('ResultsPro Hub'), findsOneWidget);
  });
}
