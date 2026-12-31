import 'package:flutter/material.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/modern_page_chrome.dart';
import '../../data/campus_feed_models.dart';

class ModerationQueuePage extends StatefulWidget {
  const ModerationQueuePage({super.key});

  @override
  State<ModerationQueuePage> createState() => _ModerationQueuePageState();
}

class _ModerationQueuePageState extends State<ModerationQueuePage> {
  bool _loading = true;
  String? _error;
  List<FeedReportItem> _reports = const [];

  @override
  void initState() {
    super.initState();
    _loadReports();
  }

  Future<void> _loadReports() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final resp = await SuiteServices.instance.campus.getModerationReports();
      final raw = resp['reports'];
      final list = raw is List
          ? raw
              .whereType<Map>()
              .map((e) => FeedReportItem.fromJson(Map<String, dynamic>.from(e)))
              .toList()
          : <FeedReportItem>[];
      if (!mounted) return;
      setState(() {
        _reports = list;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = 'Failed to load moderation queue: $e';
      });
    }
  }

  Future<void> _act(FeedReportItem item, String action) async {
    try {
      await SuiteServices.instance.campus.submitModerationAction(
        targetType: item.targetType,
        targetId: item.targetId,
        action: action,
      );
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Moderation action "$action" applied.')),
      );
      await _loadReports();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Action failed: $e')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.surfaceLight,
      appBar: const ModernSubpageAppBar(
        title: 'Moderation Queue',
        subtitle: 'Review flagged posts and comments',
      ),
      body: RefreshIndicator(
        onRefresh: _loadReports,
        child: _loading
            ? const Center(child: CircularProgressIndicator())
            : _error != null
                ? ListView(
                    padding: const EdgeInsets.all(24),
                    children: [
                      Text(
                        _error!,
                        style: const TextStyle(color: Colors.red),
                      ),
                      const SizedBox(height: 12),
                      ElevatedButton(
                        onPressed: _loadReports,
                        child: const Text('Retry'),
                      ),
                    ],
                  )
                : _reports.isEmpty
                    ? ListView(
                        padding: const EdgeInsets.all(32),
                        children: const [
                          Icon(
                            Icons.verified_user_outlined,
                            size: 48,
                            color: AppColors.success,
                          ),
                          SizedBox(height: 12),
                          Text(
                            'No open moderation reports.',
                            textAlign: TextAlign.center,
                            style: TextStyle(
                              fontSize: 15,
                              fontWeight: FontWeight.w700,
                              color: AppColors.darkBlue,
                            ),
                          ),
                        ],
                      )
                    : ListView.builder(
                        padding: const EdgeInsets.all(18),
                        itemCount: _reports.length,
                        itemBuilder: (ctx, idx) {
                          final item = _reports[idx];
                          return Container(
                            margin: const EdgeInsets.only(bottom: 14),
                            padding: const EdgeInsets.all(16),
                            decoration: BoxDecoration(
                              color: Colors.white,
                              borderRadius: BorderRadius.circular(20),
                              border: Border.all(color: AppColors.borderLight),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  children: [
                                    Container(
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 8,
                                        vertical: 3,
                                      ),
                                      decoration: BoxDecoration(
                                        color: Colors.red.shade50,
                                        borderRadius: BorderRadius.circular(8),
                                      ),
                                      child: Text(
                                        '${item.targetType} · ${item.reason}',
                                        style: TextStyle(
                                          fontSize: 11,
                                          fontWeight: FontWeight.w800,
                                          color: Colors.red.shade700,
                                        ),
                                      ),
                                    ),
                                    const Spacer(),
                                    Text(
                                      '${item.reportCount} report(s)',
                                      style: const TextStyle(
                                        fontSize: 11.5,
                                        fontWeight: FontWeight.w700,
                                        color: AppColors.textSecondary,
                                      ),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 8),
                                if (item.targetTitle.isNotEmpty)
                                  Text(
                                    item.targetTitle,
                                    style: const TextStyle(
                                      fontSize: 14.5,
                                      fontWeight: FontWeight.w800,
                                      color: AppColors.darkBlue,
                                    ),
                                  ),
                                if (item.targetSnippet.isNotEmpty) ...[
                                  const SizedBox(height: 4),
                                  Text(
                                    item.targetSnippet,
                                    maxLines: 3,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      fontSize: 13,
                                      color: AppColors.textSecondary,
                                    ),
                                  ),
                                ],
                                if (item.details.isNotEmpty) ...[
                                  const SizedBox(height: 6),
                                  Text(
                                    'Reporter note: ${item.details}',
                                    style: const TextStyle(
                                      fontSize: 12,
                                      fontStyle: FontStyle.italic,
                                      color: AppColors.textSecondary,
                                    ),
                                  ),
                                ],
                                const SizedBox(height: 12),
                                Wrap(
                                  spacing: 8,
                                  runSpacing: 6,
                                  children: [
                                    OutlinedButton(
                                      onPressed: () =>
                                          _act(item, 'DISMISS_REPORTS'),
                                      child: const Text('Dismiss'),
                                    ),
                                    OutlinedButton(
                                      onPressed: () => _act(item, 'HIDE'),
                                      child: const Text('Hide'),
                                    ),
                                    OutlinedButton(
                                      onPressed: () => _act(item, 'RESTORE'),
                                      child: const Text('Restore'),
                                    ),
                                    ElevatedButton(
                                      style: ElevatedButton.styleFrom(
                                        backgroundColor: Colors.red.shade600,
                                        foregroundColor: Colors.white,
                                      ),
                                      onPressed: () => _act(item, 'REMOVE'),
                                      child: const Text('Remove'),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          );
                        },
                      ),
      ),
    );
  }
}
