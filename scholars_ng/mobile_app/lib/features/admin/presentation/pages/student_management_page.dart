import 'package:flutter/material.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/framer_motion.dart';

import '../../../../core/widgets/modern_page_chrome.dart';
class StudentManagementPage extends StatefulWidget {
  const StudentManagementPage({super.key});

  @override
  State<StudentManagementPage> createState() => _StudentManagementPageState();
}

class _StudentManagementPageState extends State<StudentManagementPage> {
  final TextEditingController _searchController = TextEditingController();
  bool _loading = false;
  int _totalCount = 0;
  int _activeCount = 0;
  int _inquiriesCount = 0;
  List<Map<String, String>> _students = const [];

  @override
  void initState() {
    super.initState();
    if (SessionContext.instance.isAuthenticated) {
      _loadStudents();
    }
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  Future<void> _loadStudents([String? query]) async {
    if (!mounted) return;
    setState(() => _loading = true);
    try {
      final results = await Future.wait([
        SuiteServices.instance.campus
            .getStudents(search: query)
            .catchError((_) => <String, dynamic>{}),
        SuiteServices.instance.campus
            .getCampusSummary()
            .catchError((_) => <String, dynamic>{}),
      ]);

      final resp = results[0];
      final summary = results[1];
      final raw = resp['students'] ?? resp['data'];

      final parsed = raw is List
          ? raw.map((item) {
              final m = Map<String, dynamic>.from(item as Map);
              return {
                'name': (m['full_name'] ?? m['name'] ?? 'Student').toString(),
                'grade':
                    (m['class_name'] ?? m['grade'] ?? 'Unassigned').toString(),
                'id': (m['admission_no'] ?? m['id'] ?? '').toString(),
                'status': (m['status'] ?? 'Active').toString(),
              };
            }).toList()
          : <Map<String, String>>[];

      final summaryTotal = (summary['students'] as num?)?.toInt() ?? parsed.length;
      final summaryInquiries = (summary['inquiries'] as num?)?.toInt() ?? 0;

      if (!mounted) return;
      setState(() {
        _students = parsed;
        _totalCount = summaryTotal;
        _activeCount = parsed.isNotEmpty
            ? parsed
                .where((s) => s['status']!.toLowerCase() != 'inactive')
                .length
            : summaryTotal;
        _inquiriesCount = summaryInquiries;
      });
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _showStudentDetail(Map<String, String> student) {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => Padding(
        padding: const EdgeInsets.fromLTRB(24, 20, 24, 32),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              student['name'] ?? 'Student',
              style: const TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.w800,
                color: AppColors.darkBlue,
              ),
            ),
            const SizedBox(height: 6),
            Text(
              'Class: ${student['grade']}  ·  Status: ${student['status']}',
              style: const TextStyle(fontSize: 13, color: AppColors.textSecondary),
            ),
            if ((student['id'] ?? '').isNotEmpty) ...[
              const SizedBox(height: 4),
              Text(
                'Admission No: ${student['id']}',
                style: const TextStyle(fontSize: 13, color: AppColors.textSecondary),
              ),
            ],
          ],
        ),
      ),
    );
  }

  void _showEnrollInfoSheet() {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => const Padding(
        padding: EdgeInsets.fromLTRB(24, 20, 24, 32),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Student Onboarding & Enrollment',
              style: TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.w800,
                color: AppColors.darkBlue,
              ),
            ),
            SizedBox(height: 8),
            Text(
              'New students can join your school directly from the mobile app using your school invite code, or via CampusOS Admissions on the web portal.',
              style: TextStyle(fontSize: 13, color: AppColors.textSecondary, height: 1.45),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: ModernSubpageAppBar(
        title: 'Student Management',
        actions: [
          IconButton(
            icon: const Icon(Icons.person_add_alt_1_outlined,
                color: AppColors.skyBlue),
            onPressed: _showEnrollInfoSheet,
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () => _loadStudents(_searchController.text),
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.all(24),
              child: Row(
                children: [
                  Expanded(
                    child: _buildStatCard('Total', '$_totalCount', Colors.blue),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: _buildStatCard('Active', '$_activeCount', Colors.green),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: _buildStatCard(
                      'Inquiries',
                      '$_inquiriesCount',
                      Colors.orange,
                    ),
                  ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 24),
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(16),
                ),
                child: TextField(
                  controller: _searchController,
                  onSubmitted: _loadStudents,
                  decoration: const InputDecoration(
                    hintText: 'Search students by name or admission no...',
                    border: InputBorder.none,
                    icon: Icon(Icons.search, size: 20),
                  ),
                ),
              ),
            ),
            const SizedBox(height: 16),
            if (_loading) const LinearProgressIndicator(),
            Expanded(
              child: _students.isEmpty
                  ? ListView(
                      physics: const AlwaysScrollableScrollPhysics(
                        parent: BouncingScrollPhysics(),
                      ),
                      padding: const EdgeInsets.all(24),
                      children: [
                        Container(
                          padding: const EdgeInsets.all(24),
                          decoration: BoxDecoration(
                            color: Colors.white,
                            borderRadius: BorderRadius.circular(20),
                          ),
                          child: const Text(
                            'No student records loaded yet. Pull down to refresh once signed in.',
                            textAlign: TextAlign.center,
                            style: TextStyle(
                              fontSize: 13,
                              color: AppColors.textSecondary,
                            ),
                          ),
                        ),
                      ],
                    )
                  : ListView.builder(
                      physics: const AlwaysScrollableScrollPhysics(
                        parent: BouncingScrollPhysics(),
                      ),
                      padding: const EdgeInsets.symmetric(horizontal: 24),
                      itemCount: _students.length,
                      itemBuilder: (context, index) {
                        final s = _students[index];
                        return MotionRise(
                          delay: Duration(milliseconds: (index * 30).clamp(0, 180)),
                          child: _buildStudentTile(s),
                        );
                      },
                    ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildStatCard(String title, String value, Color color) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.02),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        children: [
          Text(
            title,
            style: TextStyle(
              fontSize: 12,
              color: AppColors.darkBlue.withValues(alpha: 0.5),
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            value,
            style: TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.w900,
              color: color,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildStudentTile(Map<String, String> student) {
    final name = student['name'] ?? 'Student';
    final grade = student['grade'] ?? 'Class';
    final id = student['id'] ?? '';
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: InkWell(
        onTap: () => _showStudentDetail(student),
        borderRadius: BorderRadius.circular(20),
        child: Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(20),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: 0.02),
                blurRadius: 10,
                offset: const Offset(0, 4),
              ),
            ],
          ),
          child: Row(
            children: [
              const CircleAvatar(
                backgroundColor: Color(0xFFF8F9FC),
                child: Icon(Icons.person, color: AppColors.darkBlue),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      name,
                      style: const TextStyle(
                        fontWeight: FontWeight.bold,
                        color: AppColors.darkBlue,
                      ),
                    ),
                    Text(
                      id.isNotEmpty ? '$grade • $id' : grade,
                      style: TextStyle(
                        fontSize: 12,
                        color: AppColors.darkBlue.withValues(alpha: 0.5),
                      ),
                    ),
                  ],
                ),
              ),
              const Icon(Icons.arrow_forward_ios_rounded,
                  size: 14, color: Colors.grey),
            ],
          ),
        ),
      ),
    );
  }
}
