import React from 'react';

interface SkeletonProps {
  className?: string;
  type?: 'text' | 'circular' | 'rectangular' | 'card' | 'table-row';
}

export function Skeleton({ className = '', type = 'rectangular' }: SkeletonProps) {
  const baseClass = "animate-pulse bg-surface-sunken/80";
  
  let shapeClass = "";
  switch (type) {
    case 'text':
      shapeClass = "h-4 w-3/4 rounded";
      break;
    case 'circular':
      shapeClass = "h-12 w-12 rounded-full";
      break;
    case 'card':
      shapeClass = "h-32 w-full rounded-2xl";
      break;
    case 'table-row':
      shapeClass = "h-10 w-full rounded-lg";
      break;
    case 'rectangular':
    default:
      shapeClass = "h-full w-full rounded-xl";
      break;
  }

  return <div className={`${baseClass} ${shapeClass} ${className}`} />;
}
