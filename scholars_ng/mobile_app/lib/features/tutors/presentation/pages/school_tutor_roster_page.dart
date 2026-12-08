import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';

/// SCR-408: School Tutor Roster for School Admins (`service_tutorspro` + `campus_tutors`).
class SchoolTutorRosterPage extends StatelessWidget {
  const SchoolTutorRosterPage({super.key});

  @override
  Widget build(BuildContext context) {
    final roster = const [
      {'name': 'Dr. Chinedu Okafor', 'subject': 'Mathematics', 'status': 'Active'},
      {'name': 'Mrs. Grace Nwosu', 'subject': 'Biology', 'status': 'Pending Approval'},
    ];

    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        iconTheme: const IconThemeData(color: AppColors.darkBlue),
        title: const Text(
          'School Tutor Roster',
          style: TextStyle(color: AppColors.darkBlue, fontWeight: FontWeight.w900),
        ),
      ),
      body: ListView.separated(
        padding: const EdgeInsets.all(16),
        itemCount: roster.length,
        separatorBuilder: (_, __) => const SizedBox(height: 10),
        itemBuilder: (context, index) {
          final item = roster[index];
          return Card(
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(16),
            ),
            child: ListTile(
              leading: CircleAvatar(
                backgroundColor: AppColors.skyBlue.withOpacity(0.12),
                child: Text(item['name']!.substring(0, 1)),
              ),
              title: Text(item['name']!,
                  style: const TextStyle(fontWeight: FontWeight.w800)),
              subtitle: Text(item['subject']!),
              trailing: Chip(label: Text(item['status']!)),
            ),
          );
        },
      ),
    );
  }
}
