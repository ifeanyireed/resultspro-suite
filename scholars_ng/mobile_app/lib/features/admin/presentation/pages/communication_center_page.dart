import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/framer_motion.dart';
import '../../../home/presentation/widgets/dashboard_helpers.dart';

import '../../../../core/widgets/modern_page_chrome.dart';
class CommunicationCenterPage extends StatefulWidget {
  const CommunicationCenterPage({super.key});

  @override
  State<CommunicationCenterPage> createState() =>
      _CommunicationCenterPageState();
}

class _CommunicationCenterPageState extends State<CommunicationCenterPage> {
  bool _loading = false;
  List<Map<String, dynamic>> _messages = const [];
  List<String> _classNames = const [];

  @override
  void initState() {
    super.initState();
    if (SessionContext.instance.isAuthenticated) {
      _loadMessages();
      _loadClasses();
    }
  }

  Future<void> _loadClasses() async {
    try {
      final resp = await SuiteServices.instance.campus.getClasses();
      final raw = extractMapList(resp, ['classes', 'data']);
      if (!mounted) return;
      setState(() {
        _classNames = raw
            .map((c) => (c['name'] ?? c['class_name'] ?? '').toString().trim())
            .where((s) => s.isNotEmpty)
            .toSet()
            .toList();
      });
    } catch (_) {}
  }

  Future<void> _loadMessages() async {
    if (!mounted) return;
    setState(() => _loading = true);
    try {
      final resp = await SuiteServices.instance.campus.getMessages(scope: 'broadcast');
      if (!mounted) return;
      setState(() {
        _messages = extractMapList(resp, ['messages', 'data']);
      });
    } catch (_) {
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _openComposeSheet(String channel) {
    final subjectCtrl = TextEditingController();
    final bodyCtrl = TextEditingController();
    String selectedAudience = 'ALL_PARENTS';
    String selectedClass = '';
    String uploadedPhotoUrl = '';
    String uploadedPhotoName = '';
    bool uploading = false;
    bool sending = false;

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
                Text(
                  'New $channel',
                  style: const TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w800,
                    color: AppColors.darkBlue,
                  ),
                ),
                const SizedBox(height: 14),
                DropdownButtonFormField<String>(
                  value: selectedAudience,
                  decoration: const InputDecoration(
                    labelText: 'Audience',
                    border: OutlineInputBorder(),
                  ),
                  items: [
                    const DropdownMenuItem(
                        value: 'ALL_PARENTS', child: Text('All Parents')),
                    const DropdownMenuItem(
                        value: 'ALL_STAFF', child: Text('All Staff')),
                    const DropdownMenuItem(
                        value: 'ALL_STUDENTS', child: Text('All Students')),
                    if (_classNames.isNotEmpty)
                      const DropdownMenuItem(
                          value: 'CLASS', child: Text('Specific Class')),
                  ],
                  onChanged: (v) {
                    if (v != null) {
                      setModalState(() {
                        selectedAudience = v;
                        if (v == 'CLASS' &&
                            selectedClass.isEmpty &&
                            _classNames.isNotEmpty) {
                          selectedClass = _classNames.first;
                        }
                      });
                    }
                  },
                ),
                if (selectedAudience == 'CLASS' && _classNames.isNotEmpty) ...[
                  const SizedBox(height: 12),
                  DropdownButtonFormField<String>(
                    value: selectedClass,
                    decoration: const InputDecoration(
                      labelText: 'Target Class',
                      border: OutlineInputBorder(),
                    ),
                    items: _classNames
                        .map((c) => DropdownMenuItem(value: c, child: Text(c)))
                        .toList(),
                    onChanged: (v) {
                      if (v != null) setModalState(() => selectedClass = v);
                    },
                  ),
                ],
                const SizedBox(height: 12),
                TextField(
                  controller: subjectCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Title / Subject',
                    border: OutlineInputBorder(),
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: bodyCtrl,
                  maxLines: 3,
                  decoration: const InputDecoration(
                    labelText: 'Message body',
                    border: OutlineInputBorder(),
                  ),
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    OutlinedButton.icon(
                      onPressed: uploading
                          ? null
                          : () async {
                              final picked = await ImagePicker().pickImage(
                                source: ImageSource.gallery,
                                imageQuality: 85,
                              );
                              if (picked == null) return;
                              setModalState(() => uploading = true);
                              try {
                                final resp = await SuiteServices.instance.users
                                    .uploadCampusChatFile(picked.path);
                                setModalState(() {
                                  uploadedPhotoUrl =
                                      (resp['url'] ?? '').toString();
                                  uploadedPhotoName =
                                      (resp['filename'] ?? picked.name)
                                          .toString();
                                });
                              } catch (_) {}
                              setModalState(() => uploading = false);
                            },
                      icon: const Icon(Icons.photo_library_outlined, size: 18),
                      label: Text(uploadedPhotoUrl.isNotEmpty
                          ? 'Photo Attached'
                          : 'Attach Photo'),
                    ),
                    if (uploading) ...[
                      const SizedBox(width: 10),
                      const SizedBox(
                        width: 16,
                        height: 16,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      ),
                    ],
                  ],
                ),
                const SizedBox(height: 16),
                SizedBox(
                  width: double.infinity,
                  height: 48,
                  child: ElevatedButton(
                    onPressed: sending || uploading
                        ? null
                        : () async {
                            final body = bodyCtrl.text.trim();
                            if (body.isEmpty && uploadedPhotoUrl.isEmpty) return;
                            setModalState(() => sending = true);
                            try {
                              await SuiteServices.instance.campus.sendMessage({
                                'channel': channel.toLowerCase(),
                                'recipient_group': selectedAudience == 'CLASS'
                                    ? 'CLASS_${selectedClass.toUpperCase()}'
                                    : selectedAudience,
                                if (selectedAudience == 'CLASS')
                                  'class_arm_name': selectedClass,
                                'subject': subjectCtrl.text.trim().isNotEmpty
                                    ? subjectCtrl.text.trim()
                                    : channel,
                                'body': body,
                                if (uploadedPhotoUrl.isNotEmpty) ...{
                                  'attachment_url': uploadedPhotoUrl,
                                  'attachment_type': 'image',
                                  'attachment_name': uploadedPhotoName,
                                },
                              });
                              if (!ctx.mounted) return;
                              final messenger = ScaffoldMessenger.of(ctx);
                              Navigator.pop(ctx);
                              messenger.showSnackBar(
                                SnackBar(content: Text('$channel dispatched.')),
                              );
                              _loadMessages();
                            } catch (e) {
                              setModalState(() => sending = false);
                              if (!ctx.mounted) return;
                              ScaffoldMessenger.of(ctx).showSnackBar(
                                SnackBar(content: Text('Failed to send: $e')),
                              );
                            }
                          },
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFF146EF5),
                      foregroundColor: Colors.white,
                      elevation: 0,
                      shape: const StadiumBorder(),
                    ),
                    child: sending
                        ? const SizedBox(
                            width: 18,
                            height: 18,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              color: Colors.white,
                            ),
                          )
                        : Text('Send $channel'),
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
      appBar: ModernSubpageAppBar(
        title: 'Communication Center',
      ),
      body: RefreshIndicator(
        onRefresh: _loadMessages,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(
            parent: BouncingScrollPhysics(),
          ),
          padding: const EdgeInsets.all(24),
          children: [
            GridView.count(
              crossAxisCount: 2,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              crossAxisSpacing: 16,
              mainAxisSpacing: 16,
              children: [
                _buildCommCard('Parent Broadcast', Icons.sms_outlined, Colors.blue),
                _buildCommCard('Email Bulletin', Icons.email_outlined, Colors.orange),
                _buildCommCard('Push Alert', Icons.notifications_active_outlined, Colors.purple),
                _buildCommCard('Announcements', Icons.campaign_outlined, Colors.green),
              ],
            ),
            const SizedBox(height: 24),
            const Text(
              'Recent Dispatches',
              style: TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.w800,
                color: AppColors.darkBlue,
              ),
            ),
            const SizedBox(height: 12),
            if (_loading) const LinearProgressIndicator(),
            if (_messages.isEmpty)
              Container(
                padding: const EdgeInsets.all(20),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(20),
                ),
                child: const Text(
                  'Tap a channel above to send a school-wide notice or parent broadcast.',
                  style: TextStyle(fontSize: 13, color: AppColors.textSecondary),
                ),
              )
            else
              ..._messages.take(8).map(
                    (m) => MotionRise(
                      child: Container(
                        margin: const EdgeInsets.only(bottom: 10),
                        padding: const EdgeInsets.all(16),
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(20),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              (m['title'] ?? m['subject'] ?? 'Broadcast')
                                  .toString(),
                              style: const TextStyle(
                                fontWeight: FontWeight.w700,
                                color: AppColors.darkBlue,
                              ),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              (m['body'] ?? m['message'] ?? '').toString(),
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                fontSize: 12,
                                color: AppColors.textSecondary,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
          ],
        ),
      ),
    );
  }

  Widget _buildCommCard(String title, IconData icon, Color color) {
    return InkWell(
      onTap: () => _openComposeSheet(title),
      borderRadius: BorderRadius.circular(24),
      child: Container(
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
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: color.withValues(alpha: 0.1),
                shape: BoxShape.circle,
              ),
              child: Icon(icon, color: color, size: 30),
            ),
            const SizedBox(height: 14),
            Text(
              title,
              style: const TextStyle(
                fontWeight: FontWeight.bold,
                color: AppColors.darkBlue,
                fontSize: 13,
              ),
              textAlign: TextAlign.center,
            ),
          ],
        ),
      ),
    );
  }
}
