import React, { useState, useEffect } from 'react';
import { Modal } from './ui/Modal';
import { resolveRenderableProofImageUrl, sanitizeProofImageUrl } from '../utils/proofImageUtils';
import { Image as ImageIcon, ExternalLink, Copy, Check, AlertCircle } from 'lucide-react';

export interface ProofImagePreviewTarget {
  url: string;
  title: string;
  subtitle?: string;
}

interface ProofImageModalProps {
  target: ProofImagePreviewTarget | null;
  onClose: () => void;
}

export const ProofImageModal: React.FC<ProofImageModalProps> = ({ target, onClose }) => {
  const [loadError, setLoadError] = useState(false);
  const [copied, setCopied] = useState(false);

  const safeOriginalUrl = sanitizeProofImageUrl(target?.url);
  const renderSrc = resolveRenderableProofImageUrl(target?.url);

  useEffect(() => {
    setLoadError(false);
    setCopied(false);
  }, [target?.url]);

  const handleCopyUrl = async () => {
    if (!safeOriginalUrl) return;
    try {
      await navigator.clipboard.writeText(safeOriginalUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored cleanly
    }
  };

  return (
    <Modal
      isOpen={Boolean(target)}
      onClose={onClose}
      title={target?.title || 'Bank Slip / Payment Proof'}
      subtitle={target?.subtitle || 'Verified Dynamic Proof Link'}
      icon={<ImageIcon className="w-4 h-4" />}
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4">
        <div className="rounded-xl border border-[#DFE6F0] dark:border-[#233452] bg-[#EFF3F9] dark:bg-[#0B1424] overflow-hidden flex items-center justify-center min-h-[200px] sm:min-h-[240px] max-h-[65dvh]">
          {renderSrc && !loadError ? (
            <img
              src={renderSrc}
              alt={target?.title || 'Bank payment proof'}
              referrerPolicy="no-referrer"
              onError={() => setLoadError(true)}
              className="max-w-full max-h-[60dvh] object-contain"
            />
          ) : (
            <div className="p-6 sm:p-8 text-center space-y-2.5 max-w-md">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
                <AlertCircle className="w-5 h-5" />
              </div>
              <p className="text-sm font-bold text-[#0F1B2E] dark:text-slate-100">
                Inline preview unavailable for this link
              </p>
              <p className="text-xs text-[#4E5E78] dark:text-slate-400 leading-relaxed">
                Some external hosts or private Drive folders restrict inline embedding. Use the button below to view the proof directly in a new tab.
              </p>
            </div>
          )}
        </div>

        {safeOriginalUrl && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <p className="text-[11px] font-mono text-[#4E5E78] dark:text-slate-400 truncate flex-1 bg-[#EFF3F9] dark:bg-[#17243C] px-3 py-2 rounded-lg border border-[#DFE6F0] dark:border-[#233452]">
              {safeOriginalUrl}
            </p>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyUrl}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 py-2 text-xs font-semibold text-[#0F1B2E] dark:text-slate-200 bg-[#EFF3F9] dark:bg-[#17243C] hover:bg-slate-200/80 dark:hover:bg-[#1E2F4D] border border-[#DFE6F0] dark:border-[#233452] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy Link'}</span>
              </button>
              <a
                href={safeOriginalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 min-h-[38px] px-4 py-2 text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-xl transition-colors whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open Original</span>
              </a>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
