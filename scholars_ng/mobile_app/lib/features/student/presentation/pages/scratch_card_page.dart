import 'package:flutter/material.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/theme/app_colors.dart';

/// SCR-302: Scratch Card PIN Checker (`service_resultspro`).
class ScratchCardPage extends StatefulWidget {
  final bool embedded;
  const ScratchCardPage({super.key, this.embedded = false});

  @override
  State<ScratchCardPage> createState() => _ScratchCardPageState();
}

class _ScratchCardPageState extends State<ScratchCardPage> {
  final _pinController = TextEditingController();
  final _studentCodeController = TextEditingController();
  String _selectedTerm = 'term-1';
  bool _verifying = false;
  String? _statusMessage;
  Map<String, dynamic>? _unlockedSummary;

  @override
  void dispose() {
    _pinController.dispose();
    _studentCodeController.dispose();
    super.dispose();
  }

  Future<void> _verifyPin() async {
    final pin = _pinController.text.trim();
    final studentCode = _studentCodeController.text.trim();
    if (pin.isEmpty || studentCode.isEmpty) {
      setState(() {
        _statusMessage =
            'Please enter both Student Reg Number and Scratch Card PIN.';
        _unlockedSummary = null;
      });
      return;
    }

    setState(() {
      _verifying = true;
      _statusMessage = null;
      _unlockedSummary = null;
    });

    try {
      final resp = await SuiteServices.instance.results.verifyScratchCard(
        pin: pin,
        studentCode: studentCode,
        termId: _selectedTerm,
      );
      if (!mounted) return;
      setState(() {
        _statusMessage =
            'PIN verified! Official report card unlocked for $_selectedTerm.';
        _unlockedSummary = resp;
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _statusMessage = e.message);
    } catch (e) {
      if (!mounted) return;
      setState(() => _statusMessage = 'Verification failed: $e');
    } finally {
      if (mounted) setState(() => _verifying = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: widget.embedded ? null : AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        iconTheme: const IconThemeData(color: AppColors.darkBlue),
        title: const Text(
          'Scratch Card Result Check',
          style:
              TextStyle(color: AppColors.darkBlue, fontWeight: FontWeight.w900),
        ),
      ),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          DropdownButtonFormField<String>(
            value: _selectedTerm,
            decoration: const InputDecoration(
              labelText: 'Academic Term',
              filled: true,
              fillColor: Colors.white,
            ),
            items: const [
              DropdownMenuItem(value: 'term-1', child: Text('First Term')),
              DropdownMenuItem(value: 'term-2', child: Text('Second Term')),
              DropdownMenuItem(value: 'term-3', child: Text('Third Term')),
            ],
            onChanged: (v) {
              if (v != null) setState(() => _selectedTerm = v);
            },
          ),
          const SizedBox(height: 14),
          TextField(
            controller: _studentCodeController,
            decoration: const InputDecoration(
              labelText: 'Student Admission / Reg Number',
              filled: true,
              fillColor: Colors.white,
            ),
          ),
          const SizedBox(height: 14),
          TextField(
            controller: _pinController,
            decoration: const InputDecoration(
              labelText: '12-Digit Scratch Card PIN',
              filled: true,
              fillColor: Colors.white,
            ),
          ),
          const SizedBox(height: 20),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.skyBlue,
              foregroundColor: Colors.white,
              padding: const EdgeInsets.symmetric(vertical: 16),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(16),
              ),
            ),
            onPressed: _verifying ? null : _verifyPin,
            child: _verifying
                ? const SizedBox(
                    width: 20,
                    height: 20,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      color: Colors.white,
                    ),
                  )
                : const Text('Verify PIN & Unlock Report',
                    style: TextStyle(fontWeight: FontWeight.w800)),
          ),
          if (_statusMessage != null) ...[
            const SizedBox(height: 16),
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(16),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    _statusMessage!,
                    style: const TextStyle(
                      fontWeight: FontWeight.w700,
                      color: AppColors.darkBlue,
                    ),
                  ),
                  if (_unlockedSummary != null) ...[
                    const SizedBox(height: 8),
                    Text(
                      'Student: ${_unlockedSummary!['student_name'] ?? _studentCodeController.text.trim()} • Grade: ${_unlockedSummary!['average_grade'] ?? _unlockedSummary!['grade'] ?? 'Verified'}',
                      style: TextStyle(
                        fontSize: 13,
                        color: AppColors.darkBlue.withOpacity(0.75),
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}
