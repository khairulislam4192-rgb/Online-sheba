import React, { useEffect, useRef, useState } from 'react';
import { Calendar, CalendarRange, Check, ChevronDown, Clock } from 'lucide-react';
import { DateFilterType } from '../types';

export interface DateFilterOption {
  id: DateFilterType;
  label: string;
}

const DEFAULT_OPTIONS: DateFilterOption[] = [
  { id: 'today', label: 'Today (আজ)' },
  { id: 'yesterday', label: 'Yesterday (গতকাল)' },
  { id: 'week', label: '7 Days (৭ দিন)' },
  { id: 'month', label: 'This Month (চলতি মাস)' },
  { id: 'all', label: 'All Time (সব সময়)' },
  { id: 'custom', label: 'Custom Date (নির্দিষ্ট তারিখ)' },
  { id: 'range', label: 'Date Range (পরিসীমা)' },
];

interface DateFilterDropdownProps {
  value: DateFilterType;
  onChange: (value: DateFilterType) => void;
  options?: DateFilterOption[];
  activeLabelOverride?: string;
  align?: 'left' | 'right';
  size?: 'sm' | 'md';
  tone?: 'dark' | 'indigo';
}

export const DateFilterDropdown: React.FC<DateFilterDropdownProps> = ({
  value,
  onChange,
  options = DEFAULT_OPTIONS,
  activeLabelOverride,
  align = 'right',
  size = 'md',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const currentOption = options.find((opt) => opt.id === value) || options[0];
  const displayLabel = activeLabelOverride || currentOption?.label || 'Today (আজ)';

  const renderIcon = (id: DateFilterType, className = 'w-3.5 h-3.5') => {
    if (id === 'range') return <CalendarRange className={className} />;
    if (id === 'custom') return <Calendar className={className} />;
    return <Clock className={className} />;
  };

  const buttonPadding = size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-3.5 py-2 text-xs';

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        className={`inline-flex items-center justify-between gap-2.5 rounded-lg border bg-white text-[#14201C] dark:bg-[#111A17] dark:text-[#EDF4F0] font-semibold transition-colors ${buttonPadding} ${
          isOpen
            ? 'border-[#0F3D34] ring-2 ring-[#0F3D34]/15 dark:border-[#2DD4BF] dark:ring-[#2DD4BF]/20'
            : 'border-[#E2E5DE] hover:border-[#0F3D34]/40 dark:border-[#1F2D28] dark:hover:border-[#2DD4BF]/40'
        }`}
      >
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          {renderIcon(value, 'w-3.5 h-3.5 flex-shrink-0 text-[#0F3D34] dark:text-[#2DD4BF]')}
          <span>{displayLabel}</span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[#5A6A63] dark:text-[#8CA097] flex-shrink-0 transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          role="listbox"
          aria-label="Select date filter"
          className={`absolute z-40 mt-1.5 w-60 rounded-xl border border-[#E2E5DE] bg-white p-1.5 shadow-xl shadow-[#0F3D34]/10 dark:border-[#1F2D28] dark:bg-[#111A17] dark:shadow-black/40 ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          <div className="space-y-0.5">
            {options.map((option) => {
              const isSelected = option.id === value;
              const isDividerBefore = option.id === 'custom';
              return (
                <React.Fragment key={option.id}>
                  {isDividerBefore && (
                    <div className="my-1 border-t border-[#E8ECE5] dark:border-[#1F2D28]" />
                  )}
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(option.id);
                      setIsOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-xs transition-colors ${
                      isSelected
                        ? 'bg-[#0F3D34] text-[#F4F5F2] dark:bg-[#14B8A6] dark:text-[#081210] font-bold'
                        : 'text-[#2D3E37] hover:bg-[#F2F4F0] dark:text-[#C8D6CE] dark:hover:bg-[#1A2722] font-medium'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      {renderIcon(
                        option.id,
                        `w-3.5 h-3.5 flex-shrink-0 ${
                          isSelected
                            ? 'text-[#F4F5F2] dark:text-[#081210]'
                            : 'text-[#6A7B73] dark:text-[#7A9086]'
                        }`
                      )}
                      <span className="truncate">{option.label}</span>
                    </span>
                    {isSelected && (
                      <Check className="w-3.5 h-3.5 flex-shrink-0 text-[#F4F5F2] dark:text-[#081210]" />
                    )}
                  </button>
                </React.Fragment>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
