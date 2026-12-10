import 'package:flutter/material.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/theme/app_colors.dart';

/// SCR-406: Tutor Availability & Calendar (`service_tutorspro`).
class TutorAvailabilityPage extends StatefulWidget {
  final bool isTab;
  const TutorAvailabilityPage({super.key, this.isTab = false});

  @override
  State<TutorAvailabilityPage> createState() => _TutorAvailabilityPageState();
}

class _TutorAvailabilityPageState extends State<TutorAvailabilityPage> {
  final Map<String, bool> _slots = {
    'Mon • 4:00 PM - 6:00 PM': true,
    'Tue • 4:00 PM - 6:00 PM': true,
    'Wed • 5:00 PM - 7:00 PM': false,
    'Thu • 4:00 PM - 6:00 PM': true,
    'Sat • 10:00 AM - 2:00 PM': true,
  };

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: AppBar(
        automaticallyImplyLeading: !widget.isTab,
        backgroundColor: Colors.white,
        elevation: 0,
        iconTheme: const IconThemeData(color: AppColors.darkBlue),
        title: const Text(
          'Availability Calendar',
          style: TextStyle(color: AppColors.darkBlue, fontWeight: FontWeight.w900),
        ),
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: _slots.entries.map((entry) {
          return Card(
            margin: const EdgeInsets.only(bottom: 10),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(16),
            ),
            child: SwitchListTile(
              activeColor: AppColors.skyBlue,
              title: Text(
                entry.key,
                style: const TextStyle(
                  fontWeight: FontWeight.w700,
                  color: AppColors.darkBlue,
                ),
              ),
              subtitle: Text(entry.value ? 'Open for bookings' : 'Blocked'),
              value: entry.value,
              onChanged: (val) async {
                setState(() => _slots[entry.key] = val);
                try {
                  await SuiteServices.instance.tutors.updateAvailability(_slots);
                } catch (_) {}
              },
            ),
          );
        }).toList(),
      ),
    );
  }
}
