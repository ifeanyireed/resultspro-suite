import 'dart:async';
import 'dart:convert';
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:timezone/data/latest_all.dart' as tz_data;
import 'package:timezone/timezone.dart' as tz;
import '../../features/community/data/campus_feed_models.dart';
import '../../features/community/presentation/pages/community_page.dart';
import '../../features/community/presentation/pages/moderation_queue_page.dart';
import '../../features/exams/presentation/pages/exams_battle_lobby_page.dart';
import '../../features/home/presentation/widgets/puzzlepro_hub_view.dart';
import '../../features/notifications/presentation/pages/notifications_page.dart';
import '../../features/parent/presentation/pages/fee_management_page.dart';
import '../../features/parent/presentation/pages/parent_messaging_page.dart';
import '../../features/parent/presentation/pages/transport_tracking_page.dart';
import '../../features/student/presentation/pages/exam_center_page.dart';
import '../../features/student/presentation/pages/flashcards_page.dart';
import '../../features/student/presentation/pages/my_learning_page.dart';
import '../../features/student/presentation/pages/my_results_page.dart';
import '../../features/student/presentation/pages/offline_packs_page.dart';
import '../../features/student/presentation/pages/quizzes_page.dart';
import '../../features/student/presentation/pages/timetable_page.dart';
import '../../features/tutors/presentation/pages/tutor_earnings_page.dart';
import '../../features/tutors/presentation/pages/tutor_sessions_page.dart';
import '../services/suite_services.dart';
import '../session/session_context.dart';

@pragma('vm:entry-point')
Future<void> firebaseMessagingBackgroundHandler(RemoteMessage message) async {
  try {
    if (Firebase.apps.isEmpty) {
      await Firebase.initializeApp();
    }
  } catch (_) {}
}

/// Manages Direct FCM HTTP v1 push registration, foreground notification banners,
/// and tap-to-open deep routing for ResultsPro mobile.
class PushNotificationService {
  PushNotificationService._();
  static final PushNotificationService instance = PushNotificationService._();

  static final GlobalKey<NavigatorState> navigatorKey =
      GlobalKey<NavigatorState>();

  static const AndroidNotificationChannel _androidChannel =
      AndroidNotificationChannel(
    'resultspro_campus_alerts',
    'ResultsPro Campus Alerts',
    description:
        'Live bus tracking, direct messages, notices, and campus security alerts.',
    importance: Importance.high,
  );

  final FlutterLocalNotificationsPlugin _localNotifications =
      FlutterLocalNotificationsPlugin();

  bool _initialized = false;
  bool _firebaseReady = false;
  bool _tokenRefreshSubscribed = false;
  bool _tzInitialized = false;
  String? _lastToken;

  void _ensureTimezoneReady() {
    if (_tzInitialized) return;
    try {
      tz_data.initializeTimeZones();
      _tzInitialized = true;
    } catch (_) {}
  }

  int _notificationIdForReminder(String reminderId) =>
      reminderId.hashCode & 0x7fffffff;

  String _routeForReminderCategory(String category) {
    switch (category.toUpperCase()) {
      case 'FEE_PAYMENT':
        return 'fees';
      case 'CLASS_SESSION':
        return 'timetable';
      case 'SCHOOL_EVENT':
        return 'community';
      case 'EXAM':
        return 'exams';
      default:
        return 'notifications';
    }
  }

  bool get _isTestBinding =>
      WidgetsBinding.instance.runtimeType.toString().contains('Test');

  String get _platformName {
    if (kIsWeb) return 'web';
    switch (defaultTargetPlatform) {
      case TargetPlatform.iOS:
        return 'ios';
      case TargetPlatform.android:
        return 'android';
      default:
        return 'unknown';
    }
  }

  Future<void> initialize() async {
    if (_initialized || kIsWeb || _isTestBinding) return;
    _initialized = true;
    _ensureTimezoneReady();

    try {
      if (Firebase.apps.isEmpty) {
        await Firebase.initializeApp();
      }
      _firebaseReady = true;
    } catch (_) {
      // Firebase config files (google-services.json / GoogleService-Info.plist)
      // may not be present yet in local dev builds; degrade gracefully.
      _firebaseReady = false;
      return;
    }

    try {
      FirebaseMessaging.onBackgroundMessage(firebaseMessagingBackgroundHandler);

      const androidInit = AndroidInitializationSettings('@mipmap/ic_launcher');
      const iosInit = DarwinInitializationSettings();
      await _localNotifications.initialize(
        const InitializationSettings(android: androidInit, iOS: iosInit),
        onDidReceiveNotificationResponse: (details) {
          if (details.payload == null || details.payload!.isEmpty) return;
          try {
            final data = jsonDecode(details.payload!) as Map<String, dynamic>;
            _handleNotificationRoute(data);
          } catch (_) {}
        },
      );

      if (defaultTargetPlatform == TargetPlatform.android) {
        final androidPlugin =
            _localNotifications.resolvePlatformSpecificImplementation<
                AndroidFlutterLocalNotificationsPlugin>();
        await androidPlugin?.createNotificationChannel(_androidChannel);
      }

      await FirebaseMessaging.instance
          .setForegroundNotificationPresentationOptions(
        alert: true,
        badge: true,
        sound: true,
      );

      FirebaseMessaging.onMessage.listen(_showForegroundNotification);
      FirebaseMessaging.onMessageOpenedApp.listen((message) {
        _handleNotificationRoute(message.data);
      });

      final initialMsg = await FirebaseMessaging.instance.getInitialMessage();
      if (initialMsg != null) {
        WidgetsBinding.instance.addPostFrameCallback((_) {
          _handleNotificationRoute(initialMsg.data);
        });
      }
    } catch (_) {}
  }

  Future<void> _showForegroundNotification(RemoteMessage message) async {
    final notification = message.notification;
    if (notification == null) return;
    try {
      await _localNotifications.show(
        notification.hashCode,
        notification.title ?? 'ResultsPro',
        notification.body ?? '',
        NotificationDetails(
          android: AndroidNotificationDetails(
            _androidChannel.id,
            _androidChannel.name,
            channelDescription: _androidChannel.description,
            importance: Importance.high,
            priority: Priority.high,
            icon: '@mipmap/ic_launcher',
          ),
          iOS: const DarwinNotificationDetails(
            presentAlert: true,
            presentBadge: true,
            presentSound: true,
          ),
        ),
        payload: jsonEncode(message.data),
      );
    } catch (_) {}
  }

  Future<void> syncDeviceToken() async {
    if (kIsWeb || _isTestBinding) return;
    if (!SessionContext.instance.isAuthenticated) return;
    if (!_initialized) {
      await initialize();
    }
    if (!_firebaseReady) return;

    try {
      final messaging = FirebaseMessaging.instance;
      final settings = await messaging.requestPermission(
        alert: true,
        badge: true,
        sound: true,
      );
      if (settings.authorizationStatus == AuthorizationStatus.denied) {
        return;
      }

      final token = await messaging.getToken();
      if (token != null && token.isNotEmpty) {
        await _sendTokenToBackend(token);
      }

      if (!_tokenRefreshSubscribed) {
        _tokenRefreshSubscribed = true;
        messaging.onTokenRefresh.listen((newToken) {
          if (SessionContext.instance.isAuthenticated && newToken.isNotEmpty) {
            unawaited(_sendTokenToBackend(newToken));
          }
        });
      }
    } catch (_) {}
  }

  Future<void> _sendTokenToBackend(String token) async {
    try {
      _lastToken = token;
      final session = SessionContext.instance;
      await SuiteServices.instance.users.registerPushToken(
        token: token,
        platform: _platformName,
        tenantId: session.tenantId,
        role: session.role.label.toLowerCase(),
      );
    } catch (_) {}
  }

  Future<void> unregisterDeviceToken() async {
    if (kIsWeb || _isTestBinding) return;
    try {
      String token = _lastToken ?? '';
      if (token.isEmpty && _firebaseReady) {
        token = await FirebaseMessaging.instance.getToken() ?? '';
      }
      if (SessionContext.instance.isAuthenticated) {
        await SuiteServices.instance.users.unregisterPushToken(token: token);
      }
      _lastToken = null;
    } catch (_) {}
  }

  Future<void> scheduleLocalReminder({
    required String reminderId,
    required String title,
    required String body,
    required DateTime scheduledAt,
    required String category,
    String repeatRule = 'NONE',
  }) async {
    if (kIsWeb || _isTestBinding) return;
    if (!scheduledAt.isAfter(DateTime.now())) return;
    try {
      if (!_initialized) {
        await initialize();
      }
      _ensureTimezoneReady();
      final tzScheduled = tz.TZDateTime.from(scheduledAt.toUtc(), tz.local);
      final matchComponents = switch (repeatRule.toUpperCase()) {
        'DAILY' => DateTimeComponents.time,
        'WEEKLY' => DateTimeComponents.dayOfWeekAndTime,
        _ => null,
      };
      final route = _routeForReminderCategory(category);
      await _localNotifications.zonedSchedule(
        _notificationIdForReminder(reminderId),
        'Reminder: $title',
        body.isEmpty ? title : body,
        tzScheduled,
        NotificationDetails(
          android: AndroidNotificationDetails(
            _androidChannel.id,
            _androidChannel.name,
            channelDescription: _androidChannel.description,
            importance: Importance.high,
            priority: Priority.high,
            icon: '@mipmap/ic_launcher',
          ),
          iOS: const DarwinNotificationDetails(
            presentAlert: true,
            presentBadge: true,
            presentSound: true,
          ),
        ),
        androidScheduleMode: AndroidScheduleMode.inexactAllowWhileIdle,
        uiLocalNotificationDateInterpretation:
            UILocalNotificationDateInterpretation.absoluteTime,
        matchDateTimeComponents: matchComponents,
        payload: jsonEncode({
          'route': route,
          'type': 'reminder_${category.toLowerCase()}',
        }),
      );
    } catch (_) {}
  }

  Future<void> cancelLocalReminder(String reminderId) async {
    if (kIsWeb || _isTestBinding || reminderId.isEmpty) return;
    try {
      await _localNotifications.cancel(_notificationIdForReminder(reminderId));
    } catch (_) {}
  }

  void _handleNotificationRoute(Map<String, dynamic> data) {
    final nav = navigatorKey.currentState;
    if (nav == null || !SessionContext.instance.isAuthenticated) return;

    final route = (data['route'] ?? '').toString().trim().toLowerCase();
    final refId = (data['reference_id'] ?? '').toString().trim();
    Widget target;
    switch (route) {
      case 'messaging':
      case 'chat':
        target = const ParentMessagingPage();
        break;
      case 'transport':
        target = const TransportTrackingPage();
        break;
      case 'fees':
      case 'fee':
      case 'payment':
        target = const FeeManagementPage();
        break;
      case 'timetable':
      case 'class':
      case 'class_session':
        target = const TimetablePage();
        break;
      case 'community':
      case 'feed':
        target = CommunityPage(role: SessionContext.instance.role.label);
        break;
      case 'moderation':
        target = isFeedStaffRole(SessionContext.instance.role)
            ? const ModerationQueuePage()
            : CommunityPage(role: SessionContext.instance.role.label);
        break;
      case 'exams_battle':
      case 'battle':
        target = refId.isNotEmpty
            ? ExamsBattleLobbyPage(battleId: refId)
            : const ExamCenterPage();
        break;
      case 'exams':
      case 'exam':
      case 'examspro':
      case 'tournament':
        target = const ExamCenterPage();
        break;
      case 'results':
      case 'result':
      case 'report_card':
      case 'resultspro':
        target = const MyResultsPage();
        break;
      case 'tutors':
      case 'tutor_sessions':
      case 'tutorspro':
        target = const TutorSessionsPage();
        break;
      case 'tutor_earnings':
        target = const TutorEarningsPage();
        break;
      case 'classroom_learning':
      case 'classroom':
        target = const MyLearningPage();
        break;
      case 'classroom_quizzes':
        target = const QuizzesPage();
        break;
      case 'classroom_flashcards':
        target = const FlashcardsPage();
        break;
      case 'classroom_packs':
        target = const OfflinePacksPage();
        break;
      case 'puzzle':
      case 'puzzlepro':
        target = Scaffold(
          appBar: AppBar(title: const Text('PuzzlePRO')),
          body: PuzzleProHubView(
            mode: SessionContext.instance.role.label.toLowerCase(),
          ),
        );
        break;
      default:
        target = const NotificationsPage();
        break;
    }
    nav.push(MaterialPageRoute(builder: (_) => target));
  }
}
