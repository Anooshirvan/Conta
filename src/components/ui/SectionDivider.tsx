import React from 'react';

interface SectionDividerProps {
  label: string;
  description?: string;
}

export function SectionDivider({ label, description }: SectionDividerProps) {
  return (
    <div className="space-y-1 pt-2">
      <div className="flex items-center gap-3">
        <h3 className="text-sm font-semibold text-stone-800 dark:text-stone-100">{label}</h3>
        <div className="h-px flex-1 bg-stone-200 dark:bg-stone-700" />
      </div>
      {description && <p className="text-xs text-stone-500 dark:text-stone-400">{description}</p>}
    </div>
  );
}
