import React from 'react';
import {
  LayoutDashboard,
  Vault,
  ShoppingBag,
  ReceiptText,
  ScrollText,
  Wallet,
  Receipt,
  FolderTree,
  Sun,
  Moon,
  RefreshCw,
  LogOut,
  X,
} from 'lucide-react';
import { UserProfile, WorkspaceView } from '../types';

interface SidebarProps {
  currentUser: UserProfile | null;
  activeView: WorkspaceView;
  onViewChange: (view: WorkspaceView) => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  isLoading: boolean;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onRefresh: () => void;
  onOpenCategories: () => void;
  onOpenReceiptModal: () => void;
  onSignOut: () => void;
  transactionCount: number;
  agentCount: number;
  cashBoxBalance?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentUser,
  activeView,
  onViewChange,
  isOpenMobile,
  onCloseMobile,
  isLoading,
  theme,
  onToggleTheme,
  onRefresh,
  onOpenCategories,
  onOpenReceiptModal,
  onSignOut,
  transactionCount,
  agentCount,
  cashBoxBalance = 0,
}) => {
  const shopTitle = currentUser?.shop_name || 'Online Sheba';

  const navItems: Array<{
    id: WorkspaceView;
    label: string;
    subtitle: string;
    icon: React.FC<{ className?: string }>;
    meta?: string;
  }> = [
    { id: 'overview', label: 'Overview', subtitle: 'Summary', icon: LayoutDashboard },
    {
      id: 'cashbox',
      label: 'Cash Box',
      subtitle: 'Daily Cash Vault',
      icon: Vault,
      meta: `৳${cashBoxBalance.toLocaleString('en-IN')}`,
    },
    { id: 'sales', label: 'Sales & Billing', subtitle: 'Quick POS', icon: ShoppingBag },
    { id: 'expenses', label: 'Expenses', subtitle: 'Shop Costs', icon: ReceiptText },
    {
      id: 'ledger',
      label: 'All Ledger',
      subtitle: 'History',
      icon: ScrollText,
      meta: transactionCount > 0 ? String(transactionCount) : undefined,
    },
    {
      id: 'agent',
      label: 'Agent Ledger',
      subtitle: 'bKash & Nagad',
      icon: Wallet,
      meta: agentCount > 0 ? String(agentCount) : undefined,
    },
  ];

  const handleSelectView = (view: WorkspaceView) => {
    onViewChange(view);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0B2B25] text-[#E6F0EC] dark:bg-[#0D1412] dark:text-[#E8EFEA] dark:border-r dark:border-[#1E2B26] select-none">
      {/* Brand Header */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-white/10 dark:border-[#1E2B26] shrink-0">
        <button
          type="button"
          onClick={() => handleSelectView('overview')}
          className="flex items-center gap-3 text-left min-w-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2DD4BF] rounded-lg"
        >
          <span className="h-9 w-9 rounded-lg bg-[#14B8A6] text-[#06201B] flex items-center justify-center font-extrabold text-xs tracking-tight shrink-0">
            {shopTitle.slice(0, 2).toUpperCase()}
          </span>
          <span className="text-[15px] font-bold tracking-tight text-white truncate">
            {shopTitle}
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden h-8 w-8 inline-flex items-center justify-center rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
        {/* Primary Views */}
        <div>
          <p className="px-3 mb-2 text-[11px] font-semibold tracking-wider uppercase text-white/45">
            Workspace
          </p>
          <nav aria-label="Main workspace navigation" className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectView(item.id)}
                  className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-left transition-colors ${
                    isActive
                      ? 'bg-[#14B8A6]/18 text-[#5EEAD4] font-semibold'
                      : 'text-white/75 hover:text-white hover:bg-white/7 font-medium'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-[#2DD4BF]' : 'text-white/55'
                      }`}
                    />
                    <span className="truncate text-[13.5px] leading-tight">
                      {item.label}
                    </span>
                  </span>
                  {item.meta && (
                    <span
                      className={`text-[11px] font-mono tabular-nums shrink-0 ${
                        isActive ? 'text-[#5EEAD4]' : 'text-white/50'
                      }`}
                    >
                      {item.meta}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Quick Tools */}
        <div>
          <p className="px-3 mb-2 text-[11px] font-semibold tracking-wider uppercase text-white/45">
            Quick Tools
          </p>
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => {
                onCloseMobile();
                onOpenReceiptModal();
              }}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left text-[13.5px] font-medium text-white/75 hover:text-white hover:bg-white/7 transition-colors"
            >
              <Receipt className="w-4 h-4 shrink-0 text-white/55" />
              <span className="truncate">Cash Memo</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onCloseMobile();
                onOpenCategories();
              }}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left text-[13.5px] font-medium text-white/75 hover:text-white hover:bg-white/7 transition-colors"
            >
              <FolderTree className="w-4 h-4 shrink-0 text-white/55" />
              <span className="truncate">Categories</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Controls & Account */}
      <div className="p-3 border-t border-white/10 dark:border-[#1E2B26] space-y-2.5 shrink-0">
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onToggleTheme}
            className="h-9 inline-flex items-center justify-center gap-1.5 rounded-lg bg-white/7 hover:bg-white/12 text-white/85 hover:text-white text-xs font-medium transition-colors whitespace-nowrap"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-3.5 h-3.5 text-[#FCD34D]" />
                <span>Light</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-[#99F6E4]" />
                <span>Dark</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="h-9 inline-flex items-center justify-center gap-1.5 rounded-lg bg-white/7 hover:bg-white/12 text-white/85 hover:text-white text-xs font-medium transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {currentUser && (
          <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-black/20 dark:bg-white/4">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">
                {shopTitle}
              </div>
              <div className="text-[11px] text-white/50 truncate">
                {currentUser.email}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                if (window.confirm(`Log out from ${currentUser.email}?`)) {
                  onSignOut();
                }
              }}
              title="Log out"
              aria-label="Log out"
              className="h-8 w-8 shrink-0 inline-flex items-center justify-center rounded-md text-white/60 hover:text-[#FCA5A5] hover:bg-[#991B1B]/30 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Left Sidebar */}
      <aside className="hidden lg:block fixed inset-y-0 left-0 z-30 w-64 no-print">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {isOpenMobile && (
        <div className="lg:hidden fixed inset-0 z-50 flex no-print" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[82vw] h-full shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
};
