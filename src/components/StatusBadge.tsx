import React from 'react';
import { DueStatus, MemberStatus } from '../types/database';

interface StatusBadgeProps {
  status: DueStatus | MemberStatus | string;
  size?: 'sm' | 'md';
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'md' }) => {
  const normalized = status.toLowerCase();

  const getStyle = () => {
    switch (normalized) {
      case 'paid':
      case 'active':
        return 'bg-[#3FB984]/12 text-[#3FB984] border border-[#3FB984]/30';
      case 'partial':
        return 'bg-[#E5A84B]/12 text-[#E5A84B] border border-[#E5A84B]/30';
      case 'unpaid':
        return 'bg-[#F06A6A]/12 text-[#F06A6A] border border-[#F06A6A]/30';
      case 'inactive':
        return 'bg-[#1F232C] text-[#9AA4B2] border border-[#2A2F3A]';
      default:
        return 'bg-[#1F232C] text-[#9AA4B2] border border-[#2A2F3A]';
    }
  };

  const getLabel = () => {
    switch (normalized) {
      case 'paid':
        return 'Paid';
      case 'partial':
        return 'Partial';
      case 'unpaid':
        return 'Unpaid';
      case 'active':
        return 'Active';
      case 'inactive':
        return 'Inactive';
      default:
        return status;
    }
  };

  const pad = size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1 text-xs';

  return (
    <span
      className={`inline-flex items-center font-semibold rounded-md whitespace-nowrap tabular-nums leading-none ${pad} ${getStyle()}`}
    >
      {getLabel()}
    </span>
  );
};
