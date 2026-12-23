import { useEffect, useState, type ReactNode } from 'react';
import { AnimatePresence, motion, type Transition } from 'motion/react';

export const CHOREO_SPRING: Transition = {
  type: 'spring',
  stiffness: 250,
  damping: 22,
  mass: 0.9,
};

export const CHOREO_EASE = [0.22, 1, 0.36, 1] as const;

export const PERSPECTIVE_STAGE_STYLE = {
  perspective: '1200px',
  transformStyle: 'preserve-3d' as const,
};

/**
 * Lưới tọa độ GPS 3D tạm thời + tia laser xanh ngọc #13693E quét trong 1.4s rồi unmount hoàn toàn.
 */
export function SpatialHoloLattice({ replayKey }: { replayKey: number }) {
  const [mounted, setMounted] = useState(true);

  useEffect(() => {
    setMounted(true);
    const timer = window.setTimeout(() => setMounted(false), 1420);
    return () => window.clearTimeout(timer);
  }, [replayKey]);

  return (
    <AnimatePresence>
      {mounted && (
        <motion.div
          key={`holo-${replayKey}`}
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 0.92, 0.85, 0] }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1.4, times: [0, 0.14, 0.78, 1], ease: 'easeOut' }}
          className="pointer-events-none absolute inset-x-0 top-0 z-30 h-[440px] overflow-hidden"
          style={{ perspective: '1200px' }}
        >
          <div
            className="absolute inset-x-[-20%] top-8 h-[380px]"
            style={{
              transform: 'rotateX(62deg) translateZ(0px)',
              transformStyle: 'preserve-3d',
              backgroundImage:
                'linear-gradient(to right, rgba(19,105,62,0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(19,105,62,0.18) 1px, transparent 1px)',
              backgroundSize: '34px 34px',
              maskImage: 'radial-gradient(ellipse at 50% 45%, black 32%, transparent 76%)',
              WebkitMaskImage: 'radial-gradient(ellipse at 50% 45%, black 32%, transparent 76%)',
            }}
          >
            <motion.div
              initial={{ y: '-20%', opacity: 0 }}
              animate={{ y: '115%', opacity: [0, 1, 1, 0] }}
              transition={{ duration: 1.32, ease: CHOREO_EASE }}
              className="h-14 w-full bg-gradient-to-b from-transparent via-[#13693E]/45 to-emerald-400/15 shadow-[0_0_24px_rgba(19,105,62,0.55)]"
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * Hồi 1: Header gập xuống từ bản lề trên + Zero-Residual Crisp Lock sau khi đáp.
 */
export function ChoreoHeaderHinge({
  replayKey,
  children,
  className = '',
}: {
  replayKey: number;
  children: ReactNode;
  className?: string;
}) {
  const [settled, setSettled] = useState(false);
  useEffect(() => setSettled(false), [replayKey]);

  return (
    <motion.div
      key={`header-${replayKey}`}
      initial={{ opacity: 0, rotateX: -55, z: -160 }}
      animate={{ opacity: 1, rotateX: 0, z: 0 }}
      transition={{ duration: 0.46, ease: CHOREO_EASE }}
      onAnimationComplete={() => setSettled(true)}
      className={className}
      style={
        settled
          ? { transform: 'none' }
          : { transformOrigin: 'top center', transformStyle: 'preserve-3d' }
      }
    >
      {children}
    </motion.div>
  );
}

/**
 * Hồi 1: Thẻ Hero bay từ tiền cảnh Z=240px vào vị trí chuẩn xác.
 */
export function ChoreoHeroLanding({
  replayKey,
  onLanded,
  children,
  className = '',
}: {
  replayKey: number;
  onLanded?: () => void;
  children: ReactNode;
  className?: string;
}) {
  const [settled, setSettled] = useState(false);
  useEffect(() => setSettled(false), [replayKey]);

  return (
    <motion.div
      key={`hero-${replayKey}`}
      initial={{ opacity: 0, z: 240, scale: 1.16, rotateX: 32, rotateY: -14 }}
      animate={{ opacity: 1, z: 0, scale: 1, rotateX: 0, rotateY: 0 }}
      transition={{ ...CHOREO_SPRING, delay: 0.08 }}
      onAnimationComplete={() => {
        setSettled(true);
        onLanded?.();
      }}
      className={className}
      style={settled ? { transform: 'none' } : { transformStyle: 'preserve-3d' }}
    >
      {children}
    </motion.div>
  );
}

/** Tính tọa độ xoắn ốc 3D cho từng ô trong lưới 4x2 (Hồi 2: 0.15s - 1.15s). */
export function computeVortexSpec(index: number) {
  const row = Math.floor(index / 4);
  const col = index % 4;
  const dx = col - 1.5;
  const dy = row - 0.5;
  const outerOrder = [0, 3, 4, 7];
  const innerOrder = [1, 2, 5, 6];
  const orderIndex = outerOrder.includes(index)
    ? outerOrder.indexOf(index)
    : 4 + innerOrder.indexOf(index);

  return {
    row,
    col,
    delay: 0.15 + orderIndex * 0.045,
    initial: {
      opacity: 0,
      x: dx * 115,
      y: dy * 95,
      z: index % 2 === 0 ? 190 : -170,
      rotateX: row === 0 ? 68 : -68,
      rotateY: dx * 52,
      rotateZ: (index - 3.5) * 24,
      scale: 0.42,
    },
  };
}

/**
 * Hồi 3: Mở lớp giáp cơ khí 3D từ trục Z (Thẻ Hội viên, Thẻ Xe, Banner).
 */
export function ChoreoArmorReveal({
  replayKey,
  delay,
  children,
  className = '',
}: {
  replayKey: number;
  delay: number;
  children: ReactNode;
  className?: string;
}) {
  const [settled, setSettled] = useState(false);
  useEffect(() => setSettled(false), [replayKey]);

  return (
    <motion.div
      key={`armor-${replayKey}-${delay}`}
      initial={{ opacity: 0, rotateX: -48, y: 34, z: -100 }}
      animate={{ opacity: 1, rotateX: 0, y: 0, z: 0 }}
      transition={{ ...CHOREO_SPRING, delay }}
      onAnimationComplete={() => setSettled(true)}
      className={className}
      style={
        settled
          ? { transform: 'none' }
          : { transformOrigin: 'top center', transformStyle: 'preserve-3d' }
      }
    >
      {children}
    </motion.div>
  );
}

/**
 * Hồi 3: Xòe bộ bài 3D cho các thẻ Ưu đãi cuộn ngang.
 */
export function ChoreoDeckCard({
  replayKey,
  index,
  children,
  className = '',
}: {
  replayKey: number;
  index: number;
  children: ReactNode;
  className?: string;
}) {
  const [settled, setSettled] = useState(false);
  useEffect(() => setSettled(false), [replayKey]);

  return (
    <motion.div
      key={`deck-${replayKey}-${index}`}
      initial={{
        opacity: 0,
        x: -index * 135,
        z: -index * 45,
        rotateY: -36,
        rotateZ: -7,
      }}
      animate={{ opacity: 1, x: 0, z: 0, rotateY: 0, rotateZ: 0 }}
      transition={{ ...CHOREO_SPRING, delay: 0.72 + index * 0.08 }}
      onAnimationComplete={() => setSettled(true)}
      className={className}
      style={settled ? { transform: 'none' } : { transformStyle: 'preserve-3d' }}
    >
      {children}
    </motion.div>
  );
}
