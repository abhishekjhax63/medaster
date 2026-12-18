'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { type ReactNode } from 'react';
import { cn } from '@medaster/design-system';

const EASE = [0.22, 1, 0.36, 1] as const;

/** Fade-up on viewport entry. Respects prefers-reduced-motion. */
export function MotionReveal({
  children,
  className,
  delay = 0,
  y = 24,
  duration = 0.7,
}: {
  children: ReactNode;
  className?: string;
  /** Delay in milliseconds. */
  delay?: number;
  y?: number;
  duration?: number;
}) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -80px 0px' }}
      transition={{ duration, ease: EASE, delay: delay / 1000 }}
    >
      {children}
    </motion.div>
  );
}

/** Staggered container — pair with {@link MotionItem}. */
export function MotionStagger({
  children,
  className,
  delay = 0,
  step = 0.09,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  step?: number;
}) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: '0px 0px -70px 0px' }}
      variants={{
        hidden: {},
        visible: { transition: { staggerChildren: step, delayChildren: delay / 1000 } },
      }}
    >
      {children}
    </motion.div>
  );
}

export function MotionItem({
  children,
  className,
  y = 22,
}: {
  children: ReactNode;
  className?: string;
  y?: number;
}) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      variants={{
        hidden: { opacity: 0, y },
        visible: { opacity: 1, y: 0, transition: { duration: 0.65, ease: EASE } },
      }}
    >
      {children}
    </motion.div>
  );
}

/**
 * Word-by-word heading reveal. `highlight` marks word indexes to render in the
 * italic display serif. `accentClassName` overrides the highlight colour so it
 * stays readable on both pastel and cinematic dark bands.
 */
export function WordReveal({
  text,
  className,
  highlight = [],
  delay = 0,
  accentClassName = 'meda-display-italic text-meda-green-deep',
}: {
  text: string;
  className?: string;
  highlight?: number[];
  delay?: number;
  accentClassName?: string;
}) {
  const reduce = useReducedMotion();
  const words = text.split(' ');

  if (reduce) {
    return (
      <span className={className}>
        {words.map((w, i) => (
          <span key={i} className={highlight.includes(i) ? accentClassName : undefined}>
            {w}
            {i < words.length - 1 ? ' ' : ''}
          </span>
        ))}
      </span>
    );
  }

  return (
    <motion.span
      className={cn('inline-block', className)}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: '0px 0px -70px 0px' }}
      variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.055, delayChildren: delay / 1000 } } }}
    >
      {words.map((word, i) => (
        <motion.span
          key={`${word}-${i}`}
          className="inline-block"
          variants={{
            hidden: { opacity: 0, y: '0.45em' },
            visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } },
          }}
        >
          <span className={highlight.includes(i) ? accentClassName : undefined}>{word}</span>
          {i < words.length - 1 ? '\u00A0' : ''}
        </motion.span>
      ))}
    </motion.span>
  );
}
