interface CenterPinOverlayProps {
  isDragging: boolean;
}

/**
 * Ghim tâm bản đồ khi kéo chọn điểm đón. Một khối giọt nước duy nhất + chấm mốc
 * mặt đất, viền trắng mảnh và bóng đổ mềm — gọn, sạch, không vòng hào quang nặng.
 * Mũi ghim trùng với tâm bản đồ (điểm unproject khi kéo).
 */
export function CenterPinOverlay({ isDragging }: CenterPinOverlayProps) {
  return (
    <div
      aria-hidden="true"
      data-testid="center-pin-overlay"
      className="pointer-events-none absolute inset-x-0 top-0 z-20 flex h-[66%] items-center justify-center"
    >
      <div className="relative flex -translate-y-5 flex-col items-center">
        <div
          className={`flex flex-col items-center transition-transform duration-200 ease-out ${
            isDragging ? '-translate-y-2.5 scale-[1.04]' : 'translate-y-0 scale-100'
          }`}
        >
          <svg
            viewBox="0 0 32 42"
            className="h-10 w-8 drop-shadow-[0_8px_14px_rgba(9,60,35,0.35)]"
            aria-hidden="true"
          >
            <path
              d="M16 1.7C7.9 1.7 1.7 7.9 1.7 15.9c0 10.3 14.3 24.2 14.3 24.2s14.3-13.9 14.3-24.2C30.3 7.9 24.1 1.7 16 1.7Z"
              fill="#13693E"
              stroke="#ffffff"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <circle cx="16" cy="15.6" r="5.1" fill="#ffffff" />
          </svg>
        </div>
        <span
          className={`mt-0.5 h-2 w-2 rounded-full border-2 border-white bg-[#13693E] shadow-[0_2px_6px_rgba(9,60,35,0.35)] transition-transform duration-200 ${
            isDragging ? 'scale-125 opacity-70' : 'scale-100 opacity-100'
          }`}
        />
      </div>
    </div>
  );
}
