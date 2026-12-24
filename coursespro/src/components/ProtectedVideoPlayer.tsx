'use client';

import React, { useEffect, useRef, useState } from 'react';

interface ProtectedVideoPlayerProps {
  src: string;
  watermarkText?: string;
  className?: string;
  onUrlExpired?: () => Promise<unknown> | void;
}

const WATERMARK_POSITIONS: ReadonlyArray<React.CSSProperties> = [
  { top: '8%', left: '5%' },
  { top: '8%', right: '5%' },
  { top: '42%', left: '8%' },
  { top: '42%', right: '8%' },
  { bottom: '20%', left: '6%' },
  { bottom: '20%', right: '6%' },
];

export function ProtectedVideoPlayer({
  src,
  watermarkText,
  className,
  onUrlExpired,
}: ProtectedVideoPlayerProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const pendingSeekRef = useRef<number | null>(null);
  const wasPlayingRef = useRef(false);
  const lastRefreshAtRef = useRef(0);

  const [posIndex, setPosIndex] = useState(0);
  const [watermarkKey, setWatermarkKey] = useState(0);

  useEffect(() => {
    if (!watermarkText) return;
    const timer = setInterval(() => {
      setPosIndex((prev) => (prev + 1) % WATERMARK_POSITIONS.length);
    }, 12000);
    return () => clearInterval(timer);
  }, [watermarkText]);

  useEffect(() => {
    const container = wrapperRef.current;
    if (!container || !watermarkText) return;

    const observer = new MutationObserver(() => {
      const el = container.querySelector<HTMLElement>('[data-watermark="true"]');
      if (!el) {
        setWatermarkKey((k) => k + 1);
        return;
      }
      const computed = window.getComputedStyle(el);
      if (
        computed.display === 'none' ||
        computed.visibility === 'hidden' ||
        parseFloat(computed.opacity) < 0.05
      ) {
        setWatermarkKey((k) => k + 1);
      }
    });

    observer.observe(container, {
      childList: true,
      attributes: true,
      subtree: true,
    });

    return () => observer.disconnect();
  }, [watermarkText, watermarkKey]);

  const handleVideoError = () => {
    if (!onUrlExpired) return;
    const now = Date.now();
    if (now - lastRefreshAtRef.current < 10000) return;

    lastRefreshAtRef.current = now;
    pendingSeekRef.current = videoRef.current?.currentTime || 0;
    wasPlayingRef.current = Boolean(videoRef.current && !videoRef.current.paused);
    void onUrlExpired();
  };

  const handleLoadedMetadata = () => {
    const video = videoRef.current;
    if (!video || pendingSeekRef.current === null) return;

    if (pendingSeekRef.current > 0) {
      video.currentTime = pendingSeekRef.current;
    }
    pendingSeekRef.current = null;

    if (wasPlayingRef.current) {
      video.play().catch(() => {});
      wasPlayingRef.current = false;
    }
  };

  return (
    <div
      ref={wrapperRef}
      onContextMenu={(e) => e.preventDefault()}
      className="relative w-full h-full bg-black select-none overflow-hidden"
    >
      <video
        ref={videoRef}
        src={src}
        controls
        controlsList="nodownload noremoteplayback"
        disablePictureInPicture
        playsInline
        preload="metadata"
        onContextMenu={(e) => e.preventDefault()}
        onError={handleVideoError}
        onLoadedMetadata={handleLoadedMetadata}
        className={className || 'w-full h-full object-contain'}
      />

      {watermarkText ? (
        <div
          key={watermarkKey}
          data-watermark="true"
          style={{
            ...WATERMARK_POSITIONS[posIndex],
            textShadow: '0 1px 2px rgba(0,0,0,0.8)',
          }}
          className="pointer-events-none select-none absolute z-10 px-2.5 py-1 rounded bg-black/25 text-white/40 text-xs font-mono tracking-wide backdrop-blur-[1px] transition-all duration-1000 ease-in-out"
        >
          {watermarkText}
        </div>
      ) : null}
    </div>
  );
}
