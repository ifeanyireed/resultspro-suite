import 'package:flutter/material.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/modern_page_chrome.dart';
import '../../../../core/widgets/user_avatar.dart';
import '../../data/campus_feed_models.dart';
import '../widgets/feed_post_card.dart';

class PostDetailPage extends StatefulWidget {
  final FeedPost initialPost;
  final bool isStaff;
  final ValueChanged<FeedPost>? onPostUpdated;
  final VoidCallback? onPostDeleted;

  const PostDetailPage({
    super.key,
    required this.initialPost,
    required this.isStaff,
    this.onPostUpdated,
    this.onPostDeleted,
  });

  @override
  State<PostDetailPage> createState() => _PostDetailPageState();
}

class _PostDetailPageState extends State<PostDetailPage> {
  late FeedPost _post;
  List<FeedComment> _comments = const [];
  bool _loadingComments = true;
  bool _submittingComment = false;
  String? _replyToCommentId;
  String? _replyToAuthorName;
  final TextEditingController _commentCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    _post = widget.initialPost;
    _loadDetails();
  }

  @override
  void dispose() {
    _commentCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadDetails() async {
    try {
      final results = await Future.wait([
        SuiteServices.instance.campus
            .getFeedPost(_post.id)
            .catchError((_) => <String, dynamic>{}),
        SuiteServices.instance.campus.getFeedComments(_post.id),
      ]);

      final postResp = results[0];
      if (postResp['post'] is Map && mounted) {
        _post = FeedPost.fromJson(
          Map<String, dynamic>.from(postResp['post'] as Map),
        );
        widget.onPostUpdated?.call(_post);
      }

      final commentsResp = results[1];
      final raw = commentsResp['comments'];
      final parsed = raw is List
          ? raw
              .whereType<Map>()
              .map((e) => FeedComment.fromJson(Map<String, dynamic>.from(e)))
              .toList()
          : <FeedComment>[];

      if (!mounted) return;
      setState(() {
        _comments = parsed;
        _loadingComments = false;
      });
    } catch (_) {
      if (mounted) setState(() => _loadingComments = false);
    }
  }

  Future<void> _submitComment() async {
    final text = _commentCtrl.text.trim();
    if (text.isEmpty || _submittingComment) return;

    setState(() => _submittingComment = true);
    try {
      final resp = await SuiteServices.instance.campus.createFeedComment(
        _post.id,
        body: text,
        parentCommentId: _replyToCommentId,
      );
      final raw = resp['comment'];
      if (raw is Map && mounted) {
        final created = FeedComment.fromJson(Map<String, dynamic>.from(raw));
        setState(() {
          _comments = [..._comments, created];
          _post = _post.copyWith(commentsCount: _post.commentsCount + 1);
          _commentCtrl.clear();
          _replyToCommentId = null;
          _replyToAuthorName = null;
        });
        widget.onPostUpdated?.call(_post);
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Failed to post comment: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _submittingComment = false);
    }
  }

  Future<void> _deleteComment(FeedComment comment) async {
    try {
      await SuiteServices.instance.campus.deleteFeedComment(comment.id);
      if (!mounted) return;
      setState(() {
        _comments = _comments
            .where((c) => c.id != comment.id && c.parentCommentId != comment.id)
            .toList();
        _post = _post.copyWith(
          commentsCount: (_post.commentsCount - 1).clamp(0, 999999),
        );
      });
      widget.onPostUpdated?.call(_post);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Failed to delete comment: $e')),
        );
      }
    }
  }

  Future<void> _reportTarget(String targetType, String targetId) async {
    String selectedReason = 'INAPPROPRIATE';
    final detailsCtrl = TextEditingController();

    final submitted = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: Text('Report ${targetType.toLowerCase()}'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              DropdownButtonFormField<String>(
                value: selectedReason,
                items: const [
                  DropdownMenuItem(
                    value: 'BULLYING',
                    child: Text('Bullying / Harassment'),
                  ),
                  DropdownMenuItem(value: 'SPAM', child: Text('Spam')),
                  DropdownMenuItem(
                    value: 'INAPPROPRIATE',
                    child: Text('Inappropriate Content'),
                  ),
                  DropdownMenuItem(
                    value: 'MISINFORMATION',
                    child: Text('Misinformation'),
                  ),
                  DropdownMenuItem(value: 'OTHER', child: Text('Other')),
                ],
                onChanged: (v) {
                  if (v != null) setDialogState(() => selectedReason = v);
                },
              ),
              const SizedBox(height: 10),
              TextField(
                controller: detailsCtrl,
                decoration: const InputDecoration(
                  labelText: 'Details (optional)',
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
              child: const Text('Submit'),
            ),
          ],
        ),
      ),
    );

    if (submitted != true) {
      detailsCtrl.dispose();
      return;
    }

    try {
      await SuiteServices.instance.campus.reportFeedItem(
        targetType: targetType,
        targetId: targetId,
        reason: selectedReason,
        details: detailsCtrl.text.trim(),
      );
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Report submitted for moderation.')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Could not submit report: $e')),
        );
      }
    } finally {
      detailsCtrl.dispose();
    }
  }

  Future<void> _handleReaction(String type) async {
    final prev = _post;
    final delta = prev.viewerReaction.isEmpty && type.isNotEmpty
        ? 1
        : (prev.viewerReaction.isNotEmpty && type.isEmpty ? -1 : 0);
    setState(() {
      _post = prev.copyWith(
        viewerReaction: type,
        reactionsCount: (prev.reactionsCount + delta).clamp(0, 999999),
      );
    });
    try {
      final resp =
          await SuiteServices.instance.campus.setFeedReaction(_post.id, type);
      final updatedCount = resp['reactions_count'];
      if (mounted && updatedCount is int) {
        _post = _post.copyWith(reactionsCount: updatedCount);
        setState(() {});
      }
      widget.onPostUpdated?.call(_post);
    } catch (_) {
      if (mounted) setState(() => _post = prev);
    }
  }

  Future<void> _handleBookmark() async {
    final prev = _post;
    final nextVal = !prev.viewerBookmarked;
    setState(() => _post = prev.copyWith(viewerBookmarked: nextVal));
    try {
      await SuiteServices.instance.campus.setFeedBookmark(_post.id, nextVal);
      widget.onPostUpdated?.call(_post);
    } catch (_) {
      if (mounted) setState(() => _post = prev);
    }
  }

  Future<void> _handleRsvp(String status) async {
    final prev = _post;
    try {
      final resp =
          await SuiteServices.instance.campus.setEventRsvp(_post.id, status);
      if (!mounted) return;
      setState(() {
        _post = prev.copyWith(
          viewerRsvp: (resp['viewer_rsvp'] ?? status).toString(),
          rsvpGoingCount:
              resp['rsvp_going_count'] as int? ?? prev.rsvpGoingCount,
        );
      });
      widget.onPostUpdated?.call(_post);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('RSVP failed: $e')),
        );
      }
    }
  }

  Future<void> _handleVote(String optionId) async {
    try {
      final resp =
          await SuiteServices.instance.campus.voteInPoll(_post.id, optionId);
      final rawOpts = resp['poll_options'];
      final opts = rawOpts is List
          ? rawOpts
              .whereType<Map>()
              .map((e) => FeedPollOption.fromJson(Map<String, dynamic>.from(e)))
              .toList()
          : _post.pollOptions;
      if (!mounted) return;
      setState(() {
        _post = _post.copyWith(
          viewerVoteOptionId: optionId,
          pollOptions: opts,
        );
      });
      widget.onPostUpdated?.call(_post);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Vote failed: $e')),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final userId = SessionContext.instance.userId;
    final topLevel =
        _comments.where((c) => c.parentCommentId.isEmpty).toList();
    final repliesByParent = <String, List<FeedComment>>{};
    for (final c in _comments) {
      if (c.parentCommentId.isNotEmpty) {
        repliesByParent.putIfAbsent(c.parentCommentId, () => []).add(c);
      }
    }

    return Scaffold(
      backgroundColor: AppColors.surfaceLight,
      appBar: const ModernSubpageAppBar(title: 'Post Details'),
      body: Column(
        children: [
          Expanded(
            child: RefreshIndicator(
              onRefresh: _loadDetails,
              child: ListView(
                padding: const EdgeInsets.fromLTRB(18, 16, 18, 24),
                children: [
                  FeedPostCard(
                    post: _post,
                    isDetail: true,
                    isStaff: widget.isStaff,
                    currentUserId: userId,
                    onReaction: _handleReaction,
                    onBookmark: _handleBookmark,
                    onRsvp: _handleRsvp,
                    onVote: _handleVote,
                    onReport: () => _reportTarget('POST', _post.id),
                    onDelete: () async {
                      final navigator = Navigator.of(context);
                      await SuiteServices.instance.campus
                          .deleteFeedPost(_post.id);
                      if (!mounted) return;
                      widget.onPostDeleted?.call();
                      navigator.pop();
                    },
                  ),
                  const SizedBox(height: 8),
                  Text(
                    'Comments (${_post.commentsCount})',
                    style: const TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w800,
                      color: AppColors.darkBlue,
                    ),
                  ),
                  const SizedBox(height: 10),
                  if (_loadingComments)
                    const Center(
                      child: Padding(
                        padding: EdgeInsets.all(16),
                        child: CircularProgressIndicator(),
                      ),
                    )
                  else if (topLevel.isEmpty)
                    Container(
                      padding: const EdgeInsets.all(18),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(18),
                        border: Border.all(color: AppColors.borderLight),
                      ),
                      child: Text(
                        _post.commentsEnabled
                            ? 'No comments yet. Start the conversation!'
                            : 'Comments are disabled on this post.',
                        style: const TextStyle(
                          fontSize: 13,
                          color: AppColors.textSecondary,
                        ),
                      ),
                    )
                  else
                    ...topLevel.map((comment) {
                      final replies = repliesByParent[comment.id] ?? const [];
                      return Column(
                        children: [
                          _buildCommentTile(comment, userId, isReply: false),
                          ...replies.map(
                            (r) => _buildCommentTile(r, userId, isReply: true),
                          ),
                        ],
                      );
                    }),
                ],
              ),
            ),
          ),
          if (_post.commentsEnabled) _buildComposerBar(),
        ],
      ),
    );
  }

  Widget _buildCommentTile(
    FeedComment comment,
    String currentUserId, {
    required bool isReply,
  }) {
    final canDelete =
        widget.isStaff ||
        (currentUserId.isNotEmpty && comment.authorUserId == currentUserId);

    return Container(
      margin: EdgeInsets.only(
        left: isReply ? 32 : 0,
        bottom: 10,
      ),
      padding: const EdgeInsets.all(13),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.borderLight),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          UserAvatar(
            avatarUrl: comment.authorAvatarUrl,
            seed: comment.authorUserId.isNotEmpty
                ? comment.authorUserId
                : comment.authorName,
            radius: 15,
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        '${comment.authorName} · ${formatRelativeTime(comment.createdAt)}',
                        style: const TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w800,
                          color: AppColors.darkBlue,
                        ),
                      ),
                    ),
                    PopupMenuButton<String>(
                      padding: EdgeInsets.zero,
                      iconSize: 18,
                      onSelected: (v) {
                        if (v == 'report') {
                          _reportTarget('COMMENT', comment.id);
                        } else if (v == 'delete') {
                          _deleteComment(comment);
                        }
                      },
                      itemBuilder: (_) => [
                        const PopupMenuItem(
                          value: 'report',
                          child: Text('Report'),
                        ),
                        if (canDelete)
                          const PopupMenuItem(
                            value: 'delete',
                            child: Text(
                              'Delete',
                              style: TextStyle(color: Colors.red),
                            ),
                          ),
                      ],
                    ),
                  ],
                ),
                const SizedBox(height: 3),
                Text(
                  comment.body,
                  style: const TextStyle(
                    fontSize: 13,
                    height: 1.4,
                    color: AppColors.textPrimary,
                  ),
                ),
                if (!isReply) ...[
                  const SizedBox(height: 4),
                  InkWell(
                    onTap: () {
                      setState(() {
                        _replyToCommentId = comment.id;
                        _replyToAuthorName = comment.authorName;
                      });
                    },
                    child: const Text(
                      'Reply',
                      style: TextStyle(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w700,
                        color: AppColors.skyBlue,
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildComposerBar() {
    return SafeArea(
      top: false,
      child: Container(
        padding: const EdgeInsets.fromLTRB(14, 8, 14, 10),
        decoration: const BoxDecoration(
          color: Colors.white,
          border: Border(top: BorderSide(color: AppColors.borderLight)),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (_replyToAuthorName != null)
              Padding(
                padding: const EdgeInsets.only(bottom: 6),
                child: Row(
                  children: [
                    Text(
                      'Replying to $_replyToAuthorName',
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                        color: AppColors.skyBlue,
                      ),
                    ),
                    const SizedBox(width: 8),
                    InkWell(
                      onTap: () => setState(() {
                        _replyToCommentId = null;
                        _replyToAuthorName = null;
                      }),
                      child: const Icon(Icons.close, size: 15),
                    ),
                  ],
                ),
              ),
            Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _commentCtrl,
                    minLines: 1,
                    maxLines: 3,
                    decoration: InputDecoration(
                      hintText: 'Write a comment...',
                      filled: true,
                      fillColor: AppColors.surfaceLight,
                      contentPadding: const EdgeInsets.symmetric(
                        horizontal: 14,
                        vertical: 10,
                      ),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(22),
                        borderSide: BorderSide.none,
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                IconButton.filled(
                  onPressed: _submittingComment ? null : _submitComment,
                  style: IconButton.styleFrom(
                    backgroundColor: const Color(0xFF146EF5),
                  ),
                  icon: _submittingComment
                      ? const SizedBox(
                          width: 16,
                          height: 16,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: Colors.white,
                          ),
                        )
                      : const Icon(Icons.send_rounded, size: 18),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
