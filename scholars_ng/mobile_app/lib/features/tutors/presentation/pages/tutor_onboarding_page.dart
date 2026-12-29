import 'package:flutter/material.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/theme/app_colors.dart';

import '../../../../core/widgets/modern_page_chrome.dart';
/// SCR-405: Tutor Onboarding & Verification (`POST /api/v1/tutor/onboarding`).
class TutorOnboardingPage extends StatefulWidget {
  const TutorOnboardingPage({super.key});

  @override
  State<TutorOnboardingPage> createState() => _TutorOnboardingPageState();
}

class _TutorOnboardingPageState extends State<TutorOnboardingPage> {
  final _headlineController =
      TextEditingController(text: 'Independent STEM & Exam Prep Tutor');
  final _subjectsController =
      TextEditingController(text: 'Mathematics, Physics');
  final _rateController = TextEditingController(text: '5000');
  final _bioController = TextEditingController();
  String _tutorType = 'INDEPENDENT_TUTOR';
  bool _submitting = false;

  Future<void> _submitOnboarding() async {
    setState(() => _submitting = true);
    try {
      final subjects = _subjectsController.text
          .split(',')
          .map((s) => s.trim())
          .where((s) => s.isNotEmpty)
          .toList();
      await SuiteServices.instance.tutors.submitOnboarding({
        'headline': _headlineController.text.trim().isNotEmpty
            ? _headlineController.text.trim()
            : 'Verified ResultsPro Tutor',
        'subjects': subjects.isNotEmpty ? subjects : ['General Studies'],
        'tutor_type': _tutorType,
        'hourly_rate': double.tryParse(_rateController.text.trim()) ?? 5000,
        'bio': _bioController.text.trim().isNotEmpty
            ? _bioController.text.trim()
            : 'Experienced tutor available for 1-on-1 live sessions.',
      });
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Tutor profile submitted for verification.')),
      );
      Navigator.pop(context);
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Submission failed: $e')));
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  void dispose() {
    _headlineController.dispose();
    _subjectsController.dispose();
    _rateController.dispose();
    _bioController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: ModernSubpageAppBar(
        title: 'Tutor Onboarding',
      ),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          DropdownButtonFormField<String>(
            value: _tutorType,
            decoration: const InputDecoration(
              labelText: 'Profile Mode',
              filled: true,
              fillColor: Colors.white,
            ),
            items: const [
              DropdownMenuItem(
                value: 'INDEPENDENT_TUTOR',
                child: Text('Independent Tutor'),
              ),
              DropdownMenuItem(
                value: 'SCHOOL_STAFF',
                child: Text('School Staff Tutor'),
              ),
              DropdownMenuItem(
                value: 'BOTH',
                child: Text('Both (School Staff + Marketplace)'),
              ),
            ],
            onChanged: (v) => setState(() => _tutorType = v!),
          ),
          const SizedBox(height: 16),
          TextField(
            controller: _headlineController,
            decoration: const InputDecoration(
              labelText: 'Headline',
              filled: true,
              fillColor: Colors.white,
            ),
          ),
          const SizedBox(height: 16),
          TextField(
            controller: _subjectsController,
            decoration: const InputDecoration(
              labelText: 'Subjects (comma-separated)',
              filled: true,
              fillColor: Colors.white,
            ),
          ),
          const SizedBox(height: 16),
          TextField(
            controller: _rateController,
            keyboardType: TextInputType.number,
            decoration: const InputDecoration(
              labelText: 'Hourly Rate (NGN)',
              filled: true,
              fillColor: Colors.white,
            ),
          ),
          const SizedBox(height: 16),
          TextField(
            controller: _bioController,
            maxLines: 4,
            decoration: const InputDecoration(
              labelText: 'Teaching Bio & Qualifications',
              filled: true,
              fillColor: Colors.white,
            ),
          ),
          const SizedBox(height: 24),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.skyBlue,
              foregroundColor: Colors.white,
              padding: const EdgeInsets.symmetric(vertical: 16),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(16),
              ),
            ),
            onPressed: _submitting ? null : _submitOnboarding,
            child: _submitting
                ? const SizedBox(
                    width: 20,
                    height: 20,
                    child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                  )
                : const Text(
                    'Submit Verification',
                    style: TextStyle(fontWeight: FontWeight.w800),
                  ),
          ),
        ],
      ),
    );
  }
}
