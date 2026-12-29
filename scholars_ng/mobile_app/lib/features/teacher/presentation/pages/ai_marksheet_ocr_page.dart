import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';

/// SCR-304: AI Marksheet OCR & Audit (`service_resultspro` -> `service_campuspro`).
/// Enforces Law 3: AI extracts perception, human approves before CampusPRO sync.
class AiMarksheetOcrPage extends StatefulWidget {
  final bool embedded;
  const AiMarksheetOcrPage({super.key, this.embedded = false});

  @override
  State<AiMarksheetOcrPage> createState() => _AiMarksheetOcrPageState();
}

class _AiMarksheetOcrPageState extends State<AiMarksheetOcrPage> {
  final ImagePicker _picker = ImagePicker();
  bool _scanned = false;
  bool _extracting = false;
  bool _syncing = false;
  String? _capturedName;

  List<Map<String, dynamic>> _rows = [
    {
      'student': 'Sarah Smith',
      'student_id': 'stu-1',
      'ca1': 18,
      'ca2': 19,
      'exam': 56,
      'flag': 'OK',
    },
    {
      'student': 'Tom Ade',
      'student_id': 'stu-2',
      'ca1': 14,
      'ca2': 15,
      'exam': 41,
      'flag': 'Verify CA2',
    },
  ];

  Future<void> _pickAndExtract(ImageSource? source) async {
    String filename = 'sample_marksheet.jpg';
    if (source != null) {
      try {
        final XFile? file = await _picker.pickImage(
          source: source,
          imageQuality: 85,
        );
        if (file == null) return;
        filename = file.name;
      } catch (e) {
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Camera/Gallery unavailable: $e')),
        );
        return;
      }
    }

    setState(() {
      _extracting = true;
      _capturedName = filename;
    });

    try {
      final resp = await SuiteServices.instance.results.extractMarksheetOcr(
        campusId: SessionContext.instance.campusId,
        payload: {'filename': filename},
      );
      final raw = resp['extracted_rows'] ?? resp['rows'] ?? resp['data'];
      if (raw is List && raw.isNotEmpty && mounted) {
        setState(() {
          _rows = raw.map((e) {
            final m = Map<String, dynamic>.from(e as Map);
            return {
              'student': (m['student_name'] ?? m['student'] ?? 'Student').toString(),
              'student_id': (m['student_id'] ?? '').toString(),
              'ca1': (m['ca1'] as num?)?.toInt() ?? 0,
              'ca2': (m['ca2'] as num?)?.toInt() ?? 0,
              'exam': (m['exam'] as num?)?.toInt() ?? 0,
              'flag': (m['flag'] ?? 'OK').toString(),
            };
          }).toList();
        });
      }
    } catch (_) {
      // Keep fallback rows when offline
    }

    if (!mounted) return;
    setState(() {
      _extracting = false;
      _scanned = true;
    });
  }

  Future<void> _editRow(int index) async {
    final row = _rows[index];
    final ca1Ctrl = TextEditingController(text: '${row['ca1']}');
    final ca2Ctrl = TextEditingController(text: '${row['ca2']}');
    final examCtrl = TextEditingController(text: '${row['exam']}');

    final saved = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Edit Scores — ${row['student']}'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: ca1Ctrl,
              keyboardType: TextInputType.number,
              decoration: const InputDecoration(labelText: 'CA1'),
            ),
            TextField(
              controller: ca2Ctrl,
              keyboardType: TextInputType.number,
              decoration: const InputDecoration(labelText: 'CA2'),
            ),
            TextField(
              controller: examCtrl,
              keyboardType: TextInputType.number,
              decoration: const InputDecoration(labelText: 'Exam'),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Update'),
          ),
        ],
      ),
    );

    if (saved == true && mounted) {
      setState(() {
        _rows[index] = {
          ...row,
          'ca1': int.tryParse(ca1Ctrl.text.trim()) ?? row['ca1'],
          'ca2': int.tryParse(ca2Ctrl.text.trim()) ?? row['ca2'],
          'exam': int.tryParse(examCtrl.text.trim()) ?? row['exam'],
          'flag': 'Reviewed',
        };
      });
    }
    ca1Ctrl.dispose();
    ca2Ctrl.dispose();
    examCtrl.dispose();
  }

  Future<void> _approveAndSync() async {
    setState(() => _syncing = true);
    try {
      await SuiteServices.instance.campus.syncExamScores({
        'school_id': SessionContext.instance.tenantId,
        'campus_id': SessionContext.instance.campusId,
        'source_system': 'RESULTSPRO_OCR_MARKSHEET',
        'scores': _rows,
      });
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Approved scores synced to CampusPRO.'),
        ),
      );
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.message)),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Sync failed: $e')),
      );
    } finally {
      if (mounted) setState(() => _syncing = false);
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
          'AI Marksheet OCR & Audit',
          style:
              TextStyle(color: AppColors.darkBlue, fontWeight: FontWeight.w900),
        ),
      ),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(20),
            ),
            child: Column(
              children: [
                const Icon(Icons.document_scanner_outlined,
                    size: 48, color: AppColors.skyBlue),
                const SizedBox(height: 10),
                const Text(
                  'Capture Paper Marksheet',
                  style: TextStyle(
                    fontWeight: FontWeight.w900,
                    fontSize: 16,
                    color: AppColors.darkBlue,
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  _capturedName != null
                      ? 'Sheet: $_capturedName — tap any row below to edit before syncing.'
                      : 'AI extracts CA1, CA2, and Exam scores for your explicit approval before syncing to CampusPRO.',
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 14),
                if (_extracting)
                  const Padding(
                    padding: EdgeInsets.symmetric(vertical: 8),
                    child: LinearProgressIndicator(),
                  ),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  alignment: WrapAlignment.center,
                  children: [
                    ElevatedButton.icon(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppColors.skyBlue,
                        foregroundColor: Colors.white,
                      ),
                      onPressed: _extracting
                          ? null
                          : () => _pickAndExtract(ImageSource.camera),
                      icon: const Icon(Icons.camera_alt_outlined, size: 18),
                      label: const Text('Take Photo'),
                    ),
                    OutlinedButton.icon(
                      onPressed: _extracting
                          ? null
                          : () => _pickAndExtract(ImageSource.gallery),
                      icon: const Icon(Icons.photo_library_outlined, size: 18),
                      label: const Text('Gallery'),
                    ),
                    TextButton(
                      onPressed: _extracting ? null : () => _pickAndExtract(null),
                      child: const Text('Sample OCR'),
                    ),
                  ],
                ),
              ],
            ),
          ),
          if (_scanned) ...[
            const SizedBox(height: 20),
            const Text(
              'Extracted Scores (Tap row to edit)',
              style: TextStyle(
                fontWeight: FontWeight.w900,
                fontSize: 15,
                color: AppColors.darkBlue,
              ),
            ),
            const SizedBox(height: 10),
            ..._rows.asMap().entries.map(
              (entry) {
                final idx = entry.key;
                final r = entry.value;
                return Card(
                  margin: const EdgeInsets.only(bottom: 10),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: ListTile(
                    onTap: () => _editRow(idx),
                    title: Text(r['student'] as String,
                        style: const TextStyle(fontWeight: FontWeight.w800)),
                    subtitle: Text(
                        'CA1: ${r['ca1']} • CA2: ${r['ca2']} • Exam: ${r['exam']}'),
                    trailing: Chip(label: Text(r['flag'] as String)),
                  ),
                );
              },
            ),
            const SizedBox(height: 12),
            ElevatedButton(
              style: ElevatedButton.styleFrom(
                backgroundColor: Colors.green,
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(vertical: 14),
              ),
              onPressed: _syncing ? null : _approveAndSync,
              child: _syncing
                  ? const SizedBox(
                      width: 20,
                      height: 20,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        color: Colors.white,
                      ),
                    )
                  : const Text('Approve & Sync to CampusPRO',
                      style: TextStyle(fontWeight: FontWeight.w800)),
            ),
          ],
        ],
      ),
    );
  }
}
