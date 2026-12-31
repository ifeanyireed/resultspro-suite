'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  BookmarkIcon,
  CalendarDaysIcon,
  ChatBubbleLeftEllipsisIcon,
  CheckBadgeIcon,
  DocumentArrowDownIcon,
  FlagIcon,
  HandThumbUpIcon,
  LockClosedIcon,
  LockOpenIcon,
  MapPinIcon,
  PhotoIcon,
  PlusIcon,
  ShieldExclamationIcon,
  TrashIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import {
  BookmarkIcon as BookmarkSolidIcon,
  HandThumbUpIcon as HandThumbUpSolidIcon,
} from '@heroicons/react/24/solid';
import { useAuthStore } from '@/store/useAuthStore';
import {
  createCampusFeedComment,
  createCampusFeedPost,
  deleteCampusFeedComment,
  deleteCampusFeedPost,
  fetchCampusFeed,
  fetchCampusFeedComments,
  fetchCampusModerationReports,
  reportCampusFeedItem,
  setCampusFeedBookmark,
  setCampusFeedReaction,
  setCampusFeedRsvp,
  submitCampusModerationAction,
  updateCampusFeedPost,
  uploadCampusFeedMedia,
  voteInCampusFeedPoll,
  type FeedComment,
  type FeedMediaItem,
  type FeedPost,
  type FeedReportItem,
} from '@/lib/campusFeedApi';

type FilterTab = 'ALL' | 'OFFICIAL' | 'NEWS' | 'EVENT' | 'ACHIEVEMENT' | 'GALLERY' | 'POLL' | 'SAVED';

const FILTER_TABS: { id: FilterTab; label: string }[] = [
  { id: 'ALL', label: 'All' },
  { id: 'OFFICIAL', label: 'Official' },
  { id: 'NEWS', label: 'News' },
  { id: 'EVENT', label: 'Events' },
  { id: 'ACHIEVEMENT', label: 'Achievements' },
  { id: 'GALLERY', label: 'Gallery' },
  { id: 'POLL', label: 'Polls' },
  { id: 'SAVED', label: 'Saved' },
];

function formatRelTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return 'Recent';
  const diffSec = Math.floor((Date.now() - dt.getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
  return dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function CampusSocialFeed({
  roleOverride,
}: {
  roleOverride?: 'admin' | 'teacher' | 'parent' | 'student';
}) {
  const { user } = useAuthStore();
  const effectiveRole = String(roleOverride || user?.role || 'student').toLowerCase();
  const isStaff = ['admin', 'school_admin', 'owner', 'principal', 'teacher', 'staff'].includes(effectiveRole);

  const [activeFilter, setActiveFilter] = useState<FilterTab>('ALL');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [nextCursor, setNextCursor] = useState('');
  const [hasMore, setHasMore] = useState(false);
  const [openReportsCount, setOpenReportsCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Comments state per post
  const [expandedCommentsPostId, setExpandedCommentsPostId] = useState<string | null>(null);
  const [commentsByPost, setCommentsByPost] = useState<Record<string, FeedComment[]>>({});
  const [loadingCommentsId, setLoadingCommentsId] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState('');
  const [replyToComment, setReplyToComment] = useState<FeedComment | null>(null);

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showModeration, setShowModeration] = useState(false);
  const [moderationReports, setModerationReports] = useState<FeedReportItem[]>([]);
  const [loadingModeration, setLoadingModeration] = useState(false);
  const [reportTarget, setReportTarget] = useState<{ type: 'POST' | 'COMMENT'; id: string } | null>(null);
  const [reportReason, setReportReason] = useState('INAPPROPRIATE');
  const [reportDetails, setReportDetails] = useState('');
  const [zoomImageUrl, setZoomImageUrl] = useState<string | null>(null);

  // Composer state
  const [cType, setCType] = useState<'NEWS' | 'EVENT' | 'ACHIEVEMENT' | 'GALLERY' | 'POLL' | 'NOTICE'>('NEWS');
  const [cTitle, setCTitle] = useState('');
  const [cBody, setCBody] = useState('');
  const [cMedia, setCMedia] = useState<FeedMediaItem[]>([]);
  const [cUploading, setCUploading] = useState(false);
  const [cEventDate, setCEventDate] = useState('');
  const [cEventTime, setCEventTime] = useState('');
  const [cLocation, setCLocation] = useState('');
  const [cRsvpEnabled, setCRsvpEnabled] = useState(true);
  const [cPollQuestion, setCPollQuestion] = useState('');
  const [cPollOptions, setCPollOptions] = useState<string[]>(['', '']);
  const [cAudience, setCAudience] = useState<'ALL' | 'PARENTS' | 'STUDENTS' | 'STAFF'>('ALL');
  const [cOfficial, setCOfficial] = useState(isStaff);
  const [cPinned, setCPinned] = useState(false);
  const [cPublicWebsite, setCPublicWebsite] = useState(false);
  const [cCommentsEnabled, setCCommentsEnabled] = useState(true);
  const [cSubmitting, setCSubmitting] = useState(false);
  const [cError, setCError] = useState<string | null>(null);

  const loadFeed = useCallback(
    async (cursor?: string) => {
      if (cursor) {
        setLoadingMore(true);
      } else {
        setLoading(true);
        setError(null);
      }
      try {
        const res = await fetchCampusFeed({
          type: ['NEWS', 'EVENT', 'ACHIEVEMENT', 'GALLERY', 'POLL'].includes(activeFilter)
            ? activeFilter
            : undefined,
          official: activeFilter === 'OFFICIAL',
          saved: activeFilter === 'SAVED',
          q: searchQuery || undefined,
          cursor,
        });
        setPosts((prev) => (cursor ? [...prev, ...res.posts] : res.posts));
        setNextCursor(res.next_cursor);
        setHasMore(res.has_more);
        setOpenReportsCount(res.open_reports_count);
      } catch (err: any) {
        setError(err?.response?.data?.error || 'Unable to load campus feed.');
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [activeFilter, searchQuery]
  );

  useEffect(() => {
    loadFeed();
  }, [loadFeed]);

  const loadModeration = useCallback(async () => {
    if (!isStaff) return;
    setLoadingModeration(true);
    try {
      const list = await fetchCampusModerationReports();
      setModerationReports(list);
      setOpenReportsCount(list.length);
    } finally {
      setLoadingModeration(false);
    }
  }, [isStaff]);

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setCUploading(true);
    setCError(null);
    try {
      const next = [...cMedia];
      for (const file of Array.from(files)) {
        const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
        const imgCount = next.filter((m) => m.type === 'image').length;
        const pdfCount = next.filter((m) => m.type === 'pdf').length;
        if (!isPdf && imgCount >= 4) {
          setCError('Maximum of 4 images allowed per post.');
          continue;
        }
        if (isPdf && pdfCount >= 2) {
          setCError('Maximum of 2 PDF attachments allowed per post.');
          continue;
        }
        const uploaded = await uploadCampusFeedMedia(file);
        if (uploaded.url) next.push(uploaded);
      }
      setCMedia(next);
    } catch (err: any) {
      setCError(err?.response?.data?.error || 'Failed to upload attachment.');
    } finally {
      setCUploading(false);
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cTitle.trim()) {
      setCError('Headline / title is required.');
      return;
    }
    const cleanPollOpts = cPollOptions.map((s) => s.trim()).filter(Boolean);
    if (cType === 'POLL' && cleanPollOpts.length < 2) {
      setCError('Polls require at least 2 options.');
      return;
    }

    setCSubmitting(true);
    setCError(null);
    try {
      const created = await createCampusFeedPost({
        post_type: cType,
        title: cTitle.trim(),
        body: cBody.trim(),
        media: cMedia,
        comments_enabled: cCommentsEnabled,
        ...(cType === 'EVENT'
          ? {
              event_date: cEventDate.trim(),
              event_time: cEventTime.trim(),
              location: cLocation.trim(),
              rsvp_enabled: cRsvpEnabled,
            }
          : {}),
        ...(cType === 'POLL'
          ? {
              poll_question: cPollQuestion.trim() || cTitle.trim(),
              poll_options: cleanPollOpts,
            }
          : {}),
        ...(isStaff
          ? {
              audience: cAudience,
              is_official: cOfficial,
              is_pinned: cPinned,
              is_public_website: cPublicWebsite,
            }
          : {}),
      });
      setPosts((prev) => [created, ...prev]);
      setShowCreateModal(false);
      setCTitle('');
      setCBody('');
      setCMedia([]);
      setCEventDate('');
      setCEventTime('');
      setCLocation('');
      setCPollQuestion('');
      setCPollOptions(['', '']);
      setCPinned(false);
      setCPublicWebsite(false);
    } catch (err: any) {
      setCError(err?.response?.data?.error || 'Failed to publish post.');
    } finally {
      setCSubmitting(false);
    }
  };

  const toggleComments = async (postId: string) => {
    if (expandedCommentsPostId === postId) {
      setExpandedCommentsPostId(null);
      setReplyToComment(null);
      return;
    }
    setExpandedCommentsPostId(postId);
    setReplyToComment(null);
    if (!commentsByPost[postId]) {
      setLoadingCommentsId(postId);
      try {
        const list = await fetchCampusFeedComments(postId);
        setCommentsByPost((prev) => ({ ...prev, [postId]: list }));
      } finally {
        setLoadingCommentsId(null);
      }
    }
  };

  const handleAddComment = async (postId: string) => {
    const text = commentDraft.trim();
    if (!text) return;
    const created = await createCampusFeedComment(postId, text, replyToComment?.id);
    setCommentsByPost((prev) => ({
      ...prev,
      [postId]: [...(prev[postId] || []), created],
    }));
    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, comments_count: p.comments_count + 1 } : p))
    );
    setCommentDraft('');
    setReplyToComment(null);
  };

  const handleDeleteComment = async (postId: string, commentId: string) => {
    await deleteCampusFeedComment(commentId);
    setCommentsByPost((prev) => ({
      ...prev,
      [postId]: (prev[postId] || []).filter(
        (c) => c.id !== commentId && c.parent_comment_id !== commentId
      ),
    }));
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId ? { ...p, comments_count: Math.max(0, p.comments_count - 1) } : p
      )
    );
  };

  const handleReaction = async (
    post: FeedPost,
    type: '' | 'LIKE' | 'CELEBRATE' | 'HELPFUL'
  ) => {
    const nextType = post.viewer_reaction === type ? '' : type;
    const res = await setCampusFeedReaction(post.id, nextType);
    setPosts((prev) =>
      prev.map((p) =>
        p.id === post.id
          ? {
              ...p,
              viewer_reaction: res.viewer_reaction,
              reactions_count: res.reactions_count,
              reaction_breakdown: res.reaction_breakdown,
            }
          : p
      )
    );
  };

  const handleBookmark = async (post: FeedPost) => {
    const nextVal = !post.viewer_bookmarked;
    const res = await setCampusFeedBookmark(post.id, nextVal);
    setPosts((prev) =>
      prev.map((p) => (p.id === post.id ? { ...p, viewer_bookmarked: res.bookmarked } : p))
    );
  };

  const handleRsvp = async (post: FeedPost, status: 'GOING' | 'INTERESTED') => {
    const res = await setCampusFeedRsvp(post.id, status);
    setPosts((prev) =>
      prev.map((p) =>
        p.id === post.id
          ? { ...p, viewer_rsvp: res.viewer_rsvp, rsvp_going_count: res.rsvp_going_count }
          : p
      )
    );
  };

  const handleVote = async (post: FeedPost, optionId: string) => {
    const res = await voteInCampusFeedPoll(post.id, optionId);
    setPosts((prev) =>
      prev.map((p) =>
        p.id === post.id
          ? {
              ...p,
              viewer_vote_option_id: res.viewer_vote_option_id,
              poll_options: res.poll_options,
            }
          : p
      )
    );
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget) return;
    const res = await reportCampusFeedItem({
      target_type: reportTarget.type,
      target_id: reportTarget.id,
      reason: reportReason,
      details: reportDetails.trim() || undefined,
    });
    if (res.auto_hidden && reportTarget.type === 'POST') {
      setPosts((prev) => prev.filter((p) => p.id !== reportTarget.id));
    }
    setReportTarget(null);
    setReportDetails('');
  };

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-gray-900">Campus Social Feed &amp; Circulars</h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Tenant-isolated school announcements, events, achievements, polls, and discussions.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isStaff && (
              <button
                type="button"
                onClick={() => {
                  const next = !showModeration;
                  setShowModeration(next);
                  if (next) loadModeration();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
              >
                <ShieldExclamationIcon className="w-4 h-4 text-amber-600" />
                Moderation
                {openReportsCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-bold">
                    {openReportsCount}
                  </span>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#146ef5] hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
            >
              <PlusIcon className="w-4 h-4" />
              New Post
            </button>
          </div>
        </div>

        {/* Search & Filter Chips */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveFilter(tab.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                  activeFilter === tab.id
                    ? 'bg-[#146ef5] text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSearchQuery(searchInput.trim());
            }}
            className="flex items-center gap-1.5"
          >
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search feed..."
              className="px-3 py-1.5 rounded-xl border border-gray-200 text-xs focus:outline-none focus:border-[#146ef5]"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
            >
              Search
            </button>
          </form>
        </div>
      </div>

      {/* Staff Moderation Queue */}
      {isStaff && showModeration && (
        <div className="bg-amber-50/50 rounded-2xl border border-amber-200 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-gray-900">Open Moderation Reports</h4>
            <button
              type="button"
              onClick={() => setShowModeration(false)}
              className="text-xs font-semibold text-gray-500 hover:text-gray-800 cursor-pointer"
            >
              Close
            </button>
          </div>
          {loadingModeration ? (
            <p className="text-xs text-gray-500">Loading reports...</p>
          ) : moderationReports.length === 0 ? (
            <p className="text-xs text-gray-600">No open moderation reports.</p>
          ) : (
            <div className="space-y-3">
              {moderationReports.map((rep) => (
                <div
                  key={rep.id}
                  className="bg-white rounded-xl border border-gray-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-red-50 text-red-700 text-[10px] font-bold">
                        {rep.target_type} · {rep.reason}
                      </span>
                      <span className="text-[11px] text-gray-500">
                        {rep.report_count} report(s) · By {rep.target_author}
                      </span>
                    </div>
                    {rep.target_title && (
                      <p className="text-xs font-bold text-gray-900">{rep.target_title}</p>
                    )}
                    <p className="text-xs text-gray-600 line-clamp-2">{rep.target_snippet}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5 shrink-0">
                    {(['DISMISS_REPORTS', 'HIDE', 'RESTORE', 'REMOVE'] as const).map((action) => (
                      <button
                        key={action}
                        type="button"
                        onClick={async () => {
                          await submitCampusModerationAction({
                            target_type: rep.target_type as 'POST' | 'COMMENT',
                            target_id: rep.target_id,
                            action,
                          });
                          await loadModeration();
                          await loadFeed();
                        }}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                          action === 'REMOVE'
                            ? 'bg-red-600 text-white hover:bg-red-700'
                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        }`}
                      >
                        {action.replace('_', ' ')}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Feed List */}
      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center justify-between">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => loadFeed()}
            className="font-bold underline cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center text-xs text-gray-500">
          Loading campus feed...
        </div>
      ) : posts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center text-xs text-gray-500">
          No posts match this filter yet.
        </div>
      ) : (
        <div className="space-y-4">
          {posts.map((post) => {
            const images = (post.media || []).filter((m) => m.type === 'image');
            const pdfs = (post.media || []).filter((m) => m.type === 'pdf');
            const totalVotes = (post.poll_options || []).reduce((acc, o) => acc + o.votes_count, 0);
            const hasVoted = Boolean(post.viewer_vote_option_id);
            const isAuthor = Boolean(user?.id && post.author_user_id === user.id);
            const comments = commentsByPost[post.id] || [];
            const topComments = comments.filter((c) => !c.parent_comment_id);
            const repliesMap: Record<string, FeedComment[]> = {};
            for (const c of comments) {
              if (c.parent_comment_id) {
                repliesMap[c.parent_comment_id] = [...(repliesMap[c.parent_comment_id] || []), c];
              }
            }

            return (
              <article
                key={post.id}
                className={`bg-white rounded-2xl border p-5 shadow-xs space-y-3.5 ${
                  post.is_pinned ? 'border-blue-300' : 'border-gray-200'
                }`}
              >
                {/* Post Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-blue-100 text-[#146ef5] font-bold text-xs flex items-center justify-center shrink-0 overflow-hidden">
                      {post.author_avatar_url ? (
                        <img
                          src={post.author_avatar_url}
                          alt={post.author_name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        post.author_name.slice(0, 2).toUpperCase()
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-gray-900">{post.author_name}</span>
                        {post.is_official && (
                          <CheckBadgeIcon className="w-4 h-4 text-[#146ef5]" title="Official Post" />
                        )}
                      </div>
                      <p className="text-[11px] text-gray-500 capitalize">
                        {post.author_role} · {formatRelTime(post.created_at)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-full bg-blue-50 text-[#146ef5] text-[10px] font-bold">
                      {post.post_type}
                    </span>
                    {post.is_pinned && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-bold">
                        PINNED
                      </span>
                    )}
                    {post.audience !== 'ALL' && (
                      <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 text-[10px] font-bold">
                        {post.audience}
                      </span>
                    )}
                  </div>
                </div>

                {/* Title & Body */}
                <div className="space-y-1.5">
                  <h4 className="text-sm font-bold text-gray-900">{post.title}</h4>
                  {post.body && (
                    <p className="text-xs text-gray-700 leading-relaxed whitespace-pre-line">
                      {post.body}
                    </p>
                  )}
                </div>

                {/* Photo Grid */}
                {images.length > 0 && (
                  <div
                    className={`grid gap-2 ${
                      images.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
                    }`}
                  >
                    {images.map((img, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setZoomImageUrl(img.url)}
                        className="rounded-xl overflow-hidden border border-gray-100 max-h-72 cursor-pointer"
                      >
                        <img
                          src={img.url}
                          alt={img.name || 'Campus media'}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}

                {/* PDF Attachments */}
                {pdfs.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {pdfs.map((pdf, idx) => (
                      <a
                        key={idx}
                        href={pdf.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-100"
                      >
                        <DocumentArrowDownIcon className="w-4 h-4" />
                        {pdf.name || 'Circular.pdf'}
                      </a>
                    ))}
                  </div>
                )}

                {/* Event Details & RSVP */}
                {post.post_type === 'EVENT' && (
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                    <div className="flex flex-wrap gap-4 text-xs text-gray-700">
                      {(post.event_date || post.event_time) && (
                        <span className="inline-flex items-center gap-1.5 font-semibold">
                          <CalendarDaysIcon className="w-4 h-4 text-[#146ef5]" />
                          {[post.event_date, post.event_time].filter(Boolean).join(' · ')}
                        </span>
                      )}
                      {post.location && (
                        <span className="inline-flex items-center gap-1.5 text-gray-600">
                          <MapPinIcon className="w-4 h-4 text-[#146ef5]" />
                          {post.location}
                        </span>
                      )}
                    </div>
                    {post.rsvp_enabled && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleRsvp(post, 'GOING')}
                          className={`px-3 py-1 rounded-full text-xs font-bold border cursor-pointer ${
                            post.viewer_rsvp === 'GOING'
                              ? 'bg-[#146ef5] text-white border-[#146ef5]'
                              : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                          }`}
                        >
                          Going ({post.rsvp_going_count})
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRsvp(post, 'INTERESTED')}
                          className={`px-3 py-1 rounded-full text-xs font-bold border cursor-pointer ${
                            post.viewer_rsvp === 'INTERESTED'
                              ? 'bg-[#146ef5] text-white border-[#146ef5]'
                              : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                          }`}
                        >
                          Interested
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Poll Block */}
                {post.post_type === 'POLL' && (post.poll_options || []).length > 0 && (
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    {post.poll_question && (
                      <p className="text-xs font-bold text-gray-900">{post.poll_question}</p>
                    )}
                    <div className="space-y-1.5">
                      {(post.poll_options || []).map((opt) => {
                        const pct = totalVotes > 0 ? Math.round((opt.votes_count / totalVotes) * 100) : 0;
                        const selected = post.viewer_vote_option_id === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={hasVoted}
                            onClick={() => handleVote(post, opt.id)}
                            className={`w-full text-left p-2.5 rounded-xl border text-xs transition ${
                              selected
                                ? 'border-[#146ef5] bg-blue-50/40 font-bold'
                                : 'border-gray-200 bg-white hover:bg-gray-50'
                            } ${hasVoted ? 'cursor-default' : 'cursor-pointer'}`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span>{opt.label}</span>
                              {hasVoted && <span className="font-bold text-[#146ef5]">{pct}%</span>}
                            </div>
                            {hasVoted && (
                              <div className="mt-1.5 h-1.5 w-full bg-gray-200 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-[#146ef5] rounded-full"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-[11px] text-gray-500">{totalVotes} vote(s)</p>
                  </div>
                )}

                {/* Action Bar */}
                <div className="pt-2.5 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleReaction(post, 'LIKE')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                        post.viewer_reaction
                          ? 'bg-blue-50 text-[#146ef5]'
                          : 'text-gray-600 hover:bg-gray-100'
                      }`}
                    >
                      {post.viewer_reaction ? (
                        <HandThumbUpSolidIcon className="w-4 h-4" />
                      ) : (
                        <HandThumbUpIcon className="w-4 h-4" />
                      )}
                      {post.reactions_count}
                    </button>
                    {(['CELEBRATE', 'HELPFUL'] as const).map((rType) => (
                      <button
                        key={rType}
                        type="button"
                        onClick={() => handleReaction(post, rType)}
                        className={`px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                          post.viewer_reaction === rType
                            ? 'bg-blue-50 text-[#146ef5]'
                            : 'text-gray-500 hover:bg-gray-100'
                        }`}
                      >
                        {rType === 'CELEBRATE' ? '🎉' : '💡'}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => toggleComments(post.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-gray-600 hover:bg-gray-100 cursor-pointer"
                    >
                      <ChatBubbleLeftEllipsisIcon className="w-4 h-4" />
                      {post.comments_count}
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleBookmark(post)}
                      title="Save post"
                      className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 cursor-pointer"
                    >
                      {post.viewer_bookmarked ? (
                        <BookmarkSolidIcon className="w-4 h-4 text-[#146ef5]" />
                      ) : (
                        <BookmarkIcon className="w-4 h-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setReportTarget({ type: 'POST', id: post.id })}
                      title="Report post"
                      className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 cursor-pointer"
                    >
                      <FlagIcon className="w-4 h-4" />
                    </button>
                    {isStaff && (
                      <>
                        <button
                          type="button"
                          onClick={async () => {
                            await updateCampusFeedPost(post.id, { is_pinned: !post.is_pinned });
                            await loadFeed();
                          }}
                          className="px-2 py-1 rounded-lg text-[11px] font-semibold text-gray-600 hover:bg-gray-100 cursor-pointer"
                        >
                          {post.is_pinned ? 'Unpin' : 'Pin'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await updateCampusFeedPost(post.id, {
                              comments_enabled: !post.comments_enabled,
                            });
                            setPosts((prev) =>
                              prev.map((p) =>
                                p.id === post.id
                                  ? { ...p, comments_enabled: !p.comments_enabled }
                                  : p
                              )
                            );
                          }}
                          title={post.comments_enabled ? 'Lock comments' : 'Unlock comments'}
                          className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 cursor-pointer"
                        >
                          {post.comments_enabled ? (
                            <LockOpenIcon className="w-4 h-4" />
                          ) : (
                            <LockClosedIcon className="w-4 h-4 text-amber-600" />
                          )}
                        </button>
                      </>
                    )}
                    {(isAuthor || isStaff) && (
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteCampusFeedPost(post.id);
                          setPosts((prev) => prev.filter((p) => p.id !== post.id));
                        }}
                        title="Delete post"
                        className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 cursor-pointer"
                      >
                        <TrashIcon className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Threaded Comments Drawer */}
                {expandedCommentsPostId === post.id && (
                  <div className="pt-3 border-t border-gray-100 space-y-3">
                    {loadingCommentsId === post.id ? (
                      <p className="text-xs text-gray-400">Loading comments...</p>
                    ) : topComments.length === 0 ? (
                      <p className="text-xs text-gray-400">
                        {post.comments_enabled
                          ? 'No comments yet. Start the conversation.'
                          : 'Comments are disabled on this post.'}
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {topComments.map((c) => (
                          <div key={c.id} className="space-y-1.5">
                            <div className="p-2.5 rounded-xl bg-gray-50 text-xs space-y-1">
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-gray-900">
                                  {c.author_name}{' '}
                                  <span className="font-normal text-gray-400">
                                    · {formatRelTime(c.created_at)}
                                  </span>
                                </span>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setReplyToComment(c)}
                                    className="text-[11px] font-semibold text-[#146ef5] cursor-pointer"
                                  >
                                    Reply
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setReportTarget({ type: 'COMMENT', id: c.id })
                                    }
                                    className="text-[11px] text-gray-400 hover:text-gray-700 cursor-pointer"
                                  >
                                    Report
                                  </button>
                                  {(isStaff || (user?.id && c.author_user_id === user.id)) && (
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteComment(post.id, c.id)}
                                      className="text-[11px] text-red-500 cursor-pointer"
                                    >
                                      Delete
                                    </button>
                                  )}
                                </div>
                              </div>
                              <p className="text-gray-700">{c.body}</p>
                            </div>
                            {(repliesMap[c.id] || []).map((rep) => (
                              <div
                                key={rep.id}
                                className="ml-6 p-2.5 rounded-xl bg-gray-50/70 border border-gray-100 text-xs space-y-1"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="font-bold text-gray-900">
                                    {rep.author_name}{' '}
                                    <span className="font-normal text-gray-400">
                                      · {formatRelTime(rep.created_at)}
                                    </span>
                                  </span>
                                  {(isStaff || (user?.id && rep.author_user_id === user.id)) && (
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteComment(post.id, rep.id)}
                                      className="text-[11px] text-red-500 cursor-pointer"
                                    >
                                      Delete
                                    </button>
                                  )}
                                </div>
                                <p className="text-gray-700">{rep.body}</p>
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>
                    )}

                    {post.comments_enabled && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleAddComment(post.id);
                        }}
                        className="space-y-1.5"
                      >
                        {replyToComment && (
                          <div className="flex items-center gap-2 text-[11px] text-[#146ef5] font-semibold">
                            <span>Replying to {replyToComment.author_name}</span>
                            <button
                              type="button"
                              onClick={() => setReplyToComment(null)}
                              className="text-gray-400 hover:text-gray-700 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        )}
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={commentDraft}
                            onChange={(e) => setCommentDraft(e.target.value)}
                            placeholder="Write a comment..."
                            className="flex-1 px-3 py-2 rounded-xl border border-gray-200 text-xs focus:outline-none focus:border-[#146ef5]"
                          />
                          <button
                            type="submit"
                            className="px-3.5 py-2 rounded-xl bg-[#146ef5] text-white text-xs font-bold cursor-pointer"
                          >
                            Send
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}
              </article>
            );
          })}

          {hasMore && nextCursor && (
            <div className="text-center pt-2">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => loadFeed(nextCursor)}
                className="px-5 py-2 rounded-xl border border-gray-200 bg-white text-xs font-bold text-gray-700 hover:bg-gray-50 cursor-pointer"
              >
                {loadingMore ? 'Loading...' : 'Load More Posts'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Create Post Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCreatePost}
            className="bg-white rounded-3xl max-w-xl w-full p-6 space-y-4 shadow-xl border border-gray-100 max-h-[90vh] overflow-y-auto text-xs"
          >
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <h3 className="text-base font-bold text-gray-900">Create Campus Post</h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="text-gray-400 hover:text-gray-700 cursor-pointer"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(['NEWS', 'EVENT', 'ACHIEVEMENT', 'GALLERY', 'POLL', ...(isStaff ? ['NOTICE'] : [])] as const).map(
                (t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setCType(t as typeof cType)}
                    className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer ${
                      cType === t ? 'bg-[#146ef5] text-white' : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    {t}
                  </button>
                )
              )}
            </div>

            <input
              type="text"
              required
              maxLength={200}
              value={cTitle}
              onChange={(e) => setCTitle(e.target.value)}
              placeholder="Headline / Title *"
              className="w-full px-3 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-[#146ef5]"
            />

            <textarea
              rows={4}
              value={cBody}
              onChange={(e) => setCBody(e.target.value)}
              placeholder="Share details with the school community..."
              className="w-full px-3 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-[#146ef5]"
            />

            {cType === 'EVENT' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  value={cEventDate}
                  onChange={(e) => setCEventDate(e.target.value)}
                  placeholder="Date (e.g. Nov 28)"
                  className="px-3 py-2 rounded-xl border border-gray-200"
                />
                <input
                  type="text"
                  value={cEventTime}
                  onChange={(e) => setCEventTime(e.target.value)}
                  placeholder="Time (e.g. 10:00 AM)"
                  className="px-3 py-2 rounded-xl border border-gray-200"
                />
                <input
                  type="text"
                  value={cLocation}
                  onChange={(e) => setCLocation(e.target.value)}
                  placeholder="Location"
                  className="px-3 py-2 rounded-xl border border-gray-200"
                />
              </div>
            )}

            {cType === 'POLL' && (
              <div className="space-y-2 p-3 rounded-xl bg-gray-50 border border-gray-200">
                <input
                  type="text"
                  value={cPollQuestion}
                  onChange={(e) => setCPollQuestion(e.target.value)}
                  placeholder="Poll question (optional)"
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white"
                />
                {cPollOptions.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={opt}
                      onChange={(e) => {
                        const copy = [...cPollOptions];
                        copy[idx] = e.target.value;
                        setCPollOptions(copy);
                      }}
                      placeholder={`Option ${idx + 1}`}
                      className="flex-1 px-3 py-2 rounded-xl border border-gray-200 bg-white"
                    />
                    {cPollOptions.length > 2 && (
                      <button
                        type="button"
                        onClick={() =>
                          setCPollOptions((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-red-500 font-bold cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ))}
                {cPollOptions.length < 5 && (
                  <button
                    type="button"
                    onClick={() => setCPollOptions((prev) => [...prev, ''])}
                    className="text-[#146ef5] font-bold cursor-pointer"
                  >
                    + Add option
                  </button>
                )}
              </div>
            )}

            {/* Media Uploader */}
            <div className="space-y-2">
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-gray-200 hover:bg-gray-50 cursor-pointer font-semibold text-gray-700">
                <PhotoIcon className="w-4 h-4 text-[#146ef5]" />
                {cUploading ? 'Uploading...' : 'Attach Photos (max 4) or PDF (max 2)'}
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  disabled={cUploading}
                  onChange={(e) => handleUploadFiles(e.target.files)}
                  className="hidden"
                />
              </label>
              {cMedia.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {cMedia.map((m, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gray-100 text-gray-700"
                    >
                      {m.name || m.type}
                      <button
                        type="button"
                        onClick={() =>
                          setCMedia((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-red-500 font-bold cursor-pointer"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {isStaff && (
              <div className="p-3 rounded-xl bg-blue-50/40 border border-blue-100 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-semibold text-gray-700">Audience</span>
                  <select
                    value={cAudience}
                    onChange={(e) => setCAudience(e.target.value as typeof cAudience)}
                    className="px-3 py-1.5 rounded-lg border border-gray-200 bg-white"
                  >
                    <option value="ALL">All Campus</option>
                    <option value="PARENTS">Parents</option>
                    <option value="STUDENTS">Students</option>
                    <option value="STAFF">Staff Only</option>
                  </select>
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cOfficial}
                    onChange={(e) => setCOfficial(e.target.checked)}
                  />
                  Official School Post
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cPinned}
                    onChange={(e) => setCPinned(e.target.checked)}
                  />
                  Pin to Top
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cPublicWebsite}
                    onChange={(e) => setCPublicWebsite(e.target.checked)}
                  />
                  Show on Public School Website Notice Board
                </label>
              </div>
            )}

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={cCommentsEnabled}
                onChange={(e) => setCCommentsEnabled(e.target.checked)}
              />
              Allow comments
            </label>

            {cError && <p className="text-red-600 font-semibold">{cError}</p>}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 rounded-xl border border-gray-200 font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={cSubmitting || cUploading}
                className="px-5 py-2 rounded-xl bg-[#146ef5] text-white font-bold cursor-pointer disabled:opacity-60"
              >
                {cSubmitting ? 'Publishing...' : 'Publish Post'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Report Modal */}
      {reportTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitReport}
            className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 text-xs shadow-xl"
          >
            <h4 className="text-sm font-bold text-gray-900">Report Content</h4>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-gray-200"
            >
              <option value="BULLYING">Bullying / Harassment</option>
              <option value="SPAM">Spam</option>
              <option value="INAPPROPRIATE">Inappropriate Content</option>
              <option value="MISINFORMATION">Misinformation</option>
              <option value="OTHER">Other</option>
            </select>
            <textarea
              rows={2}
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              placeholder="Optional details..."
              className="w-full px-3 py-2 rounded-xl border border-gray-200"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="px-3 py-1.5 rounded-lg border border-gray-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-red-600 text-white font-bold cursor-pointer"
              >
                Submit Report
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Image Lightbox */}
      {zoomImageUrl && (
        <div
          onClick={() => setZoomImageUrl(null)}
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4 cursor-pointer"
        >
          <img
            src={zoomImageUrl}
            alt="Zoomed campus media"
            className="max-w-full max-h-[90vh] rounded-xl object-contain"
          />
        </div>
      )}
    </div>
  );
}
