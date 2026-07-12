import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

interface ScoreRingProps {
  value: number; // 0 to 100
  size?: number;
  strokeWidth?: number;
  label?: React.ReactNode;
  showValue?: boolean;
  colorBand?: boolean;
  className?: string;
  isPulseUpdate?: boolean; // If true, flashes the container slightly when value changes
}

export function ScoreRing({
  value,
  size = 120,
  strokeWidth = 12,
  label,
  showValue = true,
  colorBand = true,
  className = '',
  isPulseUpdate = false,
}: ScoreRingProps) {
  const [pulse, setPulse] = useState(false);
  const [prevValue, setPrevValue] = useState(value);

  useEffect(() => {
    if (isPulseUpdate && value !== prevValue) {
      setPulse(true);
      setPrevValue(value);
      const timer = setTimeout(() => setPulse(false), 900);
      return () => clearTimeout(timer);
    }
  }, [value, prevValue, isPulseUpdate]);

  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const clampedValue = Math.min(Math.max(value, 0), 100);
  const offset = circumference - (clampedValue / 100) * circumference;

  let colorClass = 'text-forest-500';
  let accentClass = 'stroke-moss-400';
  let pulseBorder = 'border-moss-400 ring-moss-400/20';

  if (colorBand) {
    if (clampedValue < 50) {
      colorClass = 'text-red-600';
      accentClass = 'stroke-red-600';
      pulseBorder = 'border-red-600 ring-red-600/20';
    } else if (clampedValue < 75) {
      colorClass = 'text-amber-600';
      accentClass = 'stroke-amber-600';
      pulseBorder = 'border-amber-600 ring-amber-600/20';
    }
  }

  return (
    <div 
      className={`relative inline-flex flex-col items-center justify-center transition-all duration-900 ${
        pulse ? `ring-4 rounded-full ${pulseBorder}` : ''
      } ${className}`}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="transform -rotate-90">
        {/* Background track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-surface-sunken"
          style={{ strokeDasharray: circumference }}
        />
        
        {/* Animated value arc */}
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          className={`${accentClass} drop-shadow-sm`}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          style={{ strokeDasharray: circumference }}
        />
      </svg>
      
      {/* Center content */}
      <div className="absolute flex flex-col items-center justify-center text-center">
        {showValue && (
          <span className={`font-display font-semibold leading-none ${colorClass}`} style={{ fontSize: size * 0.25 }}>
            {Math.round(clampedValue)}
          </span>
        )}
        {label && (
          <span className="text-ink-muted text-[10px] font-sans font-medium uppercase tracking-widest mt-1 px-4 truncate w-full">
            {label}
          </span>
        )}
      </div>
    </div>
  );
}
