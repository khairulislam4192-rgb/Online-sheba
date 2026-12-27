/**
 * Online Sheba - Modern Sidebar Ledger Workbench
 * Daily Sales, Expense Tracking, Accounts Ledger & MFS Agent Point
 */

import React, { useState, useEffect, useCallback } from 'react';
import { TopBar } from './components/TopBar';
import { FinancialDashboard } from './components/FinancialDashboard';
import { OverviewActivity } from './components/OverviewActivity';
import { QuickBilling } from './components/QuickBilling';
import { ExpenseTracker } from './components/ExpenseTracker';
import { TransactionHistory } from './components/TransactionHistory';
import { AgentSection } from './components/AgentSection';
import { CashBoxSection } from './components/CashBoxSection';
import { CategoryModal } from './components/CategoryModal';
import { ReceiptModal } from './components/ReceiptModal';
import { ReceiptViewerModal } from './components/ReceiptViewerModal';
import { AuthModal } from './components/AuthModal';
import {
  getCurrentUser,
  fetchCategories,
  fetchTransactions,
  syncAllDataToSupabase,
  addCategory,
  updateCategory,
  deleteCategory,
  addTransaction,
  deleteTransaction,
  fetchAgentWallets,
  fetchAgentTransactions,
  addAgentTransaction,
  deleteAgentTransaction,
  updateAgentWallet,
  fetchCashBoxEntries,
  addCashBoxEntry,
  deleteCashBoxEntry,
  signOut,
} from './lib/api';
import {
  Category,
  Transaction,
  UserProfile,
  DateFilterType,
  AgentWallet,
  AgentTransaction,
  CashBoxEntry,
  WorkspaceView,
} from './types';

export default function App() {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(true);
  const [activeView, setActiveView] = useState<WorkspaceView>('overview');
  const [quickEntryMode, setQuickEntryMode] = useState<'sale' | 'expense'>('sale');

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('online_sheba_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  // Shop Sales & Accounts States
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);

  // Agent States (bKash & Nagad Agent)
  const [agentWallets, setAgentWallets] = useState<AgentWallet[]>([]);
  const [agentTransactions, setAgentTransactions] = useState<AgentTransaction[]>([]);

  // Daily Cash Box State
  const [cashBoxEntries, setCashBoxEntries] = useState<CashBoxEntry[]>([]);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [selectedDateFilter, setSelectedDateFilter] = useState<DateFilterType>('today');
  const [customDate, setCustomDate] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [customStartDate, setCustomStartDate] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
  });
  const [customEndDate, setCustomEndDate] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });

  // Modals
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState<boolean>(false);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState<boolean>(false);
  const [viewingReceiptUrl, setViewingReceiptUrl] = useState<string | null>(null);

  // Apply light/dark theme class to document root
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('online_sheba_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  // Check initial user authentication session
  useEffect(() => {
    getCurrentUser()
      .then((user) => {
        setCurrentUser(user);
      })
      .finally(() => {
        setIsAuthChecking(false);
      });
  }, []);

  // Load current user's isolated data
  const loadUserData = useCallback(async (userId: string) => {
    if (!userId) return;
    setIsLoading(true);
    try {
      await syncAllDataToSupabase(userId).catch(() => {});

      const [cats, txs, wallets, agentTxs, boxEntries] = await Promise.all([
        fetchCategories(userId),
        fetchTransactions(userId),
        fetchAgentWallets(userId),
        fetchAgentTransactions(userId),
        fetchCashBoxEntries(userId),
      ]);
      setCategories(cats || []);
      setTransactions(txs || []);
      setAgentWallets(wallets || []);
      setAgentTransactions(agentTxs || []);
      setCashBoxEntries(boxEntries || []);
    } catch (err) {
      console.error('Error fetching user accounts data:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (currentUser?.id) {
      loadUserData(currentUser.id);
      const timer = setInterval(() => {
        syncAllDataToSupabase(currentUser.id).catch(() => {});
      }, 45000);
      return () => clearInterval(timer);
    }
  }, [currentUser, loadUserData]);

  // Auth Handlers
  const handleAuthSuccess = (user: UserProfile) => {
    setCurrentUser(user);
    loadUserData(user.id);
  };

  const handleSignOut = async () => {
    await signOut();
    setCurrentUser(null);
    setCategories([]);
    setTransactions([]);
    setAgentWallets([]);
    setAgentTransactions([]);
    setCashBoxEntries([]);
  };

  // Category Actions
  const handleAddCategory = async (name: string) => {
    if (!currentUser) return;
    const created = await addCategory(currentUser.id, name);
    setCategories((prev) => [...prev, created]);
  };

  const handleUpdateCategory = async (id: string, newName: string) => {
    if (!currentUser) return;
    const updated = await updateCategory(currentUser.id, id, newName);
    setCategories((prev) => prev.map((c) => (c.id === id ? updated : c)));
  };

  const handleDeleteCategory = async (id: string) => {
    if (!currentUser) return;
    await deleteCategory(currentUser.id, id);
    setCategories((prev) => prev.filter((c) => c.id !== id));
  };

  // Shop Transaction Actions
  const handleAddSale = async (sale: Omit<Transaction, 'id' | 'created_at' | 'user_id'>) => {
    if (!currentUser) return;
    const created = await addTransaction(currentUser.id, sale);
    setTransactions((prev) => [created, ...prev]);
  };

  const handleAddExpense = async (expense: Omit<Transaction, 'id' | 'created_at' | 'user_id'>) => {
    if (!currentUser) return;
    const created = await addTransaction(currentUser.id, expense);
    setTransactions((prev) => [created, ...prev]);
  };

  const handleDeleteTransaction = async (id: string) => {
    if (!currentUser) return;
    await deleteTransaction(currentUser.id, id);
    setTransactions((prev) => prev.filter((t) => t.id !== id));
  };

  const handleSaveReceiptTransaction = async (tx: Omit<Transaction, 'id' | 'created_at' | 'user_id'>) => {
    if (!currentUser) throw new Error('You must be logged in.');
    const created = await addTransaction(currentUser.id, tx);
    setTransactions((prev) => [created, ...prev]);
    return created;
  };

  // Agent Transaction Actions
  const handleAddAgentTransaction = async (
    agentTx: Omit<AgentTransaction, 'id' | 'created_at' | 'user_id'>
  ) => {
    if (!currentUser) throw new Error('You must be logged in.');
    const created = await addAgentTransaction(currentUser.id, agentTx);
    setAgentTransactions((prev) => [created, ...prev]);
    const updatedWallets = await fetchAgentWallets(currentUser.id);
    setAgentWallets(updatedWallets);
    return created;
  };

  const handleDeleteAgentTransaction = async (id: string) => {
    if (!currentUser) return;
    await deleteAgentTransaction(currentUser.id, id);
    setAgentTransactions((prev) => prev.filter((at) => at.id !== id));
    const updatedWallets = await fetchAgentWallets(currentUser.id);
    setAgentWallets(updatedWallets);
  };

  const handleUpdateAgentWallet = async (wallet: AgentWallet) => {
    if (!currentUser) throw new Error('You must be logged in.');
    const updated = await updateAgentWallet(currentUser.id, wallet);
    setAgentWallets((prev) => prev.map((w) => (w.id === updated.id ? updated : w)));
    return updated;
  };

  // Daily Cash Box Actions
  const handleAddCashBoxEntry = async (
    entry: Omit<CashBoxEntry, 'id' | 'created_at' | 'user_id'>
  ) => {
    if (!currentUser) throw new Error('You must be logged in.');
    const created = await addCashBoxEntry(currentUser.id, entry);
    setCashBoxEntries((prev) => [created, ...prev]);
  };

  const handleDeleteCashBoxEntry = async (id: string) => {
    if (!currentUser) return;
    await deleteCashBoxEntry(currentUser.id, id);
    setCashBoxEntries((prev) => prev.filter((e) => e.id !== id));
  };

  const cashBoxBalance = cashBoxEntries.reduce((sum, e) => {
    const amt = Number(e.amount) || 0;
    return e.type === 'withdraw' ? sum - amt : sum + amt;
  }, 0);

  const currentShopName = currentUser?.shop_name || 'Online Sheba';

  if (isAuthChecking) {
    return (
      <div className="min-h-screen bg-[#F5F6F3] dark:bg-[#0A110F] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#0F3D34] text-[#F4F5F2] dark:bg-[#14B8A6] dark:text-[#06201B] flex items-center justify-center font-bold text-sm">
            OS
          </div>
          <span className="text-xs text-[#5A6A63] dark:text-[#8CA097] font-medium">
            Loading accounts...
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F6F3] text-[#14201C] dark:bg-[#0A110F] dark:text-[#E8EFEA] flex flex-col selection:bg-[#0F3D34]/15 dark:selection:bg-[#2DD4BF]/25 transition-colors">
      {/* Full-Width Top Bar with 3-Dot Navigation Menu */}
      <TopBar
        currentUser={currentUser}
        shopName={currentShopName}
        activeView={activeView}
        onViewChange={setActiveView}
        onOpenReceiptModal={() => setIsReceiptModalOpen(true)}
        onOpenCategories={() => setIsCategoryModalOpen(true)}
        onRefresh={() => currentUser && loadUserData(currentUser.id)}
        onSignOut={handleSignOut}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        isLoading={isLoading}
        transactionCount={transactions.length}
        agentCount={agentTransactions.length}
        cashBoxBalance={cashBoxBalance}
        selectedDateFilter={selectedDateFilter}
        onDateFilterChange={setSelectedDateFilter}
        customDate={customDate}
        customStartDate={customStartDate}
        customEndDate={customEndDate}
      />

      {/* Fluid Full-Width Workspace */}
      <div className="flex-1 flex flex-col min-w-0">

        {/* Active Workspace Viewport */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {/* VIEW 1: OVERVIEW (Executive Hero + Activity Feed + Sticky Quick Entry) */}
          {activeView === 'overview' && (
            <div className="space-y-6">
              <FinancialDashboard
                transactions={transactions}
                selectedDateFilter={selectedDateFilter}
                onDateFilterChange={setSelectedDateFilter}
                customDate={customDate}
                onCustomDateChange={setCustomDate}
                customStartDate={customStartDate}
                onCustomStartDateChange={setCustomStartDate}
                customEndDate={customEndDate}
                onCustomEndDateChange={setCustomEndDate}
                hideToolbar
              />

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                {/* Main Recent Activity Feed */}
                <div className="xl:col-span-7 2xl:col-span-8">
                  <OverviewActivity
                    transactions={transactions}
                    selectedDateFilter={selectedDateFilter}
                    customDate={customDate}
                    customStartDate={customStartDate}
                    customEndDate={customEndDate}
                    shopName={currentShopName}
                    maxRows={12}
                    onViewAll={() => setActiveView('ledger')}
                    onDeleteTransaction={handleDeleteTransaction}
                    onViewReceipt={(url) => setViewingReceiptUrl(url)}
                    isLoading={isLoading}
                  />
                </div>

                {/* Sticky Right Quick Entry Workbench */}
                <div className="xl:col-span-5 2xl:col-span-4 xl:sticky xl:top-20 space-y-3">
                  <div className="p-1 bg-[#E8ECE6] dark:bg-[#131E1A] rounded-xl grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      onClick={() => setQuickEntryMode('sale')}
                      className={`py-2 px-3 rounded-lg text-xs font-bold transition-colors ${
                        quickEntryMode === 'sale'
                          ? 'bg-white text-[#0F3D34] shadow-sm dark:bg-[#1F312B] dark:text-[#5EEAD4]'
                          : 'text-[#5A6A63] hover:text-[#14201C] dark:text-[#8CA097] dark:hover:text-[#EDF4F0]'
                      }`}
                    >
                      New Sale (বিক্রি)
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuickEntryMode('expense')}
                      className={`py-2 px-3 rounded-lg text-xs font-bold transition-colors ${
                        quickEntryMode === 'expense'
                          ? 'bg-white text-[#9B1C1C] shadow-sm dark:bg-[#331B1B] dark:text-[#FCA5A5]'
                          : 'text-[#5A6A63] hover:text-[#14201C] dark:text-[#8CA097] dark:hover:text-[#EDF4F0]'
                      }`}
                    >
                      Add Expense (খরচ)
                    </button>
                  </div>

                  {quickEntryMode === 'sale' ? (
                    <QuickBilling
                      categories={categories}
                      onAddSale={handleAddSale}
                      isLoading={isLoading}
                      onManageCategories={() => setIsCategoryModalOpen(true)}
                    />
                  ) : (
                    <ExpenseTracker
                      onAddExpense={handleAddExpense}
                      isLoading={isLoading}
                    />
                  )}
                </div>
              </div>
            </div>
          )}

          {/* VIEW 1B: DAILY CASH BOX */}
          {activeView === 'cashbox' && (
            <CashBoxSection
              entries={cashBoxEntries}
              transactions={transactions}
              shopName={currentShopName}
              isLoading={isLoading}
              onAddEntry={handleAddCashBoxEntry}
              onDeleteEntry={handleDeleteCashBoxEntry}
            />
          )}

          {/* VIEW 2: DEDICATED SALES & BILLING WORKSPACE */}
          {activeView === 'sales' && (
            <div className="space-y-5">
              {selectedDateFilter === 'custom' && (
                <div className="bg-white dark:bg-[#111A17] border border-[#E3E6E0] dark:border-[#1E2B26] rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#14201C] dark:text-[#EDF4F0]">Pick Date:</span>
                    <input
                      type="date"
                      value={customDate}
                      onChange={(e) => setCustomDate(e.target.value)}
                      className="px-2.5 py-1 font-mono font-semibold bg-[#F4F5F2] dark:bg-[#0B1210] border border-[#E3E6E0] dark:border-[#1E2B26] rounded-lg text-[#14201C] dark:text-[#EDF4F0] focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedDateFilter('today')}
                    className="text-[#0F3D34] dark:text-[#2DD4BF] font-semibold hover:underline"
                  >
                    Reset to Today
                  </button>
                </div>
              )}
              {selectedDateFilter === 'range' && (
                <div className="bg-white dark:bg-[#111A17] border border-[#E3E6E0] dark:border-[#1E2B26] rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-[#14201C] dark:text-[#EDF4F0]">Range:</span>
                    <input
                      type="date"
                      value={customStartDate}
                      onChange={(e) => setCustomStartDate(e.target.value)}
                      className="px-2.5 py-1 font-mono font-semibold bg-[#F4F5F2] dark:bg-[#0B1210] border border-[#E3E6E0] dark:border-[#1E2B26] rounded-lg text-[#14201C] dark:text-[#EDF4F0] focus:outline-none"
                    />
                    <span className="text-[#6A7B73] dark:text-[#7E948A]">to</span>
                    <input
                      type="date"
                      value={customEndDate}
                      onChange={(e) => setCustomEndDate(e.target.value)}
                      className="px-2.5 py-1 font-mono font-semibold bg-[#F4F5F2] dark:bg-[#0B1210] border border-[#E3E6E0] dark:border-[#1E2B26] rounded-lg text-[#14201C] dark:text-[#EDF4F0] focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedDateFilter('today')}
                    className="text-[#0F3D34] dark:text-[#2DD4BF] font-semibold hover:underline"
                  >
                    Reset to Today
                  </button>
                </div>
              )}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                <div className="xl:col-span-5">
                  <QuickBilling
                    categories={categories}
                    onAddSale={handleAddSale}
                    isLoading={isLoading}
                    onManageCategories={() => setIsCategoryModalOpen(true)}
                  />
                </div>
                <div className="xl:col-span-7">
                  <OverviewActivity
                    transactions={transactions}
                    selectedDateFilter={selectedDateFilter}
                    customDate={customDate}
                    customStartDate={customStartDate}
                    customEndDate={customEndDate}
                    shopName={currentShopName}
                    title="Sales History"
                    subtitle="Recorded sales for selected period"
                    filterType="sale"
                    maxRows={25}
                    onViewAll={() => setActiveView('ledger')}
                    onDeleteTransaction={handleDeleteTransaction}
                    onViewReceipt={(url) => setViewingReceiptUrl(url)}
                    isLoading={isLoading}
                  />
                </div>
              </div>
            </div>
          )}

          {/* VIEW 3: DEDICATED EXPENSES WORKSPACE */}
          {activeView === 'expenses' && (
            <div className="space-y-5">
              {selectedDateFilter === 'custom' && (
                <div className="bg-white dark:bg-[#111A17] border border-[#E3E6E0] dark:border-[#1E2B26] rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#14201C] dark:text-[#EDF4F0]">Pick Date:</span>
                    <input
                      type="date"
                      value={customDate}
                      onChange={(e) => setCustomDate(e.target.value)}
                      className="px-2.5 py-1 font-mono font-semibold bg-[#F4F5F2] dark:bg-[#0B1210] border border-[#E3E6E0] dark:border-[#1E2B26] rounded-lg text-[#14201C] dark:text-[#EDF4F0] focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedDateFilter('today')}
                    className="text-[#0F3D34] dark:text-[#2DD4BF] font-semibold hover:underline"
                  >
                    Reset to Today
                  </button>
                </div>
              )}
              {selectedDateFilter === 'range' && (
                <div className="bg-white dark:bg-[#111A17] border border-[#E3E6E0] dark:border-[#1E2B26] rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-[#14201C] dark:text-[#EDF4F0]">Range:</span>
                    <input
                      type="date"
                      value={customStartDate}
                      onChange={(e) => setCustomStartDate(e.target.value)}
                      className="px-2.5 py-1 font-mono font-semibold bg-[#F4F5F2] dark:bg-[#0B1210] border border-[#E3E6E0] dark:border-[#1E2B26] rounded-lg text-[#14201C] dark:text-[#EDF4F0] focus:outline-none"
                    />
                    <span className="text-[#6A7B73] dark:text-[#7E948A]">to</span>
                    <input
                      type="date"
                      value={customEndDate}
                      onChange={(e) => setCustomEndDate(e.target.value)}
                      className="px-2.5 py-1 font-mono font-semibold bg-[#F4F5F2] dark:bg-[#0B1210] border border-[#E3E6E0] dark:border-[#1E2B26] rounded-lg text-[#14201C] dark:text-[#EDF4F0] focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedDateFilter('today')}
                    className="text-[#0F3D34] dark:text-[#2DD4BF] font-semibold hover:underline"
                  >
                    Reset to Today
                  </button>
                </div>
              )}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                <div className="xl:col-span-5">
                  <ExpenseTracker
                    onAddExpense={handleAddExpense}
                    isLoading={isLoading}
                  />
                </div>
                <div className="xl:col-span-7">
                  <OverviewActivity
                    transactions={transactions}
                    selectedDateFilter={selectedDateFilter}
                    customDate={customDate}
                    customStartDate={customStartDate}
                    customEndDate={customEndDate}
                    shopName={currentShopName}
                    title="Expense History"
                    subtitle="Recorded shop costs for selected period"
                    filterType="expense"
                    maxRows={25}
                    onViewAll={() => setActiveView('ledger')}
                    onDeleteTransaction={handleDeleteTransaction}
                    onViewReceipt={(url) => setViewingReceiptUrl(url)}
                    isLoading={isLoading}
                  />
                </div>
              </div>
            </div>
          )}

          {/* VIEW 4: FULL-WIDTH ALL LEDGER */}
          {activeView === 'ledger' && (
            <TransactionHistory
              transactions={transactions}
              onDeleteTransaction={handleDeleteTransaction}
              isLoading={isLoading}
              selectedDateFilter={selectedDateFilter}
              onDateFilterChange={setSelectedDateFilter}
              customDate={customDate}
              onCustomDateChange={setCustomDate}
              customStartDate={customStartDate}
              onCustomStartDateChange={setCustomStartDate}
              customEndDate={customEndDate}
              onCustomEndDateChange={setCustomEndDate}
              shopName={currentShopName}
              onViewReceipt={(url) => setViewingReceiptUrl(url)}
            />
          )}

          {/* VIEW 5: FULL-WIDTH MFS AGENT POINT */}
          {activeView === 'agent' && (
            <AgentSection
              userId={currentUser?.id || ''}
              shopName={currentShopName}
              wallets={agentWallets}
              transactions={agentTransactions}
              isLoading={isLoading}
              onAddTransaction={handleAddAgentTransaction}
              onDeleteTransaction={handleDeleteAgentTransaction}
              onUpdateWallet={handleUpdateAgentWallet}
              onRefresh={() => currentUser && loadUserData(currentUser.id)}
            />
          )}
        </main>

        {/* Quiet Footer */}
        <footer className="border-t border-[#E3E6E0] bg-white dark:border-[#1E2B26] dark:bg-[#0E1614] py-3.5 text-xs text-[#5A6A63] dark:text-[#7E948A] no-print mt-auto transition-colors">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2">
            <p>
              © {new Date().getFullYear()}{' '}
              <span className="font-semibold text-[#14201C] dark:text-[#EDF4F0]">
                {currentShopName}
              </span>
            </p>
            <div className="flex items-center gap-2">
              <span>Cash</span>
              <span aria-hidden="true">·</span>
              <span>bKash</span>
              <span aria-hidden="true">·</span>
              <span>Nagad</span>
              <span aria-hidden="true">·</span>
              <span>Accounts &amp; Agent Ledger</span>
            </div>
          </div>
        </footer>
      </div>

      {/* Modals */}
      <AuthModal isOpen={!currentUser} onSuccess={handleAuthSuccess} />

      <CategoryModal
        isOpen={isCategoryModalOpen}
        onClose={() => setIsCategoryModalOpen(false)}
        categories={categories}
        onAddCategory={handleAddCategory}
        onUpdateCategory={handleUpdateCategory}
        onDeleteCategory={handleDeleteCategory}
        isLoading={isLoading}
      />

      <ReceiptModal
        isOpen={isReceiptModalOpen}
        onClose={() => setIsReceiptModalOpen(false)}
        categories={categories}
        shopName={currentShopName}
        onSaveReceiptTransaction={handleSaveReceiptTransaction}
      />

      <ReceiptViewerModal
        receiptUrl={viewingReceiptUrl}
        onClose={() => setViewingReceiptUrl(null)}
      />
    </div>
  );
}
