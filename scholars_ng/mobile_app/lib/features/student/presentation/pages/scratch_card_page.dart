import 'package:flutter/material.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/modern_page_chrome.dart';
import 'my_results_page.dart';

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
  String? _selectedInstanceId;
  List<Map<String, String>> _termOptions = const [
    {'term_id': 'term-1', 'label': 'First Term', 'instance_id': ''},
    {'term_id': 'term-2', 'label': 'Second Term', 'instance_id': ''},
    {'term_id': 'term-3', 'label': 'Third Term', 'instance_id': ''},
  ];
  bool _verifying = false;
  String? _statusMessage;
  Map<String, dynamic>? _unlockedSummary;

  @override
  void initState() {
    super.initState();
    if (SessionContext.instance.isAuthenticated) {
      _loadTermInstances();
    }
  }

  Future<void> _loadTermInstances() async {
    try {
      final resp = await SuiteServices.instance.results.getResultInstances();
      final raw = resp['instances'] ?? resp['data'];
      if (raw is List && raw.isNotEmpty && mounted) {
        final opts = <Map<String, String>>[];
        for (final item in raw) {
          if (item is! Map) continue;
          final id = (item['id'] ?? item['instance_id'] ?? '').toString();
          final termId = (item['term_id'] ?? id).toString();
          final termName = (item['term_name'] ?? 'Term').toString();
          final sessionName = (item['session_name'] ?? '').toString();
          opts.add({
            'term_id': termId,
            'instance_id': id,
            'label': sessionName.isNotEmpty
                ? '$termName ($sessionName)'
                : termName,
          });
        }
        if (opts.isNotEmpty) {
          setState(() {
            _termOptions = opts;
            _selectedTerm = opts.first['term_id'] ?? 'term-1';
            _selectedInstanceId = opts.first['instance_id'];
          });
        }
      }
    } catch (_) {}
  }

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
        instanceId: _selectedInstanceId,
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
      appBar: widget.embedded ? null : ModernSubpageAppBar(
        title: 'Scratch Card Result Check',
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
            items: _termOptions
                .map(
                  (t) => DropdownMenuItem<String>(
                    value: t['term_id'],
                    child: Text(t['label'] ?? 'Term'),
                  ),
                )
                .toList(),
            onChanged: (v) {
              if (v != null) {
                final match = _termOptions.firstWhere(
                  (t) => t['term_id'] == v,
                  orElse: () => const {},
                );
                setState(() {
                  _selectedTerm = v;
                  _selectedInstanceId = match['instance_id'];
                });
              }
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
                      'Student: ${(_unlockedSummary!['data'] is Map ? (_unlockedSummary!['data']['student']?['name']) : null) ?? _unlockedSummary!['student_name'] ?? _studentCodeController.text.trim()} • Average: ${(_unlockedSummary!['data'] is Map ? (_unlockedSummary!['data']['results']?['overallAverage']) : null) ?? _unlockedSummary!['average_score'] ?? 'Verified'}%',
                      style: TextStyle(
                        fontSize: 13,
                        color: AppColors.darkBlue.withValues(alpha: 0.75),
                      ),
                    ),
                    const SizedBox(height: 12),
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton.icon(
                        onPressed: () {
                          final dataStudent = _unlockedSummary!['data'] is Map &&
                                  _unlockedSummary!['data']['student'] is Map
                              ? _unlockedSummary!['data']['student'] as Map
                              : const {};
                          Navigator.push(
                            context,
                            MaterialPageRoute(
                              builder: (_) => MyResultsPage(
                                studentId: (dataStudent['id'] ??
                                        _studentCodeController.text.trim())
                                    .toString(),
                                studentName: (dataStudent['name'] ??
                                        _studentCodeController.text.trim())
                                    .toString(),
                                initialResultData: _unlockedSummary,
                              ),
                            ),
                          );
                        },
                        icon: const Icon(Icons.picture_as_pdf_outlined, size: 18),
                        label: const Text('Open Official Report Card & PDF'),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: const Color(0xFF146EF5),
                          foregroundColor: Colors.white,
                          shape: const StadiumBorder(),
                        ),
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
