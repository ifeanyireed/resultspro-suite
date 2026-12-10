import 'package:flutter/material.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';

/// SCR-304: AI Marksheet OCR & Audit (`service_resultspro` -> `service_campuspro`).
/// Enforces Law 3: AI extracts perception, human approves before CampusPRO sync.
class AiMarksheetOcrPage extends StatefulWidget {
  const AiMarksheetOcrPage({super.key});

  @override
  State<AiMarksheetOcrPage> createState() => _AiMarksheetOcrPageState();
}

class _AiMarksheetOcrPageState extends State<AiMarksheetOcrPage> {
  bool _scanned = false;
  bool _syncing = false;

  final List<Map<String, dynamic>> _rows = const [
    {'student': 'Sarah Smith', 'student_id': 'stu-1', 'ca1': 18, 'ca2': 19, 'exam': 56, 'flag': 'OK'},
    {'student': 'Tom Ade', 'student_id': 'stu-2', 'ca1': 14, 'ca2': 15, 'exam': 41, 'flag': 'Verify CA2'},
  ];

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
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        iconTheme: const IconThemeData(color: AppColors.darkBlue),
        title: const Text(
          'AI Marksheet OCR & Audit',
          style: TextStyle(color: AppColors.darkBlue, fontWeight: FontWeight.w900),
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
                const Text(
                  'AI extracts CA1, CA2, and Exam scores for your explicit approval before syncing to CampusPRO.',
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 14),
                ElevatedButton.icon(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.skyBlue,
                    foregroundColor: Colors.white,
                  ),
                  onPressed: () => setState(() => _scanned = true),
                  icon: const Icon(Icons.camera_alt_outlined),
                  label: const Text('Scan Sample Marksheet'),
                ),
              ],
            ),
          ),
          if (_scanned) ...[
            const SizedBox(height: 20),
            const Text(
              'Extracted Scores (Review Required)',
              style: TextStyle(
                fontWeight: FontWeight.w900,
                fontSize: 15,
                color: AppColors.darkBlue,
              ),
            ),
            const SizedBox(height: 10),
            ..._rows.map(
              (r) => Card(
                margin: const EdgeInsets.only(bottom: 10),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(14),
                ),
                child: ListTile(
                  title: Text(r['student'] as String,
                      style: const TextStyle(fontWeight: FontWeight.w800)),
                  subtitle: Text(
                      'CA1: ${r['ca1']} • CA2: ${r['ca2']} • Exam: ${r['exam']}'),
                  trailing: Chip(label: Text(r['flag'] as String)),
                ),
              ),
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
