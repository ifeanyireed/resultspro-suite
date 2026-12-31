import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import 'package:school_hub_flutter/core/services/driver_location_service.dart';
import 'package:school_hub_flutter/core/session/session_context.dart';
import 'package:school_hub_flutter/features/admin/presentation/pages/principal_transport_activity_page.dart';
import 'package:school_hub_flutter/features/home/presentation/pages/dashboard_page.dart';

class _FakeBusLocationSource implements BusLocationSource {
  final StreamController<BusLocationFix> controller =
      StreamController<BusLocationFix>.broadcast();
  bool permitted = true;

  @override
  Future<bool> ensurePermission() async => permitted;

  @override
  Future<BusLocationFix?> getCurrentFix() async => null;

  @override
  Stream<BusLocationFix> watchFixes() => controller.stream;

  void emit(BusLocationFix fix) => controller.add(fix);

  Future<void> close() => controller.close();
}

void main() {
  test('SuiteRole parses Driver and Assistant Driver variants strictly', () {
    expect(SuiteRole.fromString('driver'), SuiteRole.driver);
    expect(SuiteRole.fromString('bus_driver'), SuiteRole.driver);
    expect(SuiteRole.fromString('assistant_driver'), SuiteRole.assistantDriver);
    expect(SuiteRole.fromString('ass_driver'), SuiteRole.assistantDriver);
    expect(SuiteRole.fromString('Bus Attendant'), SuiteRole.assistantDriver);
    expect(SuiteRole.fromString('principal'), SuiteRole.schoolAdmin);

    expect(SuiteRole.driver.isBusCrew, isTrue);
    expect(SuiteRole.assistantDriver.isBusCrew, isTrue);
    expect(SuiteRole.parent.isBusCrew, isFalse);
    expect(SuiteRole.student.isBusCrew, isFalse);
    expect(SuiteRole.teacher.isBusCrew, isFalse);
    expect(SuiteRole.schoolAdmin.isBusCrew, isFalse);
  });

  test('DriverLocationService filters low accuracy, throttles pings, and stops cleanly', () async {
    final source = _FakeBusLocationSource();
    final sent = <Map<String, dynamic>>[];

    final service = DriverLocationService(
      locationSource: source,
      pingSender: (payload) async {
        sent.add(payload);
        return {'ok': true};
      },
    );

    final started = await service.startTripStreaming(
      tripId: 'trip-1',
      routeId: 'route-1',
      routeName: 'Route A',
      direction: 'MORNING_PICKUP',
      enableHeartbeat: false,
    );
    expect(started, isTrue);
    expect(service.isStreaming, isTrue);

    final t0 = DateTime(2026, 12, 30, 6, 40, 0);
    // Low accuracy fix must be ignored.
    source.emit(BusLocationFix(
      lat: 6.5244,
      lng: 3.3792,
      heading: 0,
      speedKmh: 25,
      accuracyM: 250,
      timestamp: t0,
    ));
    await Future<void>.delayed(Duration.zero);
    expect(sent, isEmpty);

    // First valid fix is sent immediately.
    source.emit(BusLocationFix(
      lat: 6.5244,
      lng: 3.3792,
      heading: 90,
      speedKmh: 25,
      accuracyM: 8,
      timestamp: t0.add(const Duration(seconds: 1)),
    ));
    await Future<void>.delayed(Duration.zero);
    expect(sent.length, 1);
    expect(service.pingsSent, 1);

    // Fix 1 second later at almost same coordinate is throttled.
    source.emit(BusLocationFix(
      lat: 6.52441,
      lng: 3.37921,
      heading: 90,
      speedKmh: 24,
      accuracyM: 8,
      timestamp: t0.add(const Duration(seconds: 2)),
    ));
    await Future<void>.delayed(Duration.zero);
    expect(sent.length, 1);

    // Fix 6 seconds later is sent.
    source.emit(BusLocationFix(
      lat: 6.5250,
      lng: 3.3800,
      heading: 95,
      speedKmh: 30,
      accuracyM: 7,
      timestamp: t0.add(const Duration(seconds: 7)),
    ));
    await Future<void>.delayed(Duration.zero);
    expect(sent.length, 2);

    await service.stopTripStreaming();
    expect(service.isStreaming, isFalse);

    // Fixes after trip ends must not send pings.
    source.emit(BusLocationFix(
      lat: 6.5260,
      lng: 3.3810,
      heading: 95,
      speedKmh: 30,
      accuracyM: 7,
      timestamp: t0.add(const Duration(seconds: 20)),
    ));
    await Future<void>.delayed(Duration.zero);
    expect(sent.length, 2);

    await source.close();
    service.dispose();
  });

  testWidgets('Driver and Assistant Driver Dashboard renders Trip Console, Riders, and Activity', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: DashboardPage(role: 'Driver'),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('BROADCASTING LIVE'), findsNothing);
    expect(find.text('OFF DUTY · PARKED'), findsOneWidget);
    expect(find.text('Start Trip & Share Location'), findsOneWidget);
    expect(find.text('Trip'), findsOneWidget);
    expect(find.text('Riders'), findsOneWidget);
    expect(find.text('Activity'), findsOneWidget);

    await tester.tap(find.text('Riders'));
    await tester.pumpAndSettle();
    expect(find.text('Student Boarding Check-In'), findsOneWidget);

    await tester.tap(find.text('Activity'));
    await tester.pumpAndSettle();
    expect(find.text('Recent Trip Log'), findsOneWidget);
  });

  testWidgets('Assistant Driver Dashboard renders crew console banner', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: DashboardPage(role: 'Assistant Driver'),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('ASSISTANT DRIVER'), findsOneWidget);
    expect(find.text('Start Trip & Share Location'), findsOneWidget);
  });

  testWidgets('PrincipalTransportActivityPage renders KPIs, Live Fleet map, and Trip Activity tab', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: PrincipalTransportActivityPage(),
      ),
    );
    await tester.pump();

    expect(find.text('Fleet & Trip Activity'), findsOneWidget);
    expect(find.text('Active Buses'), findsOneWidget);
    expect(find.text('Trips Today'), findsOneWidget);
    expect(find.text('Boarded'), findsOneWidget);
    expect(find.byType(GoogleMap), findsOneWidget);

    await tester.tap(find.text('Trip Activity'));
    await tester.pumpAndSettle();
    expect(find.text('Recent Trips'), findsOneWidget);
    expect(find.text('Recent Student Boarding Events'), findsOneWidget);
  });

  testWidgets('AdminHomeView shows Fleet & Trip Activity oversight card', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: DashboardPage(role: 'School Admin'),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Fleet & Trip Activity'), findsOneWidget);
    expect(find.text('View Live Fleet & Trips'), findsOneWidget);
  });
}
