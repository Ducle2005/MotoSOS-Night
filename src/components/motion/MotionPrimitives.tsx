import type { ReactNode } from 'react';
import { AnimatePresence, motion, type Transition } from 'motion/react';

export const GRAB_SPRING: Transition = {
  type: 'spring',
  stiffness: 420,
  damping: 32,
  mass: 0.85,
};

export const SNAPPY_SPRING: Transition = {
  type: 'spring',
  stiffness: 520,
  damping: 34,
};

export const SILK_EASE = [0.22, 1, 0.36, 1] as const;

export function StaggerCascade({
  children,
  className = '',
  staggerDelay = 0.045,
}: {
  children: ReactNode;
  className?: string;
  staggerDelay?: number;
}) {
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: staggerDelay,
            delayChildren: 0.02,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerCard({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 14, scale: 0.975 },
        visible: {
          opacity: 1,
          y: 0,
          scale: 1,
          transition: { duration: 0.38, ease: SILK_EASE },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function TabSceneTransition({
  sceneKey,
  children,
  className = '',
}: {
  sceneKey: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={sceneKey}
        initial={{ opacity: 0, y: 10, scale: 0.992 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -6, scale: 0.995 }}
        transition={{ duration: 0.22, ease: SILK_EASE }}
        className={`flex min-h-0 flex-1 flex-col ${className}`}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

export function RadarSonarBeacon({
  tone = 'emerald',
  sizeClass = 'h-12 w-12',
  children,
}: {
  tone?: 'emerald' | 'rose';
  sizeClass?: string;
  children?: ReactNode;
}) {
  const ringClass =
    tone === 'rose'
      ? 'border-rose-400/50 bg-rose-500/10'
      : 'border-emerald-400/45 bg-emerald-500/10';
  const beamStyle =
    tone === 'rose'
      ? 'conic-gradient(from 0deg, rgba(244,63,94,0.34), rgba(244,63,94,0) 65%)'
      : 'conic-gradient(from 0deg, rgba(19,105,62,0.35), rgba(16,185,129,0.08) 45%, transparent 72%)';

  return (
    <div className={`relative flex shrink-0 items-center justify-center ${sizeClass}`}>
      <span
        aria-hidden="true"
        className={`absolute inset-0 rounded-full border ${ringClass} animate-motosos-sonar`}
      />
      <span
        aria-hidden="true"
        className={`absolute inset-0 rounded-full border ${ringClass} animate-motosos-sonar-delay`}
      />
      <span
        aria-hidden="true"
        className="absolute inset-0.5 rounded-full animate-motosos-radar-sweep"
        style={{ background: beamStyle }}
      />
      <div className="relative z-10 flex items-center justify-center">{children}</div>
    </div>
  );
}

export function ShimmerOverlay({
  subtle = false,
  className = '',
}: {
  subtle?: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] ${className}`}
    >
      <span
        className={`absolute inset-y-0 -left-1/2 w-1/2 bg-gradient-to-r from-transparent ${
          subtle ? 'via-white/25' : 'via-white/45'
        } to-transparent animate-shimmer-sweep`}
      />
    </span>
  );
}

export function HoloSheenOverlay({ className = '' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] ${className}`}
    >
      <span className="absolute -inset-y-6 -left-1/2 w-1/2 bg-gradient-to-r from-transparent via-emerald-200/30 to-transparent animate-vip-sheen" />
    </span>
  );
}
