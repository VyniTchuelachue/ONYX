'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { Photo } from '../market/cards';
import { PlayToggle } from '../ui/play-toggle';

interface Connection {
  saveData?: boolean;
  effectiveType?: string;
}

/**
 * A film behind the first screen, over its own first image: the page never waits for it. It
 * stays a photo for people who asked for less motion or to save data, and on very slow networks.
 */
export function FilmBackdrop({ name, poster, position, className, toggleClassName }: { name: 'hero' | 'technician'; poster: string; position: string; className?: string; toggleClassName: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const net = (navigator as { connection?: Connection }).connection;
    if (net?.saveData || /2g/.test(net?.effectiveType ?? '') || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // Browsers say "3g" for many decent connections far from Europe: those get the light version.
    const light = window.innerWidth < 768 || net?.effectiveType === '3g';
    const start = () => setSrc(`/video/${name}-${light ? 480 : 720}.mp4`);
    // After the page itself has finished loading.
    if (document.readyState === 'complete') start();
    else window.addEventListener('load', start, { once: true });
    return () => window.removeEventListener('load', start);
  }, [name]);

  const toggle = () => {
    const video = ref.current;
    if (!video) return;
    if (video.paused) void video.play();
    else video.pause();
  };

  return (
    <>
      <div className={cn('overflow-hidden', className)}>
        <Photo src={poster} eager className={position} />
        {src && (
          <video
            ref={ref}
            src={src}
            muted
            loop
            autoPlay
            playsInline
            disablePictureInPicture
            aria-hidden="true"
            tabIndex={-1}
            onPlaying={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            className={cn('absolute inset-0 size-full object-cover', position)}
          />
        )}
      </div>
      {src && <PlayToggle playing={playing} onToggle={toggle} className={toggleClassName} />}
    </>
  );
}
