import React, { useState, useEffect } from 'react';
import { ClubProject } from '../types';
import { formatBDT, formatDate } from '../utils/formatters';
import { resolveRenderableProofImageUrl } from '../utils/proofImageUtils';
import {
  getProjectNetProfitLoss,
  PROJECT_CATEGORY_META,
  PROJECT_STATUS_META,
} from '../utils/projectAccounting';
import { Modal } from './ui/Modal';
import {
  Briefcase,
  Calendar,
  Landmark,
  Wallet,
  TrendingUp,
  TrendingDown,
  Package,
  Receipt,
  FileText,
} from 'lucide-react';

interface ProjectDetailModalProps {
  project: ClubProject | null;
  onClose: () => void;
}

export const ProjectDetailModal: React.FC<ProjectDetailModalProps> = ({
  project,
  onClose,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [project?.id, project?.image_url]);

  if (!project) {
    return (
      <Modal isOpen={false} onClose={onClose} title="Project Details">
        <div />
      </Modal>
    );
  }

  const catMeta = PROJECT_CATEGORY_META[project.category] || PROJECT_CATEGORY_META.other;
  const stMeta = PROJECT_STATUS_META[project.status] || PROJECT_STATUS_META.active;
  const metrics = getProjectNetProfitLoss(project);
  const rawImg = project.image_url?.trim() || '';
  const renderImg = rawImg.startsWith('data:image/')
    ? rawImg
    : resolveRenderableProofImageUrl(rawImg);

  return (
    <Modal
      isOpen={Boolean(project)}
      onClose={onClose}
      title={project.name}
      subtitle={`${catMeta.bnLabel} · ${formatDate(project.purchase_date)}`}
      icon={<Briefcase className="w-4 h-4" />}
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-5 text-xs">
        {/* Hero Photo Container (Zero broken-image states) */}
        <div className="relative rounded-2xl overflow-hidden border border-[#2A2F3A] bg-[#1F232C] aspect-[16/9] flex items-center justify-center">
          {renderImg && !imgFailed ? (
            <img
              src={renderImg}
              alt={project.name}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="flex flex-col items-center justify-center gap-2 text-[#9AA4B2] p-6 text-center">
              <div className="w-14 h-14 rounded-2xl bg-[#171A21] border border-[#2A2F3A] flex items-center justify-center">
                <Briefcase className="w-7 h-7 text-[#5B8DEF]" />
              </div>
              <span className="font-bold text-sm text-[#EDEFF3]">
                {project.name}
              </span>
              <span className="text-xs">{catMeta.bnLabel}</span>
            </div>
          )}

          <div className="absolute top-3 right-3">
            <span
              className={`inline-flex items-center px-2.5 py-1 rounded-lg border text-xs font-bold backdrop-blur-md bg-[#0E1014]/90 ${stMeta.toneClass}`}
            >
              {stMeta.bnLabel}
            </span>
          </div>
        </div>

        {/* 4 Key Accounting Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono tabular-nums">
          <div className="p-3 rounded-xl bg-[#1F232C] border border-[#2A2F3A]">
            <span className="text-xs font-sans text-[#9AA4B2] block">
              ক্রয় মূল্য (Purchase)
            </span>
            <span className="text-sm sm:text-base font-extrabold text-[#EDEFF3] mt-0.5 block">
              {formatBDT(project.purchase_price)}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-[#1F232C] border border-[#2A2F3A]">
            <span className="text-xs font-sans text-[#9AA4B2] block">
              প্রজেক্ট খরচ (Expenses)
            </span>
            <span className="text-sm sm:text-base font-extrabold text-[#F06A6A] text-[#F06A6A] mt-0.5 block">
              {formatBDT(metrics.extraExpenses)}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-[#1F232C] border border-[#2A2F3A]">
            <span className="text-xs font-sans text-[#9AA4B2] block">
              বিক্রয় / আয় (Return)
            </span>
            <span className="text-sm sm:text-base font-extrabold text-[#3DD6C6] text-[#3DD6C6] mt-0.5 block">
              {metrics.saleAmount > 0 ? formatBDT(metrics.saleAmount) : 'চলমান'}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-[#1F232C] border border-[#2A2F3A]">
            <span className="text-xs font-sans text-[#9AA4B2] block">
              {metrics.isSettled ? 'নিট লাভ / ক্ষতি' : 'মোট বিনিয়োগ'}
            </span>
            {metrics.isSettled ? (
              <span
                className={`text-sm sm:text-base font-extrabold mt-0.5 inline-flex items-center gap-1 ${
                  metrics.netProfitLoss >= 0
                    ? 'text-[#3FB984]'
                    : 'text-[#F06A6A]'
                }`}
              >
                {metrics.netProfitLoss >= 0 ? (
                  <TrendingUp className="w-3.5 h-3.5" />
                ) : (
                  <TrendingDown className="w-3.5 h-3.5" />
                )}
                <span>
                  {metrics.netProfitLoss >= 0
                    ? `+${formatBDT(metrics.netProfitLoss)}`
                    : `-${formatBDT(Math.abs(metrics.netProfitLoss))}`}
                </span>
              </span>
            ) : (
              <span className="text-sm sm:text-base font-extrabold text-[#D6AC62] text-[#D6AC62] mt-0.5 block">
                {formatBDT(metrics.totalCost)}
              </span>
            )}
          </div>
        </div>

        {/* Description */}
        {project.description && (
          <div className="p-4 rounded-xl bg-[#121419] border border-[#2A2F3A] space-y-1.5">
            <h4 className="font-bold text-[#EDEFF3] flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-[#5B8DEF]" />
              <span>প্রজেক্টের বিবরণ (Project Details)</span>
            </h4>
            <p className="text-xs sm:text-sm text-[#9AA4B2] leading-relaxed whitespace-pre-line">
              {project.description}
            </p>
          </div>
        )}

        {/* Metadata Hairline Spec List */}
        <div className="divide-y divide-[#2A2F3A] border border-[#2A2F3A] rounded-xl overflow-hidden bg-[#171A21]">
          <div className="px-4 py-2.5 flex items-center justify-between gap-3">
            <span className="text-[#9AA4B2] flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#5B8DEF]" />
              <span>ক্রয়ের তারিখ (Purchase Date)</span>
            </span>
            <span className="font-mono font-semibold text-[#EDEFF3]">
              {formatDate(project.purchase_date)}
            </span>
          </div>

          {project.quantity_label && (
            <div className="px-4 py-2.5 flex items-center justify-between gap-3">
              <span className="text-[#9AA4B2] flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5 text-[#D6AC62]" />
                <span>পরিমাণ / ইউনিট (Quantity)</span>
              </span>
              <span className="font-semibold text-[#EDEFF3]">
                {project.quantity_label}
              </span>
            </div>
          )}

          <div className="px-4 py-2.5 flex items-center justify-between gap-3">
            <span className="text-[#9AA4B2] flex items-center gap-1.5">
              {project.funding_source === 'bank' ? (
                <Landmark className="w-3.5 h-3.5 text-[#5B8DEF]" />
              ) : (
                <Wallet className="w-3.5 h-3.5 text-[#D6AC62]" />
              )}
              <span>তহবিল উৎস (Funding Source)</span>
            </span>
            <span className="font-semibold text-[#EDEFF3]">
              {project.funding_source === 'bank' ? 'Sonali Bank PLC A/C' : 'Club Cash in Hand'}
            </span>
          </div>

          {project.sale_date && (
            <div className="px-4 py-2.5 flex items-center justify-between gap-3">
              <span className="text-[#9AA4B2] flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#3FB984]" />
                <span>বিক্রয় / সমাপ্তির তারিখ</span>
              </span>
              <span className="font-mono font-semibold text-[#EDEFF3]">
                {formatDate(project.sale_date)}
              </span>
            </div>
          )}

          <div className="px-4 py-2.5 flex items-center justify-between gap-3 bg-[#1F232C]/60">
            <span className="font-bold text-[#EDEFF3]">
              মোট প্রজেক্ট খরচ (Purchase + Expenses)
            </span>
            <span className="font-mono font-extrabold text-[#EDEFF3] tabular-nums">
              {formatBDT(metrics.totalCost)}
            </span>
          </div>
        </div>

        {/* Itemized Additional Expenses */}
        <div className="space-y-2">
          <h4 className="font-bold text-[#EDEFF3] flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5">
              <Receipt className="w-3.5 h-3.5 text-rose-500" />
              <span>অতিরিক্ত খরচের তালিকা ({project.project_expenses.length})</span>
            </span>
            <span className="font-mono text-[#F06A6A] tabular-nums">
              {formatBDT(metrics.extraExpenses)}
            </span>
          </h4>

          {project.project_expenses.length === 0 ? (
            <div className="p-3.5 rounded-xl border border-dashed border-[#2A2F3A] text-center text-[#9AA4B2]">
              এই প্রজেক্টে কোনো অতিরিক্ত খরচ যুক্ত করা হয়নি।
            </div>
          ) : (
            <div className="divide-y divide-[#2A2F3A] border border-[#2A2F3A] rounded-xl overflow-hidden bg-[#171A21]">
              {project.project_expenses.map((item) => (
                <div key={item.id} className="px-4 py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="font-semibold text-[#EDEFF3] block truncate">
                      {item.title}
                    </span>
                    <span className="text-xs font-mono text-[#9AA4B2]">
                      {formatDate(item.date)}
                    </span>
                  </div>
                  <span className="font-mono font-bold text-[#F06A6A] tabular-nums shrink-0">
                    {formatBDT(item.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {project.notes && (
          <p className="text-xs text-[#9AA4B2] bg-[#1F232C] px-3.5 py-2.5 rounded-xl">
            <strong className="text-[#EDEFF3]">Note:</strong> {project.notes}
          </p>
        )}

        <div className="pt-1 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#5B8DEF] hover:bg-[#4A7DE0] text-white font-bold text-xs cursor-pointer transition-colors"
          >
            বন্ধ করুন
          </button>
        </div>
      </div>
    </Modal>
  );
};
