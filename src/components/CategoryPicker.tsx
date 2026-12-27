import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, Settings2, Tag, X } from 'lucide-react';

interface CategoryOption {
  id: string;
  name: string;
}

interface CategoryPickerProps {
  label?: string;
  options: CategoryOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  onManage?: () => void;
}

export const CategoryPicker: React.FC<CategoryPickerProps> = ({
  label = 'Category',
  options,
  value,
  onChange,
  placeholder = 'Select a category...',
  onManage,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) {
      setSearch('');
      return;
    }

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
    const focusTimer = setTimeout(() => searchRef.current?.focus(), 20);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
      clearTimeout(focusTimer);
    };
  }, [isOpen]);

  const filteredOptions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => opt.name.toLowerCase().includes(q));
  }, [options, search]);

  const selectedLabel = value || placeholder;

  return (
    <div ref={containerRef} className="relative">
      <div className="flex items-center justify-between mb-1.5">
        <label className="text-xs font-semibold text-[#3C4D46] dark:text-[#A9BCB3]">
          {label}
        </label>
        <span className="text-[11px] font-mono tabular-nums text-[#7A8A82] dark:text-[#6B8077]">
          {options.length} available
        </span>
      </div>

      {/* Sleek Trigger Bar */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        className={`w-full h-11 px-3.5 rounded-lg border flex items-center justify-between gap-3 text-left transition-all ${
          isOpen
            ? 'bg-white dark:bg-[#0E1614] border-[#0F3D34] ring-2 ring-[#0F3D34]/12 dark:border-[#2DD4BF] dark:ring-[#2DD4BF]/18'
            : 'bg-[#F5F6F3] dark:bg-[#0B1210] border-[#DCE1D9] dark:border-[#1E2B26] hover:border-[#0F3D34]/45 dark:hover:border-[#2DD4BF]/45 hover:bg-white dark:hover:bg-[#0E1614]'
        }`}
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <span className="h-6 w-6 rounded-md bg-[#E7EDE9] dark:bg-[#162621] text-[#0F3D34] dark:text-[#2DD4BF] inline-flex items-center justify-center shrink-0">
            <Tag className="w-3.5 h-3.5" />
          </span>
          <span
            className={`text-[13px] truncate ${
              value
                ? 'font-semibold text-[#14201C] dark:text-[#EDF4F0]'
                : 'font-medium text-[#7A8A82] dark:text-[#5E756B]'
            }`}
          >
            {selectedLabel}
          </span>
        </span>

        <ChevronDown
          className={`w-4 h-4 text-[#6A7B73] dark:text-[#7E948A] shrink-0 transition-transform duration-150 ${
            isOpen ? 'rotate-180 text-[#0F3D34] dark:text-[#2DD4BF]' : ''
          }`}
        />
      </button>

      {/* Dropdown Panel */}
      {isOpen && (
        <div
          role="listbox"
          aria-label={label}
          className="absolute z-40 left-0 right-0 mt-1.5 rounded-xl border border-[#DCE1D9] dark:border-[#1E2B26] bg-white dark:bg-[#111A17] shadow-xl shadow-[#0F3D34]/12 dark:shadow-black/50 overflow-hidden"
        >
          {/* Live Search Bar */}
          {options.length > 5 && (
            <div className="p-2 border-b border-[#ECEFE9] dark:border-[#1B2823] bg-[#FAFBF9] dark:bg-[#0E1614]">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#7A8A82] dark:text-[#5E756B]" />
                <input
                  ref={searchRef}
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search category..."
                  className="w-full h-8 pl-8 pr-7 rounded-lg bg-white dark:bg-[#0B1210] border border-[#E3E6E0] dark:border-[#1E2B26] text-xs text-[#14201C] dark:text-[#EDF4F0] placeholder:text-[#8A9891] focus:outline-none focus:border-[#0F3D34] dark:focus:border-[#2DD4BF]"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[#7A8A82] hover:text-[#14201C] dark:hover:text-[#EDF4F0]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Options List */}
          <div className="max-h-60 overflow-y-auto p-1.5 space-y-0.5">
            {filteredOptions.length === 0 ? (
              <div className="py-6 px-3 text-center text-xs text-[#6A7B73] dark:text-[#7E948A]">
                No matching category found
              </div>
            ) : (
              filteredOptions.map((opt, idx) => {
                const isSelected = opt.name === value;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(opt.name);
                      setIsOpen(false);
                    }}
                    className={`w-full px-3 py-2 rounded-lg flex items-center justify-between gap-2.5 text-left text-xs transition-colors ${
                      isSelected
                        ? 'bg-[#0F3D34] text-[#F4F5F2] dark:bg-[#14B8A6] dark:text-[#06201B] font-bold'
                        : 'text-[#1F2F29] dark:text-[#D9E4DE] hover:bg-[#F3F5F1] dark:hover:bg-[#192622] font-medium'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`text-[10px] font-mono tabular-nums w-4 shrink-0 ${
                          isSelected
                            ? 'text-white/70 dark:text-[#06201B]/70'
                            : 'text-[#8A9891] dark:text-[#5E756B]'
                        }`}
                      >
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="truncate">{opt.name}</span>
                    </span>
                    {isSelected && (
                      <Check className="w-3.5 h-3.5 shrink-0 text-[#6EE7B7] dark:text-[#06201B]" />
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Optional Manage Footer */}
          {onManage && (
            <div className="p-1.5 border-t border-[#ECEFE9] dark:border-[#1B2823] bg-[#FAFBF9] dark:bg-[#0E1614]">
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onManage();
                }}
                className="w-full py-1.5 px-2.5 rounded-lg flex items-center justify-center gap-1.5 text-xs font-semibold text-[#0F3D34] hover:bg-[#E8EFEA] dark:text-[#2DD4BF] dark:hover:bg-[#172823] transition-colors"
              >
                <Settings2 className="w-3.5 h-3.5" />
                <span>Manage Categories</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
