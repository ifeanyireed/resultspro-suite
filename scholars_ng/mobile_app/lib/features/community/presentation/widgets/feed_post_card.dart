import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/user_avatar.dart';
import '../../data/campus_feed_models.dart';

class FeedPostCard extends StatefulWidget {
  final FeedPost post;
  final bool isDetail;
  final bool isStaff;
  final String currentUserId;
  final VoidCallback? onTap;
  final ValueChanged<String>? onReaction;
  final VoidCallback? onBookmark;
  final ValueChanged<String>? onRsvp;
  final VoidCallback? onRemindMe;
  final ValueChanged<String>? onVote;
  final VoidCallback? onCommentTap;
  final VoidCallback? onReport;
  final VoidCallback? onDelete;
  final VoidCallback? onTogglePin;
  final VoidCallback? onToggleComments;
  final VoidCallback? onHide;

  const FeedPostCard({
    super.key,
    required this.post,
    this.isDetail = false,
    this.isStaff = false,
    this.currentUserId = '',
    this.onTap,
    this.onReaction,
    this.onBookmark,
    this.onRsvp,
    this.onRemindMe,
    this.onVote,
    this.onCommentTap,
    this.onReport,
    this.onDelete,
    this.onTogglePin,
    this.onToggleComments,
    this.onHide,
  });

  @override
  State<FeedPostCard> createState() => _FeedPostCardState();
}

class _FeedPostCardState extends State<FeedPostCard> {
  int _photoIndex = 0;
  bool _showReactionPicker = false;

  @override
  Widget build(BuildContext context) {
    final post = widget.post;
    final images = post.images;
    final pdfs = post.pdfs;
    final isAuthor =
        widget.currentUserId.isNotEmpty && post.authorUserId == widget.currentUserId;

    return InkWell(
      onTap: widget.isDetail ? null : widget.onTap,
      borderRadius: BorderRadius.circular(24),
      child: Container(
        margin: EdgeInsets.only(bottom: widget.isDetail ? 12 : 16),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(24),
          border: Border.all(
            color: post.isPinned
                ? AppColors.skyBlue.withValues(alpha: 0.35)
                : AppColors.borderLight,
          ),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.03),
              blurRadius: 14,
              offset: const Offset(0, 6),
            ),
          ],
        ),
        child: Padding(
          padding: const EdgeInsets.all(18),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _buildHeader(context, post, isAuthor),
              const SizedBox(height: 12),
              Wrap(
                spacing: 8,
                runSpacing: 6,
                children: [
                  _buildTagPill(
                    _postTypeLabel(post.postType),
                    AppColors.skyBlue,
                    AppColors.skyBlue.withValues(alpha: 0.1),
                  ),
                  if (post.isPinned)
                    _buildTagPill(
                      'Pinned',
                      const Color(0xFFB45309),
                      const Color(0xFFFEF3C7),
                    ),
                  if (post.status == 'HIDDEN')
                    _buildTagPill(
                      'Hidden',
                      Colors.red.shade700,
                      Colors.red.shade50,
                    ),
                  if (post.audience != 'ALL')
                    _buildTagPill(
                      post.audience,
                      AppColors.textSecondary,
                      const Color(0xFFF3F4F6),
                    ),
                ],
              ),
              const SizedBox(height: 10),
              Text(
                post.title,
                style: const TextStyle(
                  fontSize: 16.5,
                  fontWeight: FontWeight.w900,
                  color: AppColors.darkBlue,
                ),
              ),
              if (post.body.isNotEmpty) ...[
                const SizedBox(height: 6),
                Text(
                  post.body,
                  maxLines: widget.isDetail ? null : 4,
                  overflow: widget.isDetail
                      ? TextOverflow.visible
                      : TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 13.5,
                    height: 1.48,
                    color: AppColors.darkBlue.withValues(alpha: 0.78),
                  ),
                ),
              ],
              if (images.isNotEmpty) ...[
                const SizedBox(height: 14),
                _buildPhotoCarousel(context, images),
              ],
              if (pdfs.isNotEmpty) ...[
                const SizedBox(height: 12),
                _buildPdfAttachments(context, pdfs),
              ],
              if (post.postType == 'EVENT') ...[
                const SizedBox(height: 14),
                _buildEventBlock(post),
              ],
              if (post.postType == 'POLL' && post.pollOptions.isNotEmpty) ...[
                const SizedBox(height: 14),
                _buildPollBlock(post),
              ],
              if (_showReactionPicker) ...[
                const SizedBox(height: 12),
                _buildReactionPickerRow(post),
              ],
              const SizedBox(height: 14),
              const Divider(height: 1, color: AppColors.borderLight),
              const SizedBox(height: 10),
              _buildFooterActions(post),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildHeader(BuildContext context, FeedPost post, bool isAuthor) {
    final roleLabel = _formatRole(post.authorRole);
    return Row(
      children: [
        UserAvatar(
          avatarUrl: post.authorAvatarUrl,
          seed: post.authorUserId.isNotEmpty ? post.authorUserId : post.authorName,
          radius: 19,
        ),
        const SizedBox(width: 11),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Flexible(
                    child: Text(
                      post.authorName,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 13.5,
                        fontWeight: FontWeight.w800,
                        color: AppColors.darkBlue,
                      ),
                    ),
                  ),
                  if (post.isOfficial) ...[
                    const SizedBox(width: 5),
                    const Icon(
                      Icons.verified_rounded,
                      size: 15,
                      color: Color(0xFF146EF5),
                    ),
                  ],
                ],
              ),
              const SizedBox(height: 2),
              Text(
                '$roleLabel · ${post.relativeTimeLabel()}',
                style: TextStyle(
                  fontSize: 11.5,
                  fontWeight: FontWeight.w600,
                  color: AppColors.darkBlue.withValues(alpha: 0.52),
                ),
              ),
            ],
          ),
        ),
        PopupMenuButton<String>(
          icon: Icon(
            Icons.more_horiz_rounded,
            color: AppColors.darkBlue.withValues(alpha: 0.55),
          ),
          onSelected: (value) {
            switch (value) {
              case 'report':
                widget.onReport?.call();
                break;
              case 'delete':
                widget.onDelete?.call();
                break;
              case 'pin':
                widget.onTogglePin?.call();
                break;
              case 'comments':
                widget.onToggleComments?.call();
                break;
              case 'hide':
                widget.onHide?.call();
                break;
            }
          },
          itemBuilder: (ctx) => [
            const PopupMenuItem(
              value: 'report',
              child: Text('Report post'),
            ),
            if (widget.isStaff) ...[
              PopupMenuItem(
                value: 'pin',
                child: Text(post.isPinned ? 'Unpin post' : 'Pin post'),
              ),
              PopupMenuItem(
                value: 'comments',
                child: Text(
                  post.commentsEnabled ? 'Lock comments' : 'Unlock comments',
                ),
              ),
              const PopupMenuItem(
                value: 'hide',
                child: Text('Hide post'),
              ),
            ],
            if (isAuthor || widget.isStaff)
              const PopupMenuItem(
                value: 'delete',
                child: Text(
                  'Delete post',
                  style: TextStyle(color: Colors.red),
                ),
              ),
          ],
        ),
      ],
    );
  }

  Widget _buildPhotoCarousel(
    BuildContext context,
    List<FeedMediaItem> images,
  ) {
    return Column(
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(18),
          child: SizedBox(
            height: 200,
            width: double.infinity,
            child: PageView.builder(
              itemCount: images.length,
              onPageChanged: (idx) => setState(() => _photoIndex = idx),
              itemBuilder: (ctx, idx) {
                final url = images[idx].url;
                return GestureDetector(
                  onTap: () => _openFullImage(context, url),
                  child: _buildImageWidget(url),
                );
              },
            ),
          ),
        ),
        if (images.length > 1) ...[
          const SizedBox(height: 8),
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: List.generate(
              images.length,
              (i) => Container(
                width: _photoIndex == i ? 18 : 6,
                height: 6,
                margin: const EdgeInsets.symmetric(horizontal: 3),
                decoration: BoxDecoration(
                  color: _photoIndex == i
                      ? AppColors.skyBlue
                      : AppColors.darkBlue.withValues(alpha: 0.2),
                  borderRadius: BorderRadius.circular(99),
                ),
              ),
            ),
          ),
        ],
      ],
    );
  }

  Widget _buildImageWidget(String url) {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      return Image.network(
        url,
        fit: BoxFit.cover,
        width: double.infinity,
        errorBuilder: (_, __, ___) => Container(
          color: const Color(0xFFF3F4F6),
          alignment: Alignment.center,
          child: const Icon(
            Icons.broken_image_outlined,
            color: AppColors.textSecondary,
          ),
        ),
      );
    }
    return Image.asset(
      url,
      fit: BoxFit.cover,
      width: double.infinity,
      errorBuilder: (_, __, ___) => Container(
        color: const Color(0xFFF3F4F6),
        alignment: Alignment.center,
        child: const Icon(Icons.image_outlined, color: AppColors.textSecondary),
      ),
    );
  }

  void _openFullImage(BuildContext context, String url) {
    showDialog<void>(
      context: context,
      builder: (ctx) => Dialog(
        backgroundColor: Colors.black,
        insetPadding: const EdgeInsets.all(12),
        child: Stack(
          children: [
            InteractiveViewer(
              child: Center(child: _buildImageWidget(url)),
            ),
            Positioned(
              top: 8,
              right: 8,
              child: IconButton(
                icon: const Icon(Icons.close, color: Colors.white),
                onPressed: () => Navigator.pop(ctx),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildPdfAttachments(BuildContext context, List<FeedMediaItem> pdfs) {
    return Wrap(
      spacing: 8,
      runSpacing: 8,
      children: pdfs.map((pdf) {
        final label = pdf.name.isNotEmpty ? pdf.name : 'Circular Attachment (PDF)';
        return InkWell(
          onTap: () => _openPdfUrl(context, pdf.url),
          borderRadius: BorderRadius.circular(14),
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
            decoration: BoxDecoration(
              color: const Color(0xFFFEF2F2),
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: const Color(0xFFFECACA)),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(
                  Icons.picture_as_pdf_rounded,
                  size: 18,
                  color: Color(0xFFDC2626),
                ),
                const SizedBox(width: 8),
                Flexible(
                  child: Text(
                    label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 12.5,
                      fontWeight: FontWeight.w700,
                      color: Color(0xFF991B1B),
                    ),
                  ),
                ),
                const SizedBox(width: 6),
                const Icon(
                  Icons.open_in_new_rounded,
                  size: 14,
                  color: Color(0xFFDC2626),
                ),
              ],
            ),
          ),
        );
      }).toList(),
    );
  }

  Future<void> _openPdfUrl(BuildContext context, String rawUrl) async {
    final uri = Uri.tryParse(rawUrl);
    if (uri == null) return;
    final launched = await launchUrl(uri, mode: LaunchMode.externalApplication);
    if (!launched && context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Could not open attachment link.')),
      );
    }
  }

  Widget _buildEventBlock(FeedPost post) {
    final hasMeta = post.eventDate.isNotEmpty ||
        post.eventTime.isNotEmpty ||
        post.location.isNotEmpty;
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: const Color(0xFFF8FAFC),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.borderLight),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (hasMeta) ...[
            if (post.eventDate.isNotEmpty || post.eventTime.isNotEmpty)
              Row(
                children: [
                  const Icon(
                    Icons.calendar_today_rounded,
                    size: 15,
                    color: AppColors.skyBlue,
                  ),
                  const SizedBox(width: 7),
                  Expanded(
                    child: Text(
                      [post.eventDate, post.eventTime]
                          .where((s) => s.isNotEmpty)
                          .join(' · '),
                      style: const TextStyle(
                        fontSize: 12.5,
                        fontWeight: FontWeight.w700,
                        color: AppColors.darkBlue,
                      ),
                    ),
                  ),
                ],
              ),
            if (post.location.isNotEmpty) ...[
              const SizedBox(height: 6),
              Row(
                children: [
                  const Icon(
                    Icons.location_on_outlined,
                    size: 16,
                    color: AppColors.skyBlue,
                  ),
                  const SizedBox(width: 6),
                  Expanded(
                    child: Text(
                      post.location,
                      style: const TextStyle(
                        fontSize: 12.5,
                        color: AppColors.textSecondary,
                      ),
                    ),
                  ),
                ],
              ),
            ],
            const SizedBox(height: 10),
          ],
          if (post.rsvpEnabled || widget.onRemindMe != null)
            Wrap(
              spacing: 8,
              runSpacing: 6,
              children: [
                if (post.rsvpEnabled) ...[
                  _buildRsvpChip(
                    label: 'Going (${post.rsvpGoingCount})',
                    selected: post.viewerRsvp == 'GOING',
                    onTap: () => widget.onRsvp?.call('GOING'),
                  ),
                  _buildRsvpChip(
                    label: 'Interested',
                    selected: post.viewerRsvp == 'INTERESTED',
                    onTap: () => widget.onRsvp?.call('INTERESTED'),
                  ),
                ],
                if (widget.onRemindMe != null)
                  _buildRsvpChip(
                    label: 'Remind Me',
                    selected: false,
                    onTap: widget.onRemindMe!,
                  ),
              ],
            ),
        ],
      ),
    );
  }

  Widget _buildRsvpChip({
    required String label,
    required bool selected,
    required VoidCallback onTap,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(99),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
        decoration: BoxDecoration(
          color: selected ? AppColors.skyBlue : Colors.white,
          borderRadius: BorderRadius.circular(99),
          border: Border.all(
            color: selected ? AppColors.skyBlue : AppColors.borderLight,
          ),
        ),
        child: Text(
          label,
          style: TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.w700,
            color: selected ? Colors.white : AppColors.darkBlue,
          ),
        ),
      ),
    );
  }

  Widget _buildPollBlock(FeedPost post) {
    final total = post.totalPollVotes;
    final hasVoted = post.viewerVoteOptionId.isNotEmpty || post.isPollClosed;

    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: const Color(0xFFF8FAFC),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.borderLight),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (post.pollQuestion.isNotEmpty) ...[
            Text(
              post.pollQuestion,
              style: const TextStyle(
                fontSize: 13.5,
                fontWeight: FontWeight.w800,
                color: AppColors.darkBlue,
              ),
            ),
            const SizedBox(height: 10),
          ],
          ...post.pollOptions.map((opt) {
            final isSelected = post.viewerVoteOptionId == opt.id;
            final pct = total > 0 ? (opt.votesCount / total) : 0.0;
            final pctText = '${(pct * 100).round()}%';

            return Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: InkWell(
                onTap: hasVoted ? null : () => widget.onVote?.call(opt.id),
                borderRadius: BorderRadius.circular(12),
                child: Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(
                      color: isSelected
                          ? AppColors.skyBlue
                          : AppColors.borderLight,
                      width: isSelected ? 1.5 : 1,
                    ),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              opt.label,
                              style: TextStyle(
                                fontSize: 13,
                                fontWeight: isSelected
                                    ? FontWeight.w800
                                    : FontWeight.w600,
                                color: AppColors.darkBlue,
                              ),
                            ),
                          ),
                          if (hasVoted)
                            Text(
                              pctText,
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w800,
                                color: isSelected
                                    ? AppColors.skyBlue
                                    : AppColors.textSecondary,
                              ),
                            ),
                        ],
                      ),
                      if (hasVoted) ...[
                        const SizedBox(height: 6),
                        ClipRRect(
                          borderRadius: BorderRadius.circular(99),
                          child: LinearProgressIndicator(
                            value: pct,
                            minHeight: 5,
                            backgroundColor: const Color(0xFFE5E7EB),
                            valueColor: AlwaysStoppedAnimation<Color>(
                              isSelected
                                  ? AppColors.skyBlue
                                  : AppColors.darkBlue.withValues(alpha: 0.35),
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              ),
            );
          }),
          Text(
            '$total vote${total == 1 ? '' : 's'}${post.isPollClosed ? ' · Poll closed' : ''}',
            style: const TextStyle(
              fontSize: 11.5,
              color: AppColors.textSecondary,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildReactionPickerRow(FeedPost post) {
    const choices = [
      ('LIKE', '👍 Like'),
      ('CELEBRATE', '🎉 Celebrate'),
      ('HELPFUL', '💡 Helpful'),
    ];
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        color: const Color(0xFFF3F4F6),
        borderRadius: BorderRadius.circular(99),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: choices.map((c) {
          final isSelected = post.viewerReaction == c.$1;
          return Padding(
            padding: const EdgeInsets.symmetric(horizontal: 4),
            child: InkWell(
              onTap: () {
                setState(() => _showReactionPicker = false);
                widget.onReaction?.call(isSelected ? '' : c.$1);
              },
              borderRadius: BorderRadius.circular(99),
              child: Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                decoration: BoxDecoration(
                  color: isSelected ? AppColors.skyBlue : Colors.white,
                  borderRadius: BorderRadius.circular(99),
                ),
                child: Text(
                  c.$2,
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: isSelected ? Colors.white : AppColors.darkBlue,
                  ),
                ),
              ),
            ),
          );
        }).toList(),
      ),
    );
  }

  Widget _buildFooterActions(FeedPost post) {
    final hasReacted = post.viewerReaction.isNotEmpty;
    final reactionIcon = switch (post.viewerReaction) {
      'CELEBRATE' => Icons.celebration_rounded,
      'HELPFUL' => Icons.lightbulb_rounded,
      _ => hasReacted ? Icons.thumb_up_alt_rounded : Icons.thumb_up_alt_outlined,
    };

    return Row(
      children: [
        InkWell(
          onTap: () {
            if (hasReacted) {
              widget.onReaction?.call('');
            } else {
              widget.onReaction?.call('LIKE');
            }
          },
          onLongPress: () =>
              setState(() => _showReactionPicker = !_showReactionPicker),
          borderRadius: BorderRadius.circular(12),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
            child: Row(
              children: [
                Icon(
                  reactionIcon,
                  size: 18,
                  color:
                      hasReacted ? AppColors.skyBlue : AppColors.textSecondary,
                ),
                const SizedBox(width: 5),
                Text(
                  '${post.reactionsCount}',
                  style: TextStyle(
                    fontSize: 12.5,
                    fontWeight: FontWeight.w700,
                    color:
                        hasReacted ? AppColors.skyBlue : AppColors.textSecondary,
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(width: 6),
        InkWell(
          onTap: () =>
              setState(() => _showReactionPicker = !_showReactionPicker),
          borderRadius: BorderRadius.circular(12),
          child: Padding(
            padding: const EdgeInsets.all(4),
            child: Icon(
              Icons.add_reaction_outlined,
              size: 17,
              color: AppColors.darkBlue.withValues(alpha: 0.45),
            ),
          ),
        ),
        const SizedBox(width: 16),
        InkWell(
          onTap: widget.onCommentTap ?? widget.onTap,
          borderRadius: BorderRadius.circular(12),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
            child: Row(
              children: [
                const Icon(
                  Icons.chat_bubble_outline_rounded,
                  size: 17,
                  color: AppColors.textSecondary,
                ),
                const SizedBox(width: 5),
                Text(
                  '${post.commentsCount}',
                  style: const TextStyle(
                    fontSize: 12.5,
                    fontWeight: FontWeight.w700,
                    color: AppColors.textSecondary,
                  ),
                ),
              ],
            ),
          ),
        ),
        const Spacer(),
        IconButton(
          icon: Icon(
            post.viewerBookmarked
                ? Icons.bookmark_rounded
                : Icons.bookmark_border_rounded,
            size: 20,
            color: post.viewerBookmarked
                ? AppColors.skyBlue
                : AppColors.textSecondary,
          ),
          onPressed: widget.onBookmark,
          constraints: const BoxConstraints(),
          padding: const EdgeInsets.all(4),
        ),
      ],
    );
  }

  Widget _buildTagPill(String label, Color fg, Color bg) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(10),
      ),
      child: Text(
        label,
        style: TextStyle(
          color: fg,
          fontSize: 11,
          fontWeight: FontWeight.w800,
        ),
      ),
    );
  }

  String _postTypeLabel(String raw) {
    switch (raw.toUpperCase()) {
      case 'EVENT':
        return 'Event';
      case 'ACHIEVEMENT':
        return 'Achievement';
      case 'GALLERY':
        return 'Gallery';
      case 'POLL':
        return 'Poll';
      case 'NOTICE':
        return 'Notice';
      default:
        return 'News';
    }
  }

  String _formatRole(String raw) {
    switch (raw.toLowerCase()) {
      case 'admin':
        return 'School Admin';
      case 'teacher':
        return 'Teacher';
      case 'parent':
        return 'Parent';
      default:
        return 'Student';
    }
  }
}
