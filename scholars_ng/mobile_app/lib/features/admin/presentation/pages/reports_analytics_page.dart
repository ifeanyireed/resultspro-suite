import 'package:flutter/material.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';

class ReportsAnalyticsPage extends StatefulWidget {
  const ReportsAnalyticsPage({super.key});

  @override
  State<ReportsAnalyticsPage> createState() => _ReportsAnalyticsPageState();
}

class _ReportsAnalyticsPageState extends State<ReportsAnalyticsPage> {
  bool _loading = false;
  int _instanceCount = 0;
  String _avgScore = '--';

  @override
  void initState() {
    super.initState();
    if (SessionContext.instance.isAuthenticated) {
      _loadAnalytics();
    }
  }

  Future<void> _loadAnalytics() async {
    setState(() => _loading = true);
    try {
      final instancesResp =
          await SuiteServices.instance.results.getResultInstances();
      final raw = instancesResp['instances'] ?? instancesResp['data'];
      if (raw is List && mounted) {
        setState(() => _instanceCount = raw.length);
      }
      final broadsheet =
          await SuiteServices.instance.results.getBroadsheets();
      final avg = broadsheet['class_average'] ?? broadsheet['average_score'];
      if (avg != null && mounted) {
        setState(() => _avgScore = '$avg%');
      }
    } catch (_) {}
    if (mounted) setState(() => _loading = false);
  }

  @override
  Widget build(BuildContext context) {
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
        title: const Text('Reports & Analytics',
            style: TextStyle(
                color: AppColors.darkBlue,
                fontSize: 18,
                fontWeight: FontWeight.w900)),
      ),
      body: Column(
        children: [
          if (_loading) const LinearProgressIndicator(),
          Expanded(
            child: ListView(
              physics: const BouncingScrollPhysics(),
              padding: const EdgeInsets.all(24),
              children: [
                Container(
                  padding: const EdgeInsets.all(20),
                  decoration: BoxDecoration(
                    color: AppColors.darkBlue,
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceAround,
                    children: [
                      Column(
                        children: [
                          Text('$_instanceCount',
                              style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 24,
                                  fontWeight: FontWeight.w900)),
                          const Text('Result Cycles',
                              style: TextStyle(
                                  color: Colors.white70, fontSize: 12)),
                        ],
                      ),
                      Column(
                        children: [
                          Text(_avgScore,
                              style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 24,
                                  fontWeight: FontWeight.w900)),
                          const Text('Class Avg',
                              style: TextStyle(
                                  color: Colors.white70, fontSize: 12)),
                        ],
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 24),
                _buildReportSection(
                    'Academic Reports',
                    [
                      'Class Performance Summary',
                      'Subject Analysis Report',
                      'Teacher Performance Metrics',
                    ],
                    Icons.auto_graph,
                    Colors.blue),
                const SizedBox(height: 24),
                _buildReportSection(
                    'Enrollment Reports',
                    [
                      'Lead Conversion Funnel',
                      'New Admissions',
                      'Withdrawal Analysis',
                    ],
                    Icons.person_add_outlined,
                    Colors.purple),
                const SizedBox(height: 24),
                _buildReportSection(
                    'Revenue Reports',
                    [
                      'Fee Collection Summary',
                      'Outstanding Dues Tracker',
                      'Discount & Scholarship Usage',
                    ],
                    Icons.payments_outlined,
                    Colors.green),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildReportSection(
      String title, List<String> reports, IconData icon, Color color) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Icon(icon, color: color, size: 24),
            const SizedBox(width: 12),
            Text(title,
                style: const TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w900,
                    color: AppColors.darkBlue)),
          ],
        ),
        const SizedBox(height: 16),
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(24),
              boxShadow: [
                BoxShadow(
                    color: Colors.black.withOpacity(0.02),
                    blurRadius: 15,
                    offset: const Offset(0, 5))
              ]),
          child: Column(
            children:
                reports.map((report) => _buildReportTile(report)).toList(),
          ),
        ),
      ],
    );
  }

  Widget _buildReportTile(String title) {
    return InkWell(
      onTap: () {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Preparing $title export...')),
        );
      },
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 8),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Expanded(
                child: Text(title,
                    style: const TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w600,
                        color: AppColors.darkBlue))),
            const Icon(Icons.download_outlined,
                size: 20, color: AppColors.skyBlue),
          ],
        ),
      ),
    );
  }
}
