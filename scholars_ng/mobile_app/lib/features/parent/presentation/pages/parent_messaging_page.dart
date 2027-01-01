import 'package:flutter/material.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/modern_page_chrome.dart';
import '../../../home/presentation/widgets/dashboard_helpers.dart';
import 'chat_page.dart';
import 'new_chat_page.dart';

class ParentMessagingPage extends StatefulWidget {
  final bool isTab;
  const ParentMessagingPage({super.key, this.isTab = false});

  @override
  State<ParentMessagingPage> createState() => _ParentMessagingPageState();
}

class _ParentMessagingPageState extends State<ParentMessagingPage> {
  String _selectedCategory = 'All';
  bool _loading = false;
  List<Map<String, dynamic>> _threads = <Map<String, dynamic>>[];
  List<Map<String, dynamic>> _broadcasts = <Map<String, dynamic>>[];

  @override
  void initState() {
    super.initState();
    if (SessionContext.instance.isAuthenticated) {
      _loadMessages();
    }
  }

  String _classifyCategory(String role) {
    final r = role.toLowerCase();
    if (r.contains('teacher') || r.contains('tutor') || r.contains('faculty')) {
      return 'Teachers';
    }
    if (r.contains('parent') || r.contains('guardian')) {
      return 'Parents';
    }
    return 'Admin';
  }

  String _formatTime(String raw) {
    final dt = DateTime.tryParse(raw)?.toLocal();
    if (dt == null) return raw;
    final now = DateTime.now();
    final hh = dt.hour.toString().padLeft(2, '0');
    final mm = dt.minute.toString().padLeft(2, '0');
    if (dt.year == now.year && dt.month == now.month && dt.day == now.day) {
      return '$hh:$mm';
    }
    const months = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ];
    return '${months[dt.month - 1]} ${dt.day}';
  }

  Future<void> _loadMessages() async {
    if (!mounted) return;
    setState(() => _loading = true);
    try {
      final responses = await Future.wait([
        SuiteServices.instance.campus.getMessages(scope: 'direct'),
        SuiteServices.instance.campus
            .getMessages(scope: 'broadcast')
            .catchError((_) => <String, dynamic>{}),
      ]);
      final raw = extractMapList(responses[0], ['messages', 'threads', 'data']);
      final rawBroadcasts =
          extractMapList(responses[1], ['messages', 'threads', 'data']);
      final myId = SessionContext.instance.userId.trim();
      final myEmail = SessionContext.instance.email.trim().toLowerCase();

      final Map<String, Map<String, dynamic>> grouped = {};
      for (final m in raw) {
        final senderId = (m['sender_id'] ?? '').toString().trim();
        final senderEmail =
            (m['sender_email'] ?? '').toString().trim().toLowerCase();
        final senderName = (m['sender_name'] ?? 'Staff').toString().trim();
        final senderRole =
            (m['sender_role'] ?? m['role'] ?? 'School Staff').toString();

        final recipientId = (m['recipient_id'] ?? '').toString().trim();
        final recipientEmail =
            (m['recipient_email'] ?? '').toString().trim().toLowerCase();
        final recipientName =
            (m['recipient_name'] ?? 'Recipient').toString().trim();

        final isMe = m['is_me'] == true ||
            (myId.isNotEmpty && senderId == myId) ||
            (myEmail.isNotEmpty && senderEmail == myEmail);
        final isRead = m['is_read'] == true ||
            (m['delivery_status'] ?? '').toString().toUpperCase() == 'READ';

        final peerId = isMe ? recipientId : senderId;
        final peerEmail = isMe ? recipientEmail : senderEmail;
        final peerName = isMe
            ? (recipientName.isNotEmpty ? recipientName : 'Recipient')
            : (senderName.isNotEmpty ? senderName : 'Staff');
        final peerRole = isMe ? 'School Contact' : senderRole;

        final threadKey = peerEmail.isNotEmpty
            ? peerEmail
            : (peerId.isNotEmpty ? peerId : peerName.toLowerCase());

        if (grouped.containsKey(threadKey)) {
          if (!isMe && !isRead) {
            grouped[threadKey]!['unread'] =
                (grouped[threadKey]!['unread'] as int) + 1;
          }
          continue; // GET returns newest first (DESC)
        }

        grouped[threadKey] = {
          'peerId': peerId,
          'peerEmail': peerEmail,
          'category': _classifyCategory(peerRole),
          'name': peerName,
          'role': peerRole,
          'message': (m['body'] ?? m['message'] ?? '').toString(),
          'time': _formatTime(
              (m['created_at'] ?? m['time'] ?? '').toString()),
          'unread': (!isMe && !isRead) ? 1 : 0,
          'avatar': 'assets/images/photo09.jpeg',
        };
      }

      if (!mounted) return;
      setState(() {
        _threads = grouped.values.toList();
        _broadcasts = rawBroadcasts;
      });
    } catch (_) {
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _openNewChat() async {
    await Navigator.push(
      context,
      MaterialPageRoute(builder: (_) => const NewChatPage()),
    );
    if (mounted && SessionContext.instance.isAuthenticated) {
      _loadMessages();
    }
  }

  @override
  Widget build(BuildContext context) {
    final visible = _selectedCategory == 'All'
        ? _threads
        : _threads
            .where((t) =>
                t['category'].toString().toLowerCase() ==
                _selectedCategory.toLowerCase())
            .toList();

    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: ModernSubpageAppBar(
        title: 'Messaging',
        showBack: !widget.isTab,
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
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 8),
            child: Row(
              children: [
                _buildTab('All'),
                const SizedBox(width: 8),
                _buildTab('Teachers'),
                const SizedBox(width: 8),
                _buildTab('Admin'),
                const SizedBox(width: 8),
                _buildTab('Parents'),
                const SizedBox(width: 8),
                _buildTab('Broadcasts'),
              ],
            ),
          ),
          const SizedBox(height: 16),
          Expanded(
            child: _selectedCategory == 'Broadcasts'
                ? _buildBroadcastsList()
                : _buildDirectThreadsList(visible),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton(
        onPressed: _openNewChat,
        backgroundColor: AppColors.skyBlue,
        foregroundColor: Colors.white,
        elevation: 4,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        child: const Icon(Icons.edit_outlined, size: 28),
      ),
    );
  }

  Widget _buildDirectThreadsList(List<Map<String, dynamic>> visible) {
    if (!_loading && visible.isEmpty) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                Icons.chat_bubble_outline_rounded,
                size: 48,
                color: AppColors.darkBlue.withValues(alpha: 0.25),
              ),
              const SizedBox(height: 12),
              Text(
                'No direct conversations yet.',
                style: TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.w700,
                  color: AppColors.darkBlue.withValues(alpha: 0.75),
                ),
              ),
              const SizedBox(height: 6),
              Text(
                'Tap below to start a private conversation with a teacher or school administrator.',
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: 13,
                  color: AppColors.darkBlue.withValues(alpha: 0.5),
                ),
              ),
              const SizedBox(height: 16),
              ElevatedButton.icon(
                onPressed: _openNewChat,
                icon: const Icon(Icons.edit_outlined, size: 18),
                label: const Text('Start a conversation'),
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.skyBlue,
                  foregroundColor: Colors.white,
                  shape: const StadiumBorder(),
                ),
              ),
            ],
          ),
        ),
      );
    }
    return RefreshIndicator(
      onRefresh: _loadMessages,
      child: ListView.separated(
        physics: const AlwaysScrollableScrollPhysics(
          parent: BouncingScrollPhysics(),
        ),
        padding: const EdgeInsets.symmetric(horizontal: 24),
        itemCount: visible.length,
        separatorBuilder: (_, __) => const SizedBox(height: 16),
        itemBuilder: (context, index) {
          final t = visible[index];
          return InkWell(
            borderRadius: BorderRadius.circular(24),
            onTap: () async {
              await Navigator.push(
                context,
                MaterialPageRoute(
                  builder: (_) => ChatPage(
                    contactName: t['name'] as String,
                    contactRole: t['role'] as String,
                    avatarPath: t['avatar'] as String,
                    recipientId: t['peerId'] as String,
                    recipientEmail: t['peerEmail'] as String,
                  ),
                ),
              );
              if (mounted && SessionContext.instance.isAuthenticated) {
                _loadMessages();
              }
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
    );
  }

  Widget _buildBroadcastsList() {
    if (!_loading && _broadcasts.isEmpty) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Text(
            'No class announcements or school broadcasts yet.',
            textAlign: TextAlign.center,
            style: TextStyle(
              fontSize: 13.5,
              color: AppColors.darkBlue.withValues(alpha: 0.55),
            ),
          ),
        ),
      );
    }
    return RefreshIndicator(
      onRefresh: _loadMessages,
      child: ListView.separated(
        physics: const AlwaysScrollableScrollPhysics(
          parent: BouncingScrollPhysics(),
        ),
        padding: const EdgeInsets.symmetric(horizontal: 24),
        itemCount: _broadcasts.length,
        separatorBuilder: (_, __) => const SizedBox(height: 12),
        itemBuilder: (ctx, i) {
          final b = _broadcasts[i];
          final classArm = (b['class_arm_name'] ?? '').toString().trim();
          final attType = (b['attachment_type'] ?? '').toString();
          final attName = (b['attachment_name'] ?? '').toString();
          return Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(20),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        (b['subject'] ?? b['title'] ?? 'Campus Broadcast')
                            .toString(),
                        style: const TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w800,
                          color: AppColors.darkBlue,
                        ),
                      ),
                    ),
                    Text(
                      _formatTime((b['created_at'] ?? '').toString()),
                      style: const TextStyle(fontSize: 11, color: Colors.grey),
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                Text(
                  classArm.isNotEmpty
                      ? '${b['sender_name'] ?? 'School'} • $classArm'
                      : '${b['sender_name'] ?? 'School'} • ${b['recipient_group'] ?? 'ALL'}',
                  style: TextStyle(
                    fontSize: 11.5,
                    fontWeight: FontWeight.w700,
                    color: AppColors.skyBlue.withValues(alpha: 0.85),
                  ),
                ),
                const SizedBox(height: 8),
                Text(
                  (b['body'] ?? b['message'] ?? '').toString(),
                  style: TextStyle(
                    fontSize: 13,
                    color: AppColors.darkBlue.withValues(alpha: 0.8),
                  ),
                ),
                if (attType.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  Chip(
                    avatar: Icon(
                      attType == 'pdf'
                          ? Icons.picture_as_pdf_outlined
                          : Icons.image_outlined,
                      size: 16,
                    ),
                    label: Text(
                      attName.isNotEmpty ? attName : attType.toUpperCase(),
                      style: const TextStyle(fontSize: 11.5),
                    ),
                  ),
                ],
              ],
            ),
          );
        },
      ),
    );
  }

  Widget _buildTab(String title) {
    final isSelected = _selectedCategory == title;
    return GestureDetector(
      onTap: () => setState(() => _selectedCategory = title),
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 16),
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: isSelected ? AppColors.skyBlue : Colors.white,
          borderRadius: BorderRadius.circular(20),
          boxShadow: isSelected
              ? [
                  BoxShadow(
                      color: AppColors.skyBlue.withValues(alpha: 0.3),
                      blurRadius: 10,
                      offset: const Offset(0, 4))
                ]
              : [],
        ),
        child: Text(
          title,
          style: TextStyle(
            color: isSelected
                ? Colors.white
                : AppColors.darkBlue.withValues(alpha: 0.6),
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
              color: Colors.black.withValues(alpha: 0.02),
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
                    Expanded(
                      child: Text(name,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.bold,
                              color: AppColors.darkBlue)),
                    ),
                    const SizedBox(width: 8),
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
                        color: AppColors.skyBlue.withValues(alpha: 0.8),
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
                                .withValues(alpha: unreadCount > 0 ? 0.9 : 0.5),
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
