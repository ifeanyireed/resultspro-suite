import React, { useState, useEffect } from 'react';
import { XMarkIcon, PlayIcon, DocumentTextIcon, VideoCameraIcon, ArrowLeftIcon, ArrowRightIcon } from '@heroicons/react/24/outline';
import { motion, AnimatePresence } from 'framer-motion';
import { coursesApi } from '@/lib/api';
import { getMediaPlaybackUrl } from '@/lib/media';
import { ProtectedVideoPlayer } from '@/components/ProtectedVideoPlayer';
import { useAuthStore } from '@/store/useAuthStore';


const formatEmbedUrl = (url: string, type: string) => {
  if (!url) return '';
  
  if (url.includes('drive.google.com/file/d/')) {
    if (type === 'PDF') {
      const match = url.match(/\/d\/([a-zA-Z0-9_-]+)/);
      if (match) {
        const directUrl = `https://docs.google.com/uc?export=download&id=${match[1]}`;
        return `/pdf-viewer.html?url=${encodeURIComponent(`/api/pdf-proxy?url=${encodeURIComponent(directUrl)}`)}`;
      }
    }
    return url.replace(/\/(edit|view).*/, '/preview');
  }
  
  if (url.includes('docs.google.com')) {
    if (url.includes('/presentation/')) {
       return url.replace(/\/(edit|view).*/, '/embed');
    }
    return url.replace(/\/(edit|view).*/, '/embed?rm=minimal');
  }
  
  if (type === 'PPT') {
    return `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(url)}`;
  }
  
  if (type === 'PDF' && !url.includes('docs.google.com')) {
    return `/pdf-viewer.html?url=${encodeURIComponent(`/api/pdf-proxy?url=${encodeURIComponent(url)}`)}`;
  }
  
  return url;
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






function InteractiveQuizPreview({ quizId }: { quizId: string }) {
  const [quiz, setQuiz] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [currentIdx, setCurrentIdx] = React.useState(0);
  const [selectedAns, setSelectedAns] = React.useState<number | null>(null);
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

  if (loading) {
    return <div className="p-8 text-center text-gray-500 bg-white rounded-xl border border-gray-200">Loading interactive quiz...</div>;
  }
  if (error || !quiz) {
    return <div className="p-8 text-center text-red-500 bg-white rounded-xl border border-gray-200">{error || 'Unknown error'}</div>;
  }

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
  if (questions.length === 0) {
    return <div className="p-8 text-center text-gray-500 bg-white rounded-xl border border-gray-200">This quiz has no questions.</div>;
  }

  const currentQ = questions[currentIdx];

  const handleVerify = () => {
    setSubmitted(true);
  };

  const handleNext = () => {
    setSelectedAns(null);
    setSubmitted(false);
    setCurrentIdx(idx => Math.min(questions.length - 1, idx + 1));
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-8 shadow-sm space-y-6">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] font-bold uppercase text-blue-600 bg-blue-50 px-2.5 py-1 rounded-full border border-blue-100">
          Question {currentIdx + 1} of {questions.length}
        </span>
        <span className="text-xs font-semibold text-gray-400">{quiz.title}</span>
      </div>
      
      <h4 className="font-bold text-lg text-gray-900 mt-2">
        {currentQ.question}
      </h4>

      <div className="space-y-3 mt-4">
        {currentQ.options?.map((opt: string, idx: number) => {
          const isSelected = selectedAns === idx;
          const isCorrect = idx === currentQ.correct_index;

          let borderClasses = 'border-gray-200 hover:border-blue-400 bg-gray-50';
          if (submitted) {
            if (isCorrect) {
              borderClasses = 'border-green-500 bg-green-50 text-green-700';
            } else if (isSelected && !isCorrect) {
              borderClasses = 'border-red-500 bg-red-50 text-red-700';
            }
          } else if (isSelected) {
            borderClasses = 'border-blue-500 bg-blue-50 text-blue-700';
          }

          return (
            <button
              key={idx}
              disabled={submitted}
              onClick={() => setSelectedAns(idx)}
              className={`w-full text-left p-4 rounded-xl border text-sm font-medium transition-all ${borderClasses}`}
            >
              <div className="flex items-center space-x-3">
                <span className={`font-mono font-bold ${submitted ? 'opacity-70' : 'text-gray-400'}`}>0{idx + 1}</span>
                <span>{opt}</span>
              </div>
            </button>
          );
        })}
      </div>

      {submitted && currentQ.explanation && (
        <div className="p-4 bg-gray-50 rounded-xl border border-gray-200 text-sm space-y-1 mt-4">
          <span className="font-bold text-gray-900">Explanation:</span>
          <p className="text-gray-600">{currentQ.explanation}</p>
        </div>
      )}

      <div className="flex justify-end pt-4 mt-2">
        {!submitted ? (
          <button
            disabled={selectedAns === null}
            onClick={handleVerify}
            className="bg-[#146ef5] text-white px-6 py-2.5 rounded-lg font-bold text-sm hover:bg-[#105bd1] transition-all disabled:opacity-50"
          >
            Verify Answer
          </button>
        ) : (
          <button
            disabled={currentIdx === questions.length - 1}
            onClick={handleNext}
            className="bg-green-600 text-white px-6 py-2.5 rounded-lg font-bold text-sm hover:bg-green-700 transition-all disabled:opacity-50 flex items-center gap-2"
          >
            {currentIdx === questions.length - 1 ? 'Quiz Completed' : 'Next Question'}
          </button>
        )}
      </div>
    </div>
  );
}


export function PreviewModal({ isOpen, onClose, programTitle, modules }: any) {
  const [activeModuleIndex, setActiveModuleIndex] = useState(0);
  const [resolvedAssetUrls, setResolvedAssetUrls] = useState<Record<string, string>>({});
  const authUser = useAuthStore((state) => state.user);
  const watermarkLabel = authUser?.email ? `${authUser.email} (Preview)` : 'Preview';

  const activeModule = modules[activeModuleIndex];
  const parseContents = (mod: any) => {
    if (!mod || !mod.contents_json) return [];
    try {
      return JSON.parse(mod.contents_json);
    } catch(e) {
      return [];
    }
  };

  useEffect(() => {
    if (!isOpen || !activeModule) return;
    const blocks = parseContents(activeModule);
    const missingIds = blocks
      .map((b: any) => b?.asset_id)
      .filter((id: any) => typeof id === 'string' && id && !resolvedAssetUrls[id]);
    if (missingIds.length === 0) return;

    let cancelled = false;
    Promise.all(
      missingIds.map(async (assetId: string) => {
        try {
          const res = await getMediaPlaybackUrl(assetId);
          return [assetId, res.url] as const;
        } catch {
          return [assetId, ''] as const;
        }
      })
    ).then((entries) => {
      if (cancelled) return;
      setResolvedAssetUrls((prev) => {
        const next = { ...prev };
        for (const [id, url] of entries) {
          if (url) next[id] = url;
        }
        return next;
      });
    });

    return () => {
      cancelled = true;
    };
  }, [isOpen, activeModule, resolvedAssetUrls]);

  if (!isOpen) return null;
  const contents = parseContents(activeModule);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/60 backdrop-blur-sm p-4 md:p-8">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-gray-50 w-full max-w-6xl h-full max-h-[90vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-gray-200"
      >
        {/* Header */}
        <div className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="bg-blue-100 text-blue-600 p-2 rounded-lg">
              <PlayIcon className="w-5 h-5 stroke-2" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-gray-900">Previewing: {programTitle}</h2>
              <p className="text-xs text-gray-500">Student View Simulation</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-900 rounded-full transition-colors">
            <XMarkIcon className="w-6 h-6" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 flex overflow-hidden">
          {/* Left Sidebar - Outline */}
          <div className="w-72 bg-white border-r border-gray-200 flex flex-col shrink-0">
            <div className="p-4 bg-gray-50/50 border-b border-gray-100">
              <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Journey Modules</h3>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-1">
              {modules.length === 0 ? (
                <p className="text-sm text-gray-400 p-4 text-center">No modules added yet.</p>
              ) : (
                modules.map((mod: any, index: number) => (
                  <button
                    key={mod.id}
                    onClick={() => setActiveModuleIndex(index)}
                    className={`w-full text-left px-3 py-3 rounded-lg text-sm flex items-center gap-3 transition-colors ${
                      activeModuleIndex === index 
                        ? 'bg-blue-50 text-blue-700 font-medium' 
                        : 'text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-[10px] ${
                      activeModuleIndex === index ? 'bg-blue-200 text-blue-800' : 'bg-gray-200 text-gray-600'
                    }`}>
                      {index + 1}
                    </div>
                    <span className="truncate">{mod.title || 'Untitled Module'}</span>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Main Content Area */}
          <div className="flex-1 overflow-y-auto bg-gray-50 relative p-8">
            <div className="max-w-3xl mx-auto space-y-8 pb-20">
              {activeModule ? (
                <>
                  <div className="mb-8">
                    <h1 className="text-3xl font-bold text-gray-900 mb-2">{activeModule.title}</h1>
                    {activeModule.description && (
                      <p className="text-gray-500">{activeModule.description}</p>
                    )}
                  </div>

                  {contents.length === 0 ? (
                    <div className="bg-white rounded-xl p-12 border border-gray-200 text-center text-gray-400">
                      This module has no content blocks yet.
                    </div>
                  ) : (
                    contents.map((block: any, i: number) => {
                      const isMediaBlock = ['VIDEO', 'AUDIO', 'PDF', 'PPT', 'HTML'].includes(block.type);
                      const hasCardBody = (isMediaBlock && !!block.content) || !!block.description;
                      const hasTitleOrBody = !!block.title || hasCardBody;
                      const isMediaWithoutCard = ['PDF', 'PPT', 'AUDIO', 'HTML'].includes(block.type) && !hasTitleOrBody;

                      return (
                        <div key={i} className={isMediaWithoutCard ? "py-6" : "bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden"}>
                          {hasTitleOrBody && (
                            <div className="p-6 border-b border-gray-100 bg-white">
                               {block.title && <h3 className="text-lg font-bold text-gray-900 mb-2">{block.title}</h3>}
                               {hasCardBody && <p className="text-gray-600 whitespace-pre-wrap text-sm">{block.description || block.content}</p>}
                            </div>
                          )}

                          {block.type === 'TEXT' && (
                            <div 
                              className="p-8 prose prose-blue max-w-none text-gray-700 bg-white"
                              dangerouslySetInnerHTML={{ __html: block.content || '<i>Empty text block</i>' }}
                            />
                          )}
                          
                          {block.type === 'VIDEO' && (() => {
                            const videoUrl = block.asset_id ? (resolvedAssetUrls[block.asset_id] || '') : (block.url || '');
                            return (
                              <div className="bg-white aspect-video flex items-center justify-center text-gray-500 relative overflow-hidden rounded-b-xl">
                                {videoUrl ? (
                                  (videoUrl.includes('youtube.com') || videoUrl.includes('youtu.be') || videoUrl.includes('vimeo')) ? (
                                    <iframe 
                                      src={getEmbedUrl(videoUrl)} 
                                      className="w-full h-full border-0 absolute inset-0"
                                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                      allowFullScreen
                                    />
                                  ) : (
                                    <ProtectedVideoPlayer
                                      src={getDirectMediaUrl(videoUrl)}
                                      watermarkText={watermarkLabel}
                                      className="w-full h-full object-contain absolute inset-0 rounded-b-xl bg-black"
                                    />
                                  )
                                ) : (
                                  <span>{block.asset_id ? 'Loading video preview...' : 'No video uploaded'}</span>
                                )}
                              </div>
                            );
                          })()}

                          {block.type === 'AUDIO' && (() => {
                            const audioUrl = block.asset_id ? (resolvedAssetUrls[block.asset_id] || '') : (block.url || '');
                            return (
                              <div className={`p-6 flex flex-col items-center justify-center gap-4 ${isMediaWithoutCard ? '' : 'bg-white'}`}>
                                {audioUrl ? (
                                  block.asset_id ? (
                                    <audio
                                      src={audioUrl}
                                      controls
                                      controlsList="nodownload"
                                      onContextMenu={(e) => e.preventDefault()}
                                      className="w-full max-w-md bg-gray-50 rounded-full shadow-sm"
                                    />
                                  ) : (
                                    <audio
                                      controls
                                      controlsList="nodownload"
                                      onContextMenu={(e) => e.preventDefault()}
                                      className="w-full max-w-md bg-gray-50 rounded-full shadow-sm"
                                    >
                                      <source src={`/api/audio-proxy?url=${encodeURIComponent(getDirectMediaUrl(audioUrl))}`} type="audio/mpeg" />
                                      <source src={`/api/audio-proxy?url=${encodeURIComponent(getDirectMediaUrl(audioUrl))}`} type="audio/wav" />
                                      Your browser does not support the audio element.
                                    </audio>
                                  )
                                ) : (
                                  <span className="text-sm text-gray-500">{block.asset_id ? 'Loading audio preview...' : 'No audio uploaded'}</span>
                                )}
                              </div>
                            );
                          })()}

                          {block.type === 'HTML' && (() => {
                            const isProxyRequired = block.url && (block.url.includes('cloudinary.com') || block.url.includes('drive.google.com') || block.url.includes('docs.google.com'));
                            const iframeSrc = isProxyRequired ? `/api/html-proxy?url=${encodeURIComponent(getDirectMediaUrl(block.url))}` : block.url;
                            return (
                              <div className={`w-full h-[600px] relative ${isMediaWithoutCard ? 'rounded-xl overflow-hidden shadow-sm' : 'bg-white'}`}>
                                {block.url ? (
                                  <iframe src={iframeSrc} className="w-full h-full border-0 bg-white" title="HTML Content" sandbox="allow-scripts allow-same-origin allow-forms allow-popups" />
                                ) : (
                                  <div className="absolute inset-0 flex items-center justify-center text-gray-400 bg-white">No HTML uploaded</div>
                                )}
                              </div>
                            );
                          })()}

                          {block.type === 'PPT' && (
                            <div className={`w-full h-[500px] relative flex flex-col ${isMediaWithoutCard ? 'py-4' : 'p-4 bg-white'}`}>
                              {block.url ? (
                                <iframe 
                                  src={formatEmbedUrl(block.url, 'PPT')} 
                                  className={`w-full flex-1 border ${isMediaWithoutCard ? 'border-none shadow-none rounded-none' : 'border-gray-200 rounded-lg shadow-inner bg-white'}`} 
                                  title="PPT Content"
                                />
                              ) : (
                                <div className={`flex-1 flex items-center justify-center text-gray-400 border border-dashed rounded-lg ${isMediaWithoutCard ? 'border-gray-300' : 'border-gray-200 bg-white'}`}>No Presentation uploaded</div>
                              )}
                            </div>
                          )}

                          {block.type === 'PDF' && (() => {
                            const pdfUrl = block.asset_id ? (resolvedAssetUrls[block.asset_id] || '') : (block.url || '');
                            const embedUrl = block.asset_id ? pdfUrl : formatEmbedUrl(pdfUrl, 'PDF');
                            const isDocsViewer = embedUrl.includes('docs.google.com/viewer');
                            return (
                              <div className={`w-full h-[600px] ${isMediaWithoutCard ? 'py-4' : 'p-4 bg-white'}`}>
                                {pdfUrl ? (
                                  <div className={`w-full h-full relative overflow-hidden ${isMediaWithoutCard ? 'rounded-none' : 'rounded-lg border border-gray-200 bg-white'}`}>
                                    <iframe 
                                      src={embedUrl} 
                                      className={`absolute left-0 w-full border-0 ${isMediaWithoutCard ? '' : 'bg-white'} ${isDocsViewer ? 'top-[-50px] h-[calc(100%+50px)]' : 'top-0 h-full'}`} 
                                      title="PDF Document" 
                                    />
                                  </div>
                                ) : (
                                  <div className={`flex-1 h-full flex items-center justify-center text-gray-400 border border-dashed rounded-lg ${isMediaWithoutCard ? 'border-gray-300' : 'border-gray-200 bg-white'}`}>
                                    {block.asset_id ? 'Loading PDF preview...' : 'No PDF uploaded'}
                                  </div>
                                )}
                              </div>
                            );
                          })()}

                        {block.type === 'LIVE_CLASS' && (
                          <div className={`w-full ${isMediaWithoutCard ? 'py-4' : 'p-6 bg-white'}`}>
                            <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-6 md:p-8 flex flex-col md:flex-row items-center justify-between gap-6 shadow-sm">
                              <div className="flex items-start gap-4 flex-1">
                                <div className="w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center shrink-0">
                                  {block.class_type === 'PHYSICAL' ? (
                                    <svg className="w-6 h-6 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                                  ) : (
                                    <VideoCameraIcon className="w-6 h-6 text-emerald-600" />
                                  )}
                                </div>
                                <div className="flex-1">
                                  <h3 className="text-lg font-bold text-emerald-900 tracking-tight">
                                    {block.class_type === 'PHYSICAL' ? 'Physical Class' : 'Live Class Room'}
                                  </h3>
                                  <p className="text-emerald-700 text-sm mt-1 mb-3">{block.description || 'Join your mentor and cohort peers for this live session.'}</p>
                                  
                                  <div className="flex flex-wrap gap-x-6 gap-y-2 mt-2">
                                    {(block.date || block.time) && (
                                      <div className="flex items-center gap-1.5 text-emerald-800 text-sm font-medium">
                                        <svg className="w-4 h-4 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                                        {block.date ? new Date(block.date).toLocaleDateString() : 'Date TBD'}{block.time ? ` at ${block.time}` : ''}
                                      </div>
                                    )}

                                    {block.class_type === 'PHYSICAL' ? (
                                      <div className="flex flex-col gap-1 text-sm text-emerald-700">
                                        {block.address && (
                                          <div className="flex items-start gap-1.5">
                                            <svg className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                                            <span className="font-medium">{block.address}</span>
                                          </div>
                                        )}
                                        {block.classroom && (
                                          <div className="flex items-center gap-1.5 ml-5 text-emerald-600/80">
                                            <span className="text-xs font-semibold uppercase tracking-wider">Room:</span> {block.classroom}
                                          </div>
                                        )}
                                        {!block.address && !block.classroom && (
                                          <div className="text-xs text-emerald-600/80 italic">Location will be provided by your mentor.</div>
                                        )}
                                      </div>
                                    ) : (
                                      <div className="flex flex-col gap-1">
                                        {block.url ? (
                                          <div className="text-xs text-emerald-600/80 font-mono truncate max-w-[200px] sm:max-w-xs">{block.url}</div>
                                        ) : (
                                          <div className="text-xs text-emerald-600/80 italic">Meeting link will be provided by your mentor.</div>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>
                              
                              <button 
                                className="w-full md:w-auto px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg shadow-sm transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
                                disabled={block.class_type === 'PHYSICAL' ? false : !block.url}
                              >
                                {block.class_type === 'PHYSICAL' ? (
                                  <>
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" /></svg>
                                    View Directions
                                  </>
                                ) : (
                                  <>
                                    <VideoCameraIcon className="w-5 h-5" />
                                    {block.url ? 'Join Meeting' : 'No Link Yet'}
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        )}
                        
                        {block.type === 'COMPILER' && (
                          <div className={`w-full h-[500px] relative ${isMediaWithoutCard ? 'rounded-xl overflow-hidden shadow-sm' : 'bg-white'}`}>
                            {block.url ? (
                              <iframe 
                                src={`https://onecompiler.com/embed/${block.url}?code=${encodeURIComponent(block.content || '')}&hideLanguageSelection=true&hideNew=true&hideTitle=true`}
                                className="w-full h-full border-0 bg-white" 
                                title="Code Compiler" 
                              />
                            ) : (
                              <div className="absolute inset-0 flex items-center justify-center text-gray-400 bg-white">No language selected</div>
                            )}
                          </div>
                        )}

                        {block.type === 'QUIZ' && (
                          <div className="p-6">
                            <InteractiveQuizPreview quizId={block.url} />
                          </div>
                        )}
                        
                        {block.type === 'PROJECT' && (
                          <div className="p-8">
                            <div className="bg-blue-50 border border-blue-100 rounded-lg p-6">
                              <h3 className="font-semibold text-blue-900 mb-2">{block.title || 'Project'}</h3>
                              <p className="text-blue-800 text-sm mb-4 whitespace-pre-wrap">{block.content || 'No requirements provided.'}</p>
                              <div className="flex items-center gap-3 mt-4 pt-4 border-t border-blue-100/50">
                                <button className="px-4 py-2 bg-blue-600 text-white rounded-md text-sm font-medium shadow-sm" disabled>
                                  Submit Project
                                </button>
                                <span className="text-xs text-blue-500 italic">Submissions disabled in preview mode</span>
                              </div>
                            </div>
                          </div>
                        )}
                        
                        {block.type === 'ASSIGNMENT' && (() => {
                          const subType = block.url || 'TEXT';
                          let btnText = 'Submit Assignment';
                          if (subType === 'TEXT') btnText = 'Write Submission';
                          else if (subType === 'LINK') btnText = 'Attach Link';
                          else if (subType === 'FILE') btnText = 'Upload File';

                          return (
                            <div className="p-8">
                              <div className="bg-indigo-50 border border-indigo-100 rounded-lg p-6">
                                <div className="flex items-center justify-between mb-2">
                                  <h3 className="font-semibold text-indigo-900">{block.title || 'Assignment Task'}</h3>
                                  {block.is_group_assignment && (
                                    <span className="px-2 py-1 bg-indigo-100 text-indigo-700 text-xs font-bold rounded flex items-center gap-1">
                                      <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
                                      Group Assignment
                                    </span>
                                  )}
                                </div>
                                <p className="text-indigo-800 text-sm mb-4 whitespace-pre-wrap">{block.content || 'No instructions provided.'}</p>
                                <div className="flex items-center gap-3 mt-4 pt-4 border-t border-indigo-100/50">
                                  <button className="px-4 py-2 bg-indigo-600 text-white rounded-md text-sm font-medium shadow-sm" disabled>
                                    {btnText}
                                  </button>
                                  <span className="text-xs text-indigo-500 italic">Submissions disabled in preview mode</span>
                                </div>
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    );
                    })
                  )}

                  {/* Navigation footer */}
                  <div className="flex items-center justify-between pt-8 mt-8 border-t border-gray-200">
                    <button 
                      onClick={() => setActiveModuleIndex(Math.max(0, activeModuleIndex - 1))}
                      disabled={activeModuleIndex === 0}
                      className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 flex items-center gap-2 transition-colors"
                    >
                      <ArrowLeftIcon className="w-4 h-4" /> Previous Module
                    </button>
                    
                    <button 
                      onClick={() => setActiveModuleIndex(Math.min(modules.length - 1, activeModuleIndex + 1))}
                      disabled={activeModuleIndex === modules.length - 1}
                      className="px-4 py-2 text-sm font-medium text-white bg-[#146ef5] rounded-lg hover:bg-[#105bd1] disabled:opacity-50 flex items-center gap-2 shadow-sm transition-colors"
                    >
                      Next Module <ArrowRightIcon className="w-4 h-4" />
                    </button>
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center h-full pt-32 text-gray-400">
                  <PlayIcon className="w-16 h-16 stroke-1 text-gray-300 mb-4" />
                  <p>Select a module to preview.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
