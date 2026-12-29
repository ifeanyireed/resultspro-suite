import 'package:flutter/material.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';

class StaffManagementPage extends StatefulWidget {
  const StaffManagementPage({super.key});

  @override
  State<StaffManagementPage> createState() => _StaffManagementPageState();
}

class _StaffManagementPageState extends State<StaffManagementPage> {
  bool _loading = false;
  List<Map<String, String>> _staff = [
    {
      'name': 'Mrs. Grace',
      'role': 'Senior Teacher • Grade 8A',
      'category': 'Teachers',
      'avatar': 'assets/images/photo09.jpeg',
    },
    {
      'name': 'Mr. John',
      'role': 'Admissions Officer',
      'category': 'Administrative',
      'avatar': 'assets/images/photo11.jpeg',
    },
  ];

  @override
  void initState() {
    super.initState();
    if (SessionContext.instance.isAuthenticated) {
      _loadStaff();
    }
  }

  Future<void> _loadStaff() async {
    setState(() => _loading = true);
    try {
      final resp = await SuiteServices.instance.campus.getStaff();
      final raw = resp['staff'] ?? resp['data'];
      if (raw is List && raw.isNotEmpty && mounted) {
        setState(() {
          _staff = raw.map((e) {
            final m = Map<String, dynamic>.from(e as Map);
            return {
              'name': (m['full_name'] ?? m['name'] ?? 'Staff').toString(),
              'role': (m['role'] ?? m['designation'] ?? 'Faculty').toString(),
              'category': (m['category'] ?? 'Teachers').toString(),
              'avatar': 'assets/images/photo09.jpeg',
            };
          }).toList();
        });
      }
    } catch (_) {}
    if (mounted) setState(() => _loading = false);
  }

  @override
  Widget build(BuildContext context) {
    final teacherCount = _staff
        .where((s) => s['role']!.toLowerCase().contains('teach'))
        .length;
    final adminCount = _staff.length - teacherCount;

    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        elevation: 0,
        centerTitle: true,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_ios_new_rounded,
              color: AppColors.darkBlue, size: 20),
          onPressed: () => Navigator.pop(context),
        ),
        title: const Text('Staff Management',
            style: TextStyle(
                color: AppColors.darkBlue,
                fontSize: 18,
                fontWeight: FontWeight.w900)),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh, color: AppColors.skyBlue),
            onPressed: _loading ? null : _loadStaff,
          ),
        ],
      ),
      body: Column(
        children: [
          if (_loading) const LinearProgressIndicator(),
          Expanded(
            child: ListView(
              physics: const BouncingScrollPhysics(),
              padding: const EdgeInsets.all(24),
              children: [
                const Text('Roles',
                    style: TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.w900,
                        color: AppColors.darkBlue)),
                const SizedBox(height: 16),
                _buildRoleCard('Teachers', '$teacherCount Active',
                    Icons.school_outlined, Colors.blue),
                const SizedBox(height: 12),
                _buildRoleCard('Administrative & Support',
                    '$adminCount Active', Icons.admin_panel_settings_outlined, Colors.purple),
                const SizedBox(height: 32),
                const Text('Staff Directory',
                    style: TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.w900,
                        color: AppColors.darkBlue)),
                const SizedBox(height: 16),
                ..._staff.map((s) => Padding(
                      padding: const EdgeInsets.only(bottom: 12),
                      child: _buildStaffTile(
                          s['name']!, s['role']!, s['avatar']!),
                    )),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildRoleCard(
      String title, String count, IconData icon, Color color) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(24),
          boxShadow: [
            BoxShadow(
                color: Colors.black.withOpacity(0.02),
                blurRadius: 15,
                offset: const Offset(0, 5))
          ]),
      child: Row(
        children: [
          Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                  color: color.withOpacity(0.1), shape: BoxShape.circle),
              child: Icon(icon, color: color)),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title,
                    style: const TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.bold,
                        color: AppColors.darkBlue)),
                Text(count,
                    style: TextStyle(
                        fontSize: 12,
                        color: AppColors.darkBlue.withOpacity(0.5))),
              ],
            ),
          ),
          const Icon(Icons.arrow_forward_ios_rounded,
              size: 14, color: Colors.grey),
        ],
      ),
    );
  }

  Widget _buildStaffTile(String name, String role, String avatar) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(20),
          boxShadow: [
            BoxShadow(
                color: Colors.black.withOpacity(0.02),
                blurRadius: 10,
                offset: const Offset(0, 4))
          ]),
      child: Row(
        children: [
          CircleAvatar(radius: 20, backgroundImage: AssetImage(avatar)),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(name,
                    style: const TextStyle(
                        fontWeight: FontWeight.bold,
                        color: AppColors.darkBlue)),
                Text(role,
                    style: TextStyle(
                        fontSize: 11,
                        color: AppColors.darkBlue.withOpacity(0.5))),
              ],
            ),
          ),
          const Icon(Icons.email_outlined, size: 18, color: AppColors.skyBlue),
        ],
      ),
    );
  }
}
