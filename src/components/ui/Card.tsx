import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { Badge } from './Badge';

interface CardProps {
  title?: string;
  subtitle?: string;
  badge?: { label: string; color: 'green' | 'amber' | 'red' | 'blue' | 'gray' };
  collapsible?: boolean;
  defaultCollapsed?: boolean;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
  variant?: 'default' | 'highlighted' | 'warning' | 'success';
}

const variantClasses: Record<NonNullable<CardProps['variant']>, string> = {
  default: 'bg-white border-stone-200 dark:bg-stone-900 dark:border-stone-700',
  highlighted: 'bg-blue-50 border-blue-200 dark:bg-blue-950/30 dark:border-blue-700',
  warning: 'bg-amber-50 border-amber-200 dark:bg-amber-950/20 dark:border-amber-700',
  success: 'bg-green-50 border-green-200 dark:bg-green-950/20 dark:border-green-700',
};

export function Card({
  title,
  subtitle,
  badge,
  collapsible = false,
  defaultCollapsed = false,
  headerAction,
  children,
  variant = 'default',
}: CardProps) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const contentId = React.useId();

  return (
    <section className={`rounded-xl border p-5 shadow-sm md:p-6 ${variantClasses[variant]}`}>
      {(title || subtitle || badge || collapsible || headerAction) && (
        <header className="mb-4 flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              {title && <h3 className="text-base font-semibold text-stone-900 dark:text-stone-100">{title}</h3>}
              {badge && <Badge label={badge.label} color={badge.color} size="sm" />}
            </div>
            {subtitle && <p className="text-sm text-stone-500 dark:text-stone-400">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-2">
            {headerAction}
            {collapsible && (
              <button
                type="button"
                aria-label={collapsed ? 'Espandi sezione' : 'Comprimi sezione'}
                aria-expanded={!collapsed}
                aria-controls={contentId}
                onClick={() => setCollapsed((prev) => !prev)}
                className="rounded-md border border-stone-200 p-1.5 text-stone-600 hover:bg-stone-100 focus:outline-none focus:ring-2 focus:ring-blue-200 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
              >
                {collapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
              </button>
            )}
          </div>
        </header>
      )}
      {!collapsed && <div id={contentId}>{children}</div>}
    </section>
  );
}
