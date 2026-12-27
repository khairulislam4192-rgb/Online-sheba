/**
 * Online Sheba - Daily Sales, Expense, Accounts Management & MFS Agent Ledger
 * Forest Pine & Obsidian Dual-Theme Edition
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Header } from './components/Header';
import { FinancialDashboard } from './components/FinancialDashboard';
import { QuickBilling } from './components/QuickBilling';
import { ExpenseTracker } from './components/ExpenseTracker';
import { TransactionHistory } from './components/TransactionHistory';
import { AgentSection } from './components/AgentSection';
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
  signOut,
} from './lib/api';
import {
  Category,
  Transaction,
  UserProfile,
  DateFilterType,
  AgentWallet,
  AgentTransaction,
  AppTab,
} from './types';

export default function App() {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<AppTab>('shop');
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

      const [cats, txs, wallets, agentTxs] = await Promise.all([
        fetchCategories(userId),
        fetchTransactions(userId),
        fetchAgentWallets(userId),
        fetchAgentTransactions(userId),
      ]);
      setCategories(cats || []);
      setTransactions(txs || []);
      setAgentWallets(wallets || []);
      setAgentTransactions(agentTxs || []);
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

  const currentShopName = currentUser?.shop_name || 'Online Sheba';
  const todayFormatted = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  if (isAuthChecking) {
    return (
      <div className="min-h-screen bg-[#F4F5F2] dark:bg-[#0B1210] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#0F3D34] text-[#F4F5F2] dark:bg-[#14B8A6] dark:text-[#081210] flex items-center justify-center font-bold text-sm">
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
    <div className="min-h-screen bg-[#F4F5F2] text-[#14201C] dark:bg-[#0B1210] dark:text-[#E8EFEA] flex flex-col selection:bg-[#0F3D34]/15 dark:selection:bg-[#2DD4BF]/25 transition-colors">
      {/* Unified Single-Row Top Bar */}
      <Header
        currentUser={currentUser}
        isLoading={isLoading}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        agentCount={agentTransactions.length}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onRefresh={() => currentUser && loadUserData(currentUser.id)}
        onOpenCategories={() => setIsCategoryModalOpen(true)}
        onOpenReceiptModal={() => setIsReceiptModalOpen(true)}
        onSignOut={handleSignOut}
      />

      {/* Main Content Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
        {/* Quiet Editorial Section Intro */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-[#E2E5DE] dark:border-[#1F2D28] pb-4">
          <div>
            <p className="text-xs font-medium text-[#5A6A63] dark:text-[#8CA097]">
              {todayFormatted}
            </p>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#14201C] dark:text-[#EDF4F0] mt-0.5">
              {activeTab === 'shop'
                ? 'দোকান বিক্রয় ও সাধারণ হিসাব'
                : 'বিকাশ ও নগদ এজেন্ট খাতা'}
            </h1>
          </div>
          <p className="text-xs text-[#5A6A63] dark:text-[#8CA097]">
            {activeTab === 'shop'
              ? 'Daily sales, expenses & cash flow'
              : 'MFS float balance, cash-in/out & commission'}
          </p>
        </div>

        {/* Section 1: Shop POS & General Accounts */}
        {activeTab === 'shop' && (
          <div className="space-y-8">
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
            />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 space-y-6">
                <QuickBilling
                  categories={categories}
                  onAddSale={handleAddSale}
                  isLoading={isLoading}
                />

                <ExpenseTracker
                  onAddExpense={handleAddExpense}
                  isLoading={isLoading}
                />
              </div>

              <div className="lg:col-span-7">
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
              </div>
            </div>
          </div>
        )}

        {/* Section 2: MFS Agent Point Ledger */}
        {activeTab === 'agent' && (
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

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-[#E2E5DE] bg-white dark:border-[#1F2D28] dark:bg-[#0E1614] py-4 text-xs text-[#5A6A63] dark:text-[#7E948A] no-print mt-auto transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p>
            © {new Date().getFullYear()} <span className="font-semibold text-[#14201C] dark:text-[#EDF4F0]">{currentShopName}</span>
          </p>
          <div className="flex items-center gap-2">
            <span>Cash</span>
            <span aria-hidden="true">·</span>
            <span>bKash</span>
            <span aria-hidden="true">·</span>
            <span>Nagad</span>
            <span aria-hidden="true">·</span>
            <span>Daily Ledger</span>
          </div>
        </div>
      </footer>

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
