import 'dart:async';
import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';
import '../network/api_client.dart';
import '../services/suite_services.dart';
import '../session/session_context.dart';

Future<void> showSosAlertDialog(BuildContext context) async {
  final noteCtrl = TextEditingController();
  Position? position;
  bool locating = true;

  Future<void> resolvePosition(StateSetter setDialogState) async {
    try {
      final enabled = await Geolocator.isLocationServiceEnabled();
      if (!enabled) {
        locating = false;
        setDialogState(() {});
        return;
      }
      var perm = await Geolocator.checkPermission();
      if (perm == LocationPermission.denied) {
        perm = await Geolocator.requestPermission();
      }
      if (perm == LocationPermission.denied ||
          perm == LocationPermission.deniedForever) {
        locating = false;
        setDialogState(() {});
        return;
      }
      position = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.high,
          timeLimit: Duration(seconds: 3),
        ),
      ).timeout(const Duration(seconds: 3));
    } catch (_) {
      position = await Geolocator.getLastKnownPosition().catchError((_) => null);
    } finally {
      locating = false;
      setDialogState(() {});
    }
  }

  bool initialized = false;
  final confirm = await showDialog<bool>(
    context: context,
    builder: (ctx) => StatefulBuilder(
      builder: (ctx, setDialogState) {
        if (!initialized) {
          initialized = true;
          resolvePosition(setDialogState);
        }
        return AlertDialog(
          title: const Row(
            children: [
              Icon(Icons.sos_rounded, color: Colors.redAccent),
              SizedBox(width: 8),
              Text('Emergency SOS Alert'),
            ],
          ),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Send an immediate SOS alert to Campus Security, Teachers, and Administrators?',
              ),
              const SizedBox(height: 10),
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                decoration: BoxDecoration(
                  color: position != null
                      ? const Color(0xFFDCFCE7)
                      : const Color(0xFFF1F5F9),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Row(
                  children: [
                    Icon(
                      locating
                          ? Icons.gps_not_fixed_rounded
                          : (position != null
                              ? Icons.gps_fixed_rounded
                              : Icons.location_off_outlined),
                      size: 15,
                      color: position != null
                          ? const Color(0xFF059669)
                          : Colors.blueGrey,
                    ),
                    const SizedBox(width: 6),
                    Expanded(
                      child: Text(
                        locating
                            ? 'Attaching live GPS coordinates...'
                            : (position != null
                                ? 'GPS attached (${position!.latitude.toStringAsFixed(4)}, ${position!.longitude.toStringAsFixed(4)})'
                                : 'GPS unavailable — alert will still send immediately'),
                        style: const TextStyle(
                          fontSize: 11.5,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: noteCtrl,
                decoration: const InputDecoration(
                  hintText: 'Optional location or emergency note',
                  border: OutlineInputBorder(),
                ),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Cancel'),
            ),
            ElevatedButton(
              style: ElevatedButton.styleFrom(
                backgroundColor: Colors.redAccent,
                foregroundColor: Colors.white,
              ),
              onPressed: () => Navigator.pop(ctx, true),
              child: const Text('Send SOS'),
            ),
          ],
        );
      },
    ),
  );

  final note = noteCtrl.text.trim();
  noteCtrl.dispose();
  if (confirm != true || !context.mounted) return;

  try {
    await SuiteServices.instance.campus.sendSosAlert({
      'action': 'sos',
      'type': 'SOS',
      'user_id': SessionContext.instance.userId,
      'message': note.isEmpty ? 'Emergency SOS triggered from mobile app' : note,
      if (position != null) 'lat': position!.latitude,
      if (position != null) 'lng': position!.longitude,
    });
    if (!context.mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text('Emergency SOS dispatched to campus security.'),
      ),
    );
  } on ApiException catch (e) {
    if (!context.mounted) return;
    ScaffoldMessenger.of(context)
        .showSnackBar(SnackBar(content: Text(e.message)));
  } catch (e) {
    if (!context.mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text('Could not dispatch SOS: $e')),
    );
  }
}
