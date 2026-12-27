import React, { useEffect, useRef, useState } from 'react';
import {
  MoreVertical,
  Receipt,
  ChevronRight,
  LayoutDashboard,
  Vault,
  ShoppingBag,
  ReceiptText,
  ScrollText,
  Wallet,
  FolderTree,
  Sun,
  Moon,
  RefreshCw,
  LogOut,
} from 'lucide-react';
import { DateFilterType, UserProfile, WorkspaceView } from '../types';
import { DateFilterDropdown } from './DateFilterDropdown';

interface TopBarProps {
  currentUser: UserProfile | null;
  shopName: string;
  activeView: WorkspaceView;
  onViewChange: (view: WorkspaceView) => void;
  onOpenReceiptModal: () => void;
  onOpenCategories: () => void;
  onRefresh: () => void;
  onSignOut: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  isLoading: boolean;
  transactionCount: number;
  agentCount: number;
  cashBoxBalance: number;
  selectedDateFilter: DateFilterType;
  onDateFilterChange: (filter: DateFilterType) => void;
  customDate: string;
  customStartDate: string;
  customEndDate: string;
}

const VIEW_META: Record<WorkspaceView, { title: string; subtitle: string }> = {
  overview: { title: 'Overview', subtitle: 'দোকানের দৈনিক হিসাব ও সারাংশ' },
  cashbox: { title: 'Cash Box', subtitle: 'দৈনিক ক্যাশ জমা, উত্তোলন ও নোট গণনা' },
  sales: { title: 'Sales & Billing', subtitle: 'দ্রুত বিক্রয় এন্ট্রি ও বিলিং' },
  expenses: { title: 'Expenses', subtitle: 'দোকানের খরচ হিসাব' },
  ledger: { title: 'All Ledger', subtitle: 'সকল লেনদেনের বিস্তারিত খাতা' },
  agent: { title: 'Agent Ledger', subtitle: 'বিকাশ ও নগদ এজেন্ট খাতা' },
};

function formatShortDate(dateStr: string): string {
  try {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return dateStr;
  }
}

export const TopBar: React.FC<TopBarProps> = ({
  currentUser,
  shopName,
  activeView,
  onViewChange,
  onOpenReceiptModal,
  onOpenCategories,
  onRefresh,
  onSignOut,
  theme,
  onToggleTheme,
  isLoading,
  transactionCount,
  agentCount,
  cashBoxBalance,
  selectedDateFilter,
  onDateFilterChange,
  customDate,
  customStartDate,
  customEndDate,
}) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isMenuOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMenuOpen]);

  const meta = VIEW_META[activeView];
  const showDateFilter =
    activeView === 'overview' || activeView === 'sales' || activeView === 'expenses';

  const dateOverride =
    selectedDateFilter === 'custom'
      ? formatShortDate(customDate)
      : selectedDateFilter === 'range'
      ? `${customStartDate} → ${customEndDate}`
      : undefined;

  const navItems: Array<{
    id: WorkspaceView;
    label: string;
    icon: React.FC<{ className?: string }>;
    meta?: string;
  }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    {
      id: 'cashbox',
      label: 'Cash Box',
      icon: Vault,
      meta: `৳${cashBoxBalance.toLocaleString('en-IN')}`,
    },
    { id: 'sales', label: 'Sales & Billing', icon: ShoppingBag },
    { id: 'expenses', label: 'Expenses', icon: ReceiptText },
    {
      id: 'ledger',
      label: 'All Ledger',
      icon: ScrollText,
      meta: transactionCount > 0 ? String(transactionCount) : undefined,
    },
    {
      id: 'agent',
      label: 'Agent Ledger',
      icon: Wallet,
      meta: agentCount > 0 ? String(agentCount) : undefined,
    },
  ];

  const handleSelectView = (view: WorkspaceView) => {
    onViewChange(view);
    setIsMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-md border-b border-[#E3E6E0] dark:bg-[#0E1614]/95 dark:border-[#1E2B26] no-print transition-colors">
      <div className="h-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
        {/* Left: 3-Dot Navigation Menu + Brand + Breadcrumb */}
        <div className="flex items-center gap-3 min-w-0">
          {/* 3-Dot Menu Trigger & Dropdown */}
          <div ref={menuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setIsMenuOpen((prev) => !prev)}
              aria-label="Open menu"
              aria-expanded={isMenuOpen}
              aria-haspopup="menu"
              title="Menu"
              className={`h-9 w-9 inline-flex items-center justify-center rounded-lg border transition-colors ${
                isMenuOpen
                  ? 'border-[#0F3D34] bg-[#0F3D34] text-white dark:border-[#2DD4BF] dark:bg-[#14B8A6] dark:text-[#06201B]'
                  : 'border-[#E3E6E0] bg-white text-[#14201C] hover:bg-[#F4F5F2] hover:border-[#0F3D34]/40 dark:border-[#1E2B26] dark:bg-[#111A17] dark:text-[#EDF4F0] dark:hover:bg-[#192622]'
              }`}
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {isMenuOpen && (
              <div
                role="menu"
                aria-label="Workspace navigation menu"
                className="absolute left-0 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-[#DCE1D9] bg-white shadow-2xl shadow-[#0F3D34]/15 dark:border-[#1E2B26] dark:bg-[#111A17] dark:shadow-black/50 overflow-hidden z-50"
              >
                {/* Brand Header */}
                <div className="px-4 py-3.5 border-b border-[#ECEFE9] dark:border-[#1B2823] bg-[#F8F9F7] dark:bg-[#0E1614] flex items-center gap-3">
                  <span className="h-8 w-8 rounded-lg bg-[#0F3D34] text-[#F4F5F2] dark:bg-[#14B8A6] dark:text-[#06201B] flex items-center justify-center font-extrabold text-xs shrink-0">
                    {shopName.slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#14201C] dark:text-[#EDF4F0] truncate">
                      {shopName}
                    </p>
                    {currentUser?.email && (
                      <p className="text-[11px] text-[#6A7B73] dark:text-[#7E948A] truncate">
                        {currentUser.email}
                      </p>
                    )}
                  </div>
                </div>

                {/* Primary Views */}
                <div className="p-2">
                  <p className="px-2.5 pt-1 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#7A8A82] dark:text-[#6B8077]">
                    Workspace
                  </p>
                  <div className="space-y-0.5">
                    {navItems.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeView === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="menuitem"
                          onClick={() => handleSelectView(item.id)}
                          className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-left text-[13px] transition-colors ${
                            isActive
                              ? 'bg-[#0F3D34] text-[#F4F5F2] dark:bg-[#14B8A6] dark:text-[#06201B] font-bold'
                              : 'text-[#24342E] hover:bg-[#F3F5F1] dark:text-[#D9E4DE] dark:hover:bg-[#192622] font-medium'
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Icon
                              className={`w-4 h-4 shrink-0 ${
                                isActive
                                  ? 'text-[#6EE7B7] dark:text-[#06201B]'
                                  : 'text-[#6A7B73] dark:text-[#7E948A]'
                              }`}
                            />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {item.meta && (
                            <span
                              className={`text-[11px] font-mono tabular-nums shrink-0 ${
                                isActive
                                  ? 'text-white/85 dark:text-[#06201B]/80'
                                  : 'text-[#6A7B73] dark:text-[#7E948A]'
                              }`}
                            >
                              {item.meta}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Quick Tools */}
                <div className="px-2 pb-2 pt-1.5 border-t border-[#ECEFE9] dark:border-[#1B2823]">
                  <p className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#7A8A82] dark:text-[#6B8077]">
                    Quick Tools
                  </p>
                  <div className="space-y-0.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsMenuOpen(false);
                        onOpenReceiptModal();
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left text-[13px] font-medium text-[#24342E] hover:bg-[#F3F5F1] dark:text-[#D9E4DE] dark:hover:bg-[#192622] transition-colors"
                    >
                      <Receipt className="w-4 h-4 shrink-0 text-[#6A7B73] dark:text-[#7E948A]" />
                      <span>Cash Memo</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsMenuOpen(false);
                        onOpenCategories();
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left text-[13px] font-medium text-[#24342E] hover:bg-[#F3F5F1] dark:text-[#D9E4DE] dark:hover:bg-[#192622] transition-colors"
                    >
                      <FolderTree className="w-4 h-4 shrink-0 text-[#6A7B73] dark:text-[#7E948A]" />
                      <span>Categories</span>
                    </button>
                  </div>
                </div>

                {/* Bottom Controls: Theme, Refresh, Logout */}
                <div className="p-2 border-t border-[#ECEFE9] dark:border-[#1B2823] bg-[#F8F9F7] dark:bg-[#0E1614] flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onToggleTheme}
                    className="flex-1 h-8 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E3E6E0] bg-white hover:bg-[#F2F4F0] text-[#14201C] dark:border-[#1E2B26] dark:bg-[#111A17] dark:hover:bg-[#192622] dark:text-[#EDF4F0] text-xs font-medium transition-colors"
                  >
                    {theme === 'dark' ? (
                      <>
                        <Sun className="w-3.5 h-3.5 text-[#D97706]" />
                        <span>Light</span>
                      </>
                    ) : (
                      <>
                        <Moon className="w-3.5 h-3.5 text-[#0F3D34]" />
                        <span>Dark</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onRefresh();
                      setIsMenuOpen(false);
                    }}
                    disabled={isLoading}
                    className="flex-1 h-8 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E3E6E0] bg-white hover:bg-[#F2F4F0] text-[#14201C] dark:border-[#1E2B26] dark:bg-[#111A17] dark:hover:bg-[#192622] dark:text-[#EDF4F0] text-xs font-medium transition-colors disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>

                  {currentUser && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsMenuOpen(false);
                        if (window.confirm(`Log out from ${currentUser.email}?`)) {
                          onSignOut();
                        }
                      }}
                      title="Log out"
                      aria-label="Log out"
                      className="h-8 w-8 shrink-0 inline-flex items-center justify-center rounded-lg border border-[#E3E6E0] bg-white text-[#6A7B73] hover:text-[#C0392B] hover:border-[#C0392B]/40 hover:bg-[#FEF2F2] dark:border-[#1E2B26] dark:bg-[#111A17] dark:text-[#8CA097] dark:hover:text-[#F87171] dark:hover:border-[#F87171]/40 transition-colors"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Clickable Brand Monogram */}
          <button
            type="button"
            onClick={() => onViewChange('overview')}
            className="hidden sm:flex h-8 w-8 rounded-lg bg-[#0F3D34] text-[#F4F5F2] dark:bg-[#14B8A6] dark:text-[#06201B] items-center justify-center font-extrabold text-xs shrink-0"
            title={shopName}
          >
            {shopName.slice(0, 2).toUpperCase()}
          </button>

          {/* Breadcrumb Title */}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-sm min-w-0">
              <button
                type="button"
                onClick={() => onViewChange('overview')}
                className="hidden sm:inline text-[#6A7B73] hover:text-[#0F3D34] dark:text-[#7E948A] dark:hover:text-[#2DD4BF] font-medium truncate max-w-[160px] transition-colors"
              >
                {shopName}
              </button>
              <ChevronRight className="hidden sm:inline w-3.5 h-3.5 text-[#9AA8A1] dark:text-[#4D6158] shrink-0" />
              <h1 className="font-bold tracking-tight text-[#14201C] dark:text-[#EDF4F0] truncate">
                {meta.title}
              </h1>
            </div>
            <p className="text-[11px] text-[#6A7B73] dark:text-[#7E948A] truncate">
              {meta.subtitle}
            </p>
          </div>
        </div>

        {/* Right: Single Date Filter + Primary CTA */}
        <div className="flex items-center gap-2.5 shrink-0">
          {showDateFilter && (
            <DateFilterDropdown
              value={selectedDateFilter}
              onChange={onDateFilterChange}
              activeLabelOverride={dateOverride}
              align="right"
              size="sm"
            />
          )}

          <button
            type="button"
            onClick={onOpenReceiptModal}
            className="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-lg bg-[#0F3D34] hover:bg-[#155E4E] text-[#F4F5F2] dark:bg-[#14B8A6] dark:hover:bg-[#2DD4BF] dark:text-[#06201B] text-xs font-bold whitespace-nowrap shrink-0 transition-colors"
          >
            <Receipt className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Cash Memo</span>
          </button>
        </div>
      </div>
    </header>
  );
};
