import 'package:flutter/material.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/framer_motion.dart';
import '../../../../core/widgets/modern_page_chrome.dart';
import '../../../home/presentation/widgets/dashboard_helpers.dart';

class EventsManagementPage extends StatefulWidget {
  const EventsManagementPage({super.key});

  @override
  State<EventsManagementPage> createState() => _EventsManagementPageState();
}

class _EventsManagementPageState extends State<EventsManagementPage> {
  bool _loading = false;
  List<Map<String, dynamic>> _events = const [];

  @override
  void initState() {
    super.initState();
    if (SessionContext.instance.isAuthenticated) {
      _loadEvents();
    }
  }

  Future<void> _loadEvents() async {
    if (!mounted) return;
    setState(() => _loading = true);
    try {
      final feedResp =
          await SuiteServices.instance.campus.getFeedPosts(type: 'EVENT');
      final feedList = extractMapList(feedResp, ['posts']);
      if (feedList.isNotEmpty) {
        if (!mounted) return;
        setState(() => _events = feedList);
        return;
      }
      final resp = await SuiteServices.instance.campus.getNotices();
      if (!mounted) return;
      setState(() {
        _events = extractMapList(resp, ['data', 'notices']);
      });
    } catch (_) {
      try {
        final resp = await SuiteServices.instance.campus.getNotices();
        if (!mounted) return;
        setState(() {
          _events = extractMapList(resp, ['data', 'notices']);
        });
      } catch (_) {}
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _deleteEvent(String id) async {
    if (id.isEmpty) return;
    try {
      await SuiteServices.instance.campus.deleteFeedPost(id);
      if (!mounted) return;
      setState(() {
        _events = _events.where((e) => (e['id'] ?? '').toString() != id).toList();
      });
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Event removed.')),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Failed to remove event: $e')),
      );
    }
  }

  void _openCreateEventSheet() {
    final titleCtrl = TextEditingController();
    final bodyCtrl = TextEditingController();
    final dateCtrl = TextEditingController();
    final timeCtrl = TextEditingController();
    final locationCtrl = TextEditingController();
    String audience = 'ALL';
    bool isPinned = false;
    bool isPublicWebsite = false;
    bool saving = false;

    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => Padding(
          padding: EdgeInsets.fromLTRB(
            24,
            20,
            24,
            MediaQuery.of(ctx).viewInsets.bottom + 28,
          ),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Schedule Campus Event',
                  style: TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w800,
                    color: AppColors.darkBlue,
                  ),
                ),
                const SizedBox(height: 14),
                TextField(
                  controller: titleCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Event Title',
                    border: OutlineInputBorder(),
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: bodyCtrl,
                  maxLines: 3,
                  decoration: const InputDecoration(
                    labelText: 'Description / Details',
                    border: OutlineInputBorder(),
                  ),
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: dateCtrl,
                        decoration: const InputDecoration(
                          labelText: 'Date (e.g. Nov 28)',
                          border: OutlineInputBorder(),
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: TextField(
                        controller: timeCtrl,
                        decoration: const InputDecoration(
                          labelText: 'Time (e.g. 10:00 AM)',
                          border: OutlineInputBorder(),
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: locationCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Location / Venue',
                    border: OutlineInputBorder(),
                  ),
                ),
                const SizedBox(height: 12),
                DropdownButtonFormField<String>(
                  value: audience,
                  decoration: const InputDecoration(
                    labelText: 'Audience',
                    border: OutlineInputBorder(),
                  ),
                  items: const [
                    DropdownMenuItem(value: 'ALL', child: Text('All Campus')),
                    DropdownMenuItem(value: 'PARENTS', child: Text('Parents')),
                    DropdownMenuItem(
                      value: 'STUDENTS',
                      child: Text('Students'),
                    ),
                    DropdownMenuItem(value: 'STAFF', child: Text('Staff Only')),
                  ],
                  onChanged: (v) {
                    if (v != null) setModalState(() => audience = v);
                  },
                ),
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  title: const Text('Pin to Top of Feed'),
                  value: isPinned,
                  onChanged: (v) => setModalState(() => isPinned = v),
                ),
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  title: const Text('Show on Public Website'),
                  value: isPublicWebsite,
                  onChanged: (v) => setModalState(() => isPublicWebsite = v),
                ),
                const SizedBox(height: 12),
                SizedBox(
                  width: double.infinity,
                  height: 48,
                  child: ElevatedButton(
                    onPressed: saving
                        ? null
                        : () async {
                            final title = titleCtrl.text.trim();
                            if (title.isEmpty) return;
                            setModalState(() => saving = true);
                            try {
                              await SuiteServices.instance.campus
                                  .createFeedPost({
                                'post_type': 'EVENT',
                                'title': title,
                                'body': bodyCtrl.text.trim(),
                                'event_date': dateCtrl.text.trim(),
                                'event_time': timeCtrl.text.trim(),
                                'location': locationCtrl.text.trim(),
                                'audience': audience,
                                'is_official': true,
                                'is_pinned': isPinned,
                                'is_public_website': isPublicWebsite,
                                'rsvp_enabled': true,
                              });
                              if (!ctx.mounted) return;
                              Navigator.pop(ctx);
                              await _loadEvents();
                            } catch (e) {
                              setModalState(() => saving = false);
                              if (!ctx.mounted) return;
                              ScaffoldMessenger.of(ctx).showSnackBar(
                                SnackBar(
                                  content: Text('Failed to publish event: $e'),
                                ),
                              );
                            }
                          },
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFF146EF5),
                      foregroundColor: Colors.white,
                      elevation: 0,
                      shape: const StadiumBorder(),
                    ),
                    child: saving
                        ? const SizedBox(
                            width: 18,
                            height: 18,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              color: Colors.white,
                            ),
                          )
                        : const Text('Publish Event'),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: const ModernSubpageAppBar(
        title: 'Events & Notices',
      ),
      body: RefreshIndicator(
        onRefresh: _loadEvents,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(
            parent: BouncingScrollPhysics(),
          ),
          padding: const EdgeInsets.all(24),
          children: [
            if (_loading) const LinearProgressIndicator(),
            if (_events.isEmpty)
              Container(
                padding: const EdgeInsets.all(24),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(24),
                ),
                child: const Text(
                  'No school events or notices published yet. Tap the calendar button below to schedule one.',
                  textAlign: TextAlign.center,
                  style: TextStyle(fontSize: 13, color: AppColors.textSecondary),
                ),
              )
            else
              ..._events.asMap().entries.map((entry) {
                final e = entry.value;
                final id = (e['id'] ?? '').toString();
                final title = (e['title'] ?? 'School Event').toString();
                final dateStr = [
                  (e['event_date'] ?? '').toString(),
                  (e['event_time'] ?? '').toString(),
                ].where((s) => s.isNotEmpty).join(' · ');
                final audience = (e['audience'] ?? 'ALL').toString();
                return Padding(
                  padding: const EdgeInsets.only(bottom: 14),
                  child: MotionRise(
                    delay: Duration(
                      milliseconds: (entry.key * 40).clamp(0, 200),
                    ),
                    child: _buildEventCard(
                      id,
                      title,
                      dateStr.isNotEmpty ? dateStr : 'Active',
                      audience,
                    ),
                  ),
                );
              }),
          ],
        ),
      ),
      floatingActionButton: FloatingActionButton(
        onPressed: _openCreateEventSheet,
        backgroundColor: AppColors.skyBlue,
        child: const Icon(Icons.event, color: Colors.white),
      ),
    );
  }

  Widget _buildEventCard(
    String id,
    String title,
    String date,
    String audience,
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
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: const Color(0xFF146EF5).withValues(alpha: 0.1),
              shape: BoxShape.circle,
            ),
            child: const Icon(
              Icons.event_available_outlined,
              color: Color(0xFF146EF5),
            ),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.bold,
                    color: AppColors.darkBlue,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  date,
                  style: const TextStyle(
                    fontSize: 12,
                    color: AppColors.skyBlue,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  'Audience: $audience',
                  style: TextStyle(
                    fontSize: 11,
                    color: AppColors.darkBlue.withValues(alpha: 0.5),
                  ),
                ),
              ],
            ),
          ),
          if (id.isNotEmpty)
            IconButton(
              icon: const Icon(Icons.delete_outline, color: Colors.redAccent),
              onPressed: () => _deleteEvent(id),
            ),
        ],
      ),
    );
  }
}
