import 'package:flutter/material.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/scroll_reveal.dart';

class ClassManagementPage extends StatefulWidget {
  final bool embedded;
  const ClassManagementPage({super.key, this.embedded = false});

  @override
  State<ClassManagementPage> createState() => _ClassManagementPageState();
}

class _ClassManagementPageState extends State<ClassManagementPage> {
  bool _loading = false;
  List<Map<String, dynamic>> _classes = [
    {
      'name': 'Grade 8A',
      'subtitle': 'Mathematics • 32 Students',
      'color': Colors.blue,
    },
    {
      'name': 'Grade 9B',
      'subtitle': 'Further Math • 28 Students',
      'color': Colors.purple,
    },
    {
      'name': 'Grade 7C',
      'subtitle': 'General Science • 35 Students',
      'color': Colors.green,
    },
  ];

  @override
  void initState() {
    super.initState();
    if (SessionContext.instance.isAuthenticated) {
      _loadClasses();
    }
  }

  Future<void> _loadClasses() async {
    setState(() => _loading = true);
    try {
      final resp = await SuiteServices.instance.campus.getClasses();
      final raw = resp['classes'] ?? resp['data'];
      if (raw is List && raw.isNotEmpty && mounted) {
        final colors = [Colors.blue, Colors.purple, Colors.green, Colors.orange];
        setState(() {
          _classes = raw.asMap().entries.map((entry) {
            final m = Map<String, dynamic>.from(entry.value as Map);
            final count = m['student_count'] ?? m['students_count'] ?? 0;
            final subject = (m['subject'] ?? m['arm_name'] ?? 'General').toString();
            return {
              'name': (m['name'] ?? m['class_name'] ?? 'Class').toString(),
              'subtitle': '$subject • $count Students',
              'color': colors[entry.key % colors.length],
            };
          }).toList();
        });
      }
    } catch (_) {}
    if (mounted) setState(() => _loading = false);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: widget.embedded ? null : AppBar(
        backgroundColor: Colors.transparent,
        elevation: 0,
        centerTitle: true,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_ios_new_rounded,
              color: AppColors.darkBlue, size: 20),
          onPressed: () => Navigator.pop(context),
        ),
        title: const Text('Class Management',
            style: TextStyle(
                color: AppColors.darkBlue,
                fontSize: 18,
                fontWeight: FontWeight.w900)),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh, color: AppColors.darkBlue),
            onPressed: _loading ? null : _loadClasses,
          ),
        ],
      ),
      body: Column(
        children: [
          if (_loading) const LinearProgressIndicator(),
          Expanded(
            child: ListView(
              physics: const BouncingScrollPhysics(),
              padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
              children: [
                ..._classes.map((c) => Padding(
                      padding: const EdgeInsets.only(bottom: 16),
                      child: _buildClassCard(
                        c['name'] as String,
                        c['subtitle'] as String,
                        Icons.group_outlined,
                        c['color'] as Color,
                      ),
                    )),
                const SizedBox(height: 16),
                const Text('Subject Overview',
                    style: TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.w900,
                        color: AppColors.darkBlue)),
                const SizedBox(height: 16),
                _buildSubjectTile('Mathematics', 'Grade 8, 9, 10',
                    Icons.calculate_outlined),
                const SizedBox(height: 12),
                _buildSubjectTile(
                    'Further Mathematics', 'Grade 11, 12', Icons.functions),
              ],
            ),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _loading ? null : _loadClasses,
        backgroundColor: AppColors.skyBlue,
        icon: const Icon(Icons.sync, color: Colors.white),
        label: const Text('Sync Classes',
            style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
      ),
    );
  }

  Widget _buildClassCard(
      String className, String subtitle, IconData icon, Color color) {
    return ScrollReveal(
      child: Container(
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(24),
          boxShadow: [
            BoxShadow(
                color: Colors.black.withOpacity(0.02),
                blurRadius: 15,
                offset: const Offset(0, 5))
          ],
        ),
        child: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                  color: color.withOpacity(0.1), shape: BoxShape.circle),
              child: Icon(icon, color: color, size: 24),
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(className,
                      style: const TextStyle(
                          fontSize: 17,
                          fontWeight: FontWeight.bold,
                          color: AppColors.darkBlue)),
                  const SizedBox(height: 4),
                  Text(subtitle,
                      style: TextStyle(
                          fontSize: 13,
                          color: AppColors.darkBlue.withOpacity(0.5))),
                ],
              ),
            ),
            const Icon(Icons.arrow_forward_ios_rounded,
                color: AppColors.darkBlue, size: 14),
          ],
        ),
      ),
    );
  }

  Widget _buildSubjectTile(String title, String grades, IconData icon) {
    return Container(
      padding: const EdgeInsets.all(16),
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
          Icon(icon, color: AppColors.skyBlue, size: 24),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title,
                    style: const TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.bold,
                        color: AppColors.darkBlue)),
                Text(grades,
                    style: TextStyle(
                        fontSize: 12,
                        color: AppColors.darkBlue.withOpacity(0.5))),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
