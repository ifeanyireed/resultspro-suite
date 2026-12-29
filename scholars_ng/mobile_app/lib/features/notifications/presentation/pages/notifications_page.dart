import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';

class NotificationsPage extends StatefulWidget {
  const NotificationsPage({super.key});

  @override
  State<NotificationsPage> createState() => _NotificationsPageState();
}

class _NotificationsPageState extends State<NotificationsPage> {
  static const FlutterSecureStorage _storage = FlutterSecureStorage();
  static const String _remindersKey = 'scholars_ng_reminders_v1';

  bool _allRead = false;
  bool _loading = false;
  List<Map<String, String>> _reminders = [];

  List<Map<String, dynamic>> _items = [
    {
      'title': 'New Grade Posted!',
      'message':
          'Your biology lab report has been graded. You scored an A! Keep up the great work.',
      'time': '10:30 AM',
      'unread': true,
      'icon': Icons.workspace_premium_outlined,
      'color': Colors.orange,
    },
    {
      'title': 'Science Fair Tomorrow',
      'message':
          'Don\'t forget to bring your project board to the main hall by 8:00 AM.',
      'time': '08:15 AM',
      'unread': true,
      'icon': Icons.science_outlined,
      'color': Colors.purple,
    },
    {
      'title': 'Library Book Due',
      'message':
          '"Advanced Physics" is due tomorrow. Please return it to the library to avoid fines.',
      'time': 'Yesterday',
      'unread': false,
      'icon': Icons.menu_book_outlined,
      'color': Colors.blue,
    },
    {
      'title': 'Fee Payment Received',
      'message':
          'Your term fee payment has been successfully processed. Thank you!',
      'time': 'Yesterday',
      'unread': false,
      'icon': Icons.payments_outlined,
      'color': Colors.green,
    },
  ];

  @override
  void initState() {
    super.initState();
    _loadReminders();
    if (SessionContext.instance.isAuthenticated) {
      _loadNotifications();
    }
  }

  Future<void> _loadReminders() async {
    try {
      final raw = await _storage.read(key: _remindersKey);
      if (raw != null && raw.isNotEmpty) {
        final decoded = jsonDecode(raw);
        if (decoded is List && mounted) {
          setState(() {
            _reminders = decoded
                .whereType<Map>()
                .map((e) => e.map((k, v) => MapEntry('$k', '$v')))
                .toList();
          });
        }
      }
    } catch (_) {}
  }

  Future<void> _saveReminders() async {
    try {
      await _storage.write(key: _remindersKey, value: jsonEncode(_reminders));
    } catch (_) {}
  }

  Future<void> _loadNotifications() async {
    setState(() => _loading = true);
    try {
      final resp = await SuiteServices.instance.users.getNotifications();
      final raw = resp['notifications'] ?? resp['data'];
      if (raw is List && raw.isNotEmpty && mounted) {
        setState(() {
          _items = raw.map((e) {
            final m = Map<String, dynamic>.from(e as Map);
            return {
              'title': (m['title'] ?? 'Notification').toString(),
              'message': (m['message'] ?? m['body'] ?? '').toString(),
              'time': (m['created_at'] ?? m['time'] ?? 'Just now').toString(),
              'unread': m['is_read'] != true,
              'icon': Icons.notifications_active_outlined,
              'color': AppColors.skyBlue,
            };
          }).toList();
        });
      }
    } catch (_) {}
    if (mounted) setState(() => _loading = false);
  }

  Future<void> _triggerSosDialog() async {
    final noteCtrl = TextEditingController();
    final confirm = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Emergency SOS Alert'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Text(
              'Send an immediate SOS alert to Campus Security and Administrators?',
            ),
            const SizedBox(height: 12),
            TextField(
              controller: noteCtrl,
              decoration: const InputDecoration(
                hintText: 'Optional location or emergency note',
                border: OutlineInputBorder(),
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: Colors.redAccent,
              foregroundColor: Colors.white,
            ),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Send SOS'),
          ),
        ],
      ),
    );
    final note = noteCtrl.text.trim();
    noteCtrl.dispose();
    if (confirm != true || !mounted) return;

    try {
      await SuiteServices.instance.campus.sendSosAlert({
        'type': 'SOS',
        'user_id': SessionContext.instance.userId,
        'message': note.isEmpty ? 'Emergency SOS triggered from mobile app' : note,
      });
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Emergency SOS dispatched to campus security.')),
      );
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Could not dispatch SOS: $e')),
      );
    }
  }

  Future<void> _addReminderDialog() async {
    final titleCtrl = TextEditingController();
    String category = 'Fee Payment';

    final added = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: const Text('Add Smart Reminder'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              DropdownButtonFormField<String>(
                value: category,
                items: const [
                  DropdownMenuItem(value: 'Fee Payment', child: Text('Fee Payment')),
                  DropdownMenuItem(value: 'Class Session', child: Text('Class Session')),
                  DropdownMenuItem(value: 'School Event', child: Text('School Event')),
                  DropdownMenuItem(value: 'Custom', child: Text('Custom')),
                ],
                onChanged: (v) {
                  if (v != null) setDialogState(() => category = v);
                },
              ),
              const SizedBox(height: 12),
              TextField(
                controller: titleCtrl,
                decoration: const InputDecoration(
                  hintText: 'Reminder title (e.g. Pay Term 2 Tuition)',
                  border: OutlineInputBorder(),
                ),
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
              child: const Text('Save'),
            ),
          ],
        ),
      ),
    );

    final title = titleCtrl.text.trim();
    titleCtrl.dispose();
    if (added == true && title.isNotEmpty && mounted) {
      setState(() {
        _reminders.insert(0, {'category': category, 'title': title});
      });
      await _saveReminders();
    }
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
        title: const Text(
          'Notifications',
          style: TextStyle(
            color: AppColors.darkBlue,
            fontSize: 18,
            fontWeight: FontWeight.w900,
          ),
        ),
        actions: [
          IconButton(
            tooltip: 'Emergency SOS',
            icon: const Icon(Icons.sos_rounded, color: Colors.redAccent),
            onPressed: _triggerSosDialog,
          ),
          TextButton(
            onPressed: () => setState(() => _allRead = true),
            child: const Text(
              'Mark all read',
              style: TextStyle(
                  color: AppColors.skyBlue,
                  fontWeight: FontWeight.bold,
                  fontSize: 13),
            ),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _addReminderDialog,
        backgroundColor: AppColors.skyBlue,
        foregroundColor: Colors.white,
        icon: const Icon(Icons.alarm_add_outlined),
        label: const Text('Add Reminder'),
      ),
      body: Column(
        children: [
          if (_loading) const LinearProgressIndicator(),
          Expanded(
            child: ListView(
              physics: const BouncingScrollPhysics(),
              padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
              children: [
                if (_reminders.isNotEmpty) ...[
                  const Text(
                    'Smart Reminders',
                    style: TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w900,
                      color: AppColors.darkBlue,
                    ),
                  ),
                  const SizedBox(height: 10),
                  ..._reminders.asMap().entries.map((entry) {
                    final idx = entry.key;
                    final r = entry.value;
                    return Card(
                      margin: const EdgeInsets.only(bottom: 10),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(16),
                      ),
                      child: ListTile(
                        leading: const Icon(Icons.alarm, color: AppColors.skyBlue),
                        title: Text(r['title'] ?? '',
                            style: const TextStyle(fontWeight: FontWeight.w700)),
                        subtitle: Text(r['category'] ?? 'Reminder'),
                        trailing: IconButton(
                          icon: const Icon(Icons.delete_outline, size: 20),
                          onPressed: () async {
                            setState(() => _reminders.removeAt(idx));
                            await _saveReminders();
                          },
                        ),
                      ),
                    );
                  }),
                  const SizedBox(height: 16),
                ],
                ..._items.map((item) => Padding(
                      padding: const EdgeInsets.only(bottom: 12),
                      child: _buildNotificationItem(
                        title: item['title'] as String,
                        message: item['message'] as String,
                        time: item['time'] as String,
                        isUnread: !_allRead && (item['unread'] == true),
                        icon: item['icon'] as IconData,
                        iconColor: item['color'] as Color,
                      ),
                    )),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildNotificationItem({
    required String title,
    required String message,
    required String time,
    required bool isUnread,
    required IconData icon,
    required Color iconColor,
  }) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: isUnread ? Colors.white : Colors.white.withOpacity(0.75),
        borderRadius: BorderRadius.circular(24),
        border: isUnread
            ? Border.all(color: AppColors.skyBlue.withOpacity(0.3), width: 1.5)
            : null,
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.02),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: iconColor.withOpacity(0.1),
              shape: BoxShape.circle,
            ),
            child: Icon(icon, color: iconColor, size: 22),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Expanded(
                      child: Text(
                        title,
                        style: TextStyle(
                          fontSize: 15,
                          fontWeight:
                              isUnread ? FontWeight.w900 : FontWeight.bold,
                          color: AppColors.darkBlue,
                        ),
                      ),
                    ),
                    Text(
                      time,
                      style: TextStyle(
                        fontSize: 11,
                        color: isUnread
                            ? AppColors.skyBlue
                            : AppColors.darkBlue.withOpacity(0.4),
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                Text(
                  message,
                  style: TextStyle(
                    fontSize: 13,
                    color: AppColors.darkBlue.withOpacity(0.65),
                    height: 1.4,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
