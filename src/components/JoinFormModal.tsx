import React, { useState } from 'react';
import { Modal } from './ui/Modal';
import {
  downloadJoinFormPdf,
  JOIN_FORM_PAGE_1_URL,
  JOIN_FORM_PAGE_2_URL,
  triggerImageDownload,
} from '../utils/joinFormPdf';
import { Download, FileText, Printer, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';

interface JoinFormModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const JoinFormModal: React.FC<JoinFormModalProps> = ({ isOpen, onClose }) => {
  const [activePage, setActivePage] = useState<'all' | 'page1' | 'page2'>('all');
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleDownloadPdf = async () => {
    if (downloadingPdf) return;
    setDownloadingPdf(true);
    setFeedback(null);
    try {
      await downloadJoinFormPdf();
      setFeedback({
        type: 'success',
        text: 'Complete 2-page join form PDF downloaded successfully!',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to generate PDF. Please try downloading images individually.',
      });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handlePrint = () => {
    try {
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      document.body.appendChild(iframe);

      const doc = iframe.contentWindow?.document;
      if (!doc) {
        document.body.removeChild(iframe);
        handleDownloadPdf();
        return;
      }

      doc.open();
      doc.write(`<!DOCTYPE html>
<html>
  <head>
    <title>Bondhon 2017 — New Member Join Form</title>
    <style>
      @page { size: A4 portrait; margin: 6mm; }
      body { margin: 0; padding: 0; background: #fff; }
      .page { page-break-after: always; display: flex; justify-content: center; align-items: center; }
      .page:last-child { page-break-after: auto; }
      img { max-width: 100%; max-height: 280mm; object-fit: contain; display: block; }
    </style>
  </head>
  <body>
    <div class="page"><img src="${JOIN_FORM_PAGE_1_URL}" alt="Join Form Page 1" /></div>
    <div class="page"><img src="${JOIN_FORM_PAGE_2_URL}" alt="Join Form Page 2" /></div>
  </body>
</html>`);
      doc.close();

      setTimeout(() => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } catch {
          handleDownloadPdf();
        } finally {
          setTimeout(() => {
            if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
          }, 1500);
        }
      }, 350);
    } catch {
      handleDownloadPdf();
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="New Member Join Form (সদস্য ভর্তি ফর্ম)"
      subtitle="Official 2-page Bondhon 2017 admission form & rules ready to download or print"
      icon={<FileText className="w-4 h-4" />}
      maxWidthClass="max-w-4xl"
    >
      <div className="space-y-4">
        {/* Actions Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#DFE6F0] dark:border-[#233452]">
          <div className="inline-flex items-center p-1 bg-[#EFF3F9] dark:bg-[#09101D] border border-[#DFE6F0] dark:border-[#233452] rounded-xl self-start">
            <button
              type="button"
              onClick={() => setActivePage('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                activePage === 'all'
                  ? 'bg-[#1D4ED8] text-white'
                  : 'text-[#4E5E78] dark:text-[#9BB0CD] hover:text-[#0F1B33] dark:hover:text-white'
              }`}
            >
              Both Pages
            </button>
            <button
              type="button"
              onClick={() => setActivePage('page1')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                activePage === 'page1'
                  ? 'bg-[#1D4ED8] text-white'
                  : 'text-[#4E5E78] dark:text-[#9BB0CD] hover:text-[#0F1B33] dark:hover:text-white'
              }`}
            >
              Page 1 (Form)
            </button>
            <button
              type="button"
              onClick={() => setActivePage('page2')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                activePage === 'page2'
                  ? 'bg-[#1D4ED8] text-white'
                  : 'text-[#4E5E78] dark:text-[#9BB0CD] hover:text-[#0F1B33] dark:hover:text-white'
              }`}
            >
              Page 2 (Rules)
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-white dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] text-[#0F1B2E] dark:text-slate-100 hover:border-[#1D4ED8] cursor-pointer transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={downloadingPdf}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white cursor-pointer disabled:opacity-60 transition-colors"
            >
              {downloadingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>{downloadingPdf ? 'Generating PDF...' : 'Download 2-Page PDF'}</span>
            </button>
          </div>
        </div>

        {feedback && (
          <div
            className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 border ${
              feedback.type === 'success'
                ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                : 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/30'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Preview Grid */}
        <div
          className={`grid gap-4 max-h-[62vh] overflow-y-auto pr-1 ${
            activePage === 'all' ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 max-w-2xl mx-auto'
          }`}
        >
          {(activePage === 'all' || activePage === 'page1') && (
            <div className="rounded-2xl border border-[#DFE6F0] dark:border-[#233452] overflow-hidden bg-white">
              <div className="px-3.5 py-2.5 bg-[#EFF3F9] dark:bg-[#17243C] border-b border-[#DFE6F0] dark:border-[#233452] flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#0F1B33] dark:text-white">
                  Page 1 — সদস্য ভর্তি ফর্ম (Admission Form)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    triggerImageDownload(JOIN_FORM_PAGE_1_URL, 'Bondhon_2017_Join_Form_Page_1.jpg')
                  }
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1D4ED8] dark:text-[#60A5FA] hover:underline cursor-pointer shrink-0"
                >
                  <Download className="w-3 h-3" />
                  <span>JPG</span>
                </button>
              </div>
              <img
                src={JOIN_FORM_PAGE_1_URL}
                alt="Bondhon 2017 Join Form Page 1"
                className="w-full h-auto object-contain bg-white"
              />
            </div>
          )}

          {(activePage === 'all' || activePage === 'page2') && (
            <div className="rounded-2xl border border-[#DFE6F0] dark:border-[#233452] overflow-hidden bg-white">
              <div className="px-3.5 py-2.5 bg-[#EFF3F9] dark:bg-[#17243C] border-b border-[#DFE6F0] dark:border-[#233452] flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#0F1B33] dark:text-white">
                  Page 2 — নিয়মাবলী ও অঙ্গীকারনামা (Rules)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    triggerImageDownload(JOIN_FORM_PAGE_2_URL, 'Bondhon_2017_Join_Form_Page_2.jpg')
                  }
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1D4ED8] dark:text-[#60A5FA] hover:underline cursor-pointer shrink-0"
                >
                  <Download className="w-3 h-3" />
                  <span>JPG</span>
                </button>
              </div>
              <img
                src={JOIN_FORM_PAGE_2_URL}
                alt="Bondhon 2017 Join Form Page 2"
                className="w-full h-auto object-contain bg-white"
              />
            </div>
          )}
        </div>

        <p className="text-[11px] text-[#4E5E78] dark:text-[#9BB0CD] text-center">
          Tip: Once a new member completes and signs this form, upload the scanned copy from their Admin Member Profile. The member will be able to view and download it in their own profile.
        </p>
      </div>
    </Modal>
  );
};
