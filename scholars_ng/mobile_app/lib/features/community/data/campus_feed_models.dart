import '../../../core/session/session_context.dart';

bool isFeedStaffRole(SuiteRole role) =>
    role == SuiteRole.schoolAdmin || role == SuiteRole.teacher;

String formatRelativeTime(String isoString) {
  final parsed = DateTime.tryParse(isoString.trim());
  if (parsed == null) return isoString.isEmpty ? 'Recent' : isoString;
  final diff = DateTime.now().toUtc().difference(parsed.toUtc());
  if (diff.inSeconds < 60) return 'Just now';
  if (diff.inMinutes < 60) return '${diff.inMinutes}m ago';
  if (diff.inHours < 24) return '${diff.inHours}h ago';
  if (diff.inDays < 7) return '${diff.inDays}d ago';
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
  final local = parsed.toLocal();
  return '${months[local.month - 1]} ${local.day}';
}

int _asInt(dynamic value, [int fallback = 0]) {
  if (value is int) return value;
  if (value is num) return value.toInt();
  return int.tryParse((value ?? '').toString()) ?? fallback;
}

bool _asBool(dynamic value, [bool fallback = false]) {
  if (value is bool) return value;
  final s = (value ?? '').toString().toLowerCase().trim();
  if (s == 'true' || s == '1') return true;
  if (s == 'false' || s == '0') return false;
  return fallback;
}

class FeedMediaItem {
  final String type; // 'image' | 'pdf'
  final String url;
  final String name;
  final int sizeBytes;

  const FeedMediaItem({
    required this.type,
    required this.url,
    this.name = '',
    this.sizeBytes = 0,
  });

  factory FeedMediaItem.fromJson(Map<String, dynamic> json) {
    return FeedMediaItem(
      type: (json['type'] ?? 'image').toString().toLowerCase(),
      url: (json['url'] ?? '').toString(),
      name: (json['name'] ?? '').toString(),
      sizeBytes: _asInt(json['size_bytes']),
    );
  }

  Map<String, dynamic> toJson() => {
        'type': type,
        'url': url,
        if (name.isNotEmpty) 'name': name,
        if (sizeBytes > 0) 'size_bytes': sizeBytes,
      };
}

class FeedPollOption {
  final String id;
  final String label;
  final int position;
  final int votesCount;

  const FeedPollOption({
    required this.id,
    required this.label,
    this.position = 0,
    this.votesCount = 0,
  });

  factory FeedPollOption.fromJson(Map<String, dynamic> json) {
    return FeedPollOption(
      id: (json['id'] ?? '').toString(),
      label: (json['label'] ?? '').toString(),
      position: _asInt(json['position']),
      votesCount: _asInt(json['votes_count']),
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'label': label,
        'position': position,
        'votes_count': votesCount,
      };
}

class FeedPost {
  final String id;
  final String tenantId;
  final String authorUserId;
  final String authorName;
  final String authorRole;
  final String authorAvatarUrl;
  final String postType;
  final String audience;
  final bool isOfficial;
  final bool isPinned;
  final bool isPublicWebsite;
  final String title;
  final String body;
  final List<FeedMediaItem> media;
  final String eventDate;
  final String eventTime;
  final String location;
  final bool rsvpEnabled;
  final String pollQuestion;
  final String pollClosesAt;
  final List<FeedPollOption> pollOptions;
  final bool commentsEnabled;
  final String status;
  final int reportCount;
  final int reactionsCount;
  final Map<String, int> reactionBreakdown;
  final int commentsCount;
  final int rsvpGoingCount;
  final String viewerReaction;
  final bool viewerBookmarked;
  final String viewerRsvp;
  final String viewerVoteOptionId;
  final String createdAt;
  final String updatedAt;

  const FeedPost({
    required this.id,
    this.tenantId = '',
    this.authorUserId = '',
    required this.authorName,
    this.authorRole = 'student',
    this.authorAvatarUrl = '',
    this.postType = 'NEWS',
    this.audience = 'ALL',
    this.isOfficial = false,
    this.isPinned = false,
    this.isPublicWebsite = false,
    required this.title,
    this.body = '',
    this.media = const [],
    this.eventDate = '',
    this.eventTime = '',
    this.location = '',
    this.rsvpEnabled = false,
    this.pollQuestion = '',
    this.pollClosesAt = '',
    this.pollOptions = const [],
    this.commentsEnabled = true,
    this.status = 'PUBLISHED',
    this.reportCount = 0,
    this.reactionsCount = 0,
    this.reactionBreakdown = const {},
    this.commentsCount = 0,
    this.rsvpGoingCount = 0,
    this.viewerReaction = '',
    this.viewerBookmarked = false,
    this.viewerRsvp = '',
    this.viewerVoteOptionId = '',
    this.createdAt = '',
    this.updatedAt = '',
  });

  List<FeedMediaItem> get images =>
      media.where((m) => m.type == 'image' && m.url.isNotEmpty).toList();

  List<FeedMediaItem> get pdfs =>
      media.where((m) => m.type == 'pdf' && m.url.isNotEmpty).toList();

  int get totalPollVotes =>
      pollOptions.fold<int>(0, (sum, opt) => sum + opt.votesCount);

  bool get isPollClosed {
    if (pollClosesAt.isEmpty) return false;
    final dt = DateTime.tryParse(pollClosesAt);
    return dt != null && DateTime.now().toUtc().isAfter(dt.toUtc());
  }

  String relativeTimeLabel() => formatRelativeTime(createdAt);

  factory FeedPost.fromJson(Map<String, dynamic> json) {
    final rawMedia = json['media'];
    final parsedMedia = rawMedia is List
        ? rawMedia
            .whereType<Map>()
            .map((e) => FeedMediaItem.fromJson(Map<String, dynamic>.from(e)))
            .toList()
        : <FeedMediaItem>[];

    final rawOpts = json['poll_options'];
    final parsedOpts = rawOpts is List
        ? rawOpts
            .whereType<Map>()
            .map((e) => FeedPollOption.fromJson(Map<String, dynamic>.from(e)))
            .toList()
        : <FeedPollOption>[];

    final rawBreakdown = json['reaction_breakdown'];
    final parsedBreakdown = <String, int>{};
    if (rawBreakdown is Map) {
      rawBreakdown.forEach((k, v) {
        parsedBreakdown[k.toString()] = _asInt(v);
      });
    }

    return FeedPost(
      id: (json['id'] ?? '').toString(),
      tenantId: (json['tenant_id'] ?? '').toString(),
      authorUserId: (json['author_user_id'] ?? '').toString(),
      authorName: (json['author_name'] ?? 'Campus Member').toString(),
      authorRole: (json['author_role'] ?? 'student').toString(),
      authorAvatarUrl: (json['author_avatar_url'] ?? '').toString(),
      postType: (json['post_type'] ?? 'NEWS').toString().toUpperCase(),
      audience: (json['audience'] ?? 'ALL').toString().toUpperCase(),
      isOfficial: _asBool(json['is_official']),
      isPinned: _asBool(json['is_pinned']),
      isPublicWebsite: _asBool(json['is_public_website']),
      title: (json['title'] ?? '').toString(),
      body: (json['body'] ?? '').toString(),
      media: parsedMedia,
      eventDate: (json['event_date'] ?? '').toString(),
      eventTime: (json['event_time'] ?? '').toString(),
      location: (json['location'] ?? '').toString(),
      rsvpEnabled: _asBool(json['rsvp_enabled']),
      pollQuestion: (json['poll_question'] ?? '').toString(),
      pollClosesAt: (json['poll_closes_at'] ?? '').toString(),
      pollOptions: parsedOpts,
      commentsEnabled: _asBool(json['comments_enabled'], true),
      status: (json['status'] ?? 'PUBLISHED').toString().toUpperCase(),
      reportCount: _asInt(json['report_count']),
      reactionsCount: _asInt(json['reactions_count']),
      reactionBreakdown: parsedBreakdown,
      commentsCount: _asInt(json['comments_count']),
      rsvpGoingCount: _asInt(json['rsvp_going_count']),
      viewerReaction: (json['viewer_reaction'] ?? '').toString(),
      viewerBookmarked: _asBool(json['viewer_bookmarked']),
      viewerRsvp: (json['viewer_rsvp'] ?? '').toString(),
      viewerVoteOptionId: (json['viewer_vote_option_id'] ?? '').toString(),
      createdAt: (json['created_at'] ?? '').toString(),
      updatedAt: (json['updated_at'] ?? '').toString(),
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'tenant_id': tenantId,
        'author_user_id': authorUserId,
        'author_name': authorName,
        'author_role': authorRole,
        'author_avatar_url': authorAvatarUrl,
        'post_type': postType,
        'audience': audience,
        'is_official': isOfficial,
        'is_pinned': isPinned,
        'is_public_website': isPublicWebsite,
        'title': title,
        'body': body,
        'media': media.map((m) => m.toJson()).toList(),
        'event_date': eventDate,
        'event_time': eventTime,
        'location': location,
        'rsvp_enabled': rsvpEnabled,
        'poll_question': pollQuestion,
        'poll_closes_at': pollClosesAt,
        'poll_options': pollOptions.map((o) => o.toJson()).toList(),
        'comments_enabled': commentsEnabled,
        'status': status,
        'report_count': reportCount,
        'reactions_count': reactionsCount,
        'reaction_breakdown': reactionBreakdown,
        'comments_count': commentsCount,
        'rsvp_going_count': rsvpGoingCount,
        'viewer_reaction': viewerReaction,
        'viewer_bookmarked': viewerBookmarked,
        'viewer_rsvp': viewerRsvp,
        'viewer_vote_option_id': viewerVoteOptionId,
        'created_at': createdAt,
        'updated_at': updatedAt,
      };

  FeedPost copyWith({
    bool? isPinned,
    bool? commentsEnabled,
    String? status,
    int? reactionsCount,
    Map<String, int>? reactionBreakdown,
    int? commentsCount,
    int? rsvpGoingCount,
    String? viewerReaction,
    bool? viewerBookmarked,
    String? viewerRsvp,
    String? viewerVoteOptionId,
    List<FeedPollOption>? pollOptions,
  }) {
    return FeedPost(
      id: id,
      tenantId: tenantId,
      authorUserId: authorUserId,
      authorName: authorName,
      authorRole: authorRole,
      authorAvatarUrl: authorAvatarUrl,
      postType: postType,
      audience: audience,
      isOfficial: isOfficial,
      isPinned: isPinned ?? this.isPinned,
      isPublicWebsite: isPublicWebsite,
      title: title,
      body: body,
      media: media,
      eventDate: eventDate,
      eventTime: eventTime,
      location: location,
      rsvpEnabled: rsvpEnabled,
      pollQuestion: pollQuestion,
      pollClosesAt: pollClosesAt,
      pollOptions: pollOptions ?? this.pollOptions,
      commentsEnabled: commentsEnabled ?? this.commentsEnabled,
      status: status ?? this.status,
      reportCount: reportCount,
      reactionsCount: reactionsCount ?? this.reactionsCount,
      reactionBreakdown: reactionBreakdown ?? this.reactionBreakdown,
      commentsCount: commentsCount ?? this.commentsCount,
      rsvpGoingCount: rsvpGoingCount ?? this.rsvpGoingCount,
      viewerReaction: viewerReaction ?? this.viewerReaction,
      viewerBookmarked: viewerBookmarked ?? this.viewerBookmarked,
      viewerRsvp: viewerRsvp ?? this.viewerRsvp,
      viewerVoteOptionId: viewerVoteOptionId ?? this.viewerVoteOptionId,
      createdAt: createdAt,
      updatedAt: updatedAt,
    );
  }
}

class FeedComment {
  final String id;
  final String postId;
  final String parentCommentId;
  final String authorUserId;
  final String authorName;
  final String authorRole;
  final String authorAvatarUrl;
  final String body;
  final String status;
  final String createdAt;

  const FeedComment({
    required this.id,
    required this.postId,
    this.parentCommentId = '',
    this.authorUserId = '',
    required this.authorName,
    this.authorRole = 'student',
    this.authorAvatarUrl = '',
    required this.body,
    this.status = 'PUBLISHED',
    this.createdAt = '',
  });

  factory FeedComment.fromJson(Map<String, dynamic> json) {
    return FeedComment(
      id: (json['id'] ?? '').toString(),
      postId: (json['post_id'] ?? '').toString(),
      parentCommentId: (json['parent_comment_id'] ?? '').toString(),
      authorUserId: (json['author_user_id'] ?? '').toString(),
      authorName: (json['author_name'] ?? 'Campus Member').toString(),
      authorRole: (json['author_role'] ?? 'student').toString(),
      authorAvatarUrl: (json['author_avatar_url'] ?? '').toString(),
      body: (json['body'] ?? '').toString(),
      status: (json['status'] ?? 'PUBLISHED').toString(),
      createdAt: (json['created_at'] ?? '').toString(),
    );
  }
}

class FeedReportItem {
  final String id;
  final String targetType;
  final String targetId;
  final String reporterUserId;
  final String reporterRole;
  final String reason;
  final String details;
  final String status;
  final String targetTitle;
  final String targetSnippet;
  final String targetAuthor;
  final String targetStatus;
  final int reportCount;
  final String createdAt;

  const FeedReportItem({
    required this.id,
    required this.targetType,
    required this.targetId,
    this.reporterUserId = '',
    this.reporterRole = 'student',
    required this.reason,
    this.details = '',
    this.status = 'OPEN',
    this.targetTitle = '',
    this.targetSnippet = '',
    this.targetAuthor = '',
    this.targetStatus = '',
    this.reportCount = 1,
    this.createdAt = '',
  });

  factory FeedReportItem.fromJson(Map<String, dynamic> json) {
    return FeedReportItem(
      id: (json['id'] ?? '').toString(),
      targetType: (json['target_type'] ?? 'POST').toString(),
      targetId: (json['target_id'] ?? '').toString(),
      reporterUserId: (json['reporter_user_id'] ?? '').toString(),
      reporterRole: (json['reporter_role'] ?? 'student').toString(),
      reason: (json['reason'] ?? 'OTHER').toString(),
      details: (json['details'] ?? '').toString(),
      status: (json['status'] ?? 'OPEN').toString(),
      targetTitle: (json['target_title'] ?? '').toString(),
      targetSnippet: (json['target_snippet'] ?? '').toString(),
      targetAuthor: (json['target_author'] ?? '').toString(),
      targetStatus: (json['target_status'] ?? '').toString(),
      reportCount: _asInt(json['report_count'], 1),
      createdAt: (json['created_at'] ?? '').toString(),
    );
  }
}
