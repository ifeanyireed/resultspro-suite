import 'package:flutter/material.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/framer_motion.dart';

import '../../../../core/widgets/modern_page_chrome.dart';
class AttendanceRegisterPage extends StatefulWidget {
  const AttendanceRegisterPage({super.key});

  @override
  State<AttendanceRegisterPage> createState() => _AttendanceRegisterPageState();
}

class _AttendanceRegisterPageState extends State<AttendanceRegisterPage> {
  bool _loading = false;
  bool _submitting = false;
  String _eventType = 'ARRIVAL';

  List<Map<String, dynamic>> _students = <Map<String, dynamic>>[];

  @override
  void initState() {
    super.initState();
    if (SessionContext.instance.isAuthenticated) {
      _loadRoster();
    }
  }

  Future<void> _loadRoster() async {
    setState(() => _loading = true);
    try {
      final resp = await SuiteServices.instance.campus.getStudents();
      final raw = resp['students'] ?? resp['data'];
      if (raw is List && mounted) {
        setState(() {
          _students = raw.map((e) {
            final m = Map<String, dynamic>.from(e as Map);
            return {
              'name': (m['full_name'] ?? m['student_name'] ?? m['name'] ?? 'Student').toString(),
              'id': (m['student_id'] ?? m['id'] ?? '').toString(),
              'isPresent': true,
              'avatar': 'assets/images/photo10.jpeg',
            };
          }).toList();
        });
      }
    } catch (_) {}
    if (mounted) setState(() => _loading = false);
  }

  Future<void> _submitRollcall() async {
    if (_students.isEmpty) return;
    setState(() => _submitting = true);
    try {
      await SuiteServices.instance.campus.submitRollcall({
        'event_type': _eventType,
        'records': _students
            .map((s) => {
                  'student_id': s['id'],
                  'student_name': s['name'],
                  'status': _eventType == 'DISMISSAL'
                      ? (s['isPresent'] == true ? 'DISMISSED' : 'PRESENT')
                      : (s['isPresent'] == true ? 'PRESENT' : 'ABSENT'),
                })
            .toList(),
      });
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            _eventType == 'DISMISSAL'
                ? 'Dismissal rollcall synced & parent alerts dispatched.'
                : 'Arrival rollcall synced & parent alerts dispatched.',
          ),
        ),
      );
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Rollcall queued offline: $e')),
      );
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final presentCount = _students.where((s) => s['isPresent'] == true).length;

    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: ModernSubpageAppBar(
        title: 'Attendance Register',
        actions: [
          IconButton(
            tooltip: 'Submit Rollcall',
            icon: const Icon(Icons.cloud_upload_outlined,
                color: AppColors.skyBlue),
            onPressed: _submitting ? null : _submitRollcall,
          ),
        ],
      ),
      body: Column(
        children: [
          if (_loading) const LinearProgressIndicator(),
          Padding(
            padding: const EdgeInsets.fromLTRB(24, 16, 24, 10),
            child: Column(
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('Class Rollcall',
                            style: TextStyle(
                                fontSize: 20,
                                fontWeight: FontWeight.w900,
                                color: AppColors.darkBlue)),
                        Text('Today',
                            style: TextStyle(
                                fontSize: 14,
                                color: AppColors.skyBlue,
                                fontWeight: FontWeight.bold)),
                      ],
                    ),
                    Container(
                      padding:
                          const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                      decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(20),
                          border: Border.all(
                              color: AppColors.skyBlue.withValues(alpha: 0.3))),
                      child: Text(
                          _eventType == 'DISMISSAL'
                              ? '$presentCount/${_students.length} Dismissed'
                              : '$presentCount/${_students.length} Present',
                          style: const TextStyle(
                              color: AppColors.skyBlue,
                              fontWeight: FontWeight.bold,
                              fontSize: 12)),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: ChoiceChip(
                        label: const Center(child: Text('Morning Arrival')),
                        selected: _eventType == 'ARRIVAL',
                        onSelected: (_) =>
                            setState(() => _eventType = 'ARRIVAL'),
                        selectedColor:
                            AppColors.skyBlue.withValues(alpha: 0.14),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: ChoiceChip(
                        label: const Center(child: Text('Afternoon Dismissal')),
                        selected: _eventType == 'DISMISSAL',
                        onSelected: (_) =>
                            setState(() => _eventType = 'DISMISSAL'),
                        selectedColor:
                            AppColors.skyBlue.withValues(alpha: 0.14),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          Expanded(
            child: !_loading && _students.isEmpty
                ? Center(
                    child: Padding(
                      padding: const EdgeInsets.all(24),
                      child: Text(
                        'No students found in your class roster yet.',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontSize: 13.5,
                          color: AppColors.darkBlue.withValues(alpha: 0.55),
                        ),
                      ),
                    ),
                  )
                : ListView.builder(
              physics: const BouncingScrollPhysics(),
              padding: const EdgeInsets.symmetric(horizontal: 24),
              itemCount: _students.length,
              itemBuilder: (context, index) {
                final student = _students[index];
                return Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: MotionRise(
                    delay: Duration(milliseconds: index * 40),
                    child: Container(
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
                          CircleAvatar(
                              radius: 20,
                              backgroundImage:
                                  AssetImage(student['avatar'] as String)),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(student['name'] as String,
                                    style: const TextStyle(
                                        fontWeight: FontWeight.bold,
                                        color: AppColors.darkBlue)),
                                Text(student['id'] as String,
                                    style: TextStyle(
                                        fontSize: 11,
                                        color: AppColors.darkBlue
                                            .withOpacity(0.5))),
                              ],
                            ),
                          ),
                          Switch(
                            value: student['isPresent'] == true,
                            onChanged: (val) =>
                                setState(() => student['isPresent'] = val),
                            activeColor: AppColors.skyBlue,
                          ),
                        ],
                      ),
                    ),
                  ),
                );
              },
            ),
          ),
        ],
      ),
      bottomNavigationBar: Container(
        padding: const EdgeInsets.all(24),
        decoration: const BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.vertical(top: Radius.circular(32))),
        child: ElevatedButton(
          onPressed: _submitting ? null : _submitRollcall,
          style: ElevatedButton.styleFrom(
            backgroundColor: AppColors.skyBlue,
            foregroundColor: Colors.white,
            minimumSize: const Size(double.infinity, 56),
            shape:
                RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
          ),
          child: _submitting
              ? const SizedBox(
                  width: 20,
                  height: 20,
                  child: CircularProgressIndicator(
                      strokeWidth: 2, color: Colors.white),
                )
              : const Text('Save Attendance',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
        ),
      ),
    );
  }
}
