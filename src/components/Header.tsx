import React from 'react';
import { FolderTree, Receipt, RefreshCw, LogOut, Sun, Moon } from 'lucide-react';
import { UserProfile, AppTab } from '../types';

interface HeaderProps {
  currentUser: UserProfile | null;
  isLoading: boolean;
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  agentCount?: number;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onRefresh: () => void;
  onOpenCategories: () => void;
  onOpenReceiptModal: () => void;
  onSignOut: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentUser,
  isLoading,
  activeTab,
  onTabChange,
  agentCount = 0,
  theme,
  onToggleTheme,
  onRefresh,
  onOpenCategories,
  onOpenReceiptModal,
  onSignOut,
}) => {
  const shopTitle = currentUser?.shop_name || 'Online Sheba';

  return (
    <header className="sticky top-0 z-30 border-b border-[#E2E5DE] bg-white/90 backdrop-blur-md dark:border-[#1F2D28] dark:bg-[#0E1614]/90 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-4 sm:gap-8 h-16">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => onTabChange('shop')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D34] rounded-lg"
          >
            <span className="h-8 w-8 rounded-lg bg-[#0F3D34] text-[#F4F5F2] dark:bg-[#14B8A6] dark:text-[#081210] flex items-center justify-center font-bold text-xs tracking-tight shrink-0">
              {shopTitle.slice(0, 2).toUpperCase()}
            </span>
            <span className="text-[17px] font-bold tracking-tight text-[#14201C] dark:text-[#EDF4F0]">
              {shopTitle}
            </span>
          </button>

          {/* Zone 2: Clean Single-Line Navigation Links */}
          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-1 sm:gap-6 h-full overflow-x-auto no-scrollbar"
          >
            <button
              type="button"
              onClick={() => onTabChange('shop')}
              className={`relative h-full inline-flex items-center px-2 sm:px-1 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                activeTab === 'shop'
                  ? 'text-[#0F3D34] dark:text-[#2DD4BF]'
                  : 'text-[#5A6A63] hover:text-[#14201C] dark:text-[#8CA097] dark:hover:text-[#EDF4F0]'
              }`}
            >
              <span>Shop Accounts</span>
              {activeTab === 'shop' && (
                <span className="absolute bottom-0 inset-x-0 h-0.5 bg-[#0F3D34] dark:bg-[#2DD4BF] rounded-full" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onTabChange('agent')}
              className={`relative h-full inline-flex items-center gap-1.5 px-2 sm:px-1 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                activeTab === 'agent'
                  ? 'text-[#0F3D34] dark:text-[#2DD4BF]'
                  : 'text-[#5A6A63] hover:text-[#14201C] dark:text-[#8CA097] dark:hover:text-[#EDF4F0]'
              }`}
            >
              <span>Agent Ledger</span>
              {agentCount > 0 && (
                <span className="text-[11px] font-mono tabular-nums text-[#D12053] dark:text-[#F472B6]">
                  ({agentCount})
                </span>
              )}
              {activeTab === 'agent' && (
                <span className="absolute bottom-0 inset-x-0 h-0.5 bg-[#0F3D34] dark:bg-[#2DD4BF] rounded-full" />
              )}
            </button>
          </nav>

          {/* Zone 3: Focused Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-[#E2E5DE] bg-white text-[#4A5952] hover:text-[#0F3D34] hover:border-[#C7CEC2] dark:border-[#1F2D28] dark:bg-[#111A17] dark:text-[#9BB0A6] dark:hover:text-[#2DD4BF] transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              title="Refresh Data"
              aria-label="Refresh Data"
              className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-[#E2E5DE] bg-white text-[#4A5952] hover:text-[#0F3D34] hover:border-[#C7CEC2] dark:border-[#1F2D28] dark:bg-[#111A17] dark:text-[#9BB0A6] dark:hover:text-[#2DD4BF] transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>

            <button
              type="button"
              onClick={onOpenCategories}
              title="Manage Categories"
              className="h-9 inline-flex items-center gap-1.5 px-3 rounded-lg border border-[#E2E5DE] bg-white text-[#24342E] hover:border-[#0F3D34]/40 hover:bg-[#F7F9F6] dark:border-[#1F2D28] dark:bg-[#111A17] dark:text-[#D9E4DE] dark:hover:border-[#2DD4BF]/40 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              <FolderTree className="w-3.5 h-3.5 text-[#155E4E] dark:text-[#2DD4BF]" />
              <span className="hidden md:inline">Categories</span>
            </button>

            <button
              type="button"
              onClick={onOpenReceiptModal}
              className="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-lg bg-[#0F3D34] hover:bg-[#155E4E] text-[#F4F5F2] dark:bg-[#14B8A6] dark:hover:bg-[#2DD4BF] dark:text-[#081210] text-xs font-bold whitespace-nowrap shrink-0 transition-colors"
            >
              <Receipt className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Cash Memo</span>
            </button>

            {currentUser && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`Log out from ${currentUser.email}?`)) {
                    onSignOut();
                  }
                }}
                title={`Log out (${currentUser.email})`}
                aria-label="Log out"
                className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-[#E2E5DE] bg-white text-[#5A6A63] hover:text-[#C0392B] hover:border-[#C0392B]/40 hover:bg-[#FEF2F2] dark:border-[#1F2D28] dark:bg-[#111A17] dark:text-[#8CA097] dark:hover:text-[#F87171] dark:hover:border-[#F87171]/40 transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
