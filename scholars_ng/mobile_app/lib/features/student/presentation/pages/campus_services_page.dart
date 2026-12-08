import 'package:flutter/material.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/theme/app_colors.dart';

/// SCR-108: Student Campus Services (`service_campuspro`: clinic, exeat, library, facility).
class CampusServicesPage extends StatelessWidget {
  const CampusServicesPage({super.key});

  Future<void> _submitRequest(
    BuildContext context,
    String title,
    String endpoint,
  ) async {
    final notesController = TextEditingController();
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(title),
        content: TextField(
          controller: notesController,
          maxLines: 3,
          decoration: const InputDecoration(
            hintText: 'Enter details / reason...',
            border: OutlineInputBorder(),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Submit'),
          ),
        ],
      ),
    );
    if (confirmed != true || !context.mounted) return;

    try {
      await SuiteServices.instance.campus.submitStudentServiceRequest(
        endpoint,
        {'notes': notesController.text.trim()},
      );
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('$title submitted successfully.')),
      );
    } on ApiException catch (e) {
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.message)),
      );
    } catch (e) {
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Request failed: $e')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final services = const [
      {
        'title': 'Hostel Exeat Request',
        'subtitle': 'Apply for weekend or medical exeat pass',
        'icon': Icons.badge_outlined,
        'endpoint': 'exeat',
      },
      {
        'title': 'Clinic Appointment',
        'subtitle': 'Book a school sickbay / nurse checkup',
        'icon': Icons.local_hospital_outlined,
        'endpoint': 'clinic-appointment',
      },
      {
        'title': 'Library Book Reserve',
        'subtitle': 'Reserve textbooks & past-question volumes',
        'icon': Icons.menu_book_outlined,
        'endpoint': 'library-reserve',
      },
      {
        'title': 'Facility Issue Report',
        'subtitle': 'Report classroom, hostel, or lab maintenance',
        'icon': Icons.build_outlined,
        'endpoint': 'facility-report',
      },
    ];

    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        iconTheme: const IconThemeData(color: AppColors.darkBlue),
        title: const Text(
          'Campus Services',
          style: TextStyle(color: AppColors.darkBlue, fontWeight: FontWeight.w900),
        ),
      ),
      body: ListView.separated(
        padding: const EdgeInsets.all(16),
        itemCount: services.length,
        separatorBuilder: (_, __) => const SizedBox(height: 12),
        itemBuilder: (context, index) {
          final svc = services[index];
          return Card(
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(18),
            ),
            child: ListTile(
              contentPadding: const EdgeInsets.all(16),
              leading: CircleAvatar(
                backgroundColor: AppColors.skyBlue.withOpacity(0.12),
                child: Icon(svc['icon'] as IconData, color: AppColors.skyBlue),
              ),
              title: Text(
                svc['title'] as String,
                style: const TextStyle(
                  fontWeight: FontWeight.w800,
                  color: AppColors.darkBlue,
                ),
              ),
              subtitle: Text(svc['subtitle'] as String),
              trailing: const Icon(Icons.chevron_right),
              onTap: () => _submitRequest(
                context,
                svc['title'] as String,
                svc['endpoint'] as String,
              ),
            ),
          );
        },
      ),
    );
  }
}
