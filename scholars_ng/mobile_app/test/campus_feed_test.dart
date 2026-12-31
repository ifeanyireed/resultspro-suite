import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:school_hub_flutter/core/session/session_context.dart';
import 'package:school_hub_flutter/features/community/data/campus_feed_models.dart';
import 'package:school_hub_flutter/features/community/presentation/pages/community_page.dart';
import 'package:school_hub_flutter/features/community/presentation/widgets/feed_post_card.dart';

void main() {
  test('FeedPost JSON round-trip preserves media, polls, reactions, and state', () {
    final json = <String, dynamic>{
      'id': 'post-1',
      'tenant_id': 'tenant-greenwoodhigh',
      'author_user_id': 'usr-admin',
      'author_name': 'Principal Office',
      'author_role': 'admin',
      'post_type': 'POLL',
      'audience': 'ALL',
      'is_official': true,
      'is_pinned': true,
      'is_public_website': true,
      'title': 'Choose Inter-House Sports Theme',
      'body': 'Vote for this term theme before Friday.',
      'media': [
        {'type': 'image', 'url': 'https://res.cloudinary.com/demo/a.jpg'},
        {'type': 'pdf', 'url': 'https://res.cloudinary.com/demo/c.pdf', 'name': 'Schedule.pdf'},
      ],
      'poll_question': 'Which theme?',
      'poll_options': [
        {'id': 'opt-1', 'label': 'Green & Gold', 'position': 0, 'votes_count': 12},
        {'id': 'opt-2', 'label': 'STEM Athletics', 'position': 1, 'votes_count': 8},
      ],
      'reactions_count': 5,
      'reaction_breakdown': {'LIKE': 3, 'CELEBRATE': 2},
      'comments_count': 4,
      'viewer_reaction': 'CELEBRATE',
      'viewer_bookmarked': true,
      'viewer_vote_option_id': 'opt-1',
      'created_at': DateTime.now().toUtc().toIso8601String(),
    };

    final post = FeedPost.fromJson(json);
    expect(post.id, 'post-1');
    expect(post.isOfficial, isTrue);
    expect(post.isPinned, isTrue);
    expect(post.images.length, 1);
    expect(post.pdfs.length, 1);
    expect(post.totalPollVotes, 20);
    expect(post.viewerReaction, 'CELEBRATE');
    expect(post.viewerBookmarked, isTrue);
    expect(post.relativeTimeLabel(), 'Just now');

    final roundTripped = FeedPost.fromJson(post.toJson());
    expect(roundTripped.title, post.title);
    expect(roundTripped.pollOptions.length, 2);
    expect(roundTripped.reactionBreakdown['LIKE'], 3);
  });

  test('isFeedStaffRole allows only schoolAdmin and teacher', () {
    expect(isFeedStaffRole(SuiteRole.schoolAdmin), isTrue);
    expect(isFeedStaffRole(SuiteRole.teacher), isTrue);
    expect(isFeedStaffRole(SuiteRole.student), isFalse);
    expect(isFeedStaffRole(SuiteRole.parent), isFalse);
    expect(isFeedStaffRole(SuiteRole.driver), isFalse);
    expect(isFeedStaffRole(SuiteRole.assistantDriver), isFalse);
    expect(isFeedStaffRole(SuiteRole.tutor), isFalse);
    expect(isFeedStaffRole(SuiteRole.agent), isFalse);
  });

  testWidgets('FeedPostCard renders badges, PDF, RSVP, poll, and triggers callbacks', (tester) async {
    String? reacted;
    bool bookmarked = false;
    String? rsvped;

    const eventPost = FeedPost(
      id: 'evt-1',
      authorName: 'Sports Dept',
      authorRole: 'teacher',
      postType: 'EVENT',
      isOfficial: true,
      isPinned: true,
      title: 'Inter-House Sports Day',
      body: 'Bring your house colours.',
      eventDate: 'Nov 28',
      eventTime: '08:30 AM',
      location: 'Main Stadium',
      rsvpEnabled: true,
      rsvpGoingCount: 14,
      media: [
        FeedMediaItem(
          type: 'pdf',
          url: 'https://res.cloudinary.com/demo/sports.pdf',
          name: 'Sports_Day_Guide.pdf',
        ),
      ],
      reactionsCount: 3,
      commentsCount: 2,
    );

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SingleChildScrollView(
            child: FeedPostCard(
              post: eventPost,
              isStaff: true,
              onReaction: (t) => reacted = t,
              onBookmark: () => bookmarked = true,
              onRsvp: (s) => rsvped = s,
            ),
          ),
        ),
      ),
    );

    expect(find.text('Inter-House Sports Day'), findsOneWidget);
    expect(find.text('Pinned'), findsOneWidget);
    expect(find.text('Sports_Day_Guide.pdf'), findsOneWidget);
    expect(find.text('Going (14)'), findsOneWidget);

    await tester.tap(find.text('Going (14)'));
    expect(rsvped, 'GOING');

    await tester.tap(find.byIcon(Icons.thumb_up_alt_outlined));
    expect(reacted, 'LIKE');

    await tester.tap(find.byIcon(Icons.bookmark_border_rounded));
    expect(bookmarked, isTrue);
  });

  testWidgets('CommunityPage renders all 8 filter chips and unauthenticated prompt', (tester) async {
    expect(SessionContext.instance.isAuthenticated, isFalse);

    await tester.pumpWidget(
      const MaterialApp(
        home: CommunityPage(role: 'Student'),
      ),
    );
    await tester.pump();

    for (final chip in const [
      'All',
      'Official',
      'News',
      'Events',
      'Achievements',
      'Gallery',
    ]) {
      expect(find.text(chip), findsOneWidget);
    }

    await tester.drag(find.text('Achievements'), const Offset(-300, 0));
    await tester.pump();
    expect(find.text('Polls'), findsOneWidget);
    expect(find.text('Saved'), findsOneWidget);

    expect(find.textContaining('Sign in to view'), findsOneWidget);
  });
}
