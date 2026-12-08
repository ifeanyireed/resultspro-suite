import 'package:flutter/material.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';

/// SCR-408: School Tutor Roster for School Admins (`service_tutorspro` + `campus_tutors`).
class SchoolTutorRosterPage extends StatefulWidget {
  const SchoolTutorRosterPage({super.key});

  @override
  State<SchoolTutorRosterPage> createState() => _SchoolTutorRosterPageState();
}

class _SchoolTutorRosterPageState extends State<SchoolTutorRosterPage> {
  List<Map<String, String>> _roster = const [
    {'name': 'Dr. Chinedu Okafor', 'subject': 'Mathematics', 'status': 'Active'},
    {'name': 'Mrs. Grace Nwosu', 'subject': 'Biology', 'status': 'Pending Approval'},
  ];

  @override
  void initState() {
    super.initState();
    if (SessionContext.instance.isAuthenticated) {
      _loadRoster();
    }
  }

  Future<void> _loadRoster() async {
    try {
      final resp = await SuiteServices.instance.tutors.getSchoolTutors();
      final raw = resp['tutors'] ?? resp['data'];
      if (raw is List && raw.isNotEmpty && mounted) {
        setState(() {
          _roster = raw.map((e) {
            final m = e as Map<String, dynamic>;
            return {
              'name': (m['full_name'] ?? m['name'] ?? 'Tutor').toString(),
              'subject': (m['subject'] ?? 'General').toString(),
              'status': (m['status'] ?? 'Active').toString(),
            };
          }).toList();
        });
      }
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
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
        itemCount: _roster.length,
        separatorBuilder: (_, __) => const SizedBox(height: 10),
        itemBuilder: (context, index) {
          final item = _roster[index];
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
