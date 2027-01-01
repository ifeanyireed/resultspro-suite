import 'dart:async';
import 'dart:io';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:path_provider/path_provider.dart';
import 'package:url_launcher/url_launcher.dart';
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
  bool _uploading = false;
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

      bool hasUnreadIncoming = false;
      final mapped = raw
          .map((m) {
            final senderId = (m['sender_id'] ?? '').toString().trim();
            final senderEmail =
                (m['sender_email'] ?? '').toString().trim().toLowerCase();
            final isMe = m['is_me'] == true ||
                (myId.isNotEmpty && senderId == myId) ||
                (myEmail.isNotEmpty && senderEmail == myEmail);
            final isRead = m['is_read'] == true ||
                (m['delivery_status'] ?? '').toString().toUpperCase() ==
                    'READ';
            if (!isMe && !isRead) {
              hasUnreadIncoming = true;
            }
            return {
              'text': (m['body'] ?? m['message'] ?? '').toString(),
              'isMe': isMe,
              'time': _formatTime(
                  (m['created_at'] ?? m['time'] ?? '').toString()),
              'attachment_url': (m['attachment_url'] ?? '').toString(),
              'attachment_type': (m['attachment_type'] ?? '').toString(),
              'attachment_name': (m['attachment_name'] ?? '').toString(),
            };
          })
          .where((m) =>
              (m['text'] as String).isNotEmpty ||
              (m['attachment_url'] as String).isNotEmpty)
          .toList();

      if (hasUnreadIncoming) {
        unawaited(
          SuiteServices.instance.campus
              .markMessageThreadRead(
                peerId: widget.recipientId,
                peerEmail: widget.recipientEmail,
              )
              .catchError((_) => <String, dynamic>{}),
        );
      }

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

  Future<void> _sendMessage({
    String? attachmentUrl,
    String? attachmentType,
    String? attachmentName,
  }) async {
    final text = _msgController.text.trim();
    final hasAtt = attachmentUrl != null && attachmentUrl.isNotEmpty;
    if ((text.isEmpty && !hasAtt) || _sending) return;
    _msgController.clear();

    final displayBody = text.isNotEmpty
        ? text
        : (attachmentType == 'pdf' ? 'Sent a PDF document' : 'Sent a photo');

    setState(() {
      _messages.add({
        'text': displayBody,
        'isMe': true,
        'time': 'Now',
        'attachment_url': attachmentUrl ?? '',
        'attachment_type': attachmentType ?? '',
        'attachment_name': attachmentName ?? '',
      });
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
        'body': displayBody,
        if (hasAtt) 'attachment_url': attachmentUrl,
        if (hasAtt && attachmentType != null) 'attachment_type': attachmentType,
        if (hasAtt && attachmentName != null) 'attachment_name': attachmentName,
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

  Future<void> _pickAndSendPhoto(ImageSource source) async {
    try {
      final picked =
          await ImagePicker().pickImage(source: source, imageQuality: 85);
      if (picked == null || !mounted) return;
      setState(() => _uploading = true);
      final resp =
          await SuiteServices.instance.users.uploadCampusChatFile(picked.path);
      final url = (resp['url'] ?? '').toString();
      if (url.isNotEmpty) {
        await _sendMessage(
          attachmentUrl: url,
          attachmentType: 'image',
          attachmentName: (resp['filename'] ?? picked.name).toString(),
        );
      }
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Photo upload failed: $e')),
      );
    } finally {
      if (mounted) setState(() => _uploading = false);
    }
  }

  Future<void> _openPdfPickerSheet() async {
    List<File> savedPdfs = [];
    try {
      final dir = await getApplicationDocumentsDirectory();
      savedPdfs = dir
          .listSync()
          .whereType<File>()
          .where((f) => f.path.toLowerCase().endsWith('.pdf'))
          .toList();
    } catch (_) {}

    if (!mounted) return;
    final nameCtrl = TextEditingController();
    final urlCtrl = TextEditingController();

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => Padding(
        padding: EdgeInsets.fromLTRB(
          20,
          18,
          20,
          MediaQuery.of(ctx).viewInsets.bottom + 24,
        ),
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Attach PDF Document',
                style: TextStyle(
                  fontSize: 17,
                  fontWeight: FontWeight.w800,
                  color: AppColors.darkBlue,
                ),
              ),
              const SizedBox(height: 8),
              if (savedPdfs.isNotEmpty) ...[
                const Text(
                  'Saved Device PDFs (e.g. Report Cards)',
                  style: TextStyle(
                    fontSize: 12.5,
                    fontWeight: FontWeight.w700,
                    color: AppColors.textSecondary,
                  ),
                ),
                const SizedBox(height: 6),
                ...savedPdfs.take(4).map((f) {
                  final fname = f.path.split('/').last;
                  return ListTile(
                    dense: true,
                    contentPadding: EdgeInsets.zero,
                    leading: const Icon(
                      Icons.picture_as_pdf_outlined,
                      color: Colors.redAccent,
                    ),
                    title: Text(fname, overflow: TextOverflow.ellipsis),
                    trailing: const Icon(Icons.upload_rounded, size: 18),
                    onTap: () async {
                      Navigator.pop(ctx);
                      setState(() => _uploading = true);
                      try {
                        final resp = await SuiteServices.instance.users
                            .uploadCampusChatFile(f.path);
                        final url = (resp['url'] ?? '').toString();
                        if (url.isNotEmpty) {
                          await _sendMessage(
                            attachmentUrl: url,
                            attachmentType: 'pdf',
                            attachmentName: fname,
                          );
                        }
                      } catch (e) {
                        if (!mounted) return;
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(content: Text('PDF upload failed: $e')),
                        );
                      } finally {
                        if (mounted) setState(() => _uploading = false);
                      }
                    },
                  );
                }),
                const Divider(height: 20),
              ],
              const Text(
                'Or Attach PDF Link (HTTPS)',
                style: TextStyle(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w700,
                  color: AppColors.textSecondary,
                ),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: nameCtrl,
                decoration: const InputDecoration(
                  labelText: 'PDF Display Name',
                  border: OutlineInputBorder(),
                ),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: urlCtrl,
                decoration: const InputDecoration(
                  labelText: 'PDF HTTPS URL',
                  border: OutlineInputBorder(),
                ),
              ),
              const SizedBox(height: 12),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed: () {
                    final u = urlCtrl.text.trim();
                    if (!u.startsWith('https://') && !u.startsWith('http://')) {
                      return;
                    }
                    final n = nameCtrl.text.trim().isNotEmpty
                        ? nameCtrl.text.trim()
                        : 'Document.pdf';
                    Navigator.pop(ctx);
                    _sendMessage(
                      attachmentUrl: u,
                      attachmentType: 'pdf',
                      attachmentName: n,
                    );
                  },
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.skyBlue,
                    foregroundColor: Colors.white,
                    shape: const StadiumBorder(),
                  ),
                  child: const Text('Send PDF Link'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
    nameCtrl.dispose();
    urlCtrl.dispose();
  }

  void _showAttachmentMenu() {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              ListTile(
                leading: const Icon(Icons.photo_library_outlined,
                    color: AppColors.skyBlue),
                title: const Text('Photo from Gallery'),
                subtitle: const Text('JPEG, PNG, or WebP (max 5 MB)'),
                onTap: () {
                  Navigator.pop(ctx);
                  _pickAndSendPhoto(ImageSource.gallery);
                },
              ),
              ListTile(
                leading: const Icon(Icons.camera_alt_outlined,
                    color: AppColors.skyBlue),
                title: const Text('Take Photo'),
                onTap: () {
                  Navigator.pop(ctx);
                  _pickAndSendPhoto(ImageSource.camera);
                },
              ),
              ListTile(
                leading: const Icon(Icons.picture_as_pdf_outlined,
                    color: Colors.redAccent),
                title: const Text('Attach PDF Document'),
                subtitle: const Text('Report cards or circulars (PDF only)'),
                onTap: () {
                  Navigator.pop(ctx);
                  _openPdfPickerSheet();
                },
              ),
            ],
          ),
        ),
      ),
    );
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
          if (_loading || _uploading) const LinearProgressIndicator(),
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
                        attUrl: (m['attachment_url'] ?? '') as String,
                        attType: (m['attachment_type'] ?? '') as String,
                        attName: (m['attachment_name'] ?? '') as String,
                      );
                    },
                  ),
          ),
          _buildMessageInput(),
        ],
      ),
    );
  }

  Widget _buildChatBubble(
    String message,
    bool isMe,
    String time, {
    String attUrl = '',
    String attType = '',
    String attName = '',
  }) {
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
              offset: const Offset(0, 4),
            ),
          ],
        ),
        child: Column(
          crossAxisAlignment:
              isMe ? CrossAxisAlignment.end : CrossAxisAlignment.start,
          children: [
            if (attUrl.isNotEmpty && attType == 'image') ...[
              GestureDetector(
                onTap: () => showDialog<void>(
                  context: context,
                  builder: (_) => Dialog(
                    backgroundColor: Colors.black,
                    child: InteractiveViewer(
                      child: Image.network(attUrl, fit: BoxFit.contain),
                    ),
                  ),
                ),
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(12),
                  child: Image.network(
                    attUrl,
                    width: 230,
                    height: 150,
                    fit: BoxFit.cover,
                    errorBuilder: (_, __, ___) => const Icon(
                      Icons.broken_image_outlined,
                      color: Colors.white70,
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 8),
            ],
            if (attUrl.isNotEmpty && attType == 'pdf') ...[
              InkWell(
                onTap: () async {
                  final uri = Uri.tryParse(attUrl);
                  if (uri != null && await canLaunchUrl(uri)) {
                    await launchUrl(uri, mode: LaunchMode.externalApplication);
                  }
                },
                child: Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                  decoration: BoxDecoration(
                    color: isMe
                        ? Colors.white.withValues(alpha: 0.18)
                        : const Color(0xFFF1F5F9),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(
                        Icons.picture_as_pdf_outlined,
                        size: 18,
                        color: isMe ? Colors.white : Colors.redAccent,
                      ),
                      const SizedBox(width: 6),
                      Flexible(
                        child: Text(
                          attName.isNotEmpty ? attName : 'PDF Document',
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontSize: 12.5,
                            fontWeight: FontWeight.w700,
                            color: isMe ? Colors.white : AppColors.darkBlue,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 8),
            ],
            if (message.isNotEmpty)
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
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 14),
      decoration: BoxDecoration(
        color: Colors.white,
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.05),
            blurRadius: 20,
            offset: const Offset(0, -5),
          )
        ],
      ),
      child: SafeArea(
        child: Row(
          children: [
            IconButton(
              tooltip: 'Attach Photo or PDF',
              icon: const Icon(
                Icons.attach_file_rounded,
                color: AppColors.skyBlue,
              ),
              onPressed: _uploading || _sending ? null : _showAttachmentMenu,
            ),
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
                color: AppColors.skyBlue,
                shape: BoxShape.circle,
              ),
              child: IconButton(
                icon: const Icon(Icons.send, color: Colors.white, size: 20),
                onPressed: _sending ? null : () => _sendMessage(),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
