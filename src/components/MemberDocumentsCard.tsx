import React, { useEffect, useState, useRef } from 'react';
import { MemberDocument, MemberDocumentType } from '../types';
import {
  listMemberDocuments,
  uploadMemberDocument,
  deleteMemberDocument,
} from '../services/supabase/storage';
import { formatDate } from '../utils/formatters';
import { Modal } from './ui/Modal';
import {
  FileText,
  Upload,
  Eye,
  Download,
  Trash2,
  Lock,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Image as ImageIcon,
  ShieldCheck,
} from 'lucide-react';

interface MemberDocumentsCardProps {
  memberId: string;
  memberName: string;
  uploadedBy?: string | null;
  readOnly?: boolean;
  compact?: boolean;
}

const DOC_TYPE_META: Record<MemberDocumentType, { label: string; defaultTitle: string }> = {
  join_form: { label: 'ভর্তি ফর্ম (সম্পূর্ণ)', defaultTitle: 'Signed Member Join Form (Full)' },
  join_form_page1: { label: 'ভর্তি ফর্ম — ১ম পাতা', defaultTitle: 'Member Join Form — Page 1' },
  join_form_page2: { label: 'ভর্তি ফর্ম — ২য় পাতা', defaultTitle: 'Member Join Form — Page 2' },
  nid: { label: 'NID / পরিচয়পত্র', defaultTitle: 'National ID Copy' },
  other: { label: 'অন্যান্য ডকুমেন্ট', defaultTitle: 'Member Document' },
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const MemberDocumentsCard: React.FC<MemberDocumentsCardProps> = ({
  memberId,
  memberName,
  uploadedBy,
  readOnly = false,
  compact = false,
}) => {
  const [documents, setDocuments] = useState<MemberDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [usingLocalFallback, setUsingLocalFallback] = useState(false);

  const [docType, setDocType] = useState<MemberDocumentType>('join_form');
  const [titleInput, setTitleInput] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<MemberDocument | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const fetchDocs = async () => {
    setLoading(true);
    const res = await listMemberDocuments(memberId);
    setDocuments(res.documents);
    setUsingLocalFallback(res.usingLocalFallback);
    if (res.error) {
      setFeedback({ type: 'error', text: res.error });
    }
    setLoading(false);
  };

  useEffect(() => {
    if (!memberId) return;
    fetchDocs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [memberId]);

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setFeedback(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile || uploading) return;
    setUploading(true);
    setFeedback(null);

    const res = await uploadMemberDocument({
      memberId,
      file: selectedFile,
      docType,
      title: titleInput.trim() || DOC_TYPE_META[docType].defaultTitle,
      uploadedBy,
    });

    setUploading(false);

    if (res.success && res.document) {
      setDocuments((prev) => [res.document!, ...prev]);
      setUsingLocalFallback(Boolean(res.usingLocalFallback));
      setSelectedFile(null);
      setTitleInput('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      setFeedback({
        type: 'success',
        text: res.usingLocalFallback
          ? 'ফাইলটি লোকাল ব্রাউজারে সংরক্ষিত হয়েছে। সকল ডিভাইসে সংরক্ষণ করতে Supabase migration রান করুন।'
          : 'ফাইলটি সফলভাবে সুরক্ষিত প্রোফাইল ভল্টে সংরক্ষিত হয়েছে!',
      });
    } else {
      setFeedback({
        type: 'error',
        text: res.error || 'ফাইল আপলোড করা যায়নি।',
      });
    }
  };

  const handleDelete = async (doc: MemberDocument) => {
    setDeletingId(doc.id);
    setFeedback(null);
    const res = await deleteMemberDocument(doc);
    setDeletingId(null);
    setConfirmDeleteId(null);

    if (res.success) {
      setDocuments((prev) => prev.filter((item) => item.id !== doc.id));
      setFeedback({ type: 'success', text: 'ডকুমেন্টটি সফলভাবে মুছে ফেলা হয়েছে।' });
    } else {
      setFeedback({ type: 'error', text: res.error || 'ডকুমেন্ট মোছা যায়নি।' });
    }
  };

  return (
    <div className={compact ? 'space-y-4' : 'space-y-5'}>
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold text-[#0F1B33] dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#1D4ED8] dark:text-[#60A5FA]" />
            <span>Important Documents &amp; Filled Join Form (ভর্তি ফর্ম ভল্ট)</span>
          </h3>
          <p className="text-xs text-[#4E5E78] dark:text-[#9BB0CD] mt-0.5">
            {readOnly
              ? 'অ্যাডমিন কর্তৃক আপলোডকৃত আপনার স্বাক্ষরিত ভর্তি ফর্ম ও গুরুত্বপূর্ণ কাগজপত্র এখান থেকে দেখতে ও ডাউনলোড করতে পারবেন'
              : 'সদস্যের স্বাক্ষরিত ভর্তি ফর্ম ও গুরুত্বপূর্ণ কাগজপত্র নিরাপদে সংরক্ষণ করুন — শুধুমাত্র অ্যাডমিন আপলোড বা মুছতে পারবেন, সদস্য শুধু নিজের ফাইল দেখতে পারবেন'}
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#92600A] dark:text-[#F0C56E] shrink-0">
          <Lock className="w-3.5 h-3.5" />
          <span>Private Vault</span>
        </span>
      </div>

      {usingLocalFallback && (
        <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 px-3.5 py-2.5 text-[11px] text-amber-800 dark:text-amber-300">
          <strong>নোট:</strong> এই মুহূর্তে ফাইলগুলো লোকাল ব্রাউজারে সেভ হচ্ছে। স্থায়ী ক্লাউড স্টোরেজের জন্য Supabase SQL Editor-এ নতুন <code className="font-mono">20261223010000_member_documents_storage.sql</code> migration রান করুন।
        </div>
      )}

      {feedback && (
        <div
          className={`p-3 rounded-xl text-xs flex items-start gap-2 border ${
            feedback.type === 'success'
              ? 'bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-[#60A5FA] border-[#1D4ED8]/25'
              : 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/40'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Upload Form */}
      {!readOnly && (
        <form
          onSubmit={handleUpload}
          className="rounded-2xl bg-[#EFF3F9] dark:bg-[#17243C] border border-[#DFE6F0] dark:border-[#233452] p-4 space-y-3 text-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0F1B2E] dark:text-slate-300 mb-1">
                Document Type (ফাইলের ধরন)
              </label>
              <select
                value={docType}
                onChange={(e) => setDocType(e.target.value as MemberDocumentType)}
                className="w-full px-3 py-2 bg-white dark:bg-[#111B2E] border border-[#DFE6F0] dark:border-[#233452] rounded-xl text-xs text-[#0F1B2E] dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8] cursor-pointer"
              >
                {Object.entries(DOC_TYPE_META).map(([key, meta]) => (
                  <option key={key} value={key} className="bg-white dark:bg-[#111B2E]">
                    {meta.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-[#0F1B2E] dark:text-slate-300 mb-1">
                Label / Title (ঐচ্ছিক)
              </label>
              <input
                type="text"
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                placeholder={DOC_TYPE_META[docType].defaultTitle}
                className="w-full px-3 py-2 bg-white dark:bg-[#111B2E] border border-[#DFE6F0] dark:border-[#233452] rounded-xl text-xs text-[#0F1B2E] dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-[#1D4ED8]"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
            <label className="flex-1 min-w-0 flex items-center gap-2.5 px-3.5 py-2.5 bg-white dark:bg-[#111B2E] border border-dashed border-[#94A3B8] dark:border-[#334155] hover:border-[#1D4ED8] rounded-xl cursor-pointer transition-colors">
              <Upload className="w-4 h-4 text-[#1D4ED8] dark:text-[#60A5FA] shrink-0" />
              <span className="truncate text-[#0F1B2E] dark:text-slate-200 font-medium">
                {selectedFile
                  ? `${selectedFile.name} (${formatFileSize(selectedFile.size)})`
                  : 'ফাইল সিলেক্ট করুন (PDF, JPG, PNG বা WebP · সর্বোচ্চ ১০MB)'}
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,application/pdf,image/jpeg,image/png,image/webp"
                onChange={handleFilePick}
                className="sr-only"
              />
            </label>

            <button
              type="submit"
              disabled={!selectedFile || uploading}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-xs cursor-pointer disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              {uploading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
              )}
              <span>{uploading ? 'Uploading...' : 'Upload & Save'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Documents List */}
      <div className="space-y-2.5">
        {loading ? (
          <div className="py-6 flex items-center justify-center gap-2 text-xs text-[#4E5E78] dark:text-[#9BB0CD]">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading documents...</span>
          </div>
        ) : documents.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#DFE6F0] dark:border-[#233452] py-6 px-4 text-center text-xs text-[#4E5E78] dark:text-[#9BB0CD]">
            {readOnly
              ? 'আপনার ভর্তি ফর্ম এখনো অ্যাডমিন আপলোড করেননি। আপলোড হলে এখানে দেখতে ও ডাউনলোড করতে পারবেন।'
              : 'এখনো কোনো ভর্তি ফর্ম বা ডকুমেন্ট আপলোড করা হয়নি।'}
          </div>
        ) : (
          documents.map((doc) => {
            const isImage = doc.mime_type.startsWith('image/');
            const meta = DOC_TYPE_META[doc.doc_type] || DOC_TYPE_META.other;
            const isConfirming = confirmDeleteId === doc.id;

            return (
              <div
                key={doc.id}
                className="rounded-xl border border-[#DFE6F0] dark:border-[#233452] bg-white dark:bg-[#111B2E] px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
                    {isImage ? <ImageIcon className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0F1B33] dark:text-white truncate">
                      {doc.title}
                    </p>
                    <p className="text-[11px] font-mono text-[#4E5E78] dark:text-[#9BB0CD] truncate">
                      {meta.label} · {formatFileSize(doc.file_size)} · {formatDate(doc.created_at)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                  {doc.signed_url && (
                    <>
                      <button
                        type="button"
                        onClick={() => setPreviewDoc(doc)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#EFF3F9] dark:bg-[#17243C] hover:bg-[#E2E9F5] dark:hover:bg-[#1E2F4D] text-[11px] font-semibold text-[#0F1B33] dark:text-slate-100 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View</span>
                      </button>

                      <a
                        href={doc.signed_url}
                        download={doc.file_name}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1D4ED8]/10 hover:bg-[#1D4ED8]/15 text-[11px] font-semibold text-[#1D4ED8] dark:text-[#60A5FA]"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download</span>
                      </a>
                    </>
                  )}

                  {!readOnly &&
                    (isConfirming ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={deletingId === doc.id}
                          onClick={() => handleDelete(doc)}
                          className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-bold cursor-pointer disabled:opacity-50"
                        >
                          {deletingId === doc.id ? '...' : 'Delete'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-1.5 py-1 text-[10px] text-[#4E5E78] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(doc.id)}
                        className="p-1.5 text-[#4E5E78] hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg cursor-pointer"
                        title="Delete Document"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    ))}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Secure Preview Modal */}
      <Modal
        isOpen={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        title={previewDoc?.title || 'Document Preview'}
        subtitle={`${memberName} · ${previewDoc?.file_name || ''}`}
        icon={<FileText className="w-4 h-4" />}
        maxWidthClass="max-w-3xl"
      >
        {previewDoc?.signed_url && (
          <div className="space-y-4">
            {previewDoc.mime_type.startsWith('image/') ? (
              <div className="rounded-xl overflow-hidden border border-[#DFE6F0] dark:border-[#233452] bg-[#0F1B33]/5 max-h-[65vh] flex items-center justify-center">
                <img
                  src={previewDoc.signed_url}
                  alt={previewDoc.title}
                  className="max-h-[65vh] w-auto object-contain"
                />
              </div>
            ) : (
              <div className="rounded-xl overflow-hidden border border-[#DFE6F0] dark:border-[#233452] h-[65vh] bg-white">
                <iframe
                  src={previewDoc.signed_url}
                  title={previewDoc.title}
                  className="w-full h-full border-0"
                />
              </div>
            )}

            <div className="flex justify-end">
              <a
                href={previewDoc.signed_url}
                download={previewDoc.file_name}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-bold"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download File</span>
              </a>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
