import 'package:flutter/material.dart';
import '../../../../core/notifications/push_notification_service.dart';
import '../../../../core/services/suite_services.dart';
import '../../../../core/session/session_context.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/modern_page_chrome.dart';
import '../../data/campus_feed_cache.dart';
import '../../data/campus_feed_models.dart';
import '../widgets/create_post_sheet.dart';
import '../widgets/feed_post_card.dart';
import 'moderation_queue_page.dart';
import 'post_detail_page.dart';

class CommunityPage extends StatefulWidget {
  final String role;
  const CommunityPage({super.key, this.role = 'Student'});

  @override
  State<CommunityPage> createState() => _CommunityPageState();
}

class _CommunityPageState extends State<CommunityPage> {
  static const List<String> _filters = [
    'All',
    'Official',
    'News',
    'Events',
    'Achievements',
    'Gallery',
    'Polls',
    'Saved',
  ];

  final ScrollController _scrollController = ScrollController();
  final TextEditingController _searchController = TextEditingController();

  int _selectedFilter = 0;
  bool _loading = false;
  bool _loadingMore = false;
  bool _showSearch = false;
  String? _error;
  String _searchQuery = '';
  String _nextCursor = '';
  bool _hasMore = false;
  int _openReportsCount = 0;
  List<FeedPost> _posts = const [];

  bool get _isStaff {
    final session = SessionContext.instance;
    if (session.isAuthenticated) {
      return isFeedStaffRole(session.role);
    }
    return isFeedStaffRole(SuiteRole.fromString(widget.role));
  }

  @override
  void initState() {
    super.initState();
    _scrollController.addListener(_onScroll);
    if (SessionContext.instance.isAuthenticated) {
      _hydrateAndLoad();
    }
  }

  @override
  void dispose() {
    _scrollController.dispose();
    _searchController.dispose();
    super.dispose();
  }

  void _onScroll() {
    if (_scrollController.position.pixels >=
            _scrollController.position.maxScrollExtent - 240 &&
        !_loading &&
        !_loadingMore &&
        _hasMore &&
        _nextCursor.isNotEmpty) {
      _loadFeed(loadMore: true);
    }
  }

  Future<void> _hydrateAndLoad() async {
    final session = SessionContext.instance;
    final cached = await CampusFeedCache.instance.loadFeedPosts(
      tenantId: session.tenantId,
      userId: session.userId,
    );
    if (cached.isNotEmpty && mounted && _posts.isEmpty) {
      setState(() => _posts = cached);
    }
    await _loadFeed();
  }

  (String? type, bool official, bool saved) _activeQueryParams() {
    switch (_filters[_selectedFilter]) {
      case 'Official':
        return (null, true, false);
      case 'News':
        return ('NEWS', false, false);
      case 'Events':
        return ('EVENT', false, false);
      case 'Achievements':
        return ('ACHIEVEMENT', false, false);
      case 'Gallery':
        return ('GALLERY', false, false);
      case 'Polls':
        return ('POLL', false, false);
      case 'Saved':
        return (null, false, true);
      default:
        return (null, false, false);
    }
  }

  Future<void> _loadFeed({bool loadMore = false}) async {
    final session = SessionContext.instance;
    if (!session.isAuthenticated) return;

    if (loadMore) {
      setState(() => _loadingMore = true);
    } else {
      setState(() {
        _loading = true;
        _error = null;
      });
    }

    final params = _activeQueryParams();
    try {
      final resp = await SuiteServices.instance.campus.getFeedPosts(
        type: params.$1,
        official: params.$2,
        saved: params.$3,
        cursor: loadMore ? _nextCursor : null,
        query: _searchQuery.trim().isEmpty ? null : _searchQuery.trim(),
      );

      final raw = resp['posts'];
      final fetched = raw is List
          ? raw
              .whereType<Map>()
              .map((e) => FeedPost.fromJson(Map<String, dynamic>.from(e)))
              .toList()
          : <FeedPost>[];

      if (!mounted) return;
      setState(() {
        _posts = loadMore ? [..._posts, ...fetched] : fetched;
        _nextCursor = (resp['next_cursor'] ?? '').toString();
        _hasMore = resp['has_more'] == true;
        _openReportsCount =
            (resp['open_reports_count'] as num?)?.toInt() ?? _openReportsCount;
        _loading = false;
        _loadingMore = false;
        _error = null;
      });

      if (!loadMore &&
          _selectedFilter == 0 &&
          _searchQuery.trim().isEmpty &&
          fetched.isNotEmpty) {
        await CampusFeedCache.instance.saveFeedPosts(
          tenantId: session.tenantId,
          userId: session.userId,
          posts: fetched,
        );
      }
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _loadingMore = false;
        _error = 'Unable to refresh campus feed. Pull down to retry.';
      });
    }
  }

  void _replacePost(FeedPost updated) {
    setState(() {
      _posts = _posts.map((p) => p.id == updated.id ? updated : p).toList();
    });
  }

  Future<void> _handleReaction(FeedPost post, String type) async {
    final prev = post;
    final delta = prev.viewerReaction.isEmpty && type.isNotEmpty
        ? 1
        : (prev.viewerReaction.isNotEmpty && type.isEmpty ? -1 : 0);
    _replacePost(
      prev.copyWith(
        viewerReaction: type,
        reactionsCount: (prev.reactionsCount + delta).clamp(0, 999999),
      ),
    );
    try {
      final resp =
          await SuiteServices.instance.campus.setFeedReaction(post.id, type);
      if (!mounted) return;
      final cnt = resp['reactions_count'] as int?;
      if (cnt != null) {
        _replacePost(
          prev.copyWith(viewerReaction: type, reactionsCount: cnt),
        );
      }
    } catch (_) {
      if (!mounted) return;
      _replacePost(prev);
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Could not update reaction.')),
      );
    }
  }

  Future<void> _handleBookmark(FeedPost post) async {
    final prev = post;
    final nextVal = !prev.viewerBookmarked;
    _replacePost(prev.copyWith(viewerBookmarked: nextVal));
    try {
      await SuiteServices.instance.campus.setFeedBookmark(post.id, nextVal);
    } catch (_) {
      if (!mounted) return;
      _replacePost(prev);
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Could not update bookmark.')),
      );
    }
  }

  Future<void> _handleRsvp(FeedPost post, String status) async {
    final prev = post;
    try {
      final resp =
          await SuiteServices.instance.campus.setEventRsvp(post.id, status);
      if (!mounted) return;
      _replacePost(
        prev.copyWith(
          viewerRsvp: (resp['viewer_rsvp'] ?? status).toString(),
          rsvpGoingCount:
              resp['rsvp_going_count'] as int? ?? prev.rsvpGoingCount,
        ),
      );
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('RSVP failed: $e')),
        );
      }
    }
  }

  Future<void> _handleVote(FeedPost post, String optionId) async {
    try {
      final resp =
          await SuiteServices.instance.campus.voteInPoll(post.id, optionId);
      final rawOpts = resp['poll_options'];
      final opts = rawOpts is List
          ? rawOpts
              .whereType<Map>()
              .map((e) => FeedPollOption.fromJson(Map<String, dynamic>.from(e)))
              .toList()
          : post.pollOptions;
      if (!mounted) return;
      _replacePost(
        post.copyWith(viewerVoteOptionId: optionId, pollOptions: opts),
      );
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Vote failed: $e')),
        );
      }
    }
  }

  Future<void> _handleReport(FeedPost post) async {
    String reason = 'INAPPROPRIATE';
    final detailsCtrl = TextEditingController();
    final confirm = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => Padding(
          padding: EdgeInsets.fromLTRB(
            20,
            18,
            20,
            MediaQuery.of(ctx).viewInsets.bottom + 24,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Report Post',
                style: TextStyle(
                  fontSize: 17,
                  fontWeight: FontWeight.w800,
                  color: AppColors.darkBlue,
                ),
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                value: reason,
                decoration: const InputDecoration(
                  labelText: 'Reason',
                  border: OutlineInputBorder(),
                ),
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
                  if (v != null) setModalState(() => reason = v);
                },
              ),
              const SizedBox(height: 10),
              TextField(
                controller: detailsCtrl,
                maxLines: 2,
                decoration: const InputDecoration(
                  labelText: 'Additional details (optional)',
                  border: OutlineInputBorder(),
                ),
              ),
              const SizedBox(height: 14),
              SizedBox(
                width: double.infinity,
                height: 46,
                child: ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: Colors.red.shade600,
                    foregroundColor: Colors.white,
                  ),
                  onPressed: () => Navigator.pop(ctx, true),
                  child: const Text('Submit Report'),
                ),
              ),
            ],
          ),
        ),
      ),
    );

    if (confirm != true) {
      detailsCtrl.dispose();
      return;
    }

    try {
      final resp = await SuiteServices.instance.campus.reportFeedItem(
        targetType: 'POST',
        targetId: post.id,
        reason: reason,
        details: detailsCtrl.text.trim(),
      );
      if (!mounted) return;
      if (resp['auto_hidden'] == true) {
        setState(() => _posts = _posts.where((p) => p.id != post.id).toList());
      }
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Report submitted. Thank you.')),
      );
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Report failed: $e')),
        );
      }
    } finally {
      detailsCtrl.dispose();
    }
  }

  Future<void> _handleDelete(FeedPost post) async {
    try {
      await SuiteServices.instance.campus.deleteFeedPost(post.id);
      if (!mounted) return;
      setState(() => _posts = _posts.where((p) => p.id != post.id).toList());
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Delete failed: $e')),
        );
      }
    }
  }

  Future<void> _handleTogglePin(FeedPost post) async {
    try {
      await SuiteServices.instance.campus
          .updateFeedPost(post.id, {'is_pinned': !post.isPinned});
      await _loadFeed();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Update failed: $e')),
        );
      }
    }
  }

  Future<void> _handleToggleComments(FeedPost post) async {
    try {
      await SuiteServices.instance.campus.updateFeedPost(
        post.id,
        {'comments_enabled': !post.commentsEnabled},
      );
      if (!mounted) return;
      _replacePost(post.copyWith(commentsEnabled: !post.commentsEnabled));
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Update failed: $e')),
        );
      }
    }
  }

  Future<void> _handleHide(FeedPost post) async {
    try {
      await SuiteServices.instance.campus.submitModerationAction(
        targetType: 'POST',
        targetId: post.id,
        action: 'HIDE',
      );
      if (!mounted) return;
      setState(() => _posts = _posts.where((p) => p.id != post.id).toList());
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Hide failed: $e')),
        );
      }
    }
  }

  Future<void> _handleRemindMe(FeedPost post) async {
    final parsed = DateTime.tryParse(post.eventDate);
    final now = DateTime.now();
    final remindAt = parsed != null && parsed.isAfter(now)
        ? DateTime(parsed.year, parsed.month, parsed.day, 8, 0)
        : now.add(const Duration(hours: 2));
    final title = 'Event: ${post.title}';
    final body = [post.eventDate, post.eventTime, post.location]
        .where((s) => s.isNotEmpty)
        .join(' · ');

    String reminderId = 'evt_${post.id}';
    try {
      final resp = await SuiteServices.instance.users.createReminder({
        'tenant_id': SessionContext.instance.tenantId,
        'category': 'SCHOOL_EVENT',
        'title': title,
        'notes': body,
        'remind_at': remindAt.toUtc().toIso8601String(),
        'reference_id': post.id,
      });
      if (resp['reminder'] is Map && resp['reminder']['id'] != null) {
        reminderId = resp['reminder']['id'].toString();
      }
    } catch (_) {}

    await PushNotificationService.instance.scheduleLocalReminder(
      reminderId: reminderId,
      title: title,
      body: body,
      scheduledAt: remindAt,
      category: 'SCHOOL_EVENT',
    );
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Reminder set for ${post.title}.')),
      );
    }
  }

  Future<void> _openComposer() async {
    final created = await showCreatePostSheet(context, isStaff: _isStaff);
    if (created != null && mounted) {
      setState(() => _posts = [created, ..._posts]);
    }
  }

  @override
  Widget build(BuildContext context) {
    final session = SessionContext.instance;
    final isAuthenticated = session.isAuthenticated;

    return Scaffold(
      backgroundColor: AppColors.surfaceLight,
      appBar: ModernSubpageAppBar(
        title: 'Campus Feed',
        subtitle: session.tenantSlug.isNotEmpty
            ? session.tenantSlug
            : 'School Community & Notices',
        actions: [
          IconButton(
            icon: Icon(_showSearch ? Icons.close_rounded : Icons.search_rounded),
            onPressed: () {
              setState(() {
                _showSearch = !_showSearch;
                if (!_showSearch && _searchQuery.isNotEmpty) {
                  _searchController.clear();
                  _searchQuery = '';
                  _loadFeed();
                }
              });
            },
          ),
          if (_isStaff)
            IconButton(
              icon: Badge(
                isLabelVisible: _openReportsCount > 0,
                label: Text('$_openReportsCount'),
                child: const Icon(Icons.shield_outlined),
              ),
              onPressed: () async {
                await Navigator.push(
                  context,
                  MaterialPageRoute(
                    builder: (_) => const ModerationQueuePage(),
                  ),
                );
                _loadFeed();
              },
            ),
          IconButton(
            icon: const Icon(Icons.refresh_rounded),
            onPressed: _loading ? null : () => _loadFeed(),
          ),
        ],
      ),
      floatingActionButton: isAuthenticated
          ? FloatingActionButton.extended(
              onPressed: _openComposer,
              backgroundColor: const Color(0xFF146EF5),
              foregroundColor: Colors.white,
              icon: const Icon(Icons.edit_rounded),
              label: const Text(
                'New Post',
                style: TextStyle(fontWeight: FontWeight.w700),
              ),
            )
          : null,
      body: Column(
        children: [
          if (_showSearch)
            Padding(
              padding: const EdgeInsets.fromLTRB(18, 12, 18, 4),
              child: TextField(
                controller: _searchController,
                textInputAction: TextInputAction.search,
                onSubmitted: (val) {
                  _searchQuery = val;
                  _loadFeed();
                },
                decoration: InputDecoration(
                  hintText: 'Search posts, events, authors...',
                  filled: true,
                  fillColor: Colors.white,
                  prefixIcon: const Icon(Icons.search_rounded),
                  suffixIcon: IconButton(
                    icon: const Icon(Icons.arrow_forward_rounded),
                    onPressed: () {
                      _searchQuery = _searchController.text;
                      _loadFeed();
                    },
                  ),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(18),
                    borderSide: const BorderSide(color: AppColors.borderLight),
                  ),
                ),
              ),
            ),
          const SizedBox(height: 12),
          SizedBox(
            height: 40,
            child: ListView.builder(
              scrollDirection: Axis.horizontal,
              physics: const BouncingScrollPhysics(),
              padding: const EdgeInsets.symmetric(horizontal: 16),
              itemCount: _filters.length,
              itemBuilder: (context, index) {
                final isSelected = _selectedFilter == index;
                return Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 4),
                  child: ChoiceChip(
                    label: Text(
                      _filters[index],
                      style: TextStyle(
                        color: isSelected
                            ? Colors.white
                            : AppColors.darkBlue.withValues(alpha: 0.65),
                        fontWeight:
                            isSelected ? FontWeight.bold : FontWeight.w600,
                      ),
                    ),
                    selected: isSelected,
                    onSelected: (_) {
                      setState(() => _selectedFilter = index);
                      if (isAuthenticated) _loadFeed();
                    },
                    backgroundColor: Colors.white,
                    selectedColor: AppColors.skyBlue,
                    side: BorderSide(
                      color: isSelected
                          ? Colors.transparent
                          : AppColors.darkBlue.withValues(alpha: 0.1),
                    ),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(20),
                    ),
                  ),
                );
              },
            ),
          ),
          if (_loading) const LinearProgressIndicator(),
          if (_error != null)
            Container(
              width: double.infinity,
              margin: const EdgeInsets.fromLTRB(18, 10, 18, 0),
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              decoration: BoxDecoration(
                color: const Color(0xFFFEF2F2),
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: const Color(0xFFFECACA)),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      _error!,
                      style: const TextStyle(
                        fontSize: 12.5,
                        color: Color(0xFF991B1B),
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                  TextButton(
                    onPressed: _loadFeed,
                    child: const Text('Retry'),
                  ),
                ],
              ),
            ),
          Expanded(
            child: RefreshIndicator(
              onRefresh: _loadFeed,
              child: _buildFeedList(isAuthenticated, session.userId),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildFeedList(bool isAuthenticated, String userId) {
    if (!isAuthenticated) {
      return ListView(
        padding: const EdgeInsets.all(28),
        children: const [
          SizedBox(height: 40),
          Icon(Icons.forum_outlined, size: 48, color: AppColors.skyBlue),
          SizedBox(height: 12),
          Text(
            'Sign in to view your school’s Campus Social Feed.',
            textAlign: TextAlign.center,
            style: TextStyle(
              fontSize: 15,
              fontWeight: FontWeight.w700,
              color: AppColors.darkBlue,
            ),
          ),
        ],
      );
    }

    if (!_loading && _posts.isEmpty) {
      return ListView(
        padding: const EdgeInsets.all(32),
        children: [
          const SizedBox(height: 40),
          const Icon(
            Icons.dynamic_feed_rounded,
            size: 52,
            color: AppColors.skyBlue,
          ),
          const SizedBox(height: 14),
          Text(
            _selectedFilter == 0
                ? 'No campus posts yet. Tap "New Post" to share an update!'
                : 'No ${_filters[_selectedFilter].toLowerCase()} posts found.',
            textAlign: TextAlign.center,
            style: const TextStyle(
              fontSize: 14.5,
              fontWeight: FontWeight.w700,
              color: AppColors.darkBlue,
            ),
          ),
        ],
      );
    }

    return ListView.builder(
      controller: _scrollController,
      physics: const AlwaysScrollableScrollPhysics(
        parent: BouncingScrollPhysics(),
      ),
      padding: const EdgeInsets.fromLTRB(18, 14, 18, 96),
      itemCount: _posts.length + (_loadingMore ? 1 : 0),
      itemBuilder: (context, index) {
        if (index >= _posts.length) {
          return const Padding(
            padding: EdgeInsets.symmetric(vertical: 16),
            child: Center(child: CircularProgressIndicator()),
          );
        }
        final post = _posts[index];
        return FeedPostCard(
          post: post,
          isStaff: _isStaff,
          currentUserId: userId,
          onTap: () {
            Navigator.push(
              context,
              MaterialPageRoute(
                builder: (_) => PostDetailPage(
                  initialPost: post,
                  isStaff: _isStaff,
                  onPostUpdated: _replacePost,
                  onPostDeleted: () {
                    if (mounted) {
                      setState(
                        () => _posts =
                            _posts.where((p) => p.id != post.id).toList(),
                      );
                    }
                  },
                ),
              ),
            );
          },
          onReaction: (type) => _handleReaction(post, type),
          onBookmark: () => _handleBookmark(post),
          onRsvp: (status) => _handleRsvp(post, status),
          onRemindMe: post.postType == 'EVENT'
              ? () => _handleRemindMe(post)
              : null,
          onVote: (optId) => _handleVote(post, optId),
          onReport: () => _handleReport(post),
          onDelete: () => _handleDelete(post),
          onTogglePin: () => _handleTogglePin(post),
          onToggleComments: () => _handleToggleComments(post),
          onHide: () => _handleHide(post),
        );
      },
    );
  }
}
