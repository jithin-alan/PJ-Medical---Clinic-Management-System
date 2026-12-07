import React, { useMemo, useState, useRef, useEffect } from 'react';
import { ICD10_CODES, Icd10Entry } from '../data/icd10Codes';
import { Search, X } from 'lucide-react';

interface DiagnosisIcdAutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  required?: boolean;
}

export const DiagnosisIcdAutocomplete: React.FC<DiagnosisIcdAutocompleteProps> = ({
  value,
  onChange,
  placeholder = 'Type ICD-10 code or diagnosis (e.g. J20, Acute Bronchitis, Fever)...',
  className = '',
  required = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  // Extract active search term (supports comma-separated multiple diagnoses)
  const { prefixBeforeComma, activeQuery } = useMemo(() => {
    const lastCommaIdx = value.lastIndexOf(',');
    if (lastCommaIdx === -1) {
      return { prefixBeforeComma: '', activeQuery: value.trim() };
    }
    return {
      prefixBeforeComma: value.slice(0, lastCommaIdx + 1).trimEnd(),
      activeQuery: value.slice(lastCommaIdx + 1).trim(),
    };
  }, [value]);

  const matches = useMemo(() => {
    const q = activeQuery.toLowerCase();
    if (!q) return [];

    const scored: { entry: Icd10Entry; score: number }[] = [];

    for (const entry of ICD10_CODES) {
      const codeLower = entry.code.toLowerCase();
      const descLower = entry.description.toLowerCase();
      const kwLower = (entry.keywords || '').toLowerCase();
      const catLower = entry.category.toLowerCase();

      // Skip if this exact ICD formatted entry is already what's in the query
      const formatted = `${entry.code} - ${entry.description}`.toLowerCase();
      if (q === formatted) continue;

      let score = 0;
      if (codeLower.startsWith(q)) {
        score = 100;
      } else if (descLower.startsWith(q)) {
        score = 90;
      } else if (descLower.split(/[\s(/,-]+/).some((word) => word.startsWith(q))) {
        score = 75;
      } else if (kwLower.split(/\s+/).some((word) => word.startsWith(q))) {
        score = 65;
      } else if (codeLower.includes(q)) {
        score = 50;
      } else if (descLower.includes(q)) {
        score = 40;
      } else if (kwLower.includes(q) || catLower.includes(q)) {
        score = 25;
      }

      if (score > 0) {
        scored.push({ entry, score });
      }
    }

    return scored
      .sort((a, b) => b.score - a.score || a.entry.code.localeCompare(b.entry.code))
      .slice(0, 14)
      .map((item) => item.entry);
  }, [activeQuery]);

  useEffect(() => {
    setActiveIndex(0);
  }, [activeQuery]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (entry: Icd10Entry) => {
    const formatted = `${entry.code} - ${entry.description}`;
    const nextValue = prefixBeforeComma ? `${prefixBeforeComma} ${formatted}` : formatted;
    onChange(nextValue);
    setIsOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen || matches.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % matches.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + matches.length) % matches.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const chosen = matches[activeIndex];
      if (chosen) handleSelect(chosen);
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  const showDropdown = isOpen && activeQuery.length >= 1;

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <Search className="w-3.5 h-3.5 text-teal-600 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          role="combobox"
          aria-expanded={showDropdown}
          aria-autocomplete="list"
          required={required}
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setIsOpen(e.target.value.trim().length >= 1);
          }}
          onFocus={() => {
            if (activeQuery.length >= 1 && matches.length > 0) {
              setIsOpen(true);
            }
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className={`w-full pl-8 pr-8 p-2.5 text-xs font-bold text-slate-900 bg-teal-50/30 border border-teal-200 rounded-lg focus:bg-white focus:border-teal-500 focus:outline-hidden ${className}`}
        />
        {value && (
          <button
            type="button"
            title="Clear diagnosis"
            onClick={() => {
              onChange('');
              setIsOpen(false);
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {showDropdown && (
        <div
          role="listbox"
          className="absolute z-40 left-0 right-0 mt-1 max-h-60 overflow-y-auto bg-white border border-slate-200 rounded-lg shadow-xl divide-y divide-slate-100"
        >
          {matches.length > 0 ? (
            matches.map((entry, idx) => (
              <button
                key={entry.code}
                type="button"
                role="option"
                aria-selected={idx === activeIndex}
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleSelect(entry);
                }}
                onMouseEnter={() => setActiveIndex(idx)}
                className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                  idx === activeIndex ? 'bg-teal-50 text-slate-900' : 'hover:bg-slate-50 text-slate-800'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="shrink-0 font-mono font-bold text-[11px] px-1.5 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200">
                    {entry.code}
                  </span>
                  <span className="font-semibold truncate">{entry.description}</span>
                </div>
                <span className="shrink-0 text-[10px] text-slate-400 font-medium">{entry.category}</span>
              </button>
            ))
          ) : (
            <div className="px-3 py-2.5 text-xs text-slate-500">
              No matching ICD-10 code for "{activeQuery}" — you can keep this custom clinical diagnosis.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
