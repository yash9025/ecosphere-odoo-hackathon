import React from 'react';

type StatusType = 'ACTIVE' | 'INACTIVE' | 'ARCHIVED' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'DRAFT' | 'UNDER_REVIEW' | 'COMPLETED' | 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' | string;

interface StatusPillProps {
  status: StatusType;
  label?: string; // Optional override for display text
}

export function StatusPill({ status, label }: StatusPillProps) {
  let bgClass = 'bg-gray-100';
  let textClass = 'text-gray-600';
  let dotClass = 'bg-gray-400';

  const normalizedStatus = status.toUpperCase();

  switch (normalizedStatus) {
    case 'ACTIVE':
    case 'APPROVED':
    case 'COMPLETED':
    case 'LOW':
      bgClass = 'bg-canopy-100/50';
      textClass = 'text-forest-500';
      dotClass = 'bg-moss-400';
      break;
    
    case 'PENDING':
    case 'UNDER_REVIEW':
    case 'MEDIUM':
      bgClass = 'bg-amber-50';
      textClass = 'text-amber-600';
      dotClass = 'bg-amber-500';
      break;

    case 'HIGH':
    case 'CRITICAL':
    case 'REJECTED':
      bgClass = 'bg-red-50';
      textClass = 'text-red-600';
      dotClass = 'bg-red-500';
      break;

    case 'DRAFT':
    case 'INACTIVE':
    case 'ARCHIVED':
    default:
      bgClass = 'bg-surface-sunken';
      textClass = 'text-ink-muted';
      dotClass = 'bg-gray-400';
      break;
  }

  const displayText = label || status.replace(/_/g, ' ');

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${bgClass} ${textClass}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
      {displayText}
    </span>
  );
}
