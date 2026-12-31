import 'dart:async';
import 'package:flutter/material.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/modern_page_chrome.dart';

/// Principal & School Admin live fleet & trip activity oversight (`SCR-110`).
class PrincipalTransportActivityPage extends StatefulWidget {
  const PrincipalTransportActivityPage({super.key});

  @override
  State<PrincipalTransportActivityPage> createState() =>
      _PrincipalTransportActivityPageState();
}

class _PrincipalTransportActivityPageState
    extends State<PrincipalTransportActivityPage> {
  GoogleMapController? _mapController;
  Timer? _pollTimer;

  bool _loading = false;
  int _selectedTab = 0; // 0 = Live Fleet, 1 = Trip Activity

  Map<String, dynamic> _summary = const {};
  List<Map<String, dynamic>> _activeTrips = const [];
  List<Map<String, dynamic>> _recentTrips = const [];
  List<Map<String, dynamic>> _boardingEvents = const [];

  static const LatLng _defaultCenter = LatLng(6.5355, 3.3890);

  @override
  void initState() {
    super.initState();
    if (SessionContext.instance.isAuthenticated) {
      _loadActivity();
      final isTestBinding =
          WidgetsBinding.instance.runtimeType.toString().contains('Test');
      if (!isTestBinding) {
        _pollTimer = Timer.periodic(
          const Duration(seconds: 10),
          (_) => _loadActivity(silent: true),
        );
      }
    }
  }

  @override
  void dispose() {
    _pollTimer?.cancel();
    _mapController?.dispose();
    super.dispose();
  }

  Future<void> _loadActivity({bool silent = false}) async {
    if (!silent && mounted) setState(() => _loading = true);
    try {
      final resp = await SuiteServices.instance.campus.getTransportActivity();
      if (!mounted) return;
      final sum = resp['summary'] is Map
          ? Map<String, dynamic>.from(resp['summary'] as Map)
          : <String, dynamic>{};
      final activeRaw = resp['active_trips'];
      final recentRaw = resp['recent_trips'];
      final boardRaw = resp['recent_boarding_events'];

      setState(() {
        _summary = sum;
        _activeTrips = activeRaw is List
            ? activeRaw
                .whereType<Map>()
                .map((e) => Map<String, dynamic>.from(e))
                .toList()
            : [];
        _recentTrips = recentRaw is List
            ? recentRaw
                .whereType<Map>()
                .map((e) => Map<String, dynamic>.from(e))
                .toList()
            : [];
        _boardingEvents = boardRaw is List
            ? boardRaw
                .whereType<Map>()
                .map((e) => Map<String, dynamic>.from(e))
                .toList()
            : [];
        _loading = false;
      });
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  int _intVal(String key) => (_summary[key] as num?)?.toInt() ?? 0;

  Future<void> _callDriver(String phone) async {
    final cleaned = phone.replaceAll(RegExp(r'[^0-9+]'), '');
    if (cleaned.isEmpty) return;
    final uri = Uri(scheme: 'tel', path: cleaned);
    if (await canLaunchUrl(uri)) {
      await launchUrl(uri);
    }
  }

  void _openTripDetail(Map<String, dynamic> trip) {
    final tripId = (trip['id'] ?? '').toString();
    final events = _boardingEvents
        .where((e) => (e['trip_id'] ?? '').toString() == tripId)
        .toList();

    showModalBottomSheet<void>(
      context: context,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      builder: (ctx) => Padding(
        padding: const EdgeInsets.fromLTRB(24, 16, 24, 28),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Center(
              child: Container(
                width: 40,
                height: 4,
                decoration: BoxDecoration(
                  color: Colors.grey.shade300,
                  borderRadius: BorderRadius.circular(999),
                ),
              ),
            ),
            const SizedBox(height: 16),
            Text(
              (trip['route_name'] ?? 'Bus Trip').toString(),
              style: const TextStyle(
                fontSize: 17,
                fontWeight: FontWeight.w800,
                color: AppColors.darkBlue,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              'Crew: ${trip['started_by_name'] ?? trip['driver_name'] ?? '-'} (${trip['started_by_role'] ?? 'driver'}) · ${trip['duration_minutes'] ?? 0} min',
              style: const TextStyle(
                fontSize: 12.5,
                color: AppColors.textSecondary,
              ),
            ),
            const SizedBox(height: 14),
            if (events.isEmpty)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 16),
                child: Text(
                  'No boarding check-in events recorded for this trip yet.',
                  style: TextStyle(color: AppColors.textSecondary),
                ),
              )
            else
              Flexible(
                child: ListView.builder(
                  shrinkWrap: true,
                  itemCount: events.length,
                  itemBuilder: (_, i) {
                    final ev = events[i];
                    final evType = (ev['event_type'] ?? '').toString();
                    final c = evType == 'BOARDED'
                        ? const Color(0xFF059669)
                        : evType == 'DROPPED_OFF'
                            ? AppColors.skyBlue
                            : const Color(0xFFDC2626);
                    return ListTile(
                      dense: true,
                      contentPadding: EdgeInsets.zero,
                      leading: Icon(Icons.person_pin_circle_outlined, color: c),
                      title: Text(
                        (ev['student_name'] ?? 'Student').toString(),
                        style: const TextStyle(fontWeight: FontWeight.w700),
                      ),
                      subtitle: Text((ev['pickup_stop'] ?? '').toString()),
                      trailing: Container(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 8, vertical: 3),
                        decoration: BoxDecoration(
                          color: c.withValues(alpha: 0.1),
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: Text(
                          evType,
                          style: TextStyle(
                            color: c,
                            fontSize: 10,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                      ),
                    );
                  },
                ),
              ),
          ],
        ),
      ),
    );
  }

  Set<Marker> _buildFleetMarkers() {
    final markers = <Marker>{
      const Marker(
        markerId: MarkerId('school_campus'),
        position: _defaultCenter,
        icon: BitmapDescriptor.defaultMarker,
        infoWindow: InfoWindow(title: 'School Campus'),
      ),
    };
    for (final trip in _activeTrips) {
      final lat = (trip['lat'] as num?)?.toDouble();
      final lng = (trip['lng'] as num?)?.toDouble();
      if (lat == null || lng == null) continue;
      final heading = (trip['heading'] as num?)?.toDouble() ?? 0.0;
      markers.add(
        Marker(
          markerId: MarkerId((trip['id'] ?? trip['route_id']).toString()),
          position: LatLng(lat, lng),
          rotation: heading,
          flat: true,
          icon: BitmapDescriptor.defaultMarkerWithHue(
            BitmapDescriptor.hueAzure,
          ),
          infoWindow: InfoWindow(
            title: (trip['bus_number'] ?? trip['route_name'] ?? 'Bus')
                .toString(),
            snippet:
                '${trip['driver_name'] ?? ''} · ${trip['signal_state'] ?? 'LIVE'}',
          ),
        ),
      );
    }
    return markers;
  }

  @override
  Widget build(BuildContext context) {
    final staleCount = _intVal('stale_signal_count');
    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: ModernSubpageAppBar(
        title: 'Fleet & Trip Activity',
        actions: [
          IconButton(
            tooltip: 'Refresh',
            icon: const Icon(Icons.refresh_rounded),
            onPressed: () => _loadActivity(),
          ),
        ],
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 8, 20, 0),
            child: Row(
              children: [
                _kpi('Active Buses', '${_intVal('active_trips_count')}',
                    const Color(0xFF059669)),
                const SizedBox(width: 8),
                _kpi('Trips Today', '${_intVal('completed_today_count')}',
                    AppColors.skyBlue),
                const SizedBox(width: 8),
                _kpi('Boarded', '${_intVal('boarded_today')}',
                    const Color(0xFF7C3AED)),
                const SizedBox(width: 8),
                _kpi('Dropped', '${_intVal('dropped_off_today')}',
                    const Color(0xFF0284C7)),
              ],
            ),
          ),
          if (staleCount > 0)
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 8, 20, 0),
              child: Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                decoration: BoxDecoration(
                  color: const Color(0xFFFEF3C7),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.warning_amber_rounded,
                        size: 16, color: Color(0xFFD97706)),
                    const SizedBox(width: 8),
                    Text(
                      '$staleCount active bus(es) have a weak or delayed GPS signal.',
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: Color(0xFF92400E),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 12, 20, 8),
            child: Container(
              padding: const EdgeInsets.all(4),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: AppColors.borderLight),
              ),
              child: Row(
                children: [
                  _tabButton(0, 'Live Fleet'),
                  _tabButton(1, 'Trip Activity'),
                ],
              ),
            ),
          ),
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : _selectedTab == 0
                    ? _buildLiveFleetTab()
                    : _buildTripActivityTab(),
          ),
        ],
      ),
    );
  }

  Widget _kpi(String label, String value, Color color) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 6),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: AppColors.borderLight),
        ),
        child: Column(
          children: [
            Text(
              value,
              style: TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.w800,
                color: color,
              ),
            ),
            const SizedBox(height: 2),
            Text(
              label,
              style: const TextStyle(
                fontSize: 10,
                fontWeight: FontWeight.w600,
                color: AppColors.textSecondary,
              ),
              overflow: TextOverflow.ellipsis,
            ),
          ],
        ),
      ),
    );
  }

  Widget _tabButton(int index, String label) {
    final active = _selectedTab == index;
    return Expanded(
      child: InkWell(
        onTap: () => setState(() => _selectedTab = index),
        borderRadius: BorderRadius.circular(10),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 10),
          decoration: BoxDecoration(
            color: active
                ? AppColors.skyBlue.withValues(alpha: 0.12)
                : Colors.transparent,
            borderRadius: BorderRadius.circular(10),
          ),
          child: Center(
            child: Text(
              label,
              style: TextStyle(
                fontSize: 13,
                fontWeight: FontWeight.w700,
                color: active ? AppColors.skyBlue : AppColors.textSecondary,
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildLiveFleetTab() {
    return ListView(
      padding: const EdgeInsets.fromLTRB(20, 6, 20, 28),
      children: [
        Container(
          height: 220,
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(24),
            border: Border.all(color: AppColors.borderLight),
          ),
          child: ClipRRect(
            borderRadius: BorderRadius.circular(24),
            child: GoogleMap(
              initialCameraPosition: const CameraPosition(
                target: _defaultCenter,
                zoom: 12.5,
              ),
              onMapCreated: (c) => _mapController = c,
              myLocationButtonEnabled: false,
              zoomControlsEnabled: false,
              mapToolbarEnabled: false,
              markers: _buildFleetMarkers(),
            ),
          ),
        ),
        const SizedBox(height: 14),
        if (_activeTrips.isEmpty)
          Container(
            padding: const EdgeInsets.all(22),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(18),
              border: Border.all(color: AppColors.borderLight),
            ),
            child: const Center(
              child: Text(
                'No buses are currently en route. Live locations appear when a driver starts a trip.',
                textAlign: TextAlign.center,
                style: TextStyle(color: AppColors.textSecondary, fontSize: 13),
              ),
            ),
          )
        else
          ..._activeTrips.map((t) {
            final totalRiders = (t['total_riders'] as num?)?.toInt() ?? 0;
            final boarded = (t['boarded_count'] as num?)?.toInt() ?? 0;
            final dropped = (t['dropped_off_count'] as num?)?.toInt() ?? 0;
            final absent = (t['absent_count'] as num?)?.toInt() ?? 0;
            final progress = totalRiders > 0
                ? ((boarded + dropped) / totalRiders).clamp(0.0, 1.0)
                : 0.0;
            final sig = (t['signal_state'] ?? 'LIVE').toString();
            final sigColor = sig == 'LIVE'
                ? const Color(0xFF059669)
                : const Color(0xFFD97706);

            return InkWell(
              onTap: () {
                final lat = (t['lat'] as num?)?.toDouble();
                final lng = (t['lng'] as num?)?.toDouble();
                if (lat != null && lng != null) {
                  _mapController?.animateCamera(
                    CameraUpdate.newLatLngZoom(LatLng(lat, lng), 14.5),
                  );
                }
              },
              borderRadius: BorderRadius.circular(18),
              child: Container(
                margin: const EdgeInsets.only(bottom: 12),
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
                        Container(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 8, vertical: 3),
                          decoration: BoxDecoration(
                            color: sigColor.withValues(alpha: 0.12),
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Text(
                            sig,
                            style: TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.w800,
                              color: sigColor,
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            (t['bus_number'] ?? 'School Bus').toString(),
                            style: const TextStyle(
                              fontWeight: FontWeight.w800,
                              fontSize: 14,
                              color: AppColors.darkBlue,
                            ),
                          ),
                        ),
                        if ((t['driver_phone'] ?? '').toString().isNotEmpty)
                          IconButton(
                            icon: const Icon(Icons.call_outlined,
                                color: AppColors.skyBlue, size: 20),
                            onPressed: () =>
                                _callDriver(t['driver_phone'].toString()),
                          ),
                      ],
                    ),
                    Text(
                      (t['route_name'] ?? '').toString(),
                      style: const TextStyle(
                        fontSize: 13,
                        color: AppColors.textSecondary,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      'Driver: ${t['driver_name'] ?? '-'} · ${t['speed_kmh'] ?? 0} km/h · ETA ${t['eta_minutes'] ?? '-'} min',
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: AppColors.darkBlue,
                      ),
                    ),
                    const SizedBox(height: 10),
                    ClipRRect(
                      borderRadius: BorderRadius.circular(999),
                      child: LinearProgressIndicator(
                        value: progress,
                        minHeight: 7,
                        backgroundColor: Colors.grey.shade200,
                        valueColor: const AlwaysStoppedAnimation<Color>(
                          Color(0xFF059669),
                        ),
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      'Boarded $boarded / $totalRiders · Dropped Off $dropped · Absent $absent',
                      style: const TextStyle(
                        fontSize: 11.5,
                        color: AppColors.textSecondary,
                      ),
                    ),
                  ],
                ),
              ),
            );
          }),
      ],
    );
  }

  Widget _buildTripActivityTab() {
    return ListView(
      padding: const EdgeInsets.fromLTRB(20, 6, 20, 28),
      children: [
        const Text(
          'Recent Trips',
          style: TextStyle(
            fontSize: 15,
            fontWeight: FontWeight.w800,
            color: AppColors.darkBlue,
          ),
        ),
        const SizedBox(height: 8),
        if (_recentTrips.isEmpty)
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(18),
              border: Border.all(color: AppColors.borderLight),
            ),
            child: const Center(
              child: Text(
                'No trips logged yet.',
                style: TextStyle(color: AppColors.textSecondary),
              ),
            ),
          )
        else
          ..._recentTrips.map((t) {
            final inProg = (t['status'] ?? '') == 'IN_PROGRESS';
            final dir = (t['direction'] ?? '') == 'AFTERNOON_DROPOFF'
                ? 'Afternoon Dropoff'
                : 'Morning Pickup';
            return InkWell(
              onTap: () => _openTripDetail(t),
              borderRadius: BorderRadius.circular(16),
              child: Container(
                margin: const EdgeInsets.only(bottom: 10),
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(16),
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
                              fontSize: 13.5,
                              color: AppColors.darkBlue,
                            ),
                          ),
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 8, vertical: 3),
                          decoration: BoxDecoration(
                            color: (inProg
                                    ? const Color(0xFF059669)
                                    : Colors.blueGrey)
                                .withValues(alpha: 0.12),
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Text(
                            inProg ? 'IN PROGRESS' : 'COMPLETED',
                            style: TextStyle(
                              fontSize: 9.5,
                              fontWeight: FontWeight.w800,
                              color: inProg
                                  ? const Color(0xFF059669)
                                  : Colors.blueGrey,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text(
                      '$dir · ${t['started_by_name'] ?? t['driver_name'] ?? '-'} · ${t['duration_minutes'] ?? 0} min',
                      style: const TextStyle(
                        fontSize: 12,
                        color: AppColors.textSecondary,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      'Boarded ${t['boarded_count'] ?? 0} · Dropped ${t['dropped_off_count'] ?? 0} · Absent ${t['absent_count'] ?? 0}',
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: AppColors.darkBlue,
                      ),
                    ),
                  ],
                ),
              ),
            );
          }),
        const SizedBox(height: 16),
        const Text(
          'Recent Student Boarding Events',
          style: TextStyle(
            fontSize: 15,
            fontWeight: FontWeight.w800,
            color: AppColors.darkBlue,
          ),
        ),
        const SizedBox(height: 8),
        if (_boardingEvents.isEmpty)
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(18),
              border: Border.all(color: AppColors.borderLight),
            ),
            child: const Center(
              child: Text(
                'No boarding check-in events recorded yet.',
                style: TextStyle(color: AppColors.textSecondary),
              ),
            ),
          )
        else
          ..._boardingEvents.map((ev) {
            final evType = (ev['event_type'] ?? '').toString();
            final c = evType == 'BOARDED'
                ? const Color(0xFF059669)
                : evType == 'DROPPED_OFF'
                    ? AppColors.skyBlue
                    : const Color(0xFFDC2626);
            return Container(
              margin: const EdgeInsets.only(bottom: 8),
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: AppColors.borderLight),
              ),
              child: Row(
                children: [
                  Icon(Icons.directions_bus_outlined, color: c, size: 18),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          (ev['student_name'] ?? 'Student').toString(),
                          style: const TextStyle(
                            fontSize: 13.5,
                            fontWeight: FontWeight.w700,
                            color: AppColors.darkBlue,
                          ),
                        ),
                        Text(
                          '${ev['route_name'] ?? ''} · ${ev['pickup_stop'] ?? ''}',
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
                  Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                    decoration: BoxDecoration(
                      color: c.withValues(alpha: 0.12),
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Text(
                      evType,
                      style: TextStyle(
                        fontSize: 10,
                        fontWeight: FontWeight.w800,
                        color: c,
                      ),
                    ),
                  ),
                ],
              ),
            );
          }),
      ],
    );
  }
}
