import 'dart:async';
import 'dart:math' as math;
import 'package:flutter/foundation.dart';
import 'package:geolocator/geolocator.dart';
import 'suite_services.dart';

/// Immutable GPS fix captured from the Driver / Assistant Driver's phone.
class BusLocationFix {
  final double lat;
  final double lng;
  final double heading;
  final double speedKmh;
  final double accuracyM;
  final DateTime timestamp;

  const BusLocationFix({
    required this.lat,
    required this.lng,
    required this.heading,
    required this.speedKmh,
    required this.accuracyM,
    required this.timestamp,
  });

  factory BusLocationFix.fromPosition(Position pos) {
    final speedMs = pos.speed.isFinite && pos.speed > 0 ? pos.speed : 0.0;
    return BusLocationFix(
      lat: pos.latitude,
      lng: pos.longitude,
      heading: pos.heading.isFinite && pos.heading >= 0 ? pos.heading : 0.0,
      speedKmh: speedMs * 3.6,
      accuracyM: pos.accuracy.isFinite ? pos.accuracy : 0.0,
      timestamp: pos.timestamp,
    );
  }
}

/// Abstraction over platform GPS streaming for clean unit testing.
abstract class BusLocationSource {
  Future<bool> ensurePermission();
  Future<BusLocationFix?> getCurrentFix();
  Stream<BusLocationFix> watchFixes();
}

/// Production GPS source using `geolocator` with Android foreground service
/// notification and iOS background navigation updates.
class GeolocatorBusLocationSource implements BusLocationSource {
  @override
  Future<bool> ensurePermission() async {
    final serviceEnabled = await Geolocator.isLocationServiceEnabled();
    if (!serviceEnabled) return false;

    var permission = await Geolocator.checkPermission();
    if (permission == LocationPermission.denied) {
      permission = await Geolocator.requestPermission();
    }
    return permission == LocationPermission.whileInUse ||
        permission == LocationPermission.always;
  }

  @override
  Future<BusLocationFix?> getCurrentFix() async {
    try {
      final pos = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.high,
          timeLimit: Duration(seconds: 10),
        ),
      );
      return BusLocationFix.fromPosition(pos);
    } catch (_) {
      return null;
    }
  }

  @override
  Stream<BusLocationFix> watchFixes() {
    LocationSettings settings;
    if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
      settings = AndroidSettings(
        accuracy: LocationAccuracy.bestForNavigation,
        distanceFilter: 20,
        intervalDuration: const Duration(seconds: 5),
        foregroundNotificationConfig: const ForegroundNotificationConfig(
          notificationTitle: 'ResultsPro Bus Tracking Active',
          notificationText:
              'Sharing live school bus location with parents & school.',
          enableWakeLock: true,
          setOngoing: true,
        ),
      );
    } else if (!kIsWeb &&
        (defaultTargetPlatform == TargetPlatform.iOS ||
            defaultTargetPlatform == TargetPlatform.macOS)) {
      settings = AppleSettings(
        accuracy: LocationAccuracy.bestForNavigation,
        activityType: ActivityType.automotiveNavigation,
        distanceFilter: 20,
        pauseLocationUpdatesAutomatically: false,
        showBackgroundLocationIndicator: true,
        allowBackgroundLocationUpdates: true,
      );
    } else {
      settings = const LocationSettings(
        accuracy: LocationAccuracy.high,
        distanceFilter: 20,
      );
    }
    return Geolocator.getPositionStream(locationSettings: settings)
        .map(BusLocationFix.fromPosition);
  }
}

typedef TransportPingSender = Future<Map<String, dynamic>> Function(
    Map<String, dynamic> payload);

/// Uber-style Driver / Assistant Driver background GPS broadcaster.
/// Stops cleanly when a trip ends so drivers are never tracked off-duty.
class DriverLocationService extends ChangeNotifier {
  DriverLocationService({
    BusLocationSource? locationSource,
    TransportPingSender? pingSender,
  })  : _locationSource = locationSource ?? GeolocatorBusLocationSource(),
        _pingSender =
            pingSender ?? ((p) => SuiteServices.instance.campus.sendTransportPing(p));

  static final DriverLocationService instance = DriverLocationService();

  static const double maxAccuracyMeters = 100.0;
  static const double minMoveMeters = 15.0;
  static const Duration minPingInterval = Duration(seconds: 5);
  static const Duration heartbeatInterval = Duration(seconds: 30);

  final BusLocationSource _locationSource;
  final TransportPingSender _pingSender;

  StreamSubscription<BusLocationFix>? _sub;
  Timer? _heartbeatTimer;

  bool isStreaming = false;
  String activeTripId = '';
  String activeRouteId = '';
  String activeRouteName = '';
  String direction = 'MORNING_PICKUP';

  BusLocationFix? lastFix;
  BusLocationFix? _lastSentFix;
  DateTime? lastSentAt;
  int pingsSent = 0;
  String? lastError;

  final List<BusLocationFix> _pendingQueue = [];
  int get pendingBufferCount => _pendingQueue.length;

  /// Calculates great-circle distance in meters between two GPS coordinates.
  static double distanceMeters(
    double lat1,
    double lng1,
    double lat2,
    double lng2,
  ) {
    const earthRadiusM = 6371000.0;
    final dLat = (lat2 - lat1) * math.pi / 180.0;
    final dLng = (lng2 - lng1) * math.pi / 180.0;
    final rLat1 = lat1 * math.pi / 180.0;
    final rLat2 = lat2 * math.pi / 180.0;
    final a = math.sin(dLat / 2) * math.sin(dLat / 2) +
        math.cos(rLat1) *
            math.cos(rLat2) *
            math.sin(dLng / 2) *
            math.sin(dLng / 2);
    return earthRadiusM * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a));
  }

  Future<bool> ensurePermission() => _locationSource.ensurePermission();

  Future<BusLocationFix?> getCurrentFix() => _locationSource.getCurrentFix();

  Future<bool> startTripStreaming({
    required String tripId,
    required String routeId,
    required String routeName,
    required String direction,
    BusLocationFix? initialFix,
    bool enableHeartbeat = true,
  }) async {
    await stopTripStreaming();

    final ok = await _locationSource.ensurePermission();
    if (!ok) {
      lastError = 'Location permission is required to broadcast bus location.';
      notifyListeners();
      return false;
    }

    isStreaming = true;
    activeTripId = tripId;
    activeRouteId = routeId;
    activeRouteName = routeName;
    this.direction = direction;
    lastError = null;
    pingsSent = 0;
    _lastSentFix = null;
    lastSentAt = null;
    _pendingQueue.clear();
    notifyListeners();

    if (initialFix != null) {
      await _handleIncomingFix(initialFix, force: true);
    }

    _sub = _locationSource.watchFixes().listen(
      (fix) {
        _handleIncomingFix(fix);
      },
      onError: (Object err) {
        lastError = err.toString();
        notifyListeners();
      },
    );

    if (enableHeartbeat) {
      _heartbeatTimer = Timer.periodic(heartbeatInterval, (_) {
        if (!isStreaming) return;
        if (_pendingQueue.isNotEmpty) {
          _sendFix(_pendingQueue.last);
        } else if (lastFix != null) {
          final elapsed = lastSentAt == null
              ? const Duration(minutes: 1)
              : DateTime.now().difference(lastSentAt!);
          if (elapsed >= heartbeatInterval) {
            _sendFix(lastFix!);
          }
        }
      });
    }

    return true;
  }

  Future<void> _handleIncomingFix(BusLocationFix fix, {bool force = false}) async {
    if (!isStreaming) return;
    if (fix.accuracyM > maxAccuracyMeters) return;

    lastFix = fix;
    if (!force && _lastSentFix != null && lastSentAt != null) {
      final elapsed = fix.timestamp.difference(lastSentAt!);
      final moved = distanceMeters(
        _lastSentFix!.lat,
        _lastSentFix!.lng,
        fix.lat,
        fix.lng,
      );
      if (elapsed < minPingInterval && moved < minMoveMeters) {
        notifyListeners();
        return;
      }
    }

    await _sendFix(fix);
  }

  Future<void> _sendFix(BusLocationFix fix) async {
    if (!isStreaming || activeTripId.isEmpty || activeRouteId.isEmpty) return;
    try {
      await _pingSender({
        'trip_id': activeTripId,
        'route_id': activeRouteId,
        'lat': fix.lat,
        'lng': fix.lng,
        'heading': fix.heading,
        'speed_kmh': fix.speedKmh,
        'accuracy_m': fix.accuracyM,
      });
      pingsSent++;
      _lastSentFix = fix;
      lastSentAt = fix.timestamp;
      lastError = null;
      _pendingQueue.clear();
    } catch (e) {
      lastError = e.toString();
      // Keep only the latest unsent fix to recover cleanly when signal returns.
      _pendingQueue
        ..clear()
        ..add(fix);
    }
    notifyListeners();
  }

  Future<void> stopTripStreaming() async {
    await _sub?.cancel();
    _sub = null;
    _heartbeatTimer?.cancel();
    _heartbeatTimer = null;

    isStreaming = false;
    activeTripId = '';
    activeRouteId = '';
    activeRouteName = '';
    _pendingQueue.clear();
    notifyListeners();
  }

  @override
  void dispose() {
    _sub?.cancel();
    _heartbeatTimer?.cancel();
    super.dispose();
  }
}
