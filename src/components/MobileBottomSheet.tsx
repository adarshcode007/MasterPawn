import { useRef } from 'react';
import { FeedbackPanel } from './FeedbackPanel';

interface MobileBottomSheetProps {
  open: boolean;
  onClose: () => void;
}

export function MobileBottomSheet({ open, onClose }: MobileBottomSheetProps) {
  const touchStartY = useRef<number | null>(null);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 md:hidden flex flex-col justify-end bg-black/60 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-h-[70dvh] rounded-t-2xl border-t border-x border-slate-700 bg-slate-900 shadow-2xl flex flex-col overflow-hidden animate-[slideUp_180ms_ease-out]"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => {
          touchStartY.current = e.touches[0]?.clientY ?? null;
        }}
        onTouchEnd={(e) => {
          if (touchStartY.current === null) return;
          const endY = e.changedTouches[0]?.clientY ?? touchStartY.current;
          if (endY - touchStartY.current > 60) {
            onClose();
          }
          touchStartY.current = null;
        }}
      >
        <div className="py-2.5 flex justify-center shrink-0 border-b border-slate-800/80">
          <div className="w-10 h-1 rounded-full bg-slate-600" />
        </div>

        <div className="flex-1 overflow-y-auto p-3">
          <FeedbackPanel variant="full" inBottomSheet />
        </div>
      </div>
    </div>
  );
}
