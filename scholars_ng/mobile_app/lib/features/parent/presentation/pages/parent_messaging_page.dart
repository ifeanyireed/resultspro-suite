import 'package:flutter/material.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import 'chat_page.dart';
import 'new_chat_page.dart';

class ParentMessagingPage extends StatefulWidget {
  final bool isTab;
  const ParentMessagingPage({super.key, this.isTab = false});

  @override
  State<ParentMessagingPage> createState() => _ParentMessagingPageState();
}

class _ParentMessagingPageState extends State<ParentMessagingPage> {
  String _selectedCategory = 'Teachers';
  bool _loading = false;

  List<Map<String, dynamic>> _threads = [
    {
      'id': 'msg-1',
      'category': 'Teachers',
      'name': 'Mrs. Grace',
      'role': 'Mathematics Teacher',
      'message': 'Sarah did great on her quiz today!',
      'time': '10:30 AM',
      'unread': 2,
      'avatar': 'assets/images/photo09.jpeg',
    },
    {
      'id': 'msg-2',
      'category': 'Teachers',
      'name': 'Mr. Johnson',
      'role': 'History Teacher',
      'message': 'Please review the attached project details.',
      'time': 'Yesterday',
      'unread': 0,
      'avatar': 'assets/images/photo01.jpeg',
    },
    {
      'id': 'msg-3',
      'category': 'Admin',
      'name': 'Bursary Desk',
      'role': 'School Administration',
      'message': 'Term 2 fee schedule is now available.',
      'time': 'Mon',
      'unread': 0,
      'avatar': 'assets/images/photo11.jpeg',
    },
    {
      'id': 'msg-4',
      'category': 'Admissions',
      'name': 'Admissions Office',
      'role': 'Enrollment & Intake',
      'message': 'New sibling transfer window opens next week.',
      'time': 'Fri',
      'unread': 0,
      'avatar': 'assets/images/photo10.jpeg',
    },
  ];

  @override
  void initState() {
    super.initState();
    if (SessionContext.instance.isAuthenticated) {
      _loadMessages();
    }
  }

  Future<void> _loadMessages() async {
    setState(() => _loading = true);
    try {
      final resp = await SuiteServices.instance.campus.getMessages();
      final raw = resp['messages'] ?? resp['threads'] ?? resp['data'];
      if (raw is List && raw.isNotEmpty && mounted) {
        setState(() {
          _threads = raw.map((e) {
            final m = Map<String, dynamic>.from(e as Map);
            return {
              'id': (m['id'] ?? m['recipient_id'] ?? '').toString(),
              'category': (m['category'] ?? 'Teachers').toString(),
              'name': (m['sender_name'] ?? m['recipient_name'] ?? 'Staff')
                  .toString(),
              'role': (m['role'] ?? 'School Staff').toString(),
              'message': (m['body'] ?? m['message'] ?? '').toString(),
              'time': (m['created_at'] ?? m['time'] ?? '').toString(),
              'unread': (m['unread_count'] as num?)?.toInt() ?? 0,
              'avatar': 'assets/images/photo09.jpeg',
            };
          }).toList();
        });
      }
    } catch (_) {}
    if (mounted) setState(() => _loading = false);
  }

  @override
  Widget build(BuildContext context) {
    final visible = _threads
        .where((t) =>
            t['category'].toString().toLowerCase() ==
            _selectedCategory.toLowerCase())
        .toList();

    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        elevation: 0,
        centerTitle: true,
        automaticallyImplyLeading: !widget.isTab,
        leading: widget.isTab
            ? null
            : IconButton(
                icon: const Icon(Icons.arrow_back_ios_new_rounded,
                    color: AppColors.darkBlue, size: 20),
                onPressed: () => Navigator.pop(context),
              ),
        title: const Text('Messaging',
            style: TextStyle(
                color: AppColors.darkBlue,
                fontSize: 18,
                fontWeight: FontWeight.w900)),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh, color: AppColors.darkBlue),
            onPressed: _loading ? null : _loadMessages,
          ),
        ],
      ),
      body: Column(
        children: [
          if (_loading) const LinearProgressIndicator(),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 8),
            child: Row(
              children: [
                Expanded(child: _buildTab('Teachers')),
                const SizedBox(width: 12),
                Expanded(child: _buildTab('Admin')),
                const SizedBox(width: 12),
                Expanded(child: _buildTab('Admissions')),
              ],
            ),
          ),
          const SizedBox(height: 16),
          Expanded(
            child: ListView.separated(
              physics: const BouncingScrollPhysics(),
              padding: const EdgeInsets.symmetric(horizontal: 24),
              itemCount: visible.length,
              separatorBuilder: (_, __) => const SizedBox(height: 16),
              itemBuilder: (context, index) {
                final t = visible[index];
                return InkWell(
                  borderRadius: BorderRadius.circular(24),
                  onTap: () {
                    Navigator.push(
                      context,
                      MaterialPageRoute(
                        builder: (_) => ChatPage(
                          contactName: t['name'] as String,
                          contactRole: t['role'] as String,
                          avatarPath: t['avatar'] as String,
                          recipientId: t['id'] as String,
                        ),
                      ),
                    );
                  },
                  child: _buildChatRow(
                    t['name'] as String,
                    t['role'] as String,
                    t['message'] as String,
                    t['time'] as String,
                    t['unread'] as int,
                    t['avatar'] as String,
                  ),
                );
              },
            ),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton(
        onPressed: () {
          Navigator.push(
            context,
            MaterialPageRoute(builder: (_) => const NewChatPage()),
          );
        },
        backgroundColor: AppColors.skyBlue,
        foregroundColor: Colors.white,
        elevation: 4,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        child: const Icon(Icons.edit_outlined, size: 28),
      ),
    );
  }

  Widget _buildTab(String title) {
    final isSelected = _selectedCategory == title;
    return GestureDetector(
      onTap: () => setState(() => _selectedCategory = title),
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 12),
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: isSelected ? AppColors.skyBlue : Colors.white,
          borderRadius: BorderRadius.circular(20),
          boxShadow: isSelected
              ? [
                  BoxShadow(
                      color: AppColors.skyBlue.withOpacity(0.3),
                      blurRadius: 10,
                      offset: const Offset(0, 4))
                ]
              : [],
        ),
        child: Text(
          title,
          style: TextStyle(
            color:
                isSelected ? Colors.white : AppColors.darkBlue.withOpacity(0.6),
            fontWeight: isSelected ? FontWeight.bold : FontWeight.w600,
            fontSize: 13,
          ),
        ),
      ),
    );
  }

  Widget _buildChatRow(String name, String role, String message, String time,
      int unreadCount, String avatarPath) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(24),
        boxShadow: [
          BoxShadow(
              color: Colors.black.withOpacity(0.02),
              blurRadius: 10,
              offset: const Offset(0, 5))
        ],
      ),
      child: Row(
        children: [
          CircleAvatar(radius: 26, backgroundImage: AssetImage(avatarPath)),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(name,
                        style: const TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.bold,
                            color: AppColors.darkBlue)),
                    Text(time,
                        style: TextStyle(
                            fontSize: 12,
                            fontWeight: unreadCount > 0
                                ? FontWeight.bold
                                : FontWeight.normal,
                            color: unreadCount > 0
                                ? AppColors.skyBlue
                                : Colors.grey)),
                  ],
                ),
                const SizedBox(height: 2),
                Text(role,
                    style: TextStyle(
                        fontSize: 11,
                        color: AppColors.skyBlue.withOpacity(0.8),
                        fontWeight: FontWeight.bold)),
                const SizedBox(height: 6),
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        message,
                        style: TextStyle(
                            fontSize: 13,
                            color: AppColors.darkBlue
                                .withOpacity(unreadCount > 0 ? 0.9 : 0.5),
                            fontWeight: unreadCount > 0
                                ? FontWeight.w600
                                : FontWeight.normal),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    if (unreadCount > 0) ...[
                      const SizedBox(width: 8),
                      Container(
                        padding: const EdgeInsets.all(6),
                        decoration: const BoxDecoration(
                            color: AppColors.skyBlue, shape: BoxShape.circle),
                        child: Text(unreadCount.toString(),
                            style: const TextStyle(
                                color: Colors.white,
                                fontSize: 10,
                                fontWeight: FontWeight.bold)),
                      ),
                    ]
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
