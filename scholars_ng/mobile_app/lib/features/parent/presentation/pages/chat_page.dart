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

  const ChatPage({
    super.key,
    required this.contactName,
    required this.contactRole,
    required this.avatarPath,
    this.recipientId = '',
  });

  @override
  State<ChatPage> createState() => _ChatPageState();
}

class _ChatPageState extends State<ChatPage> {
  final TextEditingController _msgController = TextEditingController();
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

  Future<void> _loadMessages() async {
    if (!mounted) return;
    if (_messages.isEmpty) setState(() => _loading = true);
    try {
      final resp = await SuiteServices.instance.campus.getMessages();
      final raw = extractMapList(resp, ['messages', 'data']);
      final myId = SessionContext.instance.userId;
      final filtered = raw.where((m) {
        if (widget.recipientId.isEmpty) return true;
        final senderId = (m['sender_id'] ?? '').toString();
        final recipientId = (m['recipient_id'] ?? '').toString();
        return senderId == widget.recipientId || recipientId == widget.recipientId;
      }).map((m) {
        final senderId = (m['sender_id'] ?? '').toString();
        return {
          'text': (m['body'] ?? m['message'] ?? '').toString(),
          'isMe': myId.isNotEmpty && senderId == myId,
          'time': (m['created_at'] ?? m['time'] ?? 'Synced').toString(),
        };
      }).where((m) => (m['text'] as String).isNotEmpty).toList();

      if (!mounted) return;
      setState(() {
        _messages = filtered;
      });
    } catch (_) {
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  void dispose() {
    _pollTimer?.cancel();
    _msgController.dispose();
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
    try {
      await SuiteServices.instance.campus.sendMessage({
        'recipient_id': widget.recipientId,
        'recipient_name': widget.contactName,
        'body': text,
      });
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
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(widget.contactName,
                    style: const TextStyle(
                        color: AppColors.darkBlue,
                        fontSize: 16,
                        fontWeight: FontWeight.w900)),
                Text(widget.contactRole,
                    style: TextStyle(
                        color: AppColors.darkBlue.withOpacity(0.5),
                        fontSize: 12)),
              ],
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
                color: Colors.black.withOpacity(0.05),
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
                color:
                    isMe ? Colors.white70 : AppColors.darkBlue.withOpacity(0.4),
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
              color: Colors.black.withOpacity(0.05),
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
                  fillColor: AppColors.darkBlue.withOpacity(0.05),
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
