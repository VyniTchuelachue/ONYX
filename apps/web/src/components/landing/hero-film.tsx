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
 * `shade` darkens only the side the text is on, so the people in the film stay clear.
 */
export function FilmBackdrop({ name, poster, position, className, shade, toggleClassName }: { name: 'hero' | 'technician'; poster: string; position: string; className?: string; shade: string; toggleClassName: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const net = (navigator as { connection?: Connection }).connection;
    if (net?.saveData || /2g/.test(net?.effectiveType ?? '') || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // No smaller version for slow connections: the photo stays until enough of the film has arrived.
    // "phone" is cut to the part a phone shows (71% of the width, at each page's object-position).
    const version = window.innerWidth <= 480 ? 'phone' : '1080';
    const start = () => setSrc(`/video/${name}-${version}.mp4`);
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
        <div className={cn('film-shade absolute inset-0', shade)} />
      </div>
      {src && <PlayToggle playing={playing} onToggle={toggle} className={toggleClassName} />}
    </>
  );
}
