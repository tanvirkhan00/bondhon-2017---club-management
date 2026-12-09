import React, { useState, useEffect } from 'react';
import {
  isValidProofUrlInput,
  resolveRenderableProofImageUrl,
  sanitizeProofImageUrl,
} from '../utils/proofImageUtils';
import { Link2, ExternalLink, X, Image as ImageIcon, AlertCircle } from 'lucide-react';

interface ProofImageLinkFieldProps {
  value: string;
  onChange: (next: string) => void;
  emphasized?: boolean;
  label?: string;
  placeholder?: string;
  helperText?: string;
}

export const ProofImageLinkField: React.FC<ProofImageLinkFieldProps> = ({
  value,
  onChange,
  emphasized = false,
  label = 'Bank Slip / Proof Image Link (URL)',
  placeholder = 'https://i.ibb.co/... or Google Drive / Postimages link',
  helperText = 'Paste an image URL (ImgBB, Postimages, Google Drive share link, etc.) as dynamic slip proof.',
}) => {
  const [thumbError, setThumbError] = useState(false);

  useEffect(() => {
    setThumbError(false);
  }, [value]);

  const trimmed = value.trim();
  const isValidSyntax = isValidProofUrlInput(value);
  const safeUrl = sanitizeProofImageUrl(value);
  const renderSrc = resolveRenderableProofImageUrl(value);

  return (
    <div
      className={`rounded-xl border p-3 space-y-2.5 transition-colors ${
        emphasized
          ? 'bg-[#1D4ED8]/5 dark:bg-[#1D4ED8]/10 border-[#1D4ED8]/30 dark:border-[#60A5FA]/35'
          : 'bg-[#EFF3F9]/75 dark:bg-[#17243C]/75 border-[#DFE6F0] dark:border-[#233452]'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <label className="font-semibold text-[#0F1B2E] dark:text-slate-200 flex items-center gap-1.5 text-xs">
          <Link2 className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA] shrink-0" />
          <span>{label}</span>
        </label>
        {trimmed && (
          <button
            type="button"
            onClick={() => onChange('')}
            className="text-[11px] font-semibold text-[#4E5E78] hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 flex items-center gap-1 cursor-pointer"
          >
            <X className="w-3 h-3" />
            <span>Clear</span>
          </button>
        )}
      </div>

      <input
        type="url"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`w-full px-3 py-2 text-xs bg-white dark:bg-[#111B2E] border rounded-xl font-mono text-[#0F1B2E] dark:text-[#F3F6FC] focus:outline-hidden focus:ring-2 ${
          trimmed && !isValidSyntax
            ? 'border-rose-400 focus:ring-rose-500'
            : 'border-[#DFE6F0] dark:border-[#233452] focus:ring-[#1D4ED8]'
        }`}
      />

      {trimmed && !isValidSyntax ? (
        <p className="text-[11px] text-rose-600 dark:text-rose-400 flex items-center gap-1.5 font-medium">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>Enter a valid http:// or https:// image URL.</span>
        </p>
      ) : (
        <p className="text-[11px] text-[#4E5E78] dark:text-[#9BB0CD] leading-snug">
          {helperText}
        </p>
      )}

      {safeUrl && (
        <div className="flex items-center gap-3 p-2 rounded-lg bg-white dark:bg-[#111B2E] border border-[#DFE6F0] dark:border-[#233452]">
          <div className="w-14 h-12 rounded-md overflow-hidden bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] flex items-center justify-center shrink-0">
            {renderSrc && !thumbError ? (
              <img
                src={renderSrc}
                alt="Proof preview"
                referrerPolicy="no-referrer"
                onError={() => setThumbError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <ImageIcon className="w-4 h-4 text-[#4E5E78] dark:text-slate-400" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold text-[#0F1B2E] dark:text-slate-200 truncate">
              {thumbError ? 'External link attached (preview blocked by host)' : 'Dynamic proof preview ready'}
            </p>
            <p className="text-[10px] font-mono text-[#4E5E78] dark:text-slate-400 truncate">
              {safeUrl}
            </p>
          </div>
          <a
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-2.5 py-1.5 text-[11px] font-semibold text-[#1D4ED8] dark:text-[#60A5FA] bg-[#1D4ED8]/10 hover:bg-[#1D4ED8]/15 rounded-lg flex items-center gap-1 shrink-0 whitespace-nowrap"
          >
            <ExternalLink className="w-3 h-3" />
            <span>Open</span>
          </a>
        </div>
      )}
    </div>
  );
};
