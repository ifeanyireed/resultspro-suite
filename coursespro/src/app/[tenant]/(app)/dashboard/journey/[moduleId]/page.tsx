'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { 
  ArrowLeftIcon,
  CheckCircleIcon,
  Bars3Icon,
  PlayIcon,
  DocumentTextIcon,
  CodeBracketIcon,
  QuestionMarkCircleIcon,
  DocumentIcon,
  VideoCameraIcon,
  SpeakerWaveIcon,
  PresentationChartBarIcon,
  ClipboardDocumentCheckIcon,
  ClockIcon,
  LockClosedIcon,
  RocketLaunchIcon,
  AcademicCapIcon,
  CheckBadgeIcon,
  XMarkIcon,
  ArrowTopRightOnSquareIcon,
  ChatBubbleLeftRightIcon,
  ArrowPathIcon
} from '@heroicons/react/24/outline';
import { CheckCircleIcon as CheckCircleSolid } from '@heroicons/react/24/solid';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api, { coursesApi } from '@/lib/api';
import { getMediaPlaybackUrl } from '@/lib/media';
import { ProtectedVideoPlayer } from '@/components/ProtectedVideoPlayer';
import { useAuthStore } from '@/store/useAuthStore';
import { MotionRise } from '@/components/ScrollRiseProvider';

type ContentItem = {
  id: string;
  type: 'TEXT' | 'VIDEO' | 'AUDIO' | 'PDF' | 'QUIZ' | 'HTML' | 'ASSIGNMENT' | 'PPT' | 'COMPILER' | 'LIVE_CLASS' | 'PROJECT' | 'CERTIFICATE';
  title?: string;
  description?: string;
  content?: string;
  url?: string;
  asset_id?: string;
  file_name?: string;
  is_group_assignment?: boolean;
  attachments?: { url: string; name: string }[];
};

const getDirectMediaUrl = (url: string) => {
  if (!url) return '';
  if (url.includes('drive.google.com/file/d/')) {
    const match = url.match(/\/d\/([a-zA-Z0-9_-]+)/);
    if (match) {
      return `https://docs.google.com/uc?export=download&id=${match[1]}`;
    }
  }
  return url;
}

function getEmbedUrl(url: string) {
  if (!url) return '';
  if (url.includes('youtube.com/watch?v=')) {
    const videoId = url.split('v=')[1]?.split('&')[0];
    return `https://www.youtube.com/embed/${videoId}`;
  }
  if (url.includes('youtu.be/')) {
    const videoId = url.split('youtu.be/')[1]?.split('?')[0];
    return `https://www.youtube.com/embed/${videoId}`;
  }
  if (url.includes('vimeo.com/') && !url.includes('player.vimeo.com')) {
    const match = url.match(/vimeo\.com\/(\d+)/);
    if (match) {
      return `https://player.vimeo.com/video/${match[1]}`;
    }
  }
  return url;
};

function stripHtml(html: string) {
  if (!html) return '';
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function getIconForType(type: string) {
  switch (type) {
    case 'VIDEO': return <PlayIcon className="w-6 h-6" />;
    case 'AUDIO': return <SpeakerWaveIcon className="w-6 h-6" />;
    case 'LIVE_CLASS': return <VideoCameraIcon className="w-6 h-6" />;
    case 'TEXT':
    case 'HTML': return <DocumentTextIcon className="w-6 h-6" />;
    case 'QUIZ': return <QuestionMarkCircleIcon className="w-6 h-6" />;
    case 'COMPILER': return <CodeBracketIcon className="w-6 h-6" />;
    case 'PDF': return <DocumentIcon className="w-6 h-6" />;
    case 'PPT': return <PresentationChartBarIcon className="w-6 h-6" />;
    case 'ASSIGNMENT': return <ClipboardDocumentCheckIcon className="w-6 h-6" />;
    case 'PROJECT': return <RocketLaunchIcon className="w-6 h-6" />;
    case 'CERTIFICATE': return <AcademicCapIcon className="w-6 h-6" />;
    default: return <DocumentTextIcon className="w-6 h-6" />;
  }
}

function InteractiveQuizRenderer({ quizId, onQuizCompleted }: { quizId: string, onQuizCompleted?: (score: number, passed: boolean) => void }) {
  const [quiz, setQuiz] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [answers, setAnswers] = React.useState<Record<number, number>>({});
  const [submitted, setSubmitted] = React.useState(false);

  React.useEffect(() => {
    async function load() {
      if (!quizId) {
        setLoading(false);
        setError('No Quiz ID provided.');
        return;
      }
      try {
        setLoading(true);
        const res = await coursesApi.get(`/api/admin/quizzes/${quizId}`);
        const found = res.data.quiz || res.data;
        if (found) {
          found.questions = res.data.questions || found.questions || [];
          setQuiz(found);
        } else {
          setError('Quiz not found.');
        }
      } catch (err) {
        setError('Failed to load quiz.');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [quizId]);

  if (loading) return <div className="p-8 text-center text-gray-500 animate-pulse">Loading quiz...</div>;
  if (error || !quiz) return <div className="p-8 text-center text-red-500">{error || 'Unknown error'}</div>;

  let rawQuestions = quiz.questions;
  if ((!rawQuestions || rawQuestions.length === 0) && quiz.questions_json) {
    try { rawQuestions = typeof quiz.questions_json === 'string' ? JSON.parse(quiz.questions_json) : quiz.questions_json; } catch(e) {}
  }
  const questions = (rawQuestions || []).map((q: any) => {
    if (!q.options && q.options_json) {
      try { q.options = JSON.parse(q.options_json); } catch(e) { q.options = []; }
    }
    return q;
  });

  if (!questions.length) {
    return <div className="text-gray-500">No questions in this quiz.</div>;
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-2 mb-6 border-b border-gray-100 pb-4">
        <QuestionMarkCircleIcon className="w-6 h-6 text-blue-500" />
        <h3 className="font-bold text-xl text-gray-900">{quiz.title || "Knowledge Check"}</h3>
      </div>

      <div className="space-y-10">
        {questions.map((q: any, qIdx: number) => {
          const isMCQ = q.question_type !== 'THEORY';
          return (
            <div key={qIdx} className="space-y-4">
              <h4 className="font-bold text-base text-gray-900">{qIdx + 1}. {q.question}</h4>
              
              {isMCQ ? (
                <div className="space-y-3">
                  {(q.options || []).map((opt: string, oIdx: number) => {
                    const isSelected = answers[qIdx] === oIdx;
                    const isCorrect = oIdx === q.correct_index;
                    let borderClasses = 'border-gray-200 hover:border-blue-300 bg-white';
                    
                    if (submitted) {
                      if (isCorrect) borderClasses = 'border-green-500 bg-green-50 text-green-900';
                      else if (isSelected && !isCorrect) borderClasses = 'border-red-500 bg-red-50 text-red-900';
                    } else if (isSelected) {
                      borderClasses = 'border-blue-500 bg-blue-50';
                    }

                    return (
                      <button
                        key={oIdx}
                        disabled={submitted}
                        onClick={() => setAnswers(prev => ({ ...prev, [qIdx]: oIdx }))}
                        className={`w-full text-left p-4 rounded-xl border transition-all ${borderClasses}`}
                      >
                        <div className="flex items-center space-x-4">
                          <span className="font-mono text-sm font-bold text-gray-400">
                            {String.fromCharCode(65 + oIdx)}
                          </span>
                          <span className="text-sm font-medium">{opt}</span>
                        </div>
                      </button>
                    );
                  })}
                  {submitted && q.explanation && (
                    <div className="mt-3 p-4 bg-gray-50 rounded-xl border border-gray-100 text-sm text-gray-700">
                      <span className="font-bold text-gray-900 mr-2">Explanation:</span>
                      {q.explanation}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <textarea 
                    disabled={submitted}
                    placeholder="Type your answer here..."
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl p-4 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                    rows={5}
                  />
                  {submitted && q.reference && (
                    <div className="mt-3 p-4 bg-blue-50/50 rounded-xl border border-blue-100 text-sm text-gray-700">
                      <span className="font-bold text-blue-700 mr-2">Sample Answer/Rubric:</span>
                      {q.reference}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex justify-end pt-6 border-t border-gray-100 mt-8">
        {!submitted && (
          <button
            onClick={() => {
              setSubmitted(true);
              let correct = 0;
              let mcqCount = 0;
              questions.forEach((q: any, idx: number) => {
                if (q.question_type !== 'THEORY') {
                  mcqCount++;
                  if (answers[idx] === q.correct_index) correct++;
                }
              });
              let score = 100;
              if (mcqCount > 0) score = (correct / mcqCount) * 100;
              const passed = score >= 80;
              if (onQuizCompleted) onQuizCompleted(score, passed);
            }}
            className="bg-[#146ef5] text-white px-8 py-3 rounded-xl font-bold text-sm hover:bg-[#105bd1] transition-all shadow-sm"
          >
            Submit Quiz
          </button>
        )}
      </div>
    </div>
  );
}

export default function LessonPlayerPage() {
  const params = useParams();
  const moduleId = params.moduleId as string;
  const router = useRouter();

  const [activeIndex, setActiveIndex] = useState(0);
  const [completedItems, setCompletedItems] = useState<number[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [quizScores, setQuizScores] = useState<Record<number, { score: number, passed: boolean }>>({});

  const { data: dashboardData, isLoading: dashLoading } = useQuery({
    queryKey: ['student-dashboard-summary'],
    queryFn: async () => {
      const res = await coursesApi.get('/api/student/dashboard/summary');
      return res.data;
    }
  });

  const { data: journeyData, isLoading: journeyLoading } = useQuery({
    queryKey: ['cohort-journey', dashboardData?.cohort_id],
    queryFn: async () => {
      const res = await coursesApi.get(`/api/cohorts/${dashboardData.cohort_id}/journey`);
      return res.data;
    },
    enabled: !!dashboardData?.cohort_id
  });

  // Block Submissions (Assignments, Deliverables)
  const { data: blockSubmissionsData, refetch: refetchSubmissions } = useQuery({
    queryKey: ['block-submissions', moduleId],
    queryFn: async () => {
      const res = await coursesApi.get(`/api/submissions/blocks?module_id=${moduleId}`);
      return (res.data?.submissions || []) as any[];
    },
    enabled: !!moduleId
  });

  // Assignment submission dialog state
  const [submissionModalOpen, setSubmissionModalOpen] = useState(false);
  const [submissionContent, setSubmissionContent] = useState('');
  const [submittingAssignment, setSubmittingAssignment] = useState(false);
  const [submissionError, setSubmissionError] = useState('');
  const [submissionSuccess, setSubmissionSuccess] = useState(false);

  const handleAssignmentSubmit = async (item: ContentItem, itemIdx: number) => {
    if (!submissionContent.trim()) {
      setSubmissionError('Please provide your submission content, link, or file URL.');
      return;
    }
    setSubmittingAssignment(true);
    setSubmissionError('');
    try {
      const subType = (item.url || 'TEXT').toUpperCase();
      await coursesApi.post('/api/submissions/blocks', {
        module_id: moduleId,
        block_id: item.id || String(itemIdx),
        block_type: 'ASSIGNMENT',
        submission_type: subType,
        content: submissionContent.trim(),
        score: 0
      });
      setSubmissionSuccess(true);
      await refetchSubmissions();
      setTimeout(() => {
        setSubmissionModalOpen(false);
        setSubmissionSuccess(false);
        setSubmissionContent('');
      }, 1200);
    } catch (err: any) {
      setSubmissionError(err?.response?.data?.error || err.message || 'Failed to submit assignment. Please try again.');
    } finally {
      setSubmittingAssignment(false);
    }
  };

  useEffect(() => {
    if (journeyData && journeyData.progress) {
      const p = journeyData.progress.find((pr: any) => pr.module_id === moduleId);
      if (p) {
        setActiveIndex(p.last_active_index || 0);
        if (p.completed_items) {
          try {
            setCompletedItems(JSON.parse(p.completed_items));
          } catch(e) {}
        } else {
          setCompletedItems([]);
        }
      } else {
        setActiveIndex(0);
        setCompletedItems([]);
      }
    } else if (!journeyLoading) {
      setActiveIndex(0);
      setCompletedItems([]);
    }
  }, [moduleId, journeyData, journeyLoading]);

  const schedule = journeyData?.schedules?.[moduleId];
  const deadline = schedule?.end || journeyData?.cohort_end_date;
  const [timeLeft, setTimeLeft] = useState('');
  const [isValidTime, setIsValidTime] = useState(true);

  React.useEffect(() => {
    if (!deadline) {
      setTimeLeft('No deadline');
      return;
    }
    const end = new Date(deadline).getTime();
    const updateTimer = () => {
      const now = new Date().getTime();
      const dist = end - now;
      if (dist < 0) {
        setTimeLeft("Deadline passed");
        setIsValidTime(false);
      } else {
        const d = Math.floor(dist / (1000 * 60 * 60 * 24));
        const h = Math.floor((dist % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const m = Math.floor((dist % (1000 * 60 * 60)) / (1000 * 60));
        setTimeLeft(`${d}d ${h}h ${m}m remaining`);
        setIsValidTime(true);
      }
    };
    updateTimer();
    const timer = setInterval(updateTimer, 60000);
    return () => clearInterval(timer);
  }, [deadline]);


  const queryClient = useQueryClient();

  const rawStageForMedia = journeyData?.stages?.find((s: any) => s.id === moduleId);
  let activeAssetId = '';
  if (rawStageForMedia?.contents_json) {
    try {
      const parsedItems = JSON.parse(rawStageForMedia.contents_json) as ContentItem[];
      activeAssetId = parsedItems[activeIndex]?.asset_id || '';
    } catch {}
  }

  const authUser = useAuthStore((state) => state.user);
  const watermarkLabel = authUser?.email || authUser?.name || '';

  const {
    data: mediaPlaybackData,
    isLoading: mediaPlaybackLoading,
    error: mediaPlaybackError,
    refetch: refetchMediaPlayback,
  } = useQuery({
    queryKey: ['media-playback', activeAssetId],
    queryFn: () => getMediaPlaybackUrl(activeAssetId),
    enabled: Boolean(activeAssetId),
    staleTime: 20 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: 1,
  });

  const progressMutation = useMutation({
    mutationFn: async ({ completed, last_active_index, completed_items, quiz_score, quiz_passed }: { completed: boolean, last_active_index: number, completed_items: string, quiz_score?: number, quiz_passed?: boolean }) => {
      const res = await coursesApi.post(`/api/modules/${moduleId}/progress`, {
        completed,
        last_active_index,
        completed_items,
        quiz_score,
        quiz_passed
      });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student-dashboard-summary'] });
      queryClient.invalidateQueries({ queryKey: ['cohort-journey'] });
    }
  });

  if (dashLoading || journeyLoading) {
    return (
      <div className="fixed inset-0 z-[100] bg-white flex items-center justify-center">
        <div className="text-gray-400 animate-pulse font-medium text-lg">Loading lesson...</div>
      </div>
    );
  }

  const stage = journeyData?.stages?.find((s: any) => s.id === moduleId);
  
  if (!stage) {
    return (
      <div className="fixed inset-0 z-[100] bg-white flex flex-col items-center justify-center">
        <h2 className="text-2xl font-bold text-gray-900 mb-4">Module Not Found</h2>
        <Link href="/dashboard/journey" className="px-6 py-3 bg-[#146ef5] text-white rounded-xl font-medium">
          Return to Journey Map
        </Link>
      </div>
    );
  }

  let items: ContentItem[] = [];
  try {
    if (stage.contents_json) {
      items = JSON.parse(stage.contents_json);
    }
  } catch(e) {
    console.error("Failed to parse stage contents", e);
  }

  const currentStageIndex = journeyData.stages.findIndex((s: any) => s.id === moduleId);
  const nextStage = journeyData.stages[currentStageIndex + 1];

  const handleMarkComplete = () => {
    const currentItem = items[activeIndex];
    
    let quizScore: number | undefined = undefined;
    let quizPassed: boolean | undefined = undefined;
    
    if (currentItem?.type === 'QUIZ') {
      const result = quizScores[activeIndex];
      if (!result) {
        alert("Please submit the quiz before proceeding.");
        return;
      }
      if (!result.passed) {
        alert(`You scored ${result.score.toFixed(0)}%. You must score at least 80% to proceed.`);
        return;
      }
      quizScore = result.score;
      quizPassed = result.passed;
    }

    if (currentItem?.type === 'ASSIGNMENT') {
      const blockId = currentItem.id || String(activeIndex);
      const sub = Array.isArray(blockSubmissionsData)
        ? blockSubmissionsData.find((s: any) => s.block_id === blockId)
        : null;
      if (!sub) {
        const proceedAnyway = confirm("You haven't submitted your deliverable for this assignment task yet. Would you like to submit now? Click OK to submit your deliverable, or Cancel to mark complete anyway.");
        if (proceedAnyway) {
          setSubmissionModalOpen(true);
          return;
        }
      }
    }

    let newCompleted = [...completedItems];
    if (!newCompleted.includes(activeIndex)) {
      newCompleted.push(activeIndex);
      setCompletedItems(newCompleted);
    }
    
    const isFullyCompleted = newCompleted.length === items.length;
    const isLastItem = activeIndex === items.length - 1;
    const nextIndex = isLastItem ? activeIndex : activeIndex + 1;
    
    progressMutation.mutate({ 
      completed: isFullyCompleted, 
      last_active_index: nextIndex, 
      completed_items: JSON.stringify(newCompleted), 
      quiz_score: quizScore, 
      quiz_passed: quizPassed 
    }, {
      onSuccess: () => {
        if (isFullyCompleted) {
          if (nextStage) {
            router.push(`/dashboard/journey/${nextStage.id}`);
          } else {
            router.push('/dashboard/journey');
          }
        } else if (isLastItem && !isFullyCompleted) {
          alert("You have marked this block complete, but there are still incomplete blocks in this module. Please complete them all to unlock the next stage.");
        } else {
          setActiveIndex(nextIndex);
        }
      },
      onError: (error) => {
        console.error("Failed to mark item as complete:", error);
        alert("Failed to save progress. Please try again or check your connection.");
      }
    });
  };

  const currentItem = items[activeIndex];

  return (
    <div className="fixed inset-0 z-[100] bg-white overflow-y-auto text-gray-900">
      <div className="flex min-h-full w-full">
        {/* Main Left Content */}
        <div className="flex-1 flex flex-col relative transition-all duration-300">
          <header className="h-16 border-b border-gray-100 flex items-center justify-between px-6 bg-white sticky top-0 z-50 shrink-0">
            <Link href="/dashboard/journey" className="flex items-center gap-2 text-gray-500 hover:text-gray-900 font-medium text-sm">
              <ArrowLeftIcon className="w-4 h-4" />
              Back to Journey Map
            </Link>
            <div className="flex items-center gap-4">
              {timeLeft && (
                <div className={`text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1.5 ${isValidTime ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'}`}>
                  <ClockIcon className="w-4 h-4" strokeWidth={2} />
                  {timeLeft}
                </div>
              )}
              <span className="text-sm font-medium text-gray-900 hidden md:inline-block">{stage.title}</span>
              <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-2 bg-gray-50 rounded-lg hover:bg-gray-100 text-gray-600">
                <Bars3Icon className="w-5 h-5" />
              </button>
            </div>
          </header>

          <main className="flex-1 bg-gray-50 p-4 md:p-12 flex flex-col items-center">
          {items.length === 0 ? (
            <div className="w-full max-w-5xl bg-white rounded-2xl shadow-sm border border-gray-100 p-12 text-center text-gray-500 mt-10">
              This module has no content items baked into it yet.
            </div>
          ) : (
            <>
              <MotionRise className="w-full max-w-5xl bg-white rounded-2xl shadow-sm border border-gray-100 p-6 md:p-10 min-h-[60vh] relative">
                
                {currentItem?.type === 'VIDEO' && (() => {
                  const videoUrl = currentItem.asset_id ? (mediaPlaybackData?.url || '') : (currentItem.url || '');
                  return (
                    <div className="space-y-6">
                      {currentItem.title && <h2 className="font-bold text-2xl">{currentItem.title}</h2>}
                      <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-black shadow-inner">
                        {currentItem.asset_id && mediaPlaybackLoading ? (
                          <div className="absolute inset-0 flex items-center justify-center text-white/80 text-sm">Loading secure video stream...</div>
                        ) : currentItem.asset_id && mediaPlaybackError ? (
                          <div className="absolute inset-0 flex items-center justify-center text-red-300 text-sm px-6 text-center">Unable to load video stream. Please ensure your cohort enrollment is active.</div>
                        ) : videoUrl.includes('youtube.com') || videoUrl.includes('youtu.be') || videoUrl.includes('vimeo') ? (
                          <iframe src={getEmbedUrl(videoUrl)} className="absolute inset-0 w-full h-full border-0" allowFullScreen></iframe>
                        ) : videoUrl ? (
                          <ProtectedVideoPlayer
                            src={videoUrl}
                            watermarkText={watermarkLabel}
                            className="absolute inset-0 w-full h-full object-contain"
                            onUrlExpired={currentItem.asset_id ? () => refetchMediaPlayback() : undefined}
                          />
                        ) : (
                          <div className="absolute inset-0 flex items-center justify-center text-gray-400 text-sm">No video attached</div>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {currentItem?.type === 'AUDIO' && (() => {
                  const audioUrl = currentItem.asset_id ? (mediaPlaybackData?.url || '') : (currentItem.url || '');
                  return (
                    <div className="space-y-6">
                      {currentItem.title && <h2 className="font-bold text-2xl">{currentItem.title}</h2>}
                      <div className="bg-gray-50 border border-gray-200 rounded-xl p-8 flex flex-col items-center justify-center gap-4">
                        <SpeakerWaveIcon className="w-12 h-12 text-[#146ef5]" />
                        {currentItem.asset_id && mediaPlaybackLoading ? (
                          <span className="text-sm text-gray-500">Loading audio...</span>
                        ) : currentItem.asset_id && mediaPlaybackError ? (
                          <span className="text-sm text-red-600">Unable to load audio stream.</span>
                        ) : audioUrl ? (
                          <audio
                            src={audioUrl}
                            controls
                            controlsList="nodownload"
                            onContextMenu={(e) => e.preventDefault()}
                            className="w-full max-w-md mt-4"
                          />
                        ) : (
                          <span className="text-sm text-gray-400">No audio attached</span>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {currentItem?.type === 'LIVE_CLASS' && (
                  <div className="space-y-6">
                    {currentItem.title && <h2 className="font-bold text-2xl">{currentItem.title}</h2>}
                    <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-8 md:p-12 flex flex-col md:flex-row items-center justify-between gap-6 shadow-sm">
                      <div className="flex items-start gap-4">
                        <div className="w-14 h-14 rounded-full bg-emerald-100 flex items-center justify-center shrink-0">
                          <VideoCameraIcon className="w-7 h-7 text-emerald-600" />
                        </div>
                        <div>
                          <h3 className="text-xl font-bold text-emerald-900 tracking-tight">Live Class Room</h3>
                          <p className="text-emerald-700 mt-2 mb-3">Join your mentor and cohort peers for this live session.</p>
                          {currentItem.url ? (
                            <div className="text-sm text-emerald-600/80 font-mono truncate max-w-sm">{currentItem.url}</div>
                          ) : (
                            <div className="text-sm text-emerald-600/80 italic">Meeting link will be provided by your mentor.</div>
                          )}
                        </div>
                      </div>
                      <a 
                        href={currentItem.url || '#'}
                        target={currentItem.url ? "_blank" : "_self"}
                        rel="noreferrer"
                        className={`w-full md:w-auto px-8 py-4 bg-emerald-600 text-white font-bold rounded-xl shadow-sm transition-colors flex items-center justify-center gap-2 ${!currentItem.url && 'opacity-50 cursor-not-allowed'}`}
                      >
                        <VideoCameraIcon className="w-6 h-6" />
                        {currentItem.url ? 'Join Meeting' : 'No Link Yet'}
                      </a>
                    </div>
                  </div>
                )}
                
                {currentItem?.type === 'COMPILER' && (
                  <div className="space-y-6">
                    {currentItem.title && <h2 className="font-bold text-2xl">{currentItem.title}</h2>}
                    <div className="w-full h-[600px] relative rounded-xl overflow-hidden shadow-sm border border-gray-200">
                      {currentItem.url ? (
                        <iframe 
                          src={`https://onecompiler.com/embed/${currentItem.url}?code=${encodeURIComponent(currentItem.content || '')}&hideLanguageSelection=true&hideNew=true&hideTitle=true`}
                          className="w-full h-full border-0 bg-white" 
                          title="Code Compiler" 
                        />
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center text-gray-400 bg-gray-50">No language selected</div>
                      )}
                    </div>
                  </div>
                )}

                {currentItem?.type === 'ASSIGNMENT' && (() => {
                  const subType = (currentItem.url || 'TEXT').toUpperCase();
                  const blockId = currentItem.id || String(activeIndex);
                  const submission = Array.isArray(blockSubmissionsData) 
                    ? blockSubmissionsData.find((s: any) => s.block_id === blockId) 
                    : null;

                  let btnText = 'Submit Assignment';
                  if (subType === 'TEXT') btnText = 'Write Submission';
                  else if (subType === 'LINK') btnText = 'Attach Project Link';
                  else if (subType === 'FILE') btnText = 'Submit File Link';

                  return (
                    <div className="space-y-6">
                      {currentItem.title && <h2 className="font-bold text-2xl text-gray-900">{currentItem.title}</h2>}
                      <div className="bg-indigo-50/60 border border-indigo-100 rounded-2xl p-6 sm:p-8 space-y-6">
                        <div className="flex items-center justify-between">
                          <h3 className="text-lg font-bold text-indigo-950 flex items-center gap-2">
                            <ClipboardDocumentCheckIcon className="w-5 h-5 text-indigo-600" />
                            Assignment Brief
                          </h3>
                          {currentItem.is_group_assignment && (
                            <span className="px-3 py-1 bg-indigo-100 text-indigo-700 text-xs font-bold rounded-full flex items-center gap-1">
                              Group Assignment
                            </span>
                          )}
                        </div>

                        <p className="text-indigo-900/90 text-sm sm:text-base whitespace-pre-wrap leading-relaxed">
                          {currentItem.content || 'No instructions provided.'}
                        </p>
                        
                        {currentItem.attachments && currentItem.attachments.length > 0 && (
                          <div className="p-4 bg-white rounded-xl border border-indigo-100/80 shadow-sm space-y-2">
                            <h4 className="text-xs uppercase font-bold tracking-wider text-indigo-900 flex items-center gap-2">
                              Assignment Resources
                            </h4>
                            <div className="flex flex-col gap-2">
                              {currentItem.attachments.map((att: any, idx: number) => (
                                <a 
                                  key={idx} 
                                  href={att.url} 
                                  target="_blank" 
                                  rel="noreferrer" 
                                  className="flex items-center gap-2.5 p-3 bg-indigo-50/50 hover:bg-indigo-50 rounded-lg text-xs sm:text-sm text-indigo-700 font-medium transition-colors border border-indigo-100/60 group"
                                >
                                  <DocumentTextIcon className="w-4 h-4 shrink-0 text-indigo-400 group-hover:text-indigo-600" />
                                  <span className="truncate">{att.name}</span>
                                  <ArrowTopRightOnSquareIcon className="w-3.5 h-3.5 ml-auto text-indigo-400 opacity-60 group-hover:opacity-100" />
                                </a>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Existing Submission or Submit CTA */}
                        {submission ? (
                          <div className="bg-white rounded-xl p-5 border border-indigo-200/80 shadow-sm space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-3">
                              <div>
                                <span className="text-xs text-gray-500 font-medium">Your Submission</span>
                                <p className="text-xs text-gray-400">
                                  {submission.submitted_at 
                                    ? `Submitted on ${new Date(submission.submitted_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}`
                                    : 'Submitted'}
                                </p>
                              </div>

                              <span className={`text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1.5 ${
                                submission.status === 'APPROVED'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : submission.status === 'REVISION_REQUESTED' || submission.status === 'REJECTED'
                                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                    : 'bg-amber-50 text-amber-700 border border-amber-200'
                              }`}>
                                {submission.status === 'APPROVED' && '✓ Approved by Mentor'}
                                {(submission.status === 'REVISION_REQUESTED' || submission.status === 'REJECTED') && '⚠ Revision Requested'}
                                {submission.status !== 'APPROVED' && submission.status !== 'REVISION_REQUESTED' && submission.status !== 'REJECTED' && '⏳ Under Mentor Review'}
                              </span>
                            </div>

                            <div className="space-y-1">
                              <span className="text-xs uppercase font-mono text-gray-400">Submission Content:</span>
                              {submission.content?.startsWith('http') ? (
                                <a 
                                  href={submission.content} 
                                  target="_blank" 
                                  rel="noreferrer" 
                                  className="text-sm font-semibold text-[#146ef5] hover:underline flex items-center gap-1.5 break-all"
                                >
                                  {submission.content}
                                  <ArrowTopRightOnSquareIcon className="w-4 h-4 shrink-0" />
                                </a>
                              ) : (
                                <p className="text-sm text-gray-800 bg-gray-50 rounded-lg p-3 whitespace-pre-wrap font-sans border border-gray-100">
                                  {submission.content}
                                </p>
                              )}
                            </div>

                            {submission.mentor_feedback && (
                              <div className="p-3.5 bg-emerald-50/60 border border-emerald-200/60 rounded-xl space-y-1">
                                <div className="flex items-center justify-between text-xs font-bold text-emerald-900">
                                  <span className="flex items-center gap-1.5">
                                    <ChatBubbleLeftRightIcon className="w-4 h-4 text-emerald-600" />
                                    Mentor Feedback
                                  </span>
                                  {submission.score > 0 && (
                                    <span className="text-emerald-700 bg-white px-2 py-0.5 rounded border border-emerald-200">
                                      Score: {submission.score}/100
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-emerald-800 italic leading-relaxed pt-1">
                                  "{submission.mentor_feedback}"
                                </p>
                              </div>
                            )}

                            <div className="pt-2 flex items-center gap-3">
                              <button
                                onClick={() => {
                                  setSubmissionContent(submission.content || '');
                                  setSubmissionError('');
                                  setSubmissionModalOpen(true);
                                }}
                                className="text-xs font-semibold text-[#146ef5] hover:text-[#105bd1] transition-colors flex items-center gap-1"
                              >
                                <ArrowPathIcon className="w-3.5 h-3.5" />
                                Update or Resubmit Deliverable
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="pt-4 border-t border-indigo-200/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                            <div>
                              <p className="text-xs font-medium text-indigo-900">
                                Ready to submit your deliverable?
                              </p>
                              <p className="text-[11px] text-indigo-700">
                                Your mentor will review and evaluate your submission directly.
                              </p>
                            </div>
                            <button
                              onClick={() => {
                                setSubmissionContent('');
                                setSubmissionError('');
                                setSubmissionModalOpen(true);
                              }}
                              className="px-6 py-2.5 bg-[#146ef5] hover:bg-[#105bd1] text-white rounded-xl text-xs font-bold shadow-sm transition-colors flex items-center gap-2 shrink-0"
                            >
                              <ClipboardDocumentCheckIcon className="w-4 h-4" />
                              {btnText}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {currentItem?.type === 'PROJECT' && (
                  <div className="space-y-6">
                    {currentItem.title && <h2 className="font-bold text-2xl text-gray-900">{currentItem.title}</h2>}
                    <div className="bg-blue-50/60 border border-blue-100 rounded-2xl p-6 sm:p-8 space-y-6">
                      <div className="flex items-center justify-between">
                        <h3 className="text-lg font-bold text-blue-950 flex items-center gap-2">
                          <RocketLaunchIcon className="w-5 h-5 text-[#146ef5]" />
                          Capstone Project Specification
                        </h3>
                      </div>
                      <p className="text-blue-900/90 text-sm sm:text-base whitespace-pre-wrap leading-relaxed">
                        {currentItem.content || currentItem.description || 'No description provided.'}
                      </p>
                      
                      {currentItem.attachments && currentItem.attachments.length > 0 && (
                        <div className="p-4 bg-white rounded-xl border border-blue-100/80 shadow-sm space-y-2">
                          <h4 className="text-xs uppercase font-bold tracking-wider text-blue-900">
                            Project Resources & Starter Code
                          </h4>
                          <div className="flex flex-col gap-2">
                            {currentItem.attachments.map((att: any, idx: number) => (
                              <a 
                                key={idx} 
                                href={att.url} 
                                target="_blank" 
                                rel="noreferrer" 
                                className="flex items-center gap-2.5 p-3 bg-blue-50/50 hover:bg-blue-50 rounded-lg text-xs sm:text-sm text-blue-700 font-medium transition-colors border border-blue-100/60 group"
                              >
                                <DocumentTextIcon className="w-4 h-4 shrink-0 text-blue-400 group-hover:text-blue-600" />
                                <span className="truncate">{att.name}</span>
                                <ArrowTopRightOnSquareIcon className="w-3.5 h-3.5 ml-auto text-blue-400 opacity-60 group-hover:opacity-100" />
                              </a>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="pt-4 border-t border-blue-200/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                        <div>
                          <p className="text-xs font-bold text-blue-950">
                            Manage Project Submissions & Code Repositories
                          </p>
                          <p className="text-[11px] text-blue-700">
                            Submit your GitHub repository, live URL, and track mentor evaluations in your Projects workspace.
                          </p>
                        </div>

                        <Link
                          href="/dashboard/projects"
                          className="px-6 py-2.5 bg-[#146ef5] hover:bg-[#105bd1] text-white rounded-xl text-xs font-bold shadow-sm shadow-[#146ef5]/20 transition-all flex items-center gap-2 shrink-0"
                        >
                          <RocketLaunchIcon className="w-4 h-4 text-yellow-300" />
                          Open Projects Workspace
                        </Link>
                      </div>
                    </div>
                  </div>
                )}

                {currentItem?.type === 'CERTIFICATE' && (
                  <div className="space-y-6">
                    {currentItem.title && <h2 className="font-bold text-2xl text-gray-900">{currentItem.title}</h2>}
                    <div className="bg-gradient-to-br from-amber-500/10 via-yellow-500/10 to-emerald-500/10 border border-amber-200/80 rounded-2xl p-8 sm:p-10 text-center relative overflow-hidden">
                      <div className="w-20 h-20 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center mx-auto mb-4 shadow-sm">
                        <AcademicCapIcon className="w-10 h-10" />
                      </div>
                      <h3 className="text-2xl font-bold text-gray-900 mb-2">
                        {currentItem.title || "Module Certificate of Achievement"}
                      </h3>
                      <p className="text-gray-600 text-sm sm:text-base max-w-lg mx-auto mb-6 leading-relaxed">
                        {currentItem.content || currentItem.description || "Congratulations on reaching this curriculum milestone! You have demonstrated the key skills and competencies required for this stage."}
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-3">
                        <Link
                          href="/dashboard/certificates"
                          className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-bold shadow-sm shadow-emerald-600/20 transition-all flex items-center gap-2"
                        >
                          <CheckBadgeIcon className="w-5 h-5" />
                          View My Certificates
                        </Link>
                        <Link
                          href="/dashboard/journey"
                          className="px-6 py-3 bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 rounded-xl text-sm font-bold transition-colors"
                        >
                          Return to Journey
                        </Link>
                      </div>
                    </div>
                  </div>
                )}

                {currentItem?.type === 'TEXT' && (
                  <div className="space-y-6">
                    {currentItem.title && <h2 className="font-bold text-2xl">{currentItem.title}</h2>}
                    <div 
                      className="prose prose-lg prose-blue max-w-none text-gray-800"
                      dangerouslySetInnerHTML={{ __html: currentItem.content || '' }}
                    />
                  </div>
                )}

                {currentItem?.type === 'HTML' && (() => {
                  const isProxyRequired = currentItem.url && (currentItem.url.includes('cloudinary.com') || currentItem.url.includes('drive.google.com') || currentItem.url.includes('docs.google.com'));
                  const iframeSrc = isProxyRequired ? `/api/html-proxy?url=${encodeURIComponent(getDirectMediaUrl(currentItem.url || ''))}` : currentItem.url;
                  return (
                    <div className="space-y-6">
                      {currentItem.title && <h2 className="font-bold text-2xl">{currentItem.title}</h2>}
                      {currentItem.content && (
                        <div 
                          className="prose prose-lg prose-blue max-w-none text-gray-800"
                          dangerouslySetInnerHTML={{ __html: currentItem.content }}
                        />
                      )}
                      <div className="w-full h-[600px] relative rounded-xl overflow-hidden shadow-sm bg-white border border-gray-200">
                        {currentItem.url ? (
                          <iframe src={iframeSrc} className="w-full h-full border-0 bg-white" title="HTML Content" sandbox="allow-scripts allow-same-origin allow-forms allow-popups" />
                        ) : (
                          <div className="absolute inset-0 flex items-center justify-center text-gray-400 bg-white">No HTML uploaded</div>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {currentItem?.type === 'QUIZ' && (
                  <InteractiveQuizRenderer 
                    quizId={currentItem.url || ''} 
                    onQuizCompleted={(score, passed) => {
                      setQuizScores(prev => ({ ...prev, [activeIndex]: { score, passed } }));
                    }}
                  />
                )}

                {(currentItem?.type === 'PDF' || currentItem?.type === 'PPT') && (() => {
                  const docUrl = currentItem.asset_id ? (mediaPlaybackData?.url || '') : (currentItem.url || '');
                  const isPdfDoc = currentItem.type === 'PDF' || docUrl.toLowerCase().split('?')[0].endsWith('.pdf');
                  return (
                    <div className="space-y-6">
                      {currentItem.title && <h2 className="font-bold text-2xl">{currentItem.title}</h2>}
                      <div className="w-full h-[600px] border border-gray-200 rounded-xl overflow-hidden bg-gray-50 relative">
                        {currentItem.asset_id && mediaPlaybackLoading ? (
                          <div className="absolute inset-0 flex items-center justify-center text-gray-500 text-sm">Loading document...</div>
                        ) : currentItem.asset_id && mediaPlaybackError ? (
                          <div className="absolute inset-0 flex items-center justify-center text-red-600 text-sm">Unable to load document.</div>
                        ) : docUrl ? (
                          isPdfDoc ? (
                            <iframe src={`${docUrl}#view=FitH`} className="w-full h-full border-0" title="Document" />
                          ) : (
                            <iframe src={`https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(docUrl)}`} className="w-full h-full border-0" title="Document" />
                          )
                        ) : (
                          <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-400 gap-4">
                            <DocumentIcon className="w-12 h-12" />
                            <span>No document attached</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}

              </MotionRise>

              {/* Footer Actions */}
              <div className="w-full max-w-5xl mt-8 flex justify-end">
                <button 
                  onClick={handleMarkComplete}
                  disabled={progressMutation.isPending}
                  className="px-8 py-4 bg-[#146ef5] text-white rounded-full font-bold text-sm hover:bg-[#105bd1] shadow-md flex items-center gap-2 transition-all disabled:opacity-70"
                >
                  <CheckCircleIcon className="w-5 h-5" />
                  {progressMutation.isPending 
                    ? 'Saving...' 
                    : completedItems.includes(activeIndex)
                      ? (completedItems.length === items.length ? 'Return to Journey' : 'Next Block')
                      : (completedItems.length === items.length - 1 ? 'Complete Module & Continue' : 'Mark Complete & Next')
                  }
                </button>
              </div>
            </>
          )}
        </main>
      </div>

      {/* Right Sidebar */}
      {sidebarOpen && (
        <aside className="w-80 border-l border-gray-200 bg-white sticky top-0 h-screen flex flex-col shrink-0 z-10 overflow-y-auto">
          <div className="p-6 border-b border-gray-100">
            <h3 className="font-bold text-gray-900 text-lg">Module Contents</h3>
            <div className="flex items-center gap-3 mt-3">
              <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-[#146ef5] transition-all" 
                  style={{ width: items.length > 0 ? `${(completedItems.length / items.length) * 100}%` : '0%' }}
                ></div>
              </div>
              <span className="text-xs font-bold text-gray-500 shrink-0">
                {completedItems.length}/{items.length}
              </span>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-1">
            {items.map((item, idx) => {
              const isCompleted = completedItems.includes(idx);
              const isActive = activeIndex === idx;
              const isAccessible = idx === 0 || completedItems.includes(idx - 1) || isCompleted;
              
              return (
                <button 
                  key={idx}
                  onClick={() => isAccessible && setActiveIndex(idx)}
                  disabled={!isAccessible}
                  className={`w-full text-left flex flex-col justify-center px-4 py-3 rounded-xl relative transition-colors ${isActive ? 'text-gray-900 before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:w-1 before:h-10 before:bg-gray-900 before:rounded-full' : (isAccessible ? 'text-gray-500 hover:text-gray-900 hover:bg-gray-50' : 'text-gray-400 opacity-60 cursor-not-allowed')}`}
                >
                  <div className="flex items-center gap-3 w-full">
                    <div className={`shrink-0 ${isCompleted ? 'text-green-500' : (isActive ? 'text-gray-900' : 'text-gray-400')}`}>
                      {isCompleted ? <CheckCircleSolid className="w-6 h-6" /> : (!isAccessible ? <LockClosedIcon className="w-5 h-5" /> : getIconForType(item.type))}
                    </div>
                    <div className="flex-1 min-w-0">
                      {item.title ? (
                        <p className={`text-[15px] font-normal truncate leading-tight ${isActive ? 'text-gray-900 font-semibold' : 'text-gray-700'}`}>
                          {item.title.replace(/LIVE_CLASS/g, 'LIVE CLASS')}
                        </p>
                      ) : (
                        item.type === 'LIVE_CLASS' && (
                          <p className={`text-[15px] font-normal truncate leading-tight ${isActive ? 'text-gray-900 font-semibold' : 'text-gray-700'}`}>
                            LIVE CLASS
                          </p>
                        )
                      )}
                      
                      <p className={`${item.title || item.type === 'LIVE_CLASS' ? 'text-[11px] mt-0.5' : 'text-[14px] font-medium leading-tight'} truncate ${isActive ? (item.title || item.type === 'LIVE_CLASS' ? 'text-gray-500' : 'text-gray-900') : 'text-gray-500'}`}>
                        {(item.description 
                          ? item.description 
                          : (item.content 
                              ? (stripHtml(item.content).length > 50 ? stripHtml(item.content).substring(0, 47) + '...' : stripHtml(item.content))
                              : `Block ${idx + 1}`)).replace(/LIVE_CLASS/g, 'LIVE CLASS')}
                      </p>
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        </aside>
      )}
      </div>

      {/* Assignment Submission Modal */}
      {submissionModalOpen && currentItem && (
        <div className="fixed inset-0 z-[200] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-gray-100 space-y-4 relative animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div>
                <h3 className="text-lg font-bold text-gray-900">
                  Submit Deliverable
                </h3>
                <p className="text-xs text-gray-500 truncate max-w-sm mt-0.5">
                  {currentItem.title || 'Assignment Task'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSubmissionModalOpen(false)}
                className="w-8 h-8 rounded-full bg-gray-50 hover:bg-gray-100 flex items-center justify-center text-gray-400 hover:text-gray-600 transition-colors"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                  {(currentItem.url || 'TEXT').toUpperCase() === 'LINK'
                    ? 'Project or Repository URL'
                    : (currentItem.url || 'TEXT').toUpperCase() === 'FILE'
                      ? 'Download / File URL'
                      : 'Your Solution / Submission Text'}
                </label>

                {(currentItem.url || 'TEXT').toUpperCase() === 'LINK' || (currentItem.url || 'TEXT').toUpperCase() === 'FILE' ? (
                  <input
                    type="url"
                    value={submissionContent}
                    onChange={(e) => setSubmissionContent(e.target.value)}
                    placeholder={(currentItem.url || 'TEXT').toUpperCase() === 'LINK' ? 'https://github.com/... or https://figma.com/...' : 'https://drive.google.com/...'}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#146ef5] focus:border-transparent"
                  />
                ) : (
                  <textarea
                    rows={6}
                    value={submissionContent}
                    onChange={(e) => setSubmissionContent(e.target.value)}
                    placeholder="Type or paste your complete solution, code snippet, or write-up here..."
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#146ef5] focus:border-transparent font-mono"
                  />
                )}
              </div>

              {submissionError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700">
                  {submissionError}
                </div>
              )}

              {submissionSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-semibold text-emerald-700 flex items-center gap-1.5">
                  <CheckCircleIcon className="w-4 h-4 text-emerald-600" />
                  Submission delivered successfully to your mentor!
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setSubmissionModalOpen(false)}
                disabled={submittingAssignment}
                className="px-4 py-2 text-xs font-semibold text-gray-600 hover:text-gray-800 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleAssignmentSubmit(currentItem, activeIndex)}
                disabled={submittingAssignment || submissionSuccess}
                className="px-5 py-2.5 bg-[#146ef5] hover:bg-[#105bd1] text-white text-xs font-bold rounded-xl shadow-sm transition-all flex items-center gap-1.5 disabled:opacity-60"
              >
                {submittingAssignment ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Submitting...
                  </>
                ) : (
                  'Submit to Mentor'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
