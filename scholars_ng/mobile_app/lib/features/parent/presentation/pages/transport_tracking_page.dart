import 'dart:async';
import 'package:flutter/material.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';

import '../../../../core/widgets/modern_page_chrome.dart';
class TransportTrackingPage extends StatefulWidget {
  final bool isTab;
  const TransportTrackingPage({super.key, this.isTab = false});

  @override
  State<TransportTrackingPage> createState() => _TransportTrackingPageState();
}

class _TransportTrackingPageState extends State<TransportTrackingPage> {
  GoogleMapController? _mapController;
  Timer? _pollTimer;

  // Default Lagos coordinates
  LatLng _busLocation = const LatLng(6.5244, 3.3792);
  LatLng _schoolLocation = const LatLng(6.5355, 3.3890);
  String _routeName = 'Bus #42 - Morning Route';
  String _eta = '08:15 AM';
  String _status = 'ON TIME';
  String _driverName = 'Michael Driver';
  String _driverPhone = '+234 803 000 0000';

  @override
  void initState() {
    super.initState();
    if (SessionContext.instance.isAuthenticated) {
      _loadTransport();
      final isTestBinding =
          WidgetsBinding.instance.runtimeType.toString().contains('Test');
      if (!isTestBinding) {
        _pollTimer = Timer.periodic(
          const Duration(seconds: 15),
          (_) => _loadTransport(),
        );
      }
    }
  }

  Future<void> _loadTransport() async {
    try {
      final resp = await SuiteServices.instance.campus.getTransportRoutes();
      final raw = resp['routes'] ?? resp['data'];
      if (raw is List && raw.isNotEmpty) {
        final first = Map<String, dynamic>.from(raw.first as Map);
        final lat = (first['lat'] ?? first['latitude'] as num?)?.toDouble();
        final lng = (first['lng'] ?? first['longitude'] as num?)?.toDouble();
        final sLat = (first['school_lat'] as num?)?.toDouble();
        final sLng = (first['school_lng'] as num?)?.toDouble();
        if (!mounted) return;
        setState(() {
          _routeName =
              (first['name'] ?? first['route_name'] ?? _routeName).toString();
          _eta = (first['eta'] ?? _eta).toString();
          _status = (first['status'] ?? _status).toString().toUpperCase();
          _driverName = (first['driver_name'] ?? _driverName).toString();
          _driverPhone = (first['driver_phone'] ?? _driverPhone).toString();
          if (lat != null && lng != null) {
            _busLocation = LatLng(lat, lng);
          }
          if (sLat != null && sLng != null) {
            _schoolLocation = LatLng(sLat, sLng);
          }
        });
        _mapController?.animateCamera(CameraUpdate.newLatLng(_busLocation));
      }
    } catch (_) {}
  }

  @override
  void dispose() {
    _pollTimer?.cancel();
    _mapController?.dispose();
    super.dispose();
  }

  Future<void> _callDriver() async {
    final cleaned = _driverPhone.replaceAll(RegExp(r'[^0-9+]'), '');
    if (cleaned.isEmpty) return;
    final uri = Uri(scheme: 'tel', path: cleaned);
    if (await canLaunchUrl(uri)) {
      await launchUrl(uri);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: ModernSubpageAppBar(
        title: 'Transport Tracking',
        showBack: !widget.isTab,
      ),
      body: Column(
        children: [
          Expanded(
            child: Container(
              margin: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(32),
                boxShadow: [
                  BoxShadow(
                      color: Colors.black.withOpacity(0.05),
                      blurRadius: 20,
                      offset: const Offset(0, 10))
                ],
              ),
              child: ClipRRect(
                borderRadius: BorderRadius.circular(32),
                child: GoogleMap(
                  initialCameraPosition: CameraPosition(
                    target: _busLocation,
                    zoom: 14.0,
                  ),
                  onMapCreated: (controller) => _mapController = controller,
                  myLocationButtonEnabled: false,
                  zoomControlsEnabled: false,
                  mapToolbarEnabled: false,
                  polylines: {
                    Polyline(
                      polylineId: const PolylineId('bus_route'),
                      points: [
                        _busLocation,
                        LatLng(
                          (_busLocation.latitude + _schoolLocation.latitude) /
                              2,
                          (_busLocation.longitude +
                                  _schoolLocation.longitude) /
                              2,
                        ),
                        _schoolLocation,
                      ],
                      color: AppColors.skyBlue,
                      width: 5,
                    ),
                  },
                  markers: {
                    Marker(
                      markerId: const MarkerId('bus'),
                      position: _busLocation,
                      icon: BitmapDescriptor.defaultMarkerWithHue(
                        BitmapDescriptor.hueAzure,
                      ),
                      infoWindow: InfoWindow(
                        title: _routeName,
                        snippet: 'ETA $_eta • $_status',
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
          ),
          Container(
            padding: const EdgeInsets.all(32),
            decoration: const BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.vertical(top: Radius.circular(40)),
              boxShadow: [
                BoxShadow(
                    color: Colors.black12,
                    blurRadius: 20,
                    offset: Offset(0, -5))
              ],
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Container(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 12, vertical: 6),
                            decoration: BoxDecoration(
                                color: Colors.green.withOpacity(0.1),
                                borderRadius: BorderRadius.circular(20)),
                            child: Text(_status,
                                style: const TextStyle(
                                    color: Colors.green,
                                    fontWeight: FontWeight.bold,
                                    fontSize: 11,
                                    letterSpacing: 1)),
                          ),
                          const SizedBox(height: 12),
                          Text(_routeName,
                              style: const TextStyle(
                                  fontSize: 20,
                                  fontWeight: FontWeight.w900,
                                  color: AppColors.darkBlue)),
                        ],
                      ),
                    ),
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        const Text('ETA',
                            style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.bold,
                                color: Colors.grey)),
                        const SizedBox(height: 4),
                        Text(_eta,
                            style: const TextStyle(
                                fontSize: 18,
                                fontWeight: FontWeight.w900,
                                color: AppColors.skyBlue)),
                      ],
                    ),
                  ],
                ),
                const SizedBox(height: 32),
                Row(
                  children: [
                    const CircleAvatar(
                        radius: 28,
                        backgroundImage:
                            AssetImage('assets/images/photo09.jpeg')),
                    const SizedBox(width: 16),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(_driverName,
                              style: const TextStyle(
                                  fontSize: 16,
                                  fontWeight: FontWeight.bold,
                                  color: AppColors.darkBlue)),
                          const SizedBox(height: 4),
                          Text('Driver • $_driverPhone',
                              style: TextStyle(
                                  fontSize: 13,
                                  color: AppColors.darkBlue.withOpacity(0.5))),
                        ],
                      ),
                    ),
                    InkWell(
                      onTap: _callDriver,
                      borderRadius: BorderRadius.circular(999),
                      child: Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                            color: AppColors.skyBlue.withValues(alpha: 0.1),
                            shape: BoxShape.circle),
                        child: const Icon(Icons.call_outlined,
                            color: AppColors.skyBlue, size: 24),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
