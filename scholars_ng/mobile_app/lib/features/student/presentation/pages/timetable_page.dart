import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';

/// SCR-103: Timetable & Daily Schedule (`service_campuspro`).
class TimetablePage extends StatelessWidget {
  final bool isTab;
  const TimetablePage({super.key, this.isTab = false});

  @override
  Widget build(BuildContext context) {
    final schedule = const [
      {'time': '08:00 - 09:00', 'subject': 'Mathematics', 'room': 'Room 204', 'teacher': 'Dr. Okafor'},
      {'time': '09:00 - 10:00', 'subject': 'Biology', 'room': 'Sci Lab 1', 'teacher': 'Mrs. Grace'},
      {'time': '10:30 - 11:30', 'subject': 'English Language', 'room': 'Room 102', 'teacher': 'Mr. Bello'},
      {'time': '11:30 - 12:30', 'subject': 'Physics', 'room': 'Sci Lab 2', 'teacher': 'Mr. Adeyemi'},
    ];

    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: AppBar(
        automaticallyImplyLeading: !isTab,
        backgroundColor: Colors.white,
        elevation: 0,
        iconTheme: const IconThemeData(color: AppColors.darkBlue),
        title: const Text(
          'Daily Timetable',
          style: TextStyle(color: AppColors.darkBlue, fontWeight: FontWeight.w900),
        ),
      ),
      body: ListView.separated(
        padding: const EdgeInsets.all(16),
        itemCount: schedule.length,
        separatorBuilder: (_, __) => const SizedBox(height: 12),
        itemBuilder: (context, index) {
          final item = schedule[index];
          return Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(18),
            ),
            child: Row(
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                  decoration: BoxDecoration(
                    color: AppColors.skyBlue.withOpacity(0.1),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    item['time']!,
                    style: const TextStyle(
                      color: AppColors.skyBlue,
                      fontWeight: FontWeight.w800,
                      fontSize: 12,
                    ),
                  ),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        item['subject']!,
                        style: const TextStyle(
                          color: AppColors.darkBlue,
                          fontWeight: FontWeight.w800,
                          fontSize: 15,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        '${item['room']} • ${item['teacher']}',
                        style: TextStyle(
                          color: AppColors.darkBlue.withOpacity(0.65),
                          fontSize: 12,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          );
        },
      ),
    );
  }
}
