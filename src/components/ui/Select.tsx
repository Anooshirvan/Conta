import React, { useMemo, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { TierGates } from '../../core/types/subscription';
import { GatedFeature } from './GatedFeature';

type SelectOption = {
  value: string;
  label: string;
  group?: string;
  disabled?: boolean;
};

type SelectProps = {
  label: string;
  hint?: string;
  helpText?: string;
  error?: string;
  warning?: string;
  options: SelectOption[];
  gated?: keyof TierGates;
} & React.SelectHTMLAttributes<any>;

function SelectInner({ label, hint, helpText, error, warning, options, id, ...props }: Omit<SelectProps, 'gated'>) {
  const selectId = useMemo(() => id ?? `select-${label.replace(/\s+/g, '-').toLowerCase()}`, [id, label]);
  const [searchTerm, setSearchTerm] = useState('');

  const filteredOptions = options.filter((option) => option.label.toLowerCase().includes(searchTerm.toLowerCase()));
  const groups = Array.from(new Set(filteredOptions.map((option) => option.group).filter(Boolean)));
  const useFilter = options.length > 8;

  return (
    <div className="space-y-2">
      <label htmlFor={selectId} className="text-sm font-medium text-stone-800 dark:text-stone-200">
        {label}
      </label>
      {hint && <p className="text-xs text-stone-500 dark:text-stone-400">{hint}</p>}
      {useFilter && (
        <div className="relative">
          <Search size={14} className="pointer-events-none absolute left-2 top-2.5 text-stone-400" />
          <input
            type="text"
            aria-label={`Filtra opzioni ${label}`}
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            className="w-full rounded-lg border border-stone-200 bg-white py-2 pl-8 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
            placeholder="Filtra opzioni..."
          />
        </div>
      )}
      <div className="relative">
        <select
          id={selectId}
          {...props}
          aria-invalid={Boolean(error)}
          className={`h-11 w-full appearance-none rounded-lg border bg-white px-3 pr-9 text-base text-stone-900 focus:outline-none focus:ring-2 focus:ring-blue-100 dark:bg-stone-900 dark:text-stone-100 ${
            error ? 'border-red-400' : warning ? 'border-amber-400' : 'border-stone-200 dark:border-stone-700'
          }`}
        >
          {groups.length > 0
            ? groups.map((group) => (
                <optgroup key={group} label={group}>
                  {filteredOptions
                    .filter((option) => option.group === group)
                    .map((option) => (
                      <option key={option.value} value={option.value} disabled={option.disabled}>
                        {option.label}
                      </option>
                    ))}
                </optgroup>
              ))
            : filteredOptions.map((option) => (
                <option key={option.value} value={option.value} disabled={option.disabled}>
                  {option.label}
                </option>
              ))}
        </select>
        <ChevronDown size={16} className="pointer-events-none absolute right-3 top-3 text-stone-500" />
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
      {!error && warning && <p className="text-xs text-amber-600">{warning}</p>}
      {helpText && <p className="text-xs text-stone-500 dark:text-stone-400">{helpText}</p>}
    </div>
  );
}

export function Select(props: SelectProps) {
  if (props.gated) {
    return (
      <GatedFeature gate={props.gated} showUpgradeHint>
        <SelectInner {...props} />
      </GatedFeature>
    );
  }

  return <SelectInner {...props} />;
}
