import { useState, type ReactNode } from 'react';
import { motion, type Transition } from 'motion/react';

export const FLY_EASE = [0.22, 1, 0.36, 1] as const;

export const FLY_SPRING: Transition = {
  type: 'spring',
  stiffness: 320,
  damping: 30,
  mass: 0.85,
};

/**
 * Hàng 1 — Header & Thanh tìm kiếm địa chỉ bay từ mép trên xuống.
 */
export function FlyInHeader({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  const [settled, setSettled] = useState(false);

  return (
    <motion.div
      initial={{ y: -56, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.38, ease: FLY_EASE }}
      onAnimationComplete={() => setSettled(true)}
      className={className}
      style={settled ? { transform: 'none' } : undefined}
    >
      {children}
    </motion.div>
  );
}

/**
 * Hàng 2 — Thẻ Hero "Gọi Thợ Cứu Hộ Ngay" bay ngang từ mép phải vào.
 */
export function FlyInHeroRight({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  const [settled, setSettled] = useState(false);

  return (
    <motion.div
      initial={{ x: 140, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ ...FLY_SPRING, delay: 0.06 }}
      onAnimationComplete={() => setSettled(true)}
      className={className}
      style={settled ? { transform: 'none' } : undefined}
    >
      {children}
    </motion.div>
  );
}

/**
 * Hàng 3 & 4 — Tính tọa độ bay vào cho từng ô trong lưới 4x2.
 */
export function computeFlyInGridSpec(index: number) {
  const row = Math.floor(index / 4);
  const col = index % 4;
  const x = col === 0 ? -130 : col === 1 ? -85 : col === 2 ? 85 : 130;
  const y = row === 0 ? -16 : 16;
  const delay = 0.1 + row * 0.07 + Math.abs(col - 1.5) * 0.045;

  return {
    row,
    col,
    delay,
    initial: { x, y, opacity: 0 },
  };
}

/**
 * Hàng 5, 6, 7 — Các thẻ ngang bay xen kẽ từ mép trái / mép phải vào thẳng hàng.
 */
export function FlyInRowSide({
  side,
  delay,
  children,
  className = '',
}: {
  side: 'left' | 'right';
  delay: number;
  children: ReactNode;
  className?: string;
}) {
  const [settled, setSettled] = useState(false);

  return (
    <motion.div
      initial={{ x: side === 'left' ? -140 : 140, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ ...FLY_SPRING, delay }}
      onAnimationComplete={() => setSettled(true)}
      className={className}
      style={settled ? { transform: 'none' } : undefined}
    >
      {children}
    </motion.div>
  );
}

/**
 * Hàng 8 — Các thẻ Ưu đãi bay nối đuôi từ ngoài mép phải vào.
 */
export function FlyInPromoCard({
  index,
  children,
  className = '',
}: {
  index: number;
  children: ReactNode;
  className?: string;
}) {
  const [settled, setSettled] = useState(false);

  return (
    <motion.div
      initial={{ x: 110 + index * 35, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ ...FLY_SPRING, delay: 0.44 + index * 0.05 }}
      onAnimationComplete={() => setSettled(true)}
      className={className}
      style={settled ? { transform: 'none' } : undefined}
    >
      {children}
    </motion.div>
  );
}

/**
 * Hàng 9 — Khối Điểm hỗ trợ an toàn gần bạn trượt lên êm ái.
 */
export function FlyInBottomSection({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  const [settled, setSettled] = useState(false);

  return (
    <motion.div
      initial={{ y: 32, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ ...FLY_SPRING, delay: 0.52 }}
      onAnimationComplete={() => setSettled(true)}
      className={className}
      style={settled ? { transform: 'none' } : undefined}
    >
      {children}
    </motion.div>
  );
}
