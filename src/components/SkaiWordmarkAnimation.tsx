import React, { useEffect, useState } from 'react';

const TARGET_WORD = 'student';

export const SkaiWordmarkAnimation: React.FC<{ subtitle: string }> = ({ subtitle }) => {
  const [charIndex, setCharIndex] = useState(1);

  useEffect(() => {
    const timer = setInterval(() => {
      setCharIndex((prev) => (prev >= TARGET_WORD.length ? 1 : prev + 1));
    }, 340);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="inline-flex flex-col gap-1.5">
      <div className="flex items-baseline gap-3 flex-wrap">
        <span className="font-display text-3xl md:text-4xl font-bold tracking-tight text-[#D4AF37]">
          SKAI
        </span>
        <span className="text-xs md:text-sm font-medium text-slate-600 dark:text-slate-300">
          {subtitle}
        </span>
      </div>
      <div className="flex items-center gap-1.5 font-mono-tabular text-base md:text-lg font-semibold text-[#0B192E] dark:text-amber-200 min-h-[28px]">
        <span>{TARGET_WORD.slice(0, charIndex)}</span>
        <span
          aria-hidden="true"
          className="inline-block w-0.5 h-5 bg-[#D4AF37] animate-pulse"
        />
      </div>
    </div>
  );
};
