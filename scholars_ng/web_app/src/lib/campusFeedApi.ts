import api from '@/lib/api';

export interface FeedMediaItem {
  type: 'image' | 'pdf';
  url: string;
  name?: string;
  size_bytes?: number;
  width?: number;
  height?: number;
}

export interface FeedPollOption {
  id: string;
  label: string;
  position: number;
  votes_count: number;
}

export interface FeedPost {
  id: string;
  tenant_id: string;
  author_user_id?: string;
  author_name: string;
  author_role: string;
  author_avatar_url?: string;
  post_type: 'NEWS' | 'EVENT' | 'ACHIEVEMENT' | 'GALLERY' | 'POLL' | 'NOTICE' | string;
  audience: 'ALL' | 'PARENTS' | 'STUDENTS' | 'STAFF' | string;
  is_official: boolean;
  is_pinned: boolean;
  is_public_website: boolean;
  title: string;
  body: string;
  media: FeedMediaItem[];
  event_date?: string;
  event_time?: string;
  location?: string;
  rsvp_enabled: boolean;
  poll_question?: string;
  poll_closes_at?: string;
  poll_options?: FeedPollOption[];
  comments_enabled: boolean;
  status: 'PUBLISHED' | 'HIDDEN' | 'REMOVED' | string;
  report_count: number;
  reactions_count: number;
  reaction_breakdown: Record<string, number>;
  comments_count: number;
  rsvp_going_count: number;
  viewer_reaction?: string;
  viewer_bookmarked: boolean;
  viewer_rsvp?: string;
  viewer_vote_option_id?: string;
  created_at: string;
  updated_at: string;
}

export interface FeedComment {
  id: string;
  post_id: string;
  parent_comment_id?: string;
  author_user_id: string;
  author_name: string;
  author_role: string;
  author_avatar_url?: string;
  body: string;
  status: string;
  created_at: string;
}

export interface FeedReportItem {
  id: string;
  target_type: 'POST' | 'COMMENT' | string;
  target_id: string;
  reporter_user_id: string;
  reporter_role: string;
  reason: string;
  details?: string;
  status: string;
  target_title: string;
  target_snippet: string;
  target_author: string;
  target_status: string;
  report_count: number;
  created_at: string;
}

export interface PublicFeedPost {
  id: string;
  author_name: string;
  post_type: string;
  is_pinned: boolean;
  title: string;
  body: string;
  media: FeedMediaItem[];
  event_date?: string;
  event_time?: string;
  location?: string;
  created_at: string;
}

export interface FeedListResponse {
  posts: FeedPost[];
  next_cursor: string;
  has_more: boolean;
  open_reports_count: number;
}

export async function fetchCampusFeed(params?: {
  type?: string;
  official?: boolean;
  saved?: boolean;
  cursor?: string;
  q?: string;
  limit?: number;
  include_hidden?: boolean;
}): Promise<FeedListResponse> {
  const res = await api.get('/v1/campus/feed/posts', {
    params: {
      limit: params?.limit ?? 20,
      ...(params?.type ? { type: params.type } : {}),
      ...(params?.official ? { official: 'true' } : {}),
      ...(params?.saved ? { saved: 'true' } : {}),
      ...(params?.cursor ? { cursor: params.cursor } : {}),
      ...(params?.q ? { q: params.q } : {}),
      ...(params?.include_hidden ? { include_hidden: 'true' } : {}),
    },
  });
  return {
    posts: Array.isArray(res.data?.posts) ? res.data.posts : [],
    next_cursor: String(res.data?.next_cursor || ''),
    has_more: Boolean(res.data?.has_more),
    open_reports_count: Number(res.data?.open_reports_count || 0),
  };
}

export async function createCampusFeedPost(payload: Record<string, unknown>): Promise<FeedPost> {
  const res = await api.post('/v1/campus/feed/posts', payload);
  return res.data?.post;
}

export async function updateCampusFeedPost(
  postId: string,
  payload: Record<string, unknown>
): Promise<void> {
  await api.patch(`/v1/campus/feed/posts/${postId}`, payload);
}

export async function deleteCampusFeedPost(postId: string): Promise<void> {
  await api.delete(`/v1/campus/feed/posts/${postId}`);
}

export async function setCampusFeedReaction(
  postId: string,
  type: '' | 'LIKE' | 'CELEBRATE' | 'HELPFUL'
): Promise<{ viewer_reaction: string; reactions_count: number; reaction_breakdown: Record<string, number> }> {
  const res = await api.put(`/v1/campus/feed/posts/${postId}/reaction`, { type });
  return res.data;
}

export async function setCampusFeedBookmark(
  postId: string,
  bookmarked: boolean
): Promise<{ bookmarked: boolean }> {
  const res = bookmarked
    ? await api.post(`/v1/campus/feed/posts/${postId}/bookmark`)
    : await api.delete(`/v1/campus/feed/posts/${postId}/bookmark`);
  return res.data;
}

export async function fetchCampusFeedComments(postId: string): Promise<FeedComment[]> {
  const res = await api.get(`/v1/campus/feed/posts/${postId}/comments`);
  return Array.isArray(res.data?.comments) ? res.data.comments : [];
}

export async function createCampusFeedComment(
  postId: string,
  body: string,
  parentCommentId?: string
): Promise<FeedComment> {
  const res = await api.post(`/v1/campus/feed/posts/${postId}/comments`, {
    body,
    ...(parentCommentId ? { parent_comment_id: parentCommentId } : {}),
  });
  return res.data?.comment;
}

export async function deleteCampusFeedComment(commentId: string): Promise<void> {
  await api.delete(`/v1/campus/feed/comments/${commentId}`);
}

export async function setCampusFeedRsvp(
  postId: string,
  status: 'GOING' | 'INTERESTED' | 'NOT_GOING'
): Promise<{ viewer_rsvp: string; rsvp_going_count: number }> {
  const res = await api.put(`/v1/campus/feed/posts/${postId}/rsvp`, { status });
  return res.data;
}

export async function voteInCampusFeedPoll(
  postId: string,
  optionId: string
): Promise<{ viewer_vote_option_id: string; poll_options: FeedPollOption[] }> {
  const res = await api.post(`/v1/campus/feed/posts/${postId}/vote`, { option_id: optionId });
  return res.data;
}

export async function reportCampusFeedItem(payload: {
  target_type: 'POST' | 'COMMENT';
  target_id: string;
  reason: string;
  details?: string;
}): Promise<{ success: boolean; auto_hidden: boolean }> {
  const res = await api.post('/v1/campus/feed/reports', payload);
  return res.data;
}

export async function fetchCampusModerationReports(): Promise<FeedReportItem[]> {
  const res = await api.get('/v1/campus/feed/moderation/reports');
  return Array.isArray(res.data?.reports) ? res.data.reports : [];
}

export async function submitCampusModerationAction(payload: {
  target_type: 'POST' | 'COMMENT';
  target_id: string;
  action: 'HIDE' | 'RESTORE' | 'REMOVE' | 'DISMISS_REPORTS';
  reason?: string;
}): Promise<void> {
  await api.post('/v1/campus/feed/moderation/action', payload);
}

export async function uploadCampusFeedMedia(file: File): Promise<FeedMediaItem> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('scope', 'campus_feed');
  formData.append('folder', 'uploads/campus-feed');
  const res = await api.post('/v1/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  return {
    type: isPdf ? 'pdf' : 'image',
    url: String(res.data?.url || ''),
    name: String(res.data?.filename || file.name),
    size_bytes: Number(res.data?.size_bytes || file.size),
  };
}

export async function fetchPublicCampusFeed(): Promise<PublicFeedPost[]> {
  try {
    const res = await api.get('/public/campus/feed');
    return Array.isArray(res.data?.posts) ? res.data.posts : [];
  } catch {
    return [];
  }
}
