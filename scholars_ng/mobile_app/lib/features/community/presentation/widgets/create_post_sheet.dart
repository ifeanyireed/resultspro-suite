import 'dart:io';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/theme/app_colors.dart';
import '../../data/campus_feed_models.dart';

Future<FeedPost?> showCreatePostSheet(
  BuildContext context, {
  required bool isStaff,
}) {
  return showModalBottomSheet<FeedPost>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.white,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
    ),
    builder: (_) => _CreatePostSheetBody(isStaff: isStaff),
  );
}

class _CreatePostSheetBody extends StatefulWidget {
  final bool isStaff;
  const _CreatePostSheetBody({required this.isStaff});

  @override
  State<_CreatePostSheetBody> createState() => _CreatePostSheetBodyState();
}

class _CreatePostSheetBodyState extends State<_CreatePostSheetBody> {
  final _titleCtrl = TextEditingController();
  final _bodyCtrl = TextEditingController();
  final _eventDateCtrl = TextEditingController();
  final _eventTimeCtrl = TextEditingController();
  final _locationCtrl = TextEditingController();
  final _pollQuestionCtrl = TextEditingController();
  final _pdfNameCtrl = TextEditingController();
  final _pdfUrlCtrl = TextEditingController();
  final List<TextEditingController> _pollOptionCtrls = [
    TextEditingController(),
    TextEditingController(),
  ];

  final List<XFile> _pickedImages = [];
  String _postType = 'NEWS';
  String _audience = 'ALL';
  bool _isOfficial = false;
  bool _isPinned = false;
  bool _isPublicWebsite = false;
  bool _commentsEnabled = true;
  bool _rsvpEnabled = true;
  bool _submitting = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _isOfficial = widget.isStaff;
  }

  @override
  void dispose() {
    _titleCtrl.dispose();
    _bodyCtrl.dispose();
    _eventDateCtrl.dispose();
    _eventTimeCtrl.dispose();
    _locationCtrl.dispose();
    _pollQuestionCtrl.dispose();
    _pdfNameCtrl.dispose();
    _pdfUrlCtrl.dispose();
    for (final c in _pollOptionCtrls) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _pickImages() async {
    try {
      final picked = await ImagePicker().pickMultiImage(imageQuality: 85);
      if (picked.isEmpty) return;
      setState(() {
        for (final img in picked) {
          if (_pickedImages.length < 4) {
            _pickedImages.add(img);
          }
        }
      });
    } catch (e) {
      setState(() => _error = 'Unable to pick images: $e');
    }
  }

  Future<void> _submit() async {
    final title = _titleCtrl.text.trim();
    final body = _bodyCtrl.text.trim();
    if (title.isEmpty) {
      setState(() => _error = 'Please enter a headline or title.');
      return;
    }

    List<String> pollOptions = const [];
    if (_postType == 'POLL') {
      pollOptions = _pollOptionCtrls
          .map((c) => c.text.trim())
          .where((s) => s.isNotEmpty)
          .toList();
      if (pollOptions.length < 2) {
        setState(() => _error = 'Polls require at least 2 options.');
        return;
      }
    }

    setState(() {
      _submitting = true;
      _error = null;
    });

    try {
      final media = <Map<String, dynamic>>[];
      for (final file in _pickedImages) {
        final uploadResp =
            await SuiteServices.instance.users.uploadCampusFeedFile(file.path);
        final url = (uploadResp['url'] ?? '').toString();
        if (url.isNotEmpty) {
          media.add({
            'type': 'image',
            'url': url,
            'name': uploadResp['filename'] ?? file.name,
            if (uploadResp['size_bytes'] != null)
              'size_bytes': uploadResp['size_bytes'],
          });
        }
      }

      final pdfUrl = _pdfUrlCtrl.text.trim();
      if (pdfUrl.isNotEmpty) {
        media.add({
          'type': 'pdf',
          'url': pdfUrl,
          'name': _pdfNameCtrl.text.trim().isNotEmpty
              ? _pdfNameCtrl.text.trim()
              : 'Circular Attachment.pdf',
        });
      }

      final payload = <String, dynamic>{
        'post_type': _postType,
        'title': title,
        'body': body,
        'media': media,
        'comments_enabled': _commentsEnabled,
        if (_postType == 'EVENT') ...{
          'event_date': _eventDateCtrl.text.trim(),
          'event_time': _eventTimeCtrl.text.trim(),
          'location': _locationCtrl.text.trim(),
          'rsvp_enabled': _rsvpEnabled,
        },
        if (_postType == 'POLL') ...{
          'poll_question': _pollQuestionCtrl.text.trim().isNotEmpty
              ? _pollQuestionCtrl.text.trim()
              : title,
          'poll_options': pollOptions,
        },
        if (widget.isStaff) ...{
          'audience': _audience,
          'is_official': _isOfficial,
          'is_pinned': _isPinned,
          'is_public_website': _isPublicWebsite,
        },
      };

      final resp = await SuiteServices.instance.campus.createFeedPost(payload);
      final rawPost = resp['post'];
      if (!mounted) return;
      if (rawPost is Map) {
        Navigator.pop(
          context,
          FeedPost.fromJson(Map<String, dynamic>.from(rawPost)),
        );
      } else {
        Navigator.pop(context);
      }
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _submitting = false;
        _error = e.toString().replaceFirst('ApiException', '').trim();
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final types = <String>[
      'NEWS',
      'EVENT',
      'ACHIEVEMENT',
      'GALLERY',
      'POLL',
      if (widget.isStaff) 'NOTICE',
    ];

    return Padding(
      padding: EdgeInsets.fromLTRB(
        20,
        18,
        20,
        MediaQuery.of(context).viewInsets.bottom + 24,
      ),
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Expanded(
                  child: Text(
                    'Create Campus Post',
                    style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w900,
                      color: AppColors.darkBlue,
                    ),
                  ),
                ),
                IconButton(
                  icon: const Icon(Icons.close_rounded),
                  onPressed: _submitting ? null : () => Navigator.pop(context),
                ),
              ],
            ),
            const SizedBox(height: 8),
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: types.map((t) {
                  final selected = _postType == t;
                  return Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ChoiceChip(
                      label: Text(t),
                      selected: selected,
                      onSelected: (_) => setState(() => _postType = t),
                      selectedColor: AppColors.skyBlue,
                      labelStyle: TextStyle(
                        color: selected ? Colors.white : AppColors.darkBlue,
                        fontWeight: FontWeight.w700,
                        fontSize: 12,
                      ),
                    ),
                  );
                }).toList(),
              ),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _titleCtrl,
              maxLength: 200,
              decoration: const InputDecoration(
                labelText: 'Headline / Title',
                border: OutlineInputBorder(),
                counterText: '',
              ),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _bodyCtrl,
              maxLines: 4,
              decoration: const InputDecoration(
                labelText: 'Share an update with the campus...',
                border: OutlineInputBorder(),
              ),
            ),
            if (_postType == 'EVENT') ...[
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _eventDateCtrl,
                      decoration: const InputDecoration(
                        labelText: 'Date (e.g. Nov 28)',
                        border: OutlineInputBorder(),
                      ),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: TextField(
                      controller: _eventTimeCtrl,
                      decoration: const InputDecoration(
                        labelText: 'Time (e.g. 10:00 AM)',
                        border: OutlineInputBorder(),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _locationCtrl,
                decoration: const InputDecoration(
                  labelText: 'Venue / Location',
                  border: OutlineInputBorder(),
                ),
              ),
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                title: const Text('Enable RSVP (Going / Interested)'),
                value: _rsvpEnabled,
                onChanged: (v) => setState(() => _rsvpEnabled = v),
              ),
            ],
            if (_postType == 'POLL') ...[
              const SizedBox(height: 12),
              TextField(
                controller: _pollQuestionCtrl,
                decoration: const InputDecoration(
                  labelText: 'Poll question (optional if same as title)',
                  border: OutlineInputBorder(),
                ),
              ),
              const SizedBox(height: 10),
              ..._pollOptionCtrls.asMap().entries.map((entry) {
                return Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: entry.value,
                          decoration: InputDecoration(
                            labelText: 'Option ${entry.key + 1}',
                            border: const OutlineInputBorder(),
                          ),
                        ),
                      ),
                      if (_pollOptionCtrls.length > 2)
                        IconButton(
                          icon: const Icon(Icons.remove_circle_outline),
                          onPressed: () {
                            setState(() {
                              final removed =
                                  _pollOptionCtrls.removeAt(entry.key);
                              removed.dispose();
                            });
                          },
                        ),
                    ],
                  ),
                );
              }),
              if (_pollOptionCtrls.length < 5)
                TextButton.icon(
                  onPressed: () => setState(
                    () => _pollOptionCtrls.add(TextEditingController()),
                  ),
                  icon: const Icon(Icons.add_rounded),
                  label: const Text('Add poll option'),
                ),
            ],
            const SizedBox(height: 12),
            Row(
              children: [
                OutlinedButton.icon(
                  onPressed: _pickedImages.length >= 4 ? null : _pickImages,
                  icon: const Icon(Icons.photo_library_outlined, size: 18),
                  label: Text('Photos (${_pickedImages.length}/4)'),
                ),
              ],
            ),
            if (_pickedImages.isNotEmpty) ...[
              const SizedBox(height: 10),
              SizedBox(
                height: 76,
                child: ListView.separated(
                  scrollDirection: Axis.horizontal,
                  itemCount: _pickedImages.length,
                  separatorBuilder: (_, __) => const SizedBox(width: 8),
                  itemBuilder: (ctx, i) {
                    return Stack(
                      children: [
                        ClipRRect(
                          borderRadius: BorderRadius.circular(12),
                          child: Image.file(
                            File(_pickedImages[i].path),
                            width: 76,
                            height: 76,
                            fit: BoxFit.cover,
                          ),
                        ),
                        Positioned(
                          top: 2,
                          right: 2,
                          child: InkWell(
                            onTap: () =>
                                setState(() => _pickedImages.removeAt(i)),
                            child: const CircleAvatar(
                              radius: 10,
                              backgroundColor: Colors.black54,
                              child: Icon(
                                Icons.close,
                                size: 12,
                                color: Colors.white,
                              ),
                            ),
                          ),
                        ),
                      ],
                    );
                  },
                ),
              ),
            ],
            const SizedBox(height: 10),
            ExpansionTile(
              tilePadding: EdgeInsets.zero,
              title: const Text(
                'Attach PDF Circular (optional)',
                style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700),
              ),
              children: [
                TextField(
                  controller: _pdfNameCtrl,
                  decoration: const InputDecoration(
                    labelText: 'PDF Display Name',
                    border: OutlineInputBorder(),
                  ),
                ),
                const SizedBox(height: 8),
                TextField(
                  controller: _pdfUrlCtrl,
                  decoration: const InputDecoration(
                    labelText: 'PDF HTTPS URL',
                    border: OutlineInputBorder(),
                  ),
                ),
                const SizedBox(height: 8),
              ],
            ),
            if (widget.isStaff) ...[
              const Divider(height: 20),
              DropdownButtonFormField<String>(
                value: _audience,
                decoration: const InputDecoration(
                  labelText: 'Audience',
                  border: OutlineInputBorder(),
                ),
                items: const [
                  DropdownMenuItem(value: 'ALL', child: Text('All Campus')),
                  DropdownMenuItem(value: 'PARENTS', child: Text('Parents')),
                  DropdownMenuItem(value: 'STUDENTS', child: Text('Students')),
                  DropdownMenuItem(value: 'STAFF', child: Text('Staff Only')),
                ],
                onChanged: (v) {
                  if (v != null) setState(() => _audience = v);
                },
              ),
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                title: const Text('Official School Post'),
                value: _isOfficial,
                onChanged: (v) => setState(() => _isOfficial = v),
              ),
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                title: const Text('Pin to Top of Feed'),
                value: _isPinned,
                onChanged: (v) => setState(() => _isPinned = v),
              ),
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                title: const Text('Show on Public Website'),
                value: _isPublicWebsite,
                onChanged: (v) => setState(() => _isPublicWebsite = v),
              ),
            ],
            SwitchListTile(
              contentPadding: EdgeInsets.zero,
              title: const Text('Allow Comments'),
              value: _commentsEnabled,
              onChanged: (v) => setState(() => _commentsEnabled = v),
            ),
            if (_error != null) ...[
              const SizedBox(height: 8),
              Text(
                _error!,
                style: const TextStyle(
                  color: Colors.red,
                  fontSize: 12.5,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
            const SizedBox(height: 14),
            SizedBox(
              width: double.infinity,
              height: 48,
              child: ElevatedButton(
                onPressed: _submitting ? null : _submit,
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF146EF5),
                  foregroundColor: Colors.white,
                  elevation: 0,
                  shape: const StadiumBorder(),
                ),
                child: _submitting
                    ? const SizedBox(
                        width: 20,
                        height: 20,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          color: Colors.white,
                        ),
                      )
                    : const Text(
                        'Publish Post',
                        style: TextStyle(fontWeight: FontWeight.w800),
                      ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
