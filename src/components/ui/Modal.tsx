import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { ModalLottie } from './ModalLottie';

// Track open modals safely so body scroll lock can never get stuck as 'hidden'
let openModalCount = 0;

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  lottieSrc?: string;
  lottieSuccess?: boolean;
  lottieSpeed?: number;
  maxWidthClass?: string;
  children: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  icon,
  lottieSrc,
  lottieSuccess = false,
  lottieSpeed = 1,
  maxWidthClass = 'max-w-lg',
  children,
}) => {
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    openModalCount += 1;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      openModalCount = Math.max(0, openModalCount - 1);
      if (openModalCount === 0) {
        document.body.style.overflow = '';
      }
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="modal-root"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-heading"
        >
          {/* Backdrop */}
          <div
            onClick={onClose}
            className="fixed inset-0 bg-[#0E1014]/78 backdrop-blur-[4px]"
          />

          {/* Dialog Panel */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className={`relative z-10 w-full ${maxWidthClass} bg-[#171A21] text-[#EDEFF3] rounded-2xl border border-[#2A2F3A] shadow-[0_24px_60px_-12px_rgba(0,0,0,0.75)] overflow-hidden flex flex-col max-h-[90dvh]`}
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[#2A2F3A] bg-[#121419] shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                {lottieSrc ? (
                  <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[#EDEFF3] border border-[#2A2F3A] flex items-center justify-center p-1 shrink-0 overflow-hidden">
                    <ModalLottie
                      src={lottieSrc}
                      isSuccess={lottieSuccess}
                      speed={lottieSpeed}
                      fallbackIcon={
                        <span className="text-[#5B8DEF] flex items-center justify-center">
                          {icon}
                        </span>
                      }
                      className="w-full h-full"
                    />
                  </div>
                ) : (
                  icon && (
                    <div className="w-10 h-10 rounded-xl bg-[#5B8DEF]/15 text-[#5B8DEF] border border-[#5B8DEF]/30 flex items-center justify-center shrink-0">
                      {icon}
                    </div>
                  )
                )}
                <div className="min-w-0">
                  <h2
                    id="modal-heading"
                    className="text-sm sm:text-base font-bold text-[#EDEFF3] truncate"
                  >
                    {title}
                  </h2>
                  {subtitle && (
                    <p className="text-xs text-[#9AA4B2] truncate mt-0.5">
                      {subtitle}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#9AA4B2] hover:text-[#EDEFF3] hover:bg-[#1F232C] transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="p-4 sm:p-6 overflow-y-auto">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
