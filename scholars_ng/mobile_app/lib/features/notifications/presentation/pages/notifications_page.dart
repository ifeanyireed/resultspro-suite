import 'package:flutter/material.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';

class NotificationsPage extends StatefulWidget {
  const NotificationsPage({super.key});

  @override
  State<NotificationsPage> createState() => _NotificationsPageState();
}

class _NotificationsPageState extends State<NotificationsPage> {
  bool _allRead = false;
  bool _loading = false;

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
    if (SessionContext.instance.isAuthenticated) {
      _loadNotifications();
    }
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
      body: Column(
        children: [
          if (_loading) const LinearProgressIndicator(),
          Expanded(
            child: ListView.separated(
              physics: const BouncingScrollPhysics(),
              padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
              itemCount: _items.length,
              separatorBuilder: (_, __) => const SizedBox(height: 12),
              itemBuilder: (context, index) {
                final item = _items[index];
                return _buildNotificationItem(
                  title: item['title'] as String,
                  message: item['message'] as String,
                  time: item['time'] as String,
                  isUnread: !_allRead && (item['unread'] == true),
                  icon: item['icon'] as IconData,
                  iconColor: item['color'] as Color,
                );
              },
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
