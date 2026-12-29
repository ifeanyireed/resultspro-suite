import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';

import '../../../../core/widgets/modern_page_chrome.dart';
/// SCR-403: Slot Booking & Prepaid Hour Blocks (`service_tutorspro`).
class TutorBookingPage extends StatefulWidget {
  final Map<String, dynamic> tutor;
  const TutorBookingPage({super.key, required this.tutor});

  @override
  State<TutorBookingPage> createState() => _TutorBookingPageState();
}

class _TutorBookingPageState extends State<TutorBookingPage> {
  String _selectedBlock = '1 Hour (Pay-per-session)';
  String _selectedSlot = 'Tue, 4:00 PM - 5:00 PM';
  bool _submitting = false;

  double _hoursForBlock(String block) {
    if (block.startsWith('5-Hour')) return 5.0;
    if (block.startsWith('20-Hour')) return 20.0;
    if (block.startsWith('100-Hour')) return 100.0;
    return 1.0;
  }

  Map<String, dynamic> _slotSchedule(String slot) {
    final now = DateTime.now().toUtc();
    int targetWeekday = DateTime.tuesday;
    String startTime = '16:00';
    String endTime = '17:00';

    if (slot.startsWith('Thu')) {
      targetWeekday = DateTime.thursday;
    } else if (slot.startsWith('Sat, 10:00')) {
      targetWeekday = DateTime.saturday;
      startTime = '10:00';
      endTime = '11:00';
    } else if (slot.startsWith('Sat, 2:00')) {
      targetWeekday = DateTime.saturday;
      startTime = '14:00';
      endTime = '15:00';
    }

    var daysAhead = (targetWeekday - now.weekday + 7) % 7;
    if (daysAhead == 0) daysAhead = 7;
    final scheduled = DateTime.utc(
      now.year,
      now.month,
      now.day + daysAhead,
    );

    return {
      'scheduled_date': scheduled.toIso8601String(),
      'start_time': startTime,
      'end_time': endTime,
    };
  }

  Future<void> _confirmBooking() async {
    setState(() => _submitting = true);
    try {
      final schedule = _slotSchedule(_selectedSlot);
      final studentId = SessionContext.instance.userId.isNotEmpty
          ? SessionContext.instance.userId
          : 'student-guest';
      final resp = await SuiteServices.instance.tutors.createBooking({
        'tutor_id': (widget.tutor['id'] ?? '').toString(),
        'student_id': studentId,
        'subject': (widget.tutor['subject'] ?? 'General').toString(),
        'scheduled_date': schedule['scheduled_date'],
        'start_time': schedule['start_time'],
        'end_time': schedule['end_time'],
        'hours': _hoursForBlock(_selectedBlock),
        'notes': '$_selectedBlock • $_selectedSlot',
      });
      final authUrl =
          (resp['authorization_url'] ?? resp['checkout_url'] ?? '').toString();
      if (authUrl.isNotEmpty) {
        final uri = Uri.tryParse(authUrl);
        if (uri != null) {
          await launchUrl(uri, mode: LaunchMode.externalApplication);
        }
      }
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Booking confirmed for $_selectedSlot ($_selectedBlock)'),
        ),
      );
      Navigator.pop(context);
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Booking failed: $e')));
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  final List<String> _blocks = const [
    '1 Hour (Pay-per-session)',
    '5-Hour Block (5% off)',
    '20-Hour Block (10% off)',
    '100-Hour School Block',
  ];

  final List<String> _slots = const [
    'Tue, 4:00 PM - 5:00 PM',
    'Thu, 4:00 PM - 5:00 PM',
    'Sat, 10:00 AM - 11:00 AM',
    'Sat, 2:00 PM - 3:00 PM',
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: ModernSubpageAppBar(
        title: 'Book Session',
      ),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(18),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  widget.tutor['name'] as String,
                  style: const TextStyle(
                    fontWeight: FontWeight.w900,
                    fontSize: 17,
                    color: AppColors.darkBlue,
                  ),
                ),
                const SizedBox(height: 4),
                Text('${widget.tutor['subject']} • ${widget.tutor['rate']}'),
              ],
            ),
          ),
          const SizedBox(height: 20),
          const Text(
            'Select Package / Hour Block',
            style: TextStyle(
              fontWeight: FontWeight.w900,
              fontSize: 15,
              color: AppColors.darkBlue,
            ),
          ),
          const SizedBox(height: 10),
          ..._blocks.map(
            (b) => RadioListTile<String>(
              value: b,
              groupValue: _selectedBlock,
              activeColor: AppColors.skyBlue,
              title: Text(b, style: const TextStyle(fontWeight: FontWeight.w600)),
              onChanged: (v) => setState(() => _selectedBlock = v!),
            ),
          ),
          const SizedBox(height: 16),
          const Text(
            'Available Calendar Slots',
            style: TextStyle(
              fontWeight: FontWeight.w900,
              fontSize: 15,
              color: AppColors.darkBlue,
            ),
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: _slots.map((slot) {
              final selected = slot == _selectedSlot;
              return ChoiceChip(
                label: Text(slot),
                selected: selected,
                selectedColor: AppColors.skyBlue,
                labelStyle: TextStyle(
                  color: selected ? Colors.white : AppColors.darkBlue,
                  fontWeight: FontWeight.w600,
                ),
                onSelected: (_) => setState(() => _selectedSlot = slot),
              );
            }).toList(),
          ),
        ],
      ),
      bottomNavigationBar: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.skyBlue,
              foregroundColor: Colors.white,
              padding: const EdgeInsets.symmetric(vertical: 16),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(16),
              ),
            ),
            onPressed: _submitting ? null : _confirmBooking,
            child: _submitting
                ? const SizedBox(
                    width: 20,
                    height: 20,
                    child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                  )
                : const Text(
                    'Confirm & Pay Securely',
                    style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
                  ),
          ),
        ),
      ),
    );
  }
}
