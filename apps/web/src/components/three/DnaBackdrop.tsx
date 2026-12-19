'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@medaster/design-system';

const DnaScene = dynamic(() => import('./DnaScene'), { ssr: false });

export interface DnaBackdropProps {
  /** `dark` for cinematic hero / technology bands, `light` elsewhere. */
  theme?: 'light' | 'dark';
  className?: string;
  /** Overall opacity of the 3D layer. Kept low so text always wins. */
  opacity?: number;
  /** Scrim between the DNA and the content — protects heading contrast. */
  scrimClassName?: string;
  /** Bias the molecule left/right so a text column can sit beside it. */
  align?: 'center' | 'right';
}

function clamp01(n: number) {
  return n < 0 ? 0 : n > 1 ? 1 : n;
}

function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

/**
 * Signature 3D DNA backdrop.
 *
 * Layered depth: pastel surface → animated 3D DNA → scrim → content above.
 * The scene is lazily mounted when it scrolls near the viewport, is
 * scroll-linked (element progress 0→1) and degrades gracefully:
 * reduced-motion renders a still frame, low-end / no-WebGL devices get a
 * lightweight CSS fallback instead of the 3D canvas.
 */
export function DnaBackdrop({
  theme = 'light',
  className,
  opacity = 0.9,
  scrimClassName,
  align = 'center',
}: DnaBackdropProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef(0);
  const [active, setActive] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [still, setStill] = useState(false);
  const [lite, setLite] = useState(false);

  // Capability probe (client only).
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const small = window.matchMedia('(max-width: 768px)').matches;
    const lowCores =
      typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 4;
    setStill(reduce);
    setLite(small || lowCores);
    setEnabled(supportsWebGL());
  }, []);

  // Lazy-mount the scene once the band approaches the viewport.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setActive(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setActive(true);
          io.disconnect();
        }
      },
      { rootMargin: '240px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Element-relative scroll progress → smoothly drives rotation + camera.
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      progressRef.current = clamp01((vh - rect.top) / (rect.height + vh));
    };
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  const showScene = active && enabled;

  return (
    <div
      ref={containerRef}
      aria-hidden
      className={cn('pointer-events-none absolute inset-0 overflow-hidden', className)}
    >
      {showScene ? (
        <div
          className={cn('absolute inset-0', align === 'right' && 'lg:translate-x-[26%]')}
          style={{ opacity }}
        >
          <DnaScene progressRef={progressRef} theme={theme} lite={lite} still={still} />
        </div>
      ) : (
        // Lightweight CSS fallback — soft pastel/molecular glow, no 3D cost.
        <div className="absolute inset-0">
          <div
            className={cn(
              'absolute left-1/2 top-1/2 h-[70vmin] w-[70vmin] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl',
              theme === 'dark' ? 'bg-[#123C5A]/60' : 'bg-meda-powder/60',
            )}
          />
          <div
            className={cn(
              'absolute left-[30%] top-[35%] h-[40vmin] w-[40vmin] rounded-full blur-3xl',
              theme === 'dark' ? 'bg-[#7A4A12]/40' : 'bg-meda-blush/50',
            )}
          />
        </div>
      )}

      <div
        className={cn(
          'absolute inset-0',
          theme === 'dark'
            ? 'bg-gradient-to-b from-[#07131F]/55 via-[#091C27]/35 to-[#07131F]/75'
            : 'bg-gradient-to-b from-white/60 via-white/45 to-white/70',
          scrimClassName,
        )}
      />
    </div>
  );
}
