import 'dart:async';
import 'package:flutter/material.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../home/presentation/widgets/dashboard_helpers.dart';

class ChatPage extends StatefulWidget {
  final String contactName;
  final String contactRole;
  final String avatarPath;
  final String recipientId;
  final String recipientEmail;

  const ChatPage({
    super.key,
    required this.contactName,
    required this.contactRole,
    required this.avatarPath,
    this.recipientId = '',
    this.recipientEmail = '',
  });

  @override
  State<ChatPage> createState() => _ChatPageState();
}

class _ChatPageState extends State<ChatPage> {
  final TextEditingController _msgController = TextEditingController();
  final ScrollController _scrollController = ScrollController();
  bool _sending = false;
  bool _loading = false;
  Timer? _pollTimer;
  List<Map<String, dynamic>> _messages = <Map<String, dynamic>>[];

  @override
  void initState() {
    super.initState();
    if (SessionContext.instance.isAuthenticated) {
      _loadMessages();
      final isTestBinding =
          WidgetsBinding.instance.runtimeType.toString().contains('Test');
      if (!isTestBinding) {
        _pollTimer = Timer.periodic(
          const Duration(seconds: 10),
          (_) => _loadMessages(),
        );
      }
    }
  }

  String _formatTime(String raw) {
    final dt = DateTime.tryParse(raw)?.toLocal();
    if (dt == null) return raw.isEmpty ? 'Synced' : raw;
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
    return '${months[dt.month - 1]} ${dt.day}, $hh:$mm';
  }

  void _scrollToBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!_scrollController.hasClients) return;
      _scrollController.animateTo(
        _scrollController.position.maxScrollExtent,
        duration: const Duration(milliseconds: 220),
        curve: Curves.easeOut,
      );
    });
  }

  Future<void> _loadMessages() async {
    if (!mounted) return;
    if (_messages.isEmpty) setState(() => _loading = true);
    try {
      final resp = await SuiteServices.instance.campus.getMessages(
        scope: 'direct',
        peerId: widget.recipientId,
        peerEmail: widget.recipientEmail,
        order: 'asc',
      );
      final raw = extractMapList(resp, ['messages', 'data']);
      final myId = SessionContext.instance.userId.trim();
      final myEmail = SessionContext.instance.email.trim().toLowerCase();

      final mapped = raw
          .map((m) {
            final senderId = (m['sender_id'] ?? '').toString().trim();
            final senderEmail =
                (m['sender_email'] ?? '').toString().trim().toLowerCase();
            final isMe = m['is_me'] == true ||
                (myId.isNotEmpty && senderId == myId) ||
                (myEmail.isNotEmpty && senderEmail == myEmail);
            return {
              'text': (m['body'] ?? m['message'] ?? '').toString(),
              'isMe': isMe,
              'time': _formatTime(
                  (m['created_at'] ?? m['time'] ?? '').toString()),
            };
          })
          .where((m) => (m['text'] as String).isNotEmpty)
          .toList();

      if (!mounted) return;
      final shouldScroll = mapped.length != _messages.length;
      setState(() {
        _messages = mapped;
      });
      if (shouldScroll) {
        _scrollToBottom();
      }
    } catch (_) {
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  void dispose() {
    _pollTimer?.cancel();
    _msgController.dispose();
    _scrollController.dispose();
    super.dispose();
  }

  Future<void> _sendMessage() async {
    final text = _msgController.text.trim();
    if (text.isEmpty || _sending) return;
    _msgController.clear();
    setState(() {
      _messages.add({'text': text, 'isMe': true, 'time': 'Now'});
      _sending = true;
    });
    _scrollToBottom();

    try {
      final session = SessionContext.instance;
      await SuiteServices.instance.campus.sendMessage({
        'sender_id': session.userId,
        'sender_email': session.email,
        'sender_name': session.fullName.isNotEmpty
            ? session.fullName
            : (session.email.isNotEmpty ? session.email : 'Mobile User'),
        'sender_role': session.role.label.toLowerCase(),
        'recipient_group': 'DIRECT',
        'recipient_id': widget.recipientId,
        'recipient_email': widget.recipientEmail,
        'recipient_name': widget.contactName,
        'body': text,
      });
      await _loadMessages();
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(e.message)));
    } catch (_) {
      // Message remains in local thread if offline
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8F9FC),
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0.5,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_ios_new_rounded,
              color: AppColors.darkBlue, size: 20),
          onPressed: () => Navigator.pop(context),
        ),
        title: Row(
          children: [
            CircleAvatar(
                radius: 18, backgroundImage: AssetImage(widget.avatarPath)),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(widget.contactName,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                          color: AppColors.darkBlue,
                          fontSize: 16,
                          fontWeight: FontWeight.w900)),
                  Text(widget.contactRole,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                          color: AppColors.darkBlue.withValues(alpha: 0.5),
                          fontSize: 12)),
                ],
              ),
            ),
          ],
        ),
      ),
      body: Column(
        children: [
          if (_loading) const LinearProgressIndicator(),
          Expanded(
            child: _messages.isEmpty
                ? Center(
                    child: Padding(
                      padding: const EdgeInsets.all(24),
                      child: Text(
                        'No messages with ${widget.contactName} yet. Start the conversation below.',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontSize: 13,
                          color: AppColors.darkBlue.withValues(alpha: 0.55),
                        ),
                      ),
                    ),
                  )
                : ListView.separated(
                    controller: _scrollController,
                    padding: const EdgeInsets.all(24),
                    physics: const BouncingScrollPhysics(),
                    itemCount: _messages.length,
                    separatorBuilder: (_, __) => const SizedBox(height: 16),
                    itemBuilder: (context, index) {
                      final m = _messages[index];
                      return _buildChatBubble(
                        m['text'] as String,
                        m['isMe'] == true,
                        m['time'] as String,
                      );
                    },
                  ),
          ),
          _buildMessageInput(),
        ],
      ),
    );
  }

  Widget _buildChatBubble(String message, bool isMe, String time) {
    return Align(
      alignment: isMe ? Alignment.centerRight : Alignment.centerLeft,
      child: Container(
        constraints: const BoxConstraints(maxWidth: 280),
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        decoration: BoxDecoration(
          color: isMe ? AppColors.skyBlue : Colors.white,
          borderRadius: BorderRadius.only(
            topLeft: const Radius.circular(20),
            topRight: const Radius.circular(20),
            bottomLeft: Radius.circular(isMe ? 20 : 4),
            bottomRight: Radius.circular(isMe ? 4 : 20),
          ),
          boxShadow: [
            BoxShadow(
                color: Colors.black.withValues(alpha: 0.05),
                blurRadius: 10,
                offset: const Offset(0, 4)),
          ],
        ),
        child: Column(
          crossAxisAlignment:
              isMe ? CrossAxisAlignment.end : CrossAxisAlignment.start,
          children: [
            Text(
              message,
              style: TextStyle(
                color: isMe ? Colors.white : AppColors.darkBlue,
                fontSize: 14,
                height: 1.4,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              time,
              style: TextStyle(
                color: isMe
                    ? Colors.white70
                    : AppColors.darkBlue.withValues(alpha: 0.4),
                fontSize: 10,
                fontWeight: FontWeight.bold,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildMessageInput() {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
      decoration: BoxDecoration(
        color: Colors.white,
        boxShadow: [
          BoxShadow(
              color: Colors.black.withValues(alpha: 0.05),
              blurRadius: 20,
              offset: const Offset(0, -5))
        ],
      ),
      child: SafeArea(
        child: Row(
          children: [
            Expanded(
              child: TextField(
                controller: _msgController,
                onSubmitted: (_) => _sendMessage(),
                decoration: InputDecoration(
                  hintText: 'Type a message...',
                  hintStyle: TextStyle(color: Colors.grey.shade400),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(24),
                    borderSide: BorderSide.none,
                  ),
                  filled: true,
                  fillColor: AppColors.darkBlue.withValues(alpha: 0.05),
                  contentPadding:
                      const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
                ),
              ),
            ),
            const SizedBox(width: 8),
            Container(
              decoration: const BoxDecoration(
                  color: AppColors.skyBlue, shape: BoxShape.circle),
              child: IconButton(
                icon: const Icon(Icons.send, color: Colors.white, size: 20),
                onPressed: _sending ? null : _sendMessage,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
