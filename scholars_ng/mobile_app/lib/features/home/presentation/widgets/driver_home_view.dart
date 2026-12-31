import 'package:flutter/material.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../../../core/services/driver_location_service.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';

/// Uber-style Trip Console, Boarding Check-In, and Trip Activity log for
/// Driver and Assistant Driver roles (`SCR-111`).
class DriverHomeView extends StatefulWidget {
  final ValueChanged<int> onSelectTab;
  final String searchQuery;
  final int activeTabIndex;
  final String roleLabel;

  const DriverHomeView({
    super.key,
    required this.onSelectTab,
    this.searchQuery = '',
    this.activeTabIndex = 0,
    this.roleLabel = 'Driver',
  });

  @override
  State<DriverHomeView> createState() => _DriverHomeViewState();
}

class _DriverHomeViewState extends State<DriverHomeView> {
  final DriverLocationService _locationService = DriverLocationService.instance;
  GoogleMapController? _mapController;

  bool _loading = true;
  bool _startingOrEnding = false;
  String _direction = 'MORNING_PICKUP';
  String _selectedRouteId = '';
  String _activeTripId = '';
  String _riderSearch = '';

  List<Map<String, dynamic>> _routes = const [];
  List<Map<String, dynamic>> _riders = const [];
  List<Map<String, dynamic>> _recentTrips = const [];

  LatLng _currentMapCenter = const LatLng(6.5244, 3.3792);
  LatLng _schoolLocation = const LatLng(6.5355, 3.3890);

  @override
  void initState() {
    super.initState();
    _locationService.addListener(_onLocationChanged);
    _loadData();
  }

  void _onLocationChanged() {
    final fix = _locationService.lastFix;
    if (fix != null) {
      final next = LatLng(fix.lat, fix.lng);
      _currentMapCenter = next;
      _mapController?.animateCamera(CameraUpdate.newLatLng(next));
    }
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    _locationService.removeListener(_onLocationChanged);
    _mapController?.dispose();
    super.dispose();
  }

  Map<String, dynamic>? get _selectedRoute {
    if (_routes.isEmpty) return null;
    if (_selectedRouteId.isEmpty) return _routes.first;
    return _routes.firstWhere(
      (r) => (r['id'] ?? r['route_id']).toString() == _selectedRouteId,
      orElse: () => _routes.first,
    );
  }

  Future<void> _loadData() async {
    if (!SessionContext.instance.isAuthenticated) {
      if (mounted) {
        setState(() {
          _loading = false;
        });
      }
      return;
    }

    setState(() => _loading = true);
    try {
      final campus = SuiteServices.instance.campus;
      final responses = await Future.wait([
        campus.getTransportLive().catchError((_) => <String, dynamic>{}),
        campus.getTransportActivity().catchError((_) => <String, dynamic>{}),
      ]);

      final liveRaw = responses[0]['routes'];
      final loadedRoutes = liveRaw is List
          ? liveRaw
              .whereType<Map>()
              .map((e) => Map<String, dynamic>.from(e))
              .toList()
          : <Map<String, dynamic>>[];

      final tripsRaw = responses[1]['recent_trips'];
      final loadedTrips = tripsRaw is List
          ? tripsRaw
              .whereType<Map>()
              .map((e) => Map<String, dynamic>.from(e))
              .toList()
          : <Map<String, dynamic>>[];

      if (!mounted) return;
      setState(() {
        _routes = loadedRoutes;
        _recentTrips = loadedTrips;
        if (_routes.isNotEmpty) {
          final current = _selectedRoute ?? _routes.first;
          _selectedRouteId =
              (current['id'] ?? current['route_id'] ?? '').toString();
          final sLat = (current['school_lat'] as num?)?.toDouble();
          final sLng = (current['school_lng'] as num?)?.toDouble();
          if (sLat != null && sLng != null) {
            _schoolLocation = LatLng(sLat, sLng);
          }
          final lat = (current['lat'] as num?)?.toDouble();
          final lng = (current['lng'] as num?)?.toDouble();
          if (lat != null && lng != null) {
            _currentMapCenter = LatLng(lat, lng);
          }
          if (current['is_live'] == true &&
              (current['trip_id'] ?? '').toString().isNotEmpty) {
            _activeTripId = current['trip_id'].toString();
            _direction =
                (current['direction'] ?? 'MORNING_PICKUP').toString();
          }
          final rawRiders = current['riders'];
          _riders = rawRiders is List
              ? rawRiders
                  .whereType<Map>()
                  .map((e) => Map<String, dynamic>.from(e))
                  .toList()
              : [];
        }
        _loading = false;
      });
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _selectRoute(Map<String, dynamic> route) {
    final rawRiders = route['riders'];
    final sLat = (route['school_lat'] as num?)?.toDouble();
    final sLng = (route['school_lng'] as num?)?.toDouble();
    setState(() {
      _selectedRouteId = (route['id'] ?? route['route_id'] ?? '').toString();
      _riders = rawRiders is List
          ? rawRiders
              .whereType<Map>()
              .map((e) => Map<String, dynamic>.from(e))
              .toList()
          : [];
      if (sLat != null && sLng != null) {
        _schoolLocation = LatLng(sLat, sLng);
      }
      if (route['is_live'] == true &&
          (route['trip_id'] ?? '').toString().isNotEmpty) {
        _activeTripId = route['trip_id'].toString();
        _direction = (route['direction'] ?? _direction).toString();
      } else if (!_locationService.isStreaming) {
        _activeTripId = '';
      }
    });
  }

  Future<void> _toggleTrip() async {
    final route = _selectedRoute;
    if (route == null) {
      _showSnack('No bus route assigned yet. Contact your school admin.');
      return;
    }
    if (_startingOrEnding) return;
    setState(() => _startingOrEnding = true);

    final routeId = (route['id'] ?? route['route_id'] ?? '').toString();
    final routeName = (route['route_name'] ?? route['name'] ?? 'Bus Route').toString();

    try {
      if (_locationService.isStreaming || _activeTripId.isNotEmpty) {
        final tripToEnd = _locationService.activeTripId.isNotEmpty
            ? _locationService.activeTripId
            : _activeTripId;
        await _locationService.stopTripStreaming();
        await SuiteServices.instance.campus.endTransportTrip({
          'trip_id': tripToEnd,
          'route_id': routeId,
        });
        if (!mounted) return;
        setState(() => _activeTripId = '');
        _showSnack('Trip completed. Live location sharing stopped.');
        await _loadData();
      } else {
        final initialFix = await _locationService.getCurrentFix();
        final res = await SuiteServices.instance.campus.startTransportTrip({
          'route_id': routeId,
          'direction': _direction,
          'started_by_name': SessionContext.instance.fullName,
          if (initialFix != null) 'lat': initialFix.lat,
          if (initialFix != null) 'lng': initialFix.lng,
        });
        final trip = res['trip'] is Map
            ? Map<String, dynamic>.from(res['trip'] as Map)
            : <String, dynamic>{};
        final tripId = (trip['id'] ?? '').toString();
        final ridersRaw = res['riders'];
        final started = await _locationService.startTripStreaming(
          tripId: tripId,
          routeId: routeId,
          routeName: routeName,
          direction: _direction,
          initialFix: initialFix,
        );
        if (!mounted) return;
        setState(() {
          _activeTripId = tripId;
          if (ridersRaw is List) {
            _riders = ridersRaw
                .whereType<Map>()
                .map((e) => Map<String, dynamic>.from(e))
                .toList();
          }
        });
        _showSnack(started
            ? 'Trip started! Broadcasting live bus location.'
            : 'Trip started, but location permission is disabled.');
      }
    } catch (e) {
      _showSnack('Could not update trip: $e');
    } finally {
      if (mounted) setState(() => _startingOrEnding = false);
    }
  }

  Future<void> _recordBoarding(
    Map<String, dynamic> rider,
    String eventType,
  ) async {
    final route = _selectedRoute;
    if (route == null) return;
    if (_activeTripId.isEmpty) {
      _showSnack('Start a trip first before checking students in.');
      return;
    }

    final routeId = (route['id'] ?? route['route_id'] ?? '').toString();
    final studentId = (rider['student_id'] ?? '').toString();
    final prevStatus = (rider['boarding_status'] ?? 'PENDING').toString();

    setState(() {
      rider['boarding_status'] = eventType;
      rider['boarding_time'] = DateTime.now().toIso8601String();
    });

    try {
      final fix = _locationService.lastFix;
      await SuiteServices.instance.campus.recordTransportBoarding({
        'trip_id': _activeTripId,
        'route_id': routeId,
        'rider_id': (rider['id'] ?? '').toString(),
        'student_id': studentId,
        'student_name': (rider['student_name'] ?? '').toString(),
        'pickup_stop': (rider['pickup_stop'] ?? '').toString(),
        'event_type': eventType,
        if (fix != null) 'lat': fix.lat,
        if (fix != null) 'lng': fix.lng,
      });
      final label = eventType == 'BOARDED'
          ? 'Boarded'
          : eventType == 'DROPPED_OFF'
              ? 'Dropped Off'
              : 'Absent';
      _showSnack('${rider['student_name']} marked $label');
    } catch (e) {
      if (!mounted) return;
      setState(() => rider['boarding_status'] = prevStatus);
      _showSnack('Failed to record boarding: $e');
    }
  }

  Future<void> _callPhone(String phone) async {
    final cleaned = phone.replaceAll(RegExp(r'[^0-9+]'), '');
    if (cleaned.isEmpty) return;
    final uri = Uri(scheme: 'tel', path: cleaned);
    if (await canLaunchUrl(uri)) {
      await launchUrl(uri);
    }
  }

  void _showSnack(String msg) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(msg), behavior: SnackBarBehavior.floating),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    switch (widget.activeTabIndex) {
      case 1:
        return _buildRidersTab();
      case 2:
        return _buildActivityTab();
      default:
        return _buildTripConsoleTab();
    }
  }

  Widget _buildTripConsoleTab() {
    final route = _selectedRoute;
    final isLive = _locationService.isStreaming || _activeTripId.isNotEmpty;
    final fix = _locationService.lastFix;

    return RefreshIndicator(
      onRefresh: _loadData,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(20, 8, 20, 28),
        children: [
          // Crew Header Banner
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              gradient: LinearGradient(
                colors: isLive
                    ? const [Color(0xFF065F46), Color(0xFF10B981)]
                    : const [Color(0xFF0A154A), Color(0xFF146EF5)],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
              borderRadius: BorderRadius.circular(24),
              boxShadow: [
                BoxShadow(
                  color: (isLive ? const Color(0xFF10B981) : AppColors.skyBlue)
                      .withValues(alpha: 0.25),
                  blurRadius: 18,
                  offset: const Offset(0, 8),
                ),
              ],
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 10, vertical: 4),
                      decoration: BoxDecoration(
                        color: Colors.white.withValues(alpha: 0.2),
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Text(
                        widget.roleLabel.toUpperCase(),
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 10,
                          fontWeight: FontWeight.w800,
                          letterSpacing: 0.8,
                        ),
                      ),
                    ),
                    const Spacer(),
                    Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 10, vertical: 4),
                      decoration: BoxDecoration(
                        color: isLive
                            ? Colors.white
                            : Colors.white.withValues(alpha: 0.16),
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(
                            isLive ? Icons.sensors : Icons.pause_circle_outline,
                            size: 13,
                            color: isLive
                                ? const Color(0xFF059669)
                                : Colors.white,
                          ),
                          const SizedBox(width: 5),
                          Text(
                            isLive ? 'BROADCASTING LIVE' : 'OFF DUTY · PARKED',
                            style: TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.w800,
                              color: isLive
                                  ? const Color(0xFF059669)
                                  : Colors.white,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                Text(
                  route != null
                      ? (route['route_name'] ?? route['name'] ?? 'Assigned Route')
                          .toString()
                      : 'Bus Trip Console',
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 20,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  route != null
                      ? '${route['bus_number'] ?? 'School Bus'} · ${_riders.length} riders enrolled'
                      : 'Sign in with a route-assigned driver account to start sharing live GPS.',
                  style: TextStyle(
                    color: Colors.white.withValues(alpha: 0.85),
                    fontSize: 13,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),

          // Route selector when multiple routes exist
          if (_routes.length > 1) ...[
            const Text(
              'Assigned Corridor',
              style: TextStyle(
                fontSize: 12.5,
                fontWeight: FontWeight.w700,
                color: AppColors.textSecondary,
              ),
            ),
            const SizedBox(height: 8),
            SizedBox(
              height: 40,
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                itemCount: _routes.length,
                separatorBuilder: (_, __) => const SizedBox(width: 8),
                itemBuilder: (ctx, i) {
                  final r = _routes[i];
                  final id = (r['id'] ?? r['route_id'] ?? '').toString();
                  final selected = id == _selectedRouteId;
                  return ChoiceChip(
                    label: Text(
                      (r['bus_number'] ?? r['route_name'] ?? 'Bus ${i + 1}')
                          .toString(),
                    ),
                    selected: selected,
                    onSelected: isLive ? null : (_) => _selectRoute(r),
                    selectedColor: AppColors.skyBlue.withValues(alpha: 0.14),
                  );
                },
              ),
            ),
            const SizedBox(height: 14),
          ],

          // Direction segmented toggle
          Container(
            padding: const EdgeInsets.all(4),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: AppColors.borderLight),
            ),
            child: Row(
              children: [
                _directionPill('MORNING_PICKUP', 'Morning Pickup', Icons.wb_sunny_outlined, isLive),
                _directionPill('AFTERNOON_DROPOFF', 'Afternoon Dropoff', Icons.nights_stay_outlined, isLive),
              ],
            ),
          ),
          const SizedBox(height: 14),

          // Primary Start / End Trip CTA
          SizedBox(
            height: 56,
            child: ElevatedButton.icon(
              onPressed: _startingOrEnding ? null : _toggleTrip,
              style: ElevatedButton.styleFrom(
                backgroundColor:
                    isLive ? const Color(0xFFDC2626) : const Color(0xFF059669),
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(18),
                ),
                elevation: 0,
              ),
              icon: _startingOrEnding
                  ? const SizedBox(
                      width: 18,
                      height: 18,
                      child: CircularProgressIndicator(
                        strokeWidth: 2.2,
                        color: Colors.white,
                      ),
                    )
                  : Icon(
                      isLive ? Icons.stop_circle_outlined : Icons.navigation_rounded,
                      size: 22,
                    ),
              label: Text(
                isLive
                    ? 'End Trip & Stop Sharing'
                    : 'Start Trip & Share Location',
                style: const TextStyle(
                  fontSize: 15.5,
                  fontWeight: FontWeight.w800,
                ),
              ),
            ),
          ),
          const SizedBox(height: 16),

          // Live telemetry metrics
          Row(
            children: [
              _telemetryTile(
                'Speed',
                fix != null ? '${fix.speedKmh.toStringAsFixed(0)} km/h' : '--',
                Icons.speed_rounded,
                AppColors.skyBlue,
              ),
              const SizedBox(width: 10),
              _telemetryTile(
                'Accuracy',
                fix != null ? '${fix.accuracyM.toStringAsFixed(0)} m' : '--',
                Icons.gps_fixed_rounded,
                const Color(0xFF059669),
              ),
              const SizedBox(width: 10),
              _telemetryTile(
                'Pings',
                '${_locationService.pingsSent}',
                Icons.cell_tower_rounded,
                const Color(0xFF7C3AED),
              ),
            ],
          ),
          if (_locationService.lastError != null) ...[
            const SizedBox(height: 10),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: const Color(0xFFFEF3C7),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: const Color(0xFFF59E0B)),
              ),
              child: Text(
                _locationService.lastError!,
                style: const TextStyle(
                  fontSize: 12,
                  color: Color(0xFF92400E),
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          ],
          const SizedBox(height: 16),

          // Live Driver Map preview
          Container(
            height: 210,
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(24),
              border: Border.all(color: AppColors.borderLight),
            ),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(24),
              child: GoogleMap(
                initialCameraPosition: CameraPosition(
                  target: _currentMapCenter,
                  zoom: 14,
                ),
                onMapCreated: (c) => _mapController = c,
                myLocationButtonEnabled: false,
                zoomControlsEnabled: false,
                mapToolbarEnabled: false,
                markers: {
                  Marker(
                    markerId: const MarkerId('driver_bus'),
                    position: _currentMapCenter,
                    rotation: fix?.heading ?? 0,
                    flat: true,
                    icon: BitmapDescriptor.defaultMarkerWithHue(
                      BitmapDescriptor.hueAzure,
                    ),
                    infoWindow: InfoWindow(
                      title: isLive ? 'Your Bus (Live)' : 'Bus Starting Point',
                    ),
                  ),
                  Marker(
                    markerId: const MarkerId('school'),
                    position: _schoolLocation,
                    icon: BitmapDescriptor.defaultMarkerWithHue(
                      BitmapDescriptor.hueGreen,
                    ),
                    infoWindow: const InfoWindow(title: 'School Campus'),
                  ),
                },
              ),
            ),
          ),
          const SizedBox(height: 14),

          // Battery saver advisory
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: AppColors.borderLight),
            ),
            child: const Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(Icons.battery_saver_rounded,
                    color: AppColors.skyBlue, size: 20),
                SizedBox(width: 10),
                Expanded(
                  child: Text(
                    'Keep battery saver turned off during school runs so GPS continues broadcasting when your screen locks. Sharing stops automatically when you tap End Trip.',
                    style: TextStyle(
                      fontSize: 12,
                      color: AppColors.textSecondary,
                      height: 1.4,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _directionPill(
    String value,
    String label,
    IconData icon,
    bool disabled,
  ) {
    final selected = _direction == value;
    return Expanded(
      child: InkWell(
        onTap: disabled ? null : () => setState(() => _direction = value),
        borderRadius: BorderRadius.circular(12),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 11, horizontal: 8),
          decoration: BoxDecoration(
            color: selected
                ? AppColors.skyBlue.withValues(alpha: 0.12)
                : Colors.transparent,
            borderRadius: BorderRadius.circular(12),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(
                icon,
                size: 16,
                color: selected ? AppColors.skyBlue : AppColors.textSecondary,
              ),
              const SizedBox(width: 6),
              Flexible(
                child: Text(
                  label,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color:
                        selected ? AppColors.skyBlue : AppColors.textSecondary,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _telemetryTile(
    String label,
    String value,
    IconData icon,
    Color color,
  ) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(18),
          border: Border.all(color: AppColors.borderLight),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(icon, color: color, size: 18),
            const SizedBox(height: 8),
            Text(
              value,
              style: const TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.w800,
                color: AppColors.darkBlue,
              ),
            ),
            Text(
              label,
              style: const TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w600,
                color: AppColors.textSecondary,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildRidersTab() {
    final boarded = _riders
        .where((r) => (r['boarding_status'] ?? '') == 'BOARDED')
        .length;
    final droppedOff = _riders
        .where((r) => (r['boarding_status'] ?? '') == 'DROPPED_OFF')
        .length;
    final absent =
        _riders.where((r) => (r['boarding_status'] ?? '') == 'ABSENT').length;
    final pending = _riders.length - boarded - droppedOff - absent;

    final query = (_riderSearch.isNotEmpty ? _riderSearch : widget.searchQuery)
        .trim()
        .toLowerCase();
    final filtered = _riders.where((r) {
      if (query.isEmpty) return true;
      return (r['student_name'] ?? '').toString().toLowerCase().contains(query) ||
          (r['pickup_stop'] ?? '').toString().toLowerCase().contains(query) ||
          (r['class_arm_name'] ?? '').toString().toLowerCase().contains(query);
    }).toList();

    return RefreshIndicator(
      onRefresh: _loadData,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(20, 8, 20, 28),
        children: [
          const Text(
            'Student Boarding Check-In',
            style: TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.w800,
              color: AppColors.darkBlue,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            _activeTripId.isEmpty
                ? 'Start a trip on the Trip tab to enable live check-in.'
                : 'Tap Boarded, Dropped Off, or Absent as students ride.',
            style: const TextStyle(
              fontSize: 12.5,
              color: AppColors.textSecondary,
            ),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              _countBadge('Boarded', boarded, const Color(0xFF059669)),
              const SizedBox(width: 8),
              _countBadge('Dropped', droppedOff, AppColors.skyBlue),
              const SizedBox(width: 8),
              _countBadge('Absent', absent, const Color(0xFFDC2626)),
              const SizedBox(width: 8),
              _countBadge('Pending', pending < 0 ? 0 : pending, Colors.blueGrey),
            ],
          ),
          const SizedBox(height: 12),
          TextField(
            onChanged: (v) => setState(() => _riderSearch = v),
            decoration: InputDecoration(
              hintText: 'Search student or pickup stop...',
              prefixIcon: const Icon(Icons.search, size: 19),
              filled: true,
              fillColor: Colors.white,
              contentPadding: const EdgeInsets.symmetric(vertical: 10),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(14),
                borderSide: const BorderSide(color: AppColors.borderLight),
              ),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(14),
                borderSide: const BorderSide(color: AppColors.borderLight),
              ),
            ),
          ),
          const SizedBox(height: 14),
          if (filtered.isEmpty)
            Container(
              padding: const EdgeInsets.all(24),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(20),
                border: Border.all(color: AppColors.borderLight),
              ),
              child: const Center(
                child: Text(
                  'No enrolled riders found for this route.',
                  style: TextStyle(color: AppColors.textSecondary),
                ),
              ),
            )
          else
            ...filtered.map(_buildRiderCard),
        ],
      ),
    );
  }

  Widget _countBadge(String label, int count, Color color) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 6),
        decoration: BoxDecoration(
          color: color.withValues(alpha: 0.08),
          borderRadius: BorderRadius.circular(14),
        ),
        child: Column(
          children: [
            Text(
              '$count',
              style: TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.w800,
                color: color,
              ),
            ),
            Text(
              label,
              style: TextStyle(
                fontSize: 10,
                fontWeight: FontWeight.w700,
                color: color,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildRiderCard(Map<String, dynamic> rider) {
    final status = (rider['boarding_status'] ?? 'PENDING').toString();
    final parentPhone = (rider['parent_phone'] ?? '').toString();
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: AppColors.borderLight),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              CircleAvatar(
                radius: 20,
                backgroundColor: AppColors.skyBlue.withValues(alpha: 0.12),
                child: Text(
                  (rider['student_name'] ?? 'S')
                      .toString()
                      .substring(0, 1)
                      .toUpperCase(),
                  style: const TextStyle(
                    fontWeight: FontWeight.w800,
                    color: AppColors.skyBlue,
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      (rider['student_name'] ?? 'Student').toString(),
                      style: const TextStyle(
                        fontSize: 14.5,
                        fontWeight: FontWeight.w700,
                        color: AppColors.darkBlue,
                      ),
                    ),
                    Text(
                      '${rider['class_arm_name'] ?? ''} · ${rider['pickup_stop'] ?? ''}',
                      style: const TextStyle(
                        fontSize: 11.5,
                        color: AppColors.textSecondary,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ],
                ),
              ),
              if (parentPhone.isNotEmpty)
                IconButton(
                  tooltip: 'Call Parent',
                  icon: const Icon(Icons.call_outlined,
                      color: AppColors.skyBlue, size: 20),
                  onPressed: () => _callPhone(parentPhone),
                ),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              _statusAction(rider, 'BOARDED', 'Boarded',
                  const Color(0xFF059669), status == 'BOARDED'),
              const SizedBox(width: 8),
              _statusAction(rider, 'DROPPED_OFF', 'Dropped Off',
                  AppColors.skyBlue, status == 'DROPPED_OFF'),
              const SizedBox(width: 8),
              _statusAction(rider, 'ABSENT', 'Absent',
                  const Color(0xFFDC2626), status == 'ABSENT'),
            ],
          ),
        ],
      ),
    );
  }

  Widget _statusAction(
    Map<String, dynamic> rider,
    String value,
    String label,
    Color color,
    bool active,
  ) {
    return Expanded(
      child: InkWell(
        onTap: () => _recordBoarding(rider, value),
        borderRadius: BorderRadius.circular(10),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 8),
          decoration: BoxDecoration(
            color: active ? color : color.withValues(alpha: 0.08),
            borderRadius: BorderRadius.circular(10),
          ),
          child: Center(
            child: Text(
              label,
              style: TextStyle(
                fontSize: 11.5,
                fontWeight: FontWeight.w700,
                color: active ? Colors.white : color,
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildActivityTab() {
    return RefreshIndicator(
      onRefresh: _loadData,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(20, 8, 20, 28),
        children: [
          const Text(
            'Recent Trip Log',
            style: TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.w800,
              color: AppColors.darkBlue,
            ),
          ),
          const SizedBox(height: 12),
          if (_recentTrips.isEmpty)
            Container(
              padding: const EdgeInsets.all(24),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(20),
                border: Border.all(color: AppColors.borderLight),
              ),
              child: const Center(
                child: Text(
                  'No trips recorded yet today.',
                  style: TextStyle(color: AppColors.textSecondary),
                ),
              ),
            )
          else
            ..._recentTrips.map((t) {
              final inProgress = (t['status'] ?? '') == 'IN_PROGRESS';
              final dir = (t['direction'] ?? 'MORNING_PICKUP').toString() ==
                      'AFTERNOON_DROPOFF'
                  ? 'Afternoon Dropoff'
                  : 'Morning Pickup';
              return Container(
                margin: const EdgeInsets.only(bottom: 10),
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(18),
                  border: Border.all(color: AppColors.borderLight),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            (t['route_name'] ?? 'Route').toString(),
                            style: const TextStyle(
                              fontWeight: FontWeight.w700,
                              fontSize: 14,
                              color: AppColors.darkBlue,
                            ),
                          ),
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 8, vertical: 3),
                          decoration: BoxDecoration(
                            color: (inProgress
                                    ? const Color(0xFF059669)
                                    : Colors.blueGrey)
                                .withValues(alpha: 0.1),
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Text(
                            inProgress ? 'IN PROGRESS' : 'COMPLETED',
                            style: TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.w800,
                              color: inProgress
                                  ? const Color(0xFF059669)
                                  : Colors.blueGrey,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text(
                      '$dir · ${t['duration_minutes'] ?? 0} min · ${t['pings_count'] ?? 0} pings',
                      style: const TextStyle(
                        fontSize: 12,
                        color: AppColors.textSecondary,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      'Boarded: ${t['boarded_count'] ?? 0} · Dropped: ${t['dropped_off_count'] ?? 0} · Absent: ${t['absent_count'] ?? 0}',
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: AppColors.darkBlue,
                      ),
                    ),
                  ],
                ),
              );
            }),
        ],
      ),
    );
  }
}
