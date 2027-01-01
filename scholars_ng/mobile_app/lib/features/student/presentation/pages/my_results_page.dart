import 'dart:io';
import 'package:flutter/material.dart';
import 'package:path_provider/path_provider.dart';
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;
import 'package:url_launcher/url_launcher.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/framer_motion.dart';
import '../../../../core/widgets/modern_page_chrome.dart';

class MyResultsPage extends StatefulWidget {
  final bool embedded;
  final String? studentId;
  final String? studentName;
  final Map<String, dynamic>? initialResultData;

  const MyResultsPage({
    super.key,
    this.embedded = false,
    this.studentId,
    this.studentName,
    this.initialResultData,
  });

  @override
  State<MyResultsPage> createState() => _MyResultsPageState();
}

class _MyResultsPageState extends State<MyResultsPage> {
  bool _loading = false;
  bool _exporting = false;

  String _schoolName = 'ScholarsNG Partner School';
  String _schoolMotto = 'Excellence & Integrity';
  String _termLabel = 'Academic Performance';
  String _sessionLabel = '';
  String _classLabel = '';
  String _rank = '--';
  String _rankTotal = 'Current Term';
  String _average = '--';
  String _gpa = '--';
  String _attendance = '--';
  String _teacherComment = '';
  String _principalComment = '';

  List<Map<String, dynamic>> _instances = const [];
  String _selectedInstanceId = '';
  List<Map<String, dynamic>> _historyTerms = const [];
  List<Map<String, dynamic>> _subjects = const [];

  String get _effectiveStudentId {
    final passed = widget.studentId?.trim() ?? '';
    return passed.isNotEmpty ? passed : SessionContext.instance.userId;
  }

  String get _effectiveStudentName {
    final passed = widget.studentName?.trim() ?? '';
    if (passed.isNotEmpty) return passed;
    return SessionContext.instance.fullName.isNotEmpty
        ? SessionContext.instance.fullName
        : 'Student';
  }

  @override
  void initState() {
    super.initState();
    if (widget.initialResultData != null) {
      _applyResultPayload(widget.initialResultData!);
    }
    if (SessionContext.instance.isAuthenticated &&
        widget.initialResultData == null) {
      _loadInitialData();
    }
  }

  @override
  void didUpdateWidget(covariant MyResultsPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.studentId != widget.studentId &&
        SessionContext.instance.isAuthenticated) {
      _selectedInstanceId = '';
      _loadInitialData();
    }
  }

  Future<void> _loadInitialData() async {
    setState(() => _loading = true);
    try {
      final instFuture = SuiteServices.instance.results
          .getResultInstances()
          .catchError((_) => <String, dynamic>{});
      final sid = _effectiveStudentId;
      final histFuture = sid.isNotEmpty
          ? SuiteServices.instance.results
              .getStudentResultHistory(sid)
              .catchError((_) => <String, dynamic>{})
          : Future.value(<String, dynamic>{});

      final results = await Future.wait([instFuture, histFuture]);
      final instResp = results[0];
      final histResp = results[1];

      final rawInst = instResp['instances'] ?? instResp['data'];
      final parsedInst = rawInst is List
          ? rawInst
              .whereType<Map>()
              .map((e) => Map<String, dynamic>.from(e))
              .toList()
          : <Map<String, dynamic>>[];

      final rawHist = histResp['terms'];
      final parsedHist = rawHist is List
          ? rawHist
              .whereType<Map>()
              .map((e) => Map<String, dynamic>.from(e))
              .toList()
          : <Map<String, dynamic>>[];

      if (!mounted) return;
      setState(() {
        _instances = parsedInst;
        _historyTerms = parsedHist;
        if (_selectedInstanceId.isEmpty && _instances.isNotEmpty) {
          _selectedInstanceId =
              (_instances.first['id'] ?? _instances.first['instance_id'] ?? '')
                  .toString();
        }
      });

      if (_selectedInstanceId.isNotEmpty && sid.isNotEmpty) {
        await _loadResultForInstance(_selectedInstanceId);
      } else if (parsedHist.isNotEmpty) {
        _applyResultPayload({'result': parsedHist.last});
      }
    } catch (_) {
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _loadResultForInstance(String instanceId) async {
    final sid = _effectiveStudentId;
    if (sid.isEmpty || instanceId.isEmpty) return;
    setState(() {
      _loading = true;
      _selectedInstanceId = instanceId;
    });
    try {
      final resp = await SuiteServices.instance.results
          .getStudentResult(instanceId, sid);
      if (!mounted) return;
      _applyResultPayload(resp, instanceId: instanceId);
    } catch (_) {
      // Fallback to matching term in history if direct lookup fails
      final match = _historyTerms.where(
        (t) => (t['instance_id'] ?? '').toString() == instanceId,
      );
      if (match.isNotEmpty && mounted) {
        _applyResultPayload({'result': match.first}, instanceId: instanceId);
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _applyResultPayload(
    Map<String, dynamic> resp, {
    String? instanceId,
  }) {
    final dataMap = resp['data'] is Map
        ? Map<String, dynamic>.from(resp['data'] as Map)
        : <String, dynamic>{};
    final schoolMap = dataMap['school'] is Map
        ? Map<String, dynamic>.from(dataMap['school'] as Map)
        : <String, dynamic>{};
    final studentMap = dataMap['student'] is Map
        ? Map<String, dynamic>.from(dataMap['student'] as Map)
        : <String, dynamic>{};
    final dataResultsMap = dataMap['results'] is Map
        ? Map<String, dynamic>.from(dataMap['results'] as Map)
        : <String, dynamic>{};
    final core = resp['result'] is Map
        ? Map<String, dynamic>.from(resp['result'] as Map)
        : resp;

    final rawSubjects = core['scores'] ??
        core['subjects'] ??
        core['results'] ??
        dataResultsMap['subjects'];

    final parsedSubjects = <Map<String, dynamic>>[];
    if (rawSubjects is List) {
      for (final item in rawSubjects) {
        if (item is! Map) continue;
        final m = Map<String, dynamic>.from(item);
        final ca1 = ((m['cat1'] ?? m['ca1'] ?? 0) as num).toDouble();
        final ca2 = ((m['cat2'] ?? m['ca2'] ?? 0) as num).toDouble();
        final exam = ((m['exam'] ?? 0) as num).toDouble();
        final totalRaw =
            m['total'] ?? m['total_score'] ?? m['score'] ?? (ca1 + ca2 + exam);
        final total = (totalRaw as num).toDouble();
        final scoreInt = total.round().clamp(0, 100);
        final grade = (m['grade'] ??
                (scoreInt >= 75
                    ? 'A'
                    : scoreInt >= 65
                        ? 'B'
                        : scoreInt >= 50
                            ? 'C'
                            : scoreInt >= 40
                                ? 'D'
                                : 'F'))
            .toString();
        final remark = (m['remark'] ??
                (scoreInt >= 75
                    ? 'Excellent'
                    : scoreInt >= 65
                        ? 'Very Good'
                        : scoreInt >= 50
                            ? 'Credit'
                            : scoreInt >= 40
                                ? 'Pass'
                                : 'Needs Help'))
            .toString();
        parsedSubjects.add({
          'subject':
              (m['subject_name'] ?? m['subject'] ?? m['name'] ?? 'Subject')
                  .toString(),
          'ca1': ca1,
          'ca2': ca2,
          'exam': exam,
          'total': total,
          'score': scoreInt,
          'grade': grade,
          'remark': remark,
          'improved': scoreInt >= 70,
        });
      }
    }

    final avgVal = core['average_score'] ?? dataResultsMap['overallAverage'];
    final computedAvg = parsedSubjects.isEmpty
        ? 0.0
        : parsedSubjects.fold<double>(
                0, (s, e) => s + (e['total'] as double)) /
            parsedSubjects.length;
    final finalAvg =
        avgVal is num ? avgVal.toDouble() : computedAvg;

    final pos = core['position'] ?? dataResultsMap['position'];
    final totalClass =
        core['total_in_class'] ?? dataResultsMap['totalStudents'];
    final gpaVal = core['gpa'];
    final attDays = core['attendance_days'] ?? dataResultsMap['daysPresent'];
    final totDays = core['total_days'] ?? dataResultsMap['daysSchoolOpen'];

    Map<String, dynamic>? matchedInst;
    final targetInst = instanceId ?? (core['instance_id'] ?? '').toString();
    if (targetInst.isNotEmpty) {
      for (final inst in _instances) {
        if ((inst['id'] ?? inst['instance_id'] ?? '').toString() ==
            targetInst) {
          matchedInst = inst;
          break;
        }
      }
    }

    final resolvedTerm = (core['term_name'] ??
            dataResultsMap['term'] ??
            matchedInst?['term_name'] ??
            'Academic')
        .toString();
    final resolvedSession = (core['session_name'] ??
            dataResultsMap['session'] ??
            matchedInst?['session_name'] ??
            '')
        .toString();

    setState(() {
      _subjects = parsedSubjects;
      if ((schoolMap['name'] ?? '').toString().isNotEmpty) {
        _schoolName = schoolMap['name'].toString();
      } else if (SessionContext.instance.tenantSlug.isNotEmpty) {
        _schoolName = SessionContext.instance.tenantSlug.toUpperCase();
      }
      if ((schoolMap['motto'] ?? '').toString().isNotEmpty) {
        _schoolMotto = schoolMap['motto'].toString();
      }
      _sessionLabel = resolvedSession;
      _termLabel = resolvedSession.isNotEmpty
          ? '$resolvedTerm ($resolvedSession)'
          : '$resolvedTerm Performance';
      _classLabel = (core['section_name'] ??
              studentMap['className'] ??
              '')
          .toString();
      _average = parsedSubjects.isEmpty && avgVal == null
          ? '--'
          : '${finalAvg.toStringAsFixed(1)}%';
      _gpa = gpaVal is num && gpaVal > 0 ? gpaVal.toStringAsFixed(2) : '--';
      _rank = pos != null && (pos is! num || pos > 0) ? '$pos' : '--';
      _rankTotal = totalClass != null && (totalClass is! num || totalClass > 0)
          ? 'of $totalClass'
          : 'Current Term';
      _attendance = (attDays != null && totDays != null && (totDays as num) > 0)
          ? '$attDays/$totDays days'
          : '--';
      _teacherComment = (core['teacher_comment'] ??
              dataResultsMap['classTeacherComments'] ??
              '')
          .toString();
      _principalComment = (core['principal_comment'] ??
              dataResultsMap['principalComments'] ??
              '')
          .toString();
    });
  }

  Future<void> _exportPdfReportCard() async {
    if (_exporting) return;
    setState(() => _exporting = true);
    try {
      final doc = pw.Document();
      final studentName = _effectiveStudentName;

      doc.addPage(
        pw.Page(
          pageFormat: PdfPageFormat.a4,
          margin: const pw.EdgeInsets.all(28),
          build: (pw.Context ctx) => pw.Column(
            crossAxisAlignment: pw.CrossAxisAlignment.start,
            children: [
              pw.Container(
                width: double.infinity,
                padding: const pw.EdgeInsets.all(14),
                decoration: pw.BoxDecoration(
                  color: PdfColor.fromHex('#0A154A'),
                  borderRadius: pw.BorderRadius.circular(6),
                ),
                child: pw.Column(
                  crossAxisAlignment: pw.CrossAxisAlignment.start,
                  children: [
                    pw.Text(
                      _schoolName,
                      style: pw.TextStyle(
                        fontSize: 18,
                        fontWeight: pw.FontWeight.bold,
                        color: PdfColors.white,
                      ),
                    ),
                    pw.SizedBox(height: 2),
                    pw.Text(
                      '$_schoolMotto  •  Official Terminal Report Card',
                      style: const pw.TextStyle(
                        fontSize: 10,
                        color: PdfColors.grey200,
                      ),
                    ),
                  ],
                ),
              ),
              pw.SizedBox(height: 14),
              pw.Row(
                mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
                children: [
                  pw.Column(
                    crossAxisAlignment: pw.CrossAxisAlignment.start,
                    children: [
                      pw.Text('Student: $studentName',
                          style: pw.TextStyle(fontWeight: pw.FontWeight.bold)),
                      if (_classLabel.isNotEmpty)
                        pw.Text('Class: $_classLabel'),
                      pw.Text('Term: $_termLabel'),
                    ],
                  ),
                  pw.Column(
                    crossAxisAlignment: pw.CrossAxisAlignment.end,
                    children: [
                      pw.Text('Average: $_average',
                          style: pw.TextStyle(fontWeight: pw.FontWeight.bold)),
                      pw.Text('Position: $_rank ($_rankTotal)'),
                      if (_attendance != '--')
                        pw.Text('Attendance: $_attendance'),
                    ],
                  ),
                ],
              ),
              pw.SizedBox(height: 16),
              if (_subjects.isEmpty)
                pw.Text('No published subject scores for this term yet.')
              else
                pw.TableHelper.fromTextArray(
                  headerStyle: pw.TextStyle(
                    fontWeight: pw.FontWeight.bold,
                    color: PdfColors.white,
                    fontSize: 9.5,
                  ),
                  headerDecoration: pw.BoxDecoration(
                    color: PdfColor.fromHex('#146EF5'),
                  ),
                  cellStyle: const pw.TextStyle(fontSize: 9.5),
                  headers: const [
                    'Subject',
                    'CA1',
                    'CA2',
                    'Exam',
                    'Total',
                    'Grade',
                    'Remark',
                  ],
                  data: _subjects
                      .map((s) => [
                            '${s['subject']}',
                            (s['ca1'] as double).toStringAsFixed(0),
                            (s['ca2'] as double).toStringAsFixed(0),
                            (s['exam'] as double).toStringAsFixed(0),
                            '${(s['total'] as double).toStringAsFixed(0)}%',
                            '${s['grade']}',
                            '${s['remark']}',
                          ])
                      .toList(),
                ),
              pw.SizedBox(height: 16),
              pw.Container(
                width: double.infinity,
                padding: const pw.EdgeInsets.all(10),
                decoration: pw.BoxDecoration(
                  border: pw.Border.all(color: PdfColors.grey300),
                  borderRadius: pw.BorderRadius.circular(4),
                ),
                child: pw.Column(
                  crossAxisAlignment: pw.CrossAxisAlignment.start,
                  children: [
                    pw.Text(
                      'Overall Average: $_average   |   GPA: $_gpa   |   Class Position: $_rank ($_rankTotal)',
                      style: pw.TextStyle(
                          fontWeight: pw.FontWeight.bold, fontSize: 10),
                    ),
                    if (_teacherComment.isNotEmpty) ...[
                      pw.SizedBox(height: 6),
                      pw.Text('Class Teacher Remark: $_teacherComment',
                          style: const pw.TextStyle(fontSize: 10)),
                    ],
                    if (_principalComment.isNotEmpty) ...[
                      pw.SizedBox(height: 4),
                      pw.Text('Principal Remark: $_principalComment',
                          style: const pw.TextStyle(fontSize: 10)),
                    ],
                  ],
                ),
              ),
            ],
          ),
        ),
      );

      final dir = await getApplicationDocumentsDirectory();
      final slug = _termLabel
          .toLowerCase()
          .replaceAll(RegExp(r'[^a-z0-9]+'), '_')
          .replaceAll(RegExp(r'^_+|_+$'), '');
      final file = File(
        '${dir.path}/report_card_${slug.isEmpty ? 'term' : slug}.pdf',
      );
      await file.writeAsBytes(await doc.save());

      final fileUri = Uri.file(file.path);
      if (await canLaunchUrl(fileUri)) {
        await launchUrl(fileUri, mode: LaunchMode.externalApplication);
      }

      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Report card PDF saved (${file.path.split('/').last})'),
          action: SnackBarAction(
            label: 'Preview',
            onPressed: _showReportPreviewSheet,
          ),
        ),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Unable to generate PDF: $e')),
      );
    } finally {
      if (mounted) setState(() => _exporting = false);
    }
  }

  void _showReportPreviewSheet() {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => DraggableScrollableSheet(
        expand: false,
        initialChildSize: 0.78,
        maxChildSize: 0.94,
        builder: (ctx, scrollCtrl) => ListView(
          controller: scrollCtrl,
          padding: const EdgeInsets.all(20),
          children: [
            Text(
              _schoolName,
              style: const TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.w900,
                color: AppColors.darkBlue,
              ),
            ),
            Text(
              '$_effectiveStudentName • $_termLabel',
              style: TextStyle(
                fontSize: 13,
                color: AppColors.darkBlue.withValues(alpha: 0.65),
              ),
            ),
            const Divider(height: 24),
            ..._subjects.map(
              (s) => ListTile(
                dense: true,
                contentPadding: EdgeInsets.zero,
                title: Text(
                  s['subject'] as String,
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
                subtitle: Text(
                  'CA1: ${(s['ca1'] as double).toStringAsFixed(0)}  •  CA2: ${(s['ca2'] as double).toStringAsFixed(0)}  •  Exam: ${(s['exam'] as double).toStringAsFixed(0)}',
                ),
                trailing: Text(
                  '${s['score']}% (${s['grade']})',
                  style: const TextStyle(
                    fontWeight: FontWeight.w800,
                    color: AppColors.skyBlue,
                  ),
                ),
              ),
            ),
            if (_teacherComment.isNotEmpty || _principalComment.isNotEmpty) ...[
              const Divider(height: 24),
              if (_teacherComment.isNotEmpty)
                Text('Teacher: $_teacherComment',
                    style: const TextStyle(fontSize: 13)),
              if (_principalComment.isNotEmpty) ...[
                const SizedBox(height: 6),
                Text('Principal: $_principalComment',
                    style: const TextStyle(fontSize: 13)),
              ],
            ],
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: widget.embedded
          ? null
          : const ModernSubpageAppBar(title: 'My Results'),
      body: Column(
        children: [
          if (_loading) const LinearProgressIndicator(),
          Expanded(
            child: SingleChildScrollView(
              physics: const BouncingScrollPhysics(),
              padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              _termLabel,
                              style: const TextStyle(
                                fontSize: 18,
                                fontWeight: FontWeight.w900,
                                color: AppColors.darkBlue,
                              ),
                            ),
                            if (_classLabel.isNotEmpty ||
                                _sessionLabel.isNotEmpty)
                              Text(
                                [
                                  if (_effectiveStudentName.isNotEmpty)
                                    _effectiveStudentName,
                                  if (_classLabel.isNotEmpty) _classLabel,
                                ].join(' • '),
                                style: TextStyle(
                                  fontSize: 12.5,
                                  color:
                                      AppColors.darkBlue.withValues(alpha: 0.6),
                                ),
                              ),
                          ],
                        ),
                      ),
                      TextButton.icon(
                        onPressed: _exporting ? null : _exportPdfReportCard,
                        icon: const Icon(Icons.picture_as_pdf_outlined, size: 18),
                        label: Text(_exporting ? 'Exporting...' : 'Download PDF'),
                      ),
                    ],
                  ),
                  if (_instances.length > 1) ...[
                    const SizedBox(height: 12),
                    SizedBox(
                      height: 38,
                      child: ListView.separated(
                        scrollDirection: Axis.horizontal,
                        itemCount: _instances.length,
                        separatorBuilder: (_, __) => const SizedBox(width: 8),
                        itemBuilder: (ctx, i) {
                          final inst = _instances[i];
                          final id =
                              (inst['id'] ?? inst['instance_id'] ?? '')
                                  .toString();
                          final label =
                              '${inst['term_name'] ?? 'Term'} ${inst['session_name'] ?? ''}'
                                  .trim();
                          return ChoiceChip(
                            label: Text(label),
                            selected: id == _selectedInstanceId,
                            onSelected: (_) => _loadResultForInstance(id),
                            selectedColor:
                                AppColors.skyBlue.withValues(alpha: 0.14),
                          );
                        },
                      ),
                    ),
                  ],
                  const SizedBox(height: 16),
                  Row(
                    children: [
                      Expanded(
                        child: _buildMetricCard(
                          'Rank',
                          _rank,
                          _rankTotal,
                          Icons.leaderboard_outlined,
                          Colors.orange,
                        ),
                      ),
                      const SizedBox(width: 16),
                      Expanded(
                        child: _buildMetricCard(
                          'Avg Score',
                          _average,
                          _gpa != '--' ? 'GPA $_gpa' : 'Current Term',
                          Icons.trending_up,
                          Colors.green,
                        ),
                      ),
                    ],
                  ),
                  if (_historyTerms.isNotEmpty) ...[
                    const SizedBox(height: 28),
                    const Text(
                      'Term-by-Term Progress',
                      style: TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.w900,
                        color: AppColors.darkBlue,
                      ),
                    ),
                    const SizedBox(height: 12),
                    _buildTermTrendCard(),
                  ],
                  const SizedBox(height: 28),
                  const Text(
                    'Subject Score Chart',
                    style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w900,
                      color: AppColors.darkBlue,
                    ),
                  ),
                  const SizedBox(height: 14),
                  MotionRise(
                    child: Container(
                      height: 190,
                      width: double.infinity,
                      padding: const EdgeInsets.all(20),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(24),
                        boxShadow: [
                          BoxShadow(
                            color: Colors.black.withValues(alpha: 0.02),
                            blurRadius: 15,
                            offset: const Offset(0, 5),
                          )
                        ],
                      ),
                      child: _subjects.isEmpty
                          ? Center(
                              child: Text(
                                'No results published for this term yet.',
                                style: TextStyle(
                                  fontSize: 13,
                                  color:
                                      AppColors.darkBlue.withValues(alpha: 0.55),
                                ),
                              ),
                            )
                          : Row(
                              crossAxisAlignment: CrossAxisAlignment.end,
                              mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                              children: _subjects.take(6).map((s) {
                                final score = (s['score'] as int).clamp(0, 100);
                                final label = (s['subject'] as String);
                                final short = label.length > 5
                                    ? label.substring(0, 5)
                                    : label;
                                return Expanded(
                                  child: Padding(
                                    padding: const EdgeInsets.symmetric(
                                        horizontal: 4),
                                    child: Column(
                                      mainAxisAlignment: MainAxisAlignment.end,
                                      children: [
                                        Text(
                                          '$score%',
                                          style: const TextStyle(
                                            fontSize: 10,
                                            fontWeight: FontWeight.bold,
                                            color: AppColors.darkBlue,
                                          ),
                                        ),
                                        const SizedBox(height: 4),
                                        Flexible(
                                          child: FractionallySizedBox(
                                            heightFactor:
                                                (score / 100).clamp(0.1, 1.0),
                                            child: Container(
                                              width: 24,
                                              decoration: BoxDecoration(
                                                color: AppColors.skyBlue,
                                                borderRadius:
                                                    BorderRadius.circular(8),
                                              ),
                                            ),
                                          ),
                                        ),
                                        const SizedBox(height: 6),
                                        Text(
                                          short,
                                          overflow: TextOverflow.ellipsis,
                                          style: TextStyle(
                                            fontSize: 11,
                                            color: AppColors.darkBlue
                                                .withValues(alpha: 0.6),
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                );
                              }).toList(),
                            ),
                    ),
                  ),
                  const SizedBox(height: 28),
                  const Text(
                    'Subject Breakdown (CA & Exam)',
                    style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w900,
                      color: AppColors.darkBlue,
                    ),
                  ),
                  const SizedBox(height: 14),
                  ..._subjects.map(
                    (s) => Padding(
                      padding: const EdgeInsets.only(bottom: 12),
                      child: _buildSubjectCard(s),
                    ),
                  ),
                  if (_teacherComment.isNotEmpty ||
                      _principalComment.isNotEmpty) ...[
                    const SizedBox(height: 16),
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(18),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(20),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text(
                            'Official Remarks',
                            style: TextStyle(
                              fontWeight: FontWeight.w800,
                              color: AppColors.darkBlue,
                            ),
                          ),
                          if (_teacherComment.isNotEmpty) ...[
                            const SizedBox(height: 8),
                            Text(
                              'Teacher: $_teacherComment',
                              style: TextStyle(
                                fontSize: 13,
                                color:
                                    AppColors.darkBlue.withValues(alpha: 0.8),
                              ),
                            ),
                          ],
                          if (_principalComment.isNotEmpty) ...[
                            const SizedBox(height: 6),
                            Text(
                              'Principal: $_principalComment',
                              style: TextStyle(
                                fontSize: 13,
                                color:
                                    AppColors.darkBlue.withValues(alpha: 0.8),
                              ),
                            ),
                          ],
                        ],
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildTermTrendCard() {
    final points = _historyTerms
        .map((t) => ((t['average_score'] ?? 0) as num).toDouble().clamp(0.0, 100.0))
        .toList();
    final labels = _historyTerms
        .map((t) => (t['term_name'] ?? 'Term').toString().split(' ').first)
        .toList();

    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(24),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.02),
            blurRadius: 15,
            offset: const Offset(0, 5),
          )
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            height: 110,
            width: double.infinity,
            child: CustomPaint(
              painter: _TermTrendPainter(points: points),
            ),
          ),
          const SizedBox(height: 8),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: List.generate(labels.length, (i) {
              return Text(
                '${labels[i]} (${points[i].toStringAsFixed(0)}%)',
                style: TextStyle(
                  fontSize: 11,
                  fontWeight: FontWeight.w700,
                  color: AppColors.darkBlue.withValues(alpha: 0.7),
                ),
              );
            }),
          ),
        ],
      ),
    );
  }

  Widget _buildMetricCard(
    String title,
    String value,
    String subtitle,
    IconData icon,
    Color color,
  ) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(24),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.02),
            blurRadius: 15,
            offset: const Offset(0, 5),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: color, size: 28),
          const SizedBox(height: 12),
          Text(
            value,
            style: const TextStyle(
              fontSize: 24,
              fontWeight: FontWeight.w900,
              color: AppColors.darkBlue,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            title,
            style: TextStyle(
              fontSize: 13,
              color: AppColors.darkBlue.withValues(alpha: 0.5),
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 8),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
            decoration: BoxDecoration(
              color: color.withValues(alpha: 0.1),
              borderRadius: BorderRadius.circular(8),
            ),
            child: Text(
              subtitle,
              style: TextStyle(
                color: color,
                fontSize: 10,
                fontWeight: FontWeight.bold,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSubjectCard(Map<String, dynamic> s) {
    final subject = s['subject'] as String;
    final grade = s['grade'] as String;
    final remark = s['remark'] as String;
    final score = s['score'] as int;
    final improved = s['improved'] == true;
    final ca1 = (s['ca1'] as double).toStringAsFixed(0);
    final ca2 = (s['ca2'] as double).toStringAsFixed(0);
    final exam = (s['exam'] as double).toStringAsFixed(0);

    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(22),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.02),
            blurRadius: 15,
            offset: const Offset(0, 5),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Text(
                  subject,
                  style: const TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.bold,
                    color: AppColors.darkBlue,
                  ),
                ),
              ),
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: AppColors.skyBlue.withValues(alpha: 0.1),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Text(
                  '$grade · $remark',
                  style: const TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w800,
                    color: AppColors.skyBlue,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            runSpacing: 6,
            children: [
              _scorePill('CA1: $ca1'),
              _scorePill('CA2: $ca2'),
              _scorePill('Exam: $exam'),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: LinearProgressIndicator(
                  value: score / 100,
                  backgroundColor: AppColors.skyBlue.withValues(alpha: 0.1),
                  valueColor:
                      const AlwaysStoppedAnimation<Color>(AppColors.skyBlue),
                  borderRadius: BorderRadius.circular(4),
                  minHeight: 6,
                ),
              ),
              const SizedBox(width: 14),
              Text(
                '$score%',
                style: const TextStyle(
                  fontWeight: FontWeight.bold,
                  color: AppColors.darkBlue,
                ),
              ),
              const SizedBox(width: 6),
              Icon(
                improved ? Icons.arrow_upward : Icons.arrow_downward,
                color: improved ? Colors.green : Colors.red,
                size: 16,
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _scorePill(String text) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: const Color(0xFFF1F5F9),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Text(
        text,
        style: TextStyle(
          fontSize: 11.5,
          fontWeight: FontWeight.w700,
          color: AppColors.darkBlue.withValues(alpha: 0.75),
        ),
      ),
    );
  }
}

class _TermTrendPainter extends CustomPainter {
  final List<double> points;
  _TermTrendPainter({required this.points});

  @override
  void paint(Canvas canvas, Size size) {
    if (points.isEmpty) return;
    final linePaint = Paint()
      ..color = AppColors.skyBlue
      ..strokeWidth = 3
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round;

    final dotPaint = Paint()
      ..color = const Color(0xFF146EF5)
      ..style = PaintingStyle.fill;

    final gridPaint = Paint()
      ..color = Colors.grey.withValues(alpha: 0.18)
      ..strokeWidth = 1;

    for (final ratio in [0.25, 0.5, 0.75]) {
      final y = size.height * ratio;
      canvas.drawLine(Offset(0, y), Offset(size.width, y), gridPaint);
    }

    final offsets = <Offset>[];
    final count = points.length;
    for (int i = 0; i < count; i++) {
      final x = count == 1 ? size.width / 2 : (i / (count - 1)) * size.width;
      final y = size.height - ((points[i] / 100.0) * (size.height - 16) + 8);
      offsets.add(Offset(x.clamp(8, size.width - 8), y));
    }

    if (offsets.length > 1) {
      final path = Path()..moveTo(offsets.first.dx, offsets.first.dy);
      for (int i = 1; i < offsets.length; i++) {
        path.lineTo(offsets[i].dx, offsets[i].dy);
      }
      canvas.drawPath(path, linePaint);
    }

    for (final pt in offsets) {
      canvas.drawCircle(pt, 5, dotPaint);
      canvas.drawCircle(pt, 2.5, Paint()..color = Colors.white);
    }
  }

  @override
  bool shouldRepaint(covariant _TermTrendPainter oldDelegate) =>
      oldDelegate.points != points;
}
