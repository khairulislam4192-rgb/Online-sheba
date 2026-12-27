import React, { useState, useMemo } from 'react';
import {
  Smartphone,
  ArrowDownLeft,
  ArrowUpRight,
  Receipt,
  FileSpreadsheet,
  Search,
  Filter,
  Trash2,
  Check,
  Copy,
  Plus,
  RefreshCw,
  Coins,
  Settings,
  Calendar,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  SlidersHorizontal,
  X,
  CreditCard,
  Zap,
} from 'lucide-react';
import {
  AgentTransaction,
  AgentWallet,
  AgentProvider,
  AgentTransactionType,
  DateFilterType,
} from '../types';
import {
  exportAgentTransactionsToExcel,
} from '../lib/api';
import { AgentReceiptModal } from './AgentReceiptModal';
import { DateFilterDropdown } from './DateFilterDropdown';

interface AgentSectionProps {
  userId: string;
  shopName: string;
  wallets: AgentWallet[];
  transactions: AgentTransaction[];
  isLoading: boolean;
  onAddTransaction: (
    tx: Omit<AgentTransaction, 'id' | 'created_at' | 'user_id'>
  ) => Promise<AgentTransaction>;
  onDeleteTransaction: (id: string) => Promise<void>;
  onUpdateWallet: (wallet: AgentWallet) => Promise<AgentWallet>;
  onRefresh: () => void;
}

export const AgentSection: React.FC<AgentSectionProps> = ({
  shopName,
  wallets,
  transactions,
  isLoading,
  onAddTransaction,
  onDeleteTransaction,
  onUpdateWallet,
  onRefresh,
}) => {
  // Form State
  const [provider, setProvider] = useState<AgentProvider>('bkash');
  const [type, setType] = useState<AgentTransactionType>('cash_in');
  const [amount, setAmount] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [customerName, setCustomerName] = useState<string>('');
  const [trxId, setTrxId] = useState<string>('');
  const [customCommission, setCustomCommission] = useState<string>('');
  const [billType, setBillType] = useState<string>('পল্লি বিদ্যুৎ');
  const [billNumber, setBillNumber] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Filters & Date Search State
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
  const [providerFilter, setProviderFilter] = useState<'all' | AgentProvider>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | AgentTransactionType>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modals
  const [printingTx, setPrintingTx] = useState<AgentTransaction | null>(null);
  const [isWalletModalOpen, setIsWalletModalOpen] = useState<boolean>(false);
  const [editingWallet, setEditingWallet] = useState<AgentWallet | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // Quick Amount Presets
  const quickAmounts = [500, 1000, 2000, 5000, 10000, 20000];

  // Bill Type Presets
  const commonBillTypes = [
    'পল্লি বিদ্যুৎ (পোস্টপেইড)',
    'পল্লি বিদ্যুৎ (প্রিপেইড)',
    'ডেসকো (DESCO)',
    'নেসকো (NESCO)',
    'তিতাস গ্যাস (Titas Gas)',
    'ওয়াসা (WASA Water)',
    'ইন্টারনেট বিল (ISP)',
    'সরকারি ফি (Govt Fee)',
  ];

  // Auto-calculated commission based on standard Bangladesh MFS rates (4.10 Tk per 1000 Tk)
  const calculatedCommission = useMemo(() => {
    const num = Number(amount);
    if (!num || isNaN(num) || num <= 0) return 0;
    if (customCommission !== '') return Number(customCommission) || 0;

    if (type === 'cash_in' || type === 'cash_out') {
      // Standard bKash/Nagad agent commission is ~4.10 Tk per 1,000 Tk (0.41%)
      return Math.round((num * 0.0041) * 100) / 100;
    }
    if (type === 'bill_pay') {
      // Standard bill pay agent commission is 5 to 10 Tk flat or 0.25%
      return Math.max(5, Math.round((num * 0.0025) * 100) / 100);
    }
    return 0;
  }, [amount, type, customCommission]);

  // Generate random authentic TrxID
  const handleAutoGenerateTrx = () => {
    const prefix = provider === 'bkash' ? 'BK' : provider === 'nagad' ? 'NG' : 'RC';
    const randChars = Math.random().toString(36).substring(2, 9).toUpperCase();
    setTrxId(`${prefix}${randChars}`);
  };

  // Wallets mapping
  const bkashWallet = wallets.find((w) => w.provider === 'bkash') || {
    id: 'wallet-bkash',
    provider: 'bkash',
    account_number: '01700-000000',
    name: 'বিকাশ এজেন্ট (bKash Agent)',
    current_balance: 0,
    cash_in_hand: 0,
    updated_at: new Date().toISOString(),
  };

  const nagadWallet = wallets.find((w) => w.provider === 'nagad') || {
    id: 'wallet-nagad',
    provider: 'nagad',
    account_number: '01800-000000',
    name: 'নগদ এজেন্ট (Nagad Agent)',
    current_balance: 0,
    cash_in_hand: 0,
    updated_at: new Date().toISOString(),
  };

  // Helper date parsing
  const getLocalISODate = (isoString: string): string => {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return '';
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  // Date Filtering Logic
  const filteredTransactions = useMemo(() => {
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;

    const sevenDaysAgo = new Date(now);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const sevenDaysAgoStr = `${sevenDaysAgo.getFullYear()}-${String(sevenDaysAgo.getMonth() + 1).padStart(2, '0')}-${String(sevenDaysAgo.getDate()).padStart(2, '0')}`;

    const currentYearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    return transactions.filter((tx) => {
      const txLocalDate = getLocalISODate(tx.created_at);

      // Date Filter
      if (selectedDateFilter === 'today' && txLocalDate !== todayStr) return false;
      if (selectedDateFilter === 'yesterday' && txLocalDate !== yesterdayStr) return false;
      if (selectedDateFilter === 'week' && (txLocalDate < sevenDaysAgoStr || txLocalDate > todayStr)) return false;
      if (selectedDateFilter === 'month' && !txLocalDate.startsWith(currentYearMonth)) return false;
      if (selectedDateFilter === 'custom' && customDate && txLocalDate !== customDate) return false;
      if (selectedDateFilter === 'range') {
        const start = customStartDate || todayStr;
        const end = customEndDate || todayStr;
        if (txLocalDate < start || txLocalDate > end) return false;
      }

      // Provider Filter
      if (providerFilter !== 'all' && tx.provider !== providerFilter) return false;

      // Type Filter
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;

      // Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const phoneMatch = tx.customer_phone?.toLowerCase().includes(q);
        const nameMatch = tx.customer_name?.toLowerCase().includes(q);
        const trxMatch = tx.trx_id?.toLowerCase().includes(q);
        const billMatch = tx.bill_type?.toLowerCase().includes(q) || tx.bill_number?.toLowerCase().includes(q);
        const noteMatch = tx.note?.toLowerCase().includes(q);
        const amountMatch = String(tx.amount).includes(q);
        if (!phoneMatch && !nameMatch && !trxMatch && !billMatch && !noteMatch && !amountMatch) {
          return false;
        }
      }

      return true;
    });
  }, [
    transactions,
    selectedDateFilter,
    customDate,
    customStartDate,
    customEndDate,
    providerFilter,
    typeFilter,
    searchQuery,
  ]);

  // Aggregate stats for filtered records
  const stats = useMemo(() => {
    let totalCashIn = 0;
    let totalCashOut = 0;
    let totalBillPay = 0;
    let totalDsrLoad = 0;
    let totalCommission = 0;
    let bkashCount = 0;
    let nagadCount = 0;

    for (const tx of filteredTransactions) {
      const amt = Number(tx.amount) || 0;
      const comm = Number(tx.commission) || 0;

      totalCommission += comm;
      if (tx.provider === 'bkash') bkashCount++;
      if (tx.provider === 'nagad') nagadCount++;

      if (tx.type === 'cash_in') totalCashIn += amt;
      else if (tx.type === 'cash_out') totalCashOut += amt;
      else if (tx.type === 'bill_pay') totalBillPay += amt;
      else if (tx.type === 'dsr_balance_in') totalDsrLoad += amt;
    }

    return {
      totalCashIn,
      totalCashOut,
      totalBillPay,
      totalDsrLoad,
      totalCommission,
      netDrawerMovement: totalCashIn + totalBillPay - totalCashOut - totalDsrLoad,
      count: filteredTransactions.length,
      bkashCount,
      nagadCount,
    };
  }, [filteredTransactions]);

  // Submit Handler
  const handleSubmit = async (andPrint: boolean = false) => {
    setFormError(null);
    const numAmount = Number(amount);
    if (!numAmount || numAmount <= 0) {
      setFormError('অনুগ্রহ করে সঠিক টাকার পরিমাণ লিখুন।');
      return;
    }

    if (!customerPhone.trim() && type !== 'dsr_balance_in' && type !== 'balance_adjustment') {
      setFormError('অনুগ্রহ করে গ্রাহকের মোবাইল নম্বর লিখুন।');
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await onAddTransaction({
        provider,
        type,
        amount: numAmount,
        commission: calculatedCommission,
        customer_phone: customerPhone.trim() || 'DSR / Self',
        customer_name: customerName.trim() || undefined,
        trx_id: trxId.trim() || undefined,
        bill_type: type === 'bill_pay' ? billType : undefined,
        bill_number: type === 'bill_pay' && billNumber.trim() ? billNumber.trim() : undefined,
        note: note.trim() || undefined,
      });

      // Clear form
      setAmount('');
      setCustomerPhone('');
      setCustomerName('');
      setTrxId('');
      setCustomCommission('');
      setBillNumber('');
      setNote('');
      setFormError(null);

      if (andPrint) {
        setPrintingTx(created);
      }
    } catch (err: any) {
      setFormError('লেনদেন সংরক্ষণ করতে সমস্যা হয়েছে: ' + (err.message || 'Error'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyText = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleExportExcel = () => {
    let dateLabel: string = selectedDateFilter;
    if (selectedDateFilter === 'custom') dateLabel = customDate;
    if (selectedDateFilter === 'range') dateLabel = `${customStartDate}_to_${customEndDate}`;
    exportAgentTransactionsToExcel(filteredTransactions, shopName, dateLabel);
  };

  // Helper date shift
  const handleShiftDate = (direction: 'prev' | 'next') => {
    const cur = new Date(customDate + 'T00:00:00');
    if (isNaN(cur.getTime())) return;
    cur.setDate(cur.getDate() + (direction === 'next' ? 1 : -1));
    const shifted = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}-${String(cur.getDate()).padStart(2, '0')}`;
    setCustomDate(shifted);
  };

  const resetAllFilters = () => {
    setSelectedDateFilter('today');
    setProviderFilter('all');
    setTypeFilter('all');
    setSearchQuery('');
  };

  return (
    <div className="space-y-6">
      {/* 1. Unified Agent Wallet Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 bg-white dark:bg-[#111A17] rounded-xl border border-[#E2E5DE] dark:border-[#1F2D28] divide-y md:divide-y-0 md:divide-x divide-[#E2E5DE] dark:divide-[#1F2D28] overflow-hidden">
        {/* bKash Agent */}
        <div className="p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-lg bg-[#D12053] text-white flex items-center justify-center font-bold text-xs">
                  bK
                </span>
                <div>
                  <h3 className="font-bold text-sm text-[#14201C] dark:text-[#EDF4F0]">
                    bKash Agent
                  </h3>
                  <p className="text-[11px] text-[#6A7B73] dark:text-[#7A9086] font-mono tabular-nums">
                    {bkashWallet.account_number}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingWallet(bkashWallet);
                  setIsWalletModalOpen(true);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E2E5DE] dark:border-[#1F2D28] text-xs font-medium text-[#3C4D46] dark:text-[#A9BCB3] hover:border-[#0F3D34]/40 dark:hover:border-[#2DD4BF]/40 transition-colors"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>এডিট</span>
              </button>
            </div>
            <div className="mt-4">
              <span className="text-xs text-[#6A7B73] dark:text-[#7A9086]">ই-মানি ব্যালেন্স</span>
              <div className="text-2xl font-bold tracking-tight text-[#D12053] dark:text-[#F472B6] font-mono tabular-nums mt-0.5">
                ৳{Number(bkashWallet.current_balance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </div>
            </div>
          </div>
          <div className="pt-3 border-t border-[#ECEFE9] dark:border-[#1B2823] flex items-center justify-between text-xs text-[#5A6A63] dark:text-[#8CA097]">
            <span className="font-mono tabular-nums">
              ক্যাশ: ৳{Number(bkashWallet.cash_in_hand || 0).toLocaleString('en-IN')}
            </span>
            <span className="tabular-nums">{stats.bkashCount} লেনদেন</span>
          </div>
        </div>

        {/* Nagad Agent */}
        <div className="p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-lg bg-[#E05212] text-white flex items-center justify-center font-bold text-xs">
                  NG
                </span>
                <div>
                  <h3 className="font-bold text-sm text-[#14201C] dark:text-[#EDF4F0]">
                    Nagad Agent
                  </h3>
                  <p className="text-[11px] text-[#6A7B73] dark:text-[#7A9086] font-mono tabular-nums">
                    {nagadWallet.account_number}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingWallet(nagadWallet);
                  setIsWalletModalOpen(true);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E2E5DE] dark:border-[#1F2D28] text-xs font-medium text-[#3C4D46] dark:text-[#A9BCB3] hover:border-[#0F3D34]/40 dark:hover:border-[#2DD4BF]/40 transition-colors"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>এডিট</span>
              </button>
            </div>
            <div className="mt-4">
              <span className="text-xs text-[#6A7B73] dark:text-[#7A9086]">ই-মানি ব্যালেন্স</span>
              <div className="text-2xl font-bold tracking-tight text-[#E05212] dark:text-[#FB923C] font-mono tabular-nums mt-0.5">
                ৳{Number(nagadWallet.current_balance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </div>
            </div>
          </div>
          <div className="pt-3 border-t border-[#ECEFE9] dark:border-[#1B2823] flex items-center justify-between text-xs text-[#5A6A63] dark:text-[#8CA097]">
            <span className="font-mono tabular-nums">
              ক্যাশ: ৳{Number(nagadWallet.cash_in_hand || 0).toLocaleString('en-IN')}
            </span>
            <span className="tabular-nums">{stats.nagadCount} লেনদেন</span>
          </div>
        </div>

        {/* Commission Summary */}
        <div className="p-5 sm:p-6 bg-[#0F3D34] text-[#F4F5F2] dark:bg-[#13322B] flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white/80 flex items-center gap-1.5">
                <Coins className="w-4 h-4 text-[#6EE7B7]" />
                <span>অর্জিত কমিশন</span>
              </span>
              <span className="text-xs text-white/70 tabular-nums">{stats.count} লেনদেন</span>
            </div>
            <div className="text-2xl font-bold text-white mt-3 font-mono tabular-nums">
              ৳{stats.totalCommission.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
          </div>

          <div className="pt-3 border-t border-white/15 grid grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-white/65 block">ক্যাশ ইন</span>
              <span className="font-bold text-white font-mono tabular-nums">
                ৳{stats.totalCashIn.toLocaleString('en-IN')}
              </span>
            </div>
            <div>
              <span className="text-white/65 block">ক্যাশ আউট</span>
              <span className="font-bold text-white font-mono tabular-nums">
                ৳{stats.totalCashOut.toLocaleString('en-IN')}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Operational Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Entry Form */}
        <div className="lg:col-span-5 bg-white dark:bg-[#111A17] rounded-xl border border-[#E2E5DE] dark:border-[#1F2D28] p-5 sm:p-6 space-y-5">
          <div className="pb-4 border-b border-[#ECEFE9] dark:border-[#1B2823]">
            <h2 className="text-sm font-bold text-[#14201C] dark:text-[#EDF4F0]">
              দ্রুত এজেন্ট লেনদেন এন্ট্রি
            </h2>
            <p className="text-xs text-[#5A6A63] dark:text-[#8CA097] mt-0.5">
              বিকাশ ও নগদ ক্যাশ-ইন / ক্যাশ-আউট হিসাব
            </p>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#3C4D46] dark:text-[#A9BCB3] block mb-2">
              অপারেটর বাছুন
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setProvider('bkash')}
                className={`py-2 px-3 rounded-lg border text-xs font-semibold transition-colors ${
                  provider === 'bkash'
                    ? 'bg-[#D12053] text-white border-[#D12053]'
                    : 'bg-[#F4F5F2] text-[#D12053] border-[#E2E5DE] dark:bg-[#0E1614] dark:text-[#F472B6] dark:border-[#1F2D28]'
                }`}
              >
                bKash
              </button>
              <button
                type="button"
                onClick={() => setProvider('nagad')}
                className={`py-2 px-3 rounded-lg border text-xs font-semibold transition-colors ${
                  provider === 'nagad'
                    ? 'bg-[#E05212] text-white border-[#E05212]'
                    : 'bg-[#F4F5F2] text-[#E05212] border-[#E2E5DE] dark:bg-[#0E1614] dark:text-[#FB923C] dark:border-[#1F2D28]'
                }`}
              >
                Nagad
              </button>
              <button
                type="button"
                onClick={() => setProvider('rocket')}
                className={`py-2 px-3 rounded-lg border text-xs font-semibold transition-colors ${
                  provider === 'rocket'
                    ? 'bg-[#6D28D9] text-white border-[#6D28D9]'
                    : 'bg-[#F4F5F2] text-[#6D28D9] border-[#E2E5DE] dark:bg-[#0E1614] dark:text-[#A78BFA] dark:border-[#1F2D28]'
                }`}
              >
                Rocket
              </button>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#3C4D46] dark:text-[#A9BCB3] block mb-2">
              লেনদেনের ধরন
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { id: 'cash_in', label: 'ক্যাশ ইন', icon: ArrowDownLeft },
                { id: 'cash_out', label: 'ক্যাশ আউট', icon: ArrowUpRight },
                { id: 'bill_pay', label: 'বিল পে', icon: Zap },
                { id: 'dsr_balance_in', label: 'DSR লোড', icon: RefreshCw },
              ].map((item) => {
                const Icon = item.icon;
                const active = type === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setType(item.id as AgentTransactionType)}
                    className={`py-2 px-2 rounded-lg border text-xs font-semibold flex flex-col items-center gap-1 transition-colors ${
                      active
                        ? 'bg-[#0F3D34] text-[#F4F5F2] border-[#0F3D34] dark:bg-[#14B8A6] dark:text-[#081210] dark:border-[#14B8A6]'
                        : 'bg-[#F4F5F2] text-[#3C4D46] border-[#E2E5DE] hover:border-[#0F3D34]/40 dark:bg-[#0E1614] dark:text-[#A9BCB3] dark:border-[#1F2D28]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-[#6A7B73] dark:text-[#7A9086] mt-1.5">
              {type === 'cash_in' && 'গ্রাহক নগদ দিয়েছে (+ক্যাশ), B-SIM ব্যালেন্স কমেছে।'}
              {type === 'cash_out' && 'গ্রাহক ব্যালেন্স দিয়েছে (+ই-মানি), নগদ প্রদান (-ক্যাশ)।'}
              {type === 'bill_pay' && 'B-SIM থেকে বিল পরিশোধ, গ্রাহক নগদ প্রদান করবে।'}
              {type === 'dsr_balance_in' && 'প্রতিনিধির কাছ থেকে এজেন্ট ব্যালেন্স লোড।'}
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-[#3C4D46] dark:text-[#A9BCB3]">
                টাকার পরিমাণ (৳)
              </label>
              {calculatedCommission > 0 && (
                <span className="text-xs font-semibold font-mono tabular-nums text-[#0E7A5F] dark:text-[#34D399]">
                  কমিশন: ৳{calculatedCommission}
                </span>
              )}
            </div>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6A7B73] font-mono font-semibold text-base">
                ৳
              </span>
              <input
                type="number"
                placeholder="2000"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 bg-[#F4F5F2] dark:bg-[#0B1210] border border-[#E2E5DE] dark:border-[#1F2D28] rounded-lg text-lg font-bold font-mono tabular-nums text-[#14201C] dark:text-[#EDF4F0] focus:outline-none focus:border-[#0F3D34] dark:focus:border-[#2DD4BF]"
              />
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {quickAmounts.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setAmount(String(q))}
                  className="px-2.5 py-1 text-xs font-mono tabular-nums font-medium bg-[#F4F5F2] hover:bg-[#E7EBE3] text-[#24342E] dark:bg-[#0E1614] dark:hover:bg-[#1A2722] dark:text-[#C8D6CE] border border-[#E2E5DE] dark:border-[#1F2D28] rounded-md transition-colors"
                >
                  +{q.toLocaleString('en-IN')}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#3C4D46] dark:text-[#A9BCB3] block mb-1">
                গ্রাহকের মোবাইল নম্বর
              </label>
              <input
                type="tel"
                placeholder="017xxxxxxxx"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="w-full px-3 py-2 bg-[#F4F5F2] dark:bg-[#0B1210] border border-[#E2E5DE] dark:border-[#1F2D28] rounded-lg text-xs font-mono font-semibold text-[#14201C] dark:text-[#EDF4F0] focus:outline-none focus:border-[#0F3D34] dark:focus:border-[#2DD4BF]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-[#3C4D46] dark:text-[#A9BCB3]">TrxID</label>
                <button
                  type="button"
                  onClick={handleAutoGenerateTrx}
                  className="text-[11px] font-semibold text-[#0F3D34] dark:text-[#2DD4BF] hover:underline"
                >
                  অটো তৈরি
                </button>
              </div>
              <input
                type="text"
                placeholder="SMS থেকে TrxID"
                value={trxId}
                onChange={(e) => setTrxId(e.target.value)}
                className="w-full px-3 py-2 bg-[#F4F5F2] dark:bg-[#0B1210] border border-[#E2E5DE] dark:border-[#1F2D28] rounded-lg text-xs font-mono uppercase text-[#14201C] dark:text-[#EDF4F0] focus:outline-none focus:border-[#0F3D34] dark:focus:border-[#2DD4BF]"
              />
            </div>
          </div>

          {type === 'bill_pay' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-[#ECEFE9] dark:border-[#1B2823]">
              <div>
                <label className="text-xs font-semibold text-[#3C4D46] dark:text-[#A9BCB3] block mb-1">বিলের ধরন</label>
                <select
                  value={billType}
                  onChange={(e) => setBillType(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F4F5F2] dark:bg-[#0B1210] border border-[#E2E5DE] dark:border-[#1F2D28] rounded-lg text-xs"
                >
                  {commonBillTypes.map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-[#3C4D46] dark:text-[#A9BCB3] block mb-1">মিটার / হিসাব নম্বর</label>
                <input
                  type="text"
                  placeholder="হিসাব নম্বর"
                  value={billNumber}
                  onChange={(e) => setBillNumber(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F4F5F2] dark:bg-[#0B1210] border border-[#E2E5DE] dark:border-[#1F2D28] rounded-lg text-xs font-mono"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="গ্রাহকের নাম (ঐচ্ছিক)"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="w-full px-3 py-2 bg-[#F4F5F2] dark:bg-[#0B1210] border border-[#E2E5DE] dark:border-[#1F2D28] rounded-lg text-xs text-[#14201C] dark:text-[#EDF4F0] focus:outline-none focus:border-[#0F3D34] dark:focus:border-[#2DD4BF]"
            />
            <input
              type="number"
              placeholder={`কমিশন (স্বাভাবিক ৳${calculatedCommission})`}
              value={customCommission}
              onChange={(e) => setCustomCommission(e.target.value)}
              className="w-full px-3 py-2 bg-[#F4F5F2] dark:bg-[#0B1210] border border-[#E2E5DE] dark:border-[#1F2D28] rounded-lg text-xs font-mono text-[#14201C] dark:text-[#EDF4F0] focus:outline-none focus:border-[#0F3D34] dark:focus:border-[#2DD4BF]"
            />
          </div>

          <input
            type="text"
            placeholder="নোট / মন্তব্য (ঐচ্ছিক)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full px-3 py-2 bg-[#F4F5F2] dark:bg-[#0B1210] border border-[#E2E5DE] dark:border-[#1F2D28] rounded-lg text-xs text-[#14201C] dark:text-[#EDF4F0] focus:outline-none focus:border-[#0F3D34] dark:focus:border-[#2DD4BF]"
          />

          {formError && (
            <div className="p-2.5 rounded-lg bg-[#FEF2F2] dark:bg-[#3A1616] border border-[#FECACA] dark:border-[#7F1D1D] text-[#991B1B] dark:text-[#FCA5A5] text-xs font-medium">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => handleSubmit(false)}
              disabled={isSubmitting || !amount}
              className="w-full py-2.5 px-4 bg-[#0F3D34] hover:bg-[#155E4E] text-[#F4F5F2] dark:bg-[#14B8A6] dark:hover:bg-[#2DD4BF] dark:text-[#081210] disabled:opacity-45 font-bold rounded-lg text-xs transition-colors flex items-center justify-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              <span>{isSubmitting ? 'সংরক্ষণ হচ্ছে...' : 'সংরক্ষণ করুন'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleSubmit(true)}
              disabled={isSubmitting || !amount}
              className="w-full py-2.5 px-4 border border-[#0F3D34] text-[#0F3D34] hover:bg-[#0F3D34]/5 dark:border-[#2DD4BF] dark:text-[#2DD4BF] dark:hover:bg-[#2DD4BF]/10 disabled:opacity-45 font-bold rounded-lg text-xs transition-colors flex items-center justify-center gap-1.5"
            >
              <Receipt className="w-4 h-4" />
              <span>সংরক্ষণ ও স্লিপ</span>
            </button>
          </div>
        </div>

        {/* Right Column: Filters & Ledger */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white dark:bg-[#111A17] rounded-xl border border-[#E2E5DE] dark:border-[#1F2D28] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#ECEFE9] dark:border-[#1B2823]">
              <DateFilterDropdown
                value={selectedDateFilter}
                onChange={setSelectedDateFilter}
                options={[
                  { id: 'today', label: 'আজ (Today)' },
                  { id: 'yesterday', label: 'গতকাল (Yesterday)' },
                  { id: 'week', label: '৭ দিন (7 Days)' },
                  { id: 'month', label: 'এই মাস (This Month)' },
                  { id: 'all', label: 'সব রেকর্ড (All Time)' },
                  { id: 'custom', label: 'তারিখ বাছুন (Pick Date)' },
                  { id: 'range', label: 'পরিসীমা (Date Range)' },
                ]}
                activeLabelOverride={
                  selectedDateFilter === 'custom'
                    ? customDate
                    : selectedDateFilter === 'range'
                    ? `${customStartDate} → ${customEndDate}`
                    : undefined
                }
                align="left"
                size="sm"
              />

              <button
                type="button"
                onClick={handleExportExcel}
                disabled={filteredTransactions.length === 0}
                className="flex items-center gap-1.5 text-xs font-semibold text-[#0E7A5F] dark:text-[#34D399] bg-[#F4F5F2] hover:bg-[#E7EBE3] dark:bg-[#0E1614] dark:hover:bg-[#1A2722] border border-[#E2E5DE] dark:border-[#1F2D28] px-3 py-1.5 rounded-lg transition-colors disabled:opacity-45"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>এক্সেল</span>
              </button>
            </div>

            {selectedDateFilter === 'custom' && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleShiftDate('prev')}
                    className="p-1.5 rounded-lg bg-[#F4F5F2] dark:bg-[#0B1210] border border-[#E2E5DE] dark:border-[#1F2D28]"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="date"
                    value={customDate}
                    onChange={(e) => setCustomDate(e.target.value)}
                    className="px-2.5 py-1 bg-[#F4F5F2] dark:bg-[#0B1210] border border-[#E2E5DE] dark:border-[#1F2D28] rounded-lg text-xs font-mono font-semibold"
                  />
                  <button
                    type="button"
                    onClick={() => handleShiftDate('next')}
                    className="p-1.5 rounded-lg bg-[#F4F5F2] dark:bg-[#0B1210] border border-[#E2E5DE] dark:border-[#1F2D28]"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const now = new Date();
                    setCustomDate(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`);
                  }}
                  className="text-xs font-semibold text-[#0F3D34] dark:text-[#2DD4BF] hover:underline"
                >
                  আজকের তারিখ
                </button>
              </div>
            )}

            {selectedDateFilter === 'range' && (
              <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                <input
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className="px-2.5 py-1 bg-[#F4F5F2] dark:bg-[#0B1210] border border-[#E2E5DE] dark:border-[#1F2D28] rounded-lg text-xs font-mono"
                />
                <span className="text-[#6A7B73]">to</span>
                <input
                  type="date"
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                  className="px-2.5 py-1 bg-[#F4F5F2] dark:bg-[#0B1210] border border-[#E2E5DE] dark:border-[#1F2D28] rounded-lg text-xs font-mono"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <select
                value={providerFilter}
                onChange={(e) => setProviderFilter(e.target.value as any)}
                className="sm:col-span-3 px-2.5 py-2 bg-[#F4F5F2] dark:bg-[#0B1210] border border-[#E2E5DE] dark:border-[#1F2D28] rounded-lg text-xs font-medium"
              >
                <option value="all">সব অপারেটর</option>
                <option value="bkash">bKash</option>
                <option value="nagad">Nagad</option>
                <option value="rocket">Rocket</option>
              </select>

              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as any)}
                className="sm:col-span-3 px-2.5 py-2 bg-[#F4F5F2] dark:bg-[#0B1210] border border-[#E2E5DE] dark:border-[#1F2D28] rounded-lg text-xs font-medium"
              >
                <option value="all">সব সার্ভিস</option>
                <option value="cash_in">ক্যাশ ইন</option>
                <option value="cash_out">ক্যাশ আউট</option>
                <option value="bill_pay">বিল পে</option>
                <option value="dsr_balance_in">DSR লোড</option>
              </select>

              <div className="sm:col-span-6 relative">
                <Search className="w-3.5 h-3.5 text-[#7A8A82] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="নম্বর, TrxID বা নাম খুঁজুন..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-7 py-2 bg-[#F4F5F2] dark:bg-[#0B1210] border border-[#E2E5DE] dark:border-[#1F2D28] rounded-lg text-xs focus:outline-none focus:border-[#0F3D34] dark:focus:border-[#2DD4BF]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7A8A82]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#ECEFE9] dark:border-[#1B2823] text-xs text-[#5A6A63] dark:text-[#8CA097]">
              <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums">
                <span className="font-semibold text-[#14201C] dark:text-[#EDF4F0]">
                  {filteredTransactions.length} টি
                </span>
                <span>·</span>
                <span className="text-[#0E7A5F] dark:text-[#34D399]">ইন ৳{stats.totalCashIn.toLocaleString('en-IN')}</span>
                <span>·</span>
                <span className="text-[#E05212] dark:text-[#FB923C]">আউট ৳{stats.totalCashOut.toLocaleString('en-IN')}</span>
                <span>·</span>
                <span>কমিশন ৳{stats.totalCommission.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
              </div>

              {(selectedDateFilter !== 'today' || providerFilter !== 'all' || typeFilter !== 'all' || searchQuery) && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="flex items-center gap-1 text-[#0F3D34] dark:text-[#2DD4BF] font-semibold hover:underline"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>রিসেট</span>
                </button>
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-[#111A17] rounded-xl border border-[#E2E5DE] dark:border-[#1F2D28] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#ECEFE9] dark:border-[#1B2823] flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#14201C] dark:text-[#EDF4F0]">
                এজেন্ট লেনদেন খাতা
              </h3>
              <span className="text-xs text-[#6A7B73] dark:text-[#7A9086]">সর্বশেষ উপরে</span>
            </div>

            {filteredTransactions.length === 0 ? (
              <div className="p-14 text-center space-y-1.5">
                <Smartphone className="w-8 h-8 mx-auto text-[#B5C0B8] dark:text-[#3A4F46] stroke-1 mb-2" />
                <p className="text-sm font-semibold text-[#24342E] dark:text-[#D9E4DE]">
                  কোনো এজেন্ট লেনদেন পাওয়া যায়নি
                </p>
                <p className="text-xs text-[#6A7B73] dark:text-[#7A9086]">
                  বাঁদিকের ফরম থেকে নতুন এন্ট্রি যুক্ত করুন
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#ECEFE9] dark:divide-[#1B2823] max-h-[620px] overflow-y-auto">
                {filteredTransactions.map((tx) => {
                  const dateObj = new Date(tx.created_at);
                  const timeFormatted = dateObj.toLocaleTimeString('en-US', {
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: true,
                  });
                  const dateFormatted = dateObj.toLocaleDateString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                  });

                  const typeLabel =
                    tx.type === 'cash_in'
                      ? 'ক্যাশ ইন'
                      : tx.type === 'cash_out'
                      ? 'ক্যাশ আউট'
                      : tx.type === 'bill_pay'
                      ? 'বিল পে'
                      : 'DSR লোড';

                  return (
                    <div
                      key={tx.id}
                      className="px-5 py-3.5 hover:bg-[#F8F9F7] dark:hover:bg-[#15201C] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 font-bold text-xs text-white ${
                            tx.provider === 'bkash'
                              ? 'bg-[#D12053]'
                              : tx.provider === 'nagad'
                              ? 'bg-[#E05212]'
                              : 'bg-[#6D28D9]'
                          }`}
                        >
                          {tx.provider === 'bkash' ? 'bK' : tx.provider === 'nagad' ? 'NG' : 'RC'}
                        </div>

                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-semibold text-[#14201C] dark:text-[#EDF4F0]">
                              {typeLabel}
                            </span>
                            <span aria-hidden="true" className="text-[#B8C1B8] dark:text-[#3A4F46]">·</span>
                            <button
                              type="button"
                              onClick={() => handleCopyText(tx.customer_phone, `phone-${tx.id}`)}
                              className="font-semibold text-xs font-mono tabular-nums text-[#14201C] dark:text-[#EDF4F0] hover:text-[#0F3D34] dark:hover:text-[#2DD4BF] inline-flex items-center gap-1"
                            >
                              <span>{tx.customer_phone}</span>
                              {copiedId === `phone-${tx.id}` ? (
                                <Check className="w-3 h-3 text-[#0E7A5F]" />
                              ) : (
                                <Copy className="w-3 h-3 text-[#9BA8A1]" />
                              )}
                            </button>
                            {tx.customer_name && (
                              <span className="text-xs text-[#6A7B73] dark:text-[#7A9086]">
                                ({tx.customer_name})
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2 mt-0.5 text-[11px] text-[#6A7B73] dark:text-[#7A9086] font-mono flex-wrap">
                            <span className="tabular-nums">{dateFormatted}, {timeFormatted}</span>
                            {tx.trx_id && (
                              <>
                                <span>·</span>
                                <button
                                  type="button"
                                  onClick={() => handleCopyText(tx.trx_id!, `trx-${tx.id}`)}
                                  className="text-[#0F3D34] dark:text-[#2DD4BF] font-medium hover:underline inline-flex items-center gap-0.5"
                                >
                                  <span>{tx.trx_id}</span>
                                  {copiedId === `trx-${tx.id}` ? (
                                    <Check className="w-2.5 h-2.5" />
                                  ) : (
                                    <Copy className="w-2.5 h-2.5" />
                                  )}
                                </button>
                              </>
                            )}
                            {tx.bill_type && (
                              <>
                                <span>·</span>
                                <span>{tx.bill_type}</span>
                              </>
                            )}
                            {tx.note && (
                              <>
                                <span>·</span>
                                <span className="italic font-sans">{tx.note}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end w-full sm:w-auto gap-4">
                        <div className="text-left sm:text-right">
                          <div className="text-sm font-bold text-[#14201C] dark:text-[#EDF4F0] font-mono tabular-nums">
                            ৳{Number(tx.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </div>
                          <div className="text-[11px] text-[#0E7A5F] dark:text-[#34D399] font-medium font-mono tabular-nums">
                            +৳{Number(tx.commission || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })} কমিশন
                          </div>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setPrintingTx(tx)}
                            className="p-1.5 text-[#5A6A63] hover:text-[#0F3D34] hover:bg-[#E7EBE3] dark:text-[#8CA097] dark:hover:text-[#2DD4BF] dark:hover:bg-[#1F2D28] rounded-lg transition-colors"
                            title="স্লিপ প্রিন্ট"
                          >
                            <Receipt className="w-4 h-4" />
                          </button>

                          {deleteConfirmId === tx.id ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={async () => {
                                  await onDeleteTransaction(tx.id);
                                  setDeleteConfirmId(null);
                                }}
                                className="px-2 py-1 rounded-md bg-[#C0392B] text-white text-[11px] font-semibold"
                              >
                                নিশ্চিত
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteConfirmId(null)}
                                className="p-1 text-[#6A7B73]"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setDeleteConfirmId(tx.id)}
                              className="p-1.5 text-[#7A8A82] hover:text-[#C0392B] hover:bg-[#FEF2F2] dark:hover:text-[#F87171] dark:hover:bg-[#3A1616] rounded-lg transition-colors"
                              title="মুছুন"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {printingTx && (
        <AgentReceiptModal
          transaction={printingTx}
          shopName={shopName}
          agentNumber={
            printingTx.provider === 'bkash'
              ? bkashWallet.account_number
              : nagadWallet.account_number
          }
          onClose={() => setPrintingTx(null)}
        />
      )}

      {isWalletModalOpen && editingWallet && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1210]/70 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#111A17] rounded-xl border border-[#E2E5DE] dark:border-[#1F2D28] max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#ECEFE9] dark:border-[#1B2823] pb-3">
              <h3 className="text-sm font-bold text-[#14201C] dark:text-[#EDF4F0]">
                {editingWallet.provider === 'bkash' ? 'বিকাশ' : 'নগদ'} এজেন্ট ওয়ালেট সেটিংস
              </h3>
              <button
                type="button"
                onClick={() => setIsWalletModalOpen(false)}
                className="p-1 text-[#6A7B73] hover:text-[#14201C] dark:hover:text-[#EDF4F0] rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-[#3C4D46] dark:text-[#A9BCB3] block mb-1">
                  এজেন্ট সিম নম্বর
                </label>
                <input
                  type="text"
                  value={editingWallet.account_number}
                  onChange={(e) =>
                    setEditingWallet({ ...editingWallet, account_number: e.target.value })
                  }
                  className="w-full px-3 py-2 bg-[#F4F5F2] dark:bg-[#0B1210] border border-[#E2E5DE] dark:border-[#1F2D28] rounded-lg font-mono text-xs"
                />
              </div>

              <div>
                <label className="font-semibold text-[#3C4D46] dark:text-[#A9BCB3] block mb-1">
                  বর্তমান ডিজিটাল ব্যালেন্স (ই-মানি ৳)
                </label>
                <input
                  type="number"
                  value={editingWallet.current_balance}
                  onChange={(e) =>
                    setEditingWallet({
                      ...editingWallet,
                      current_balance: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full px-3 py-2 bg-[#F4F5F2] dark:bg-[#0B1210] border border-[#E2E5DE] dark:border-[#1F2D28] rounded-lg font-mono font-bold text-sm"
                />
              </div>

              <div>
                <label className="font-semibold text-[#3C4D46] dark:text-[#A9BCB3] block mb-1">
                  ক্যাশ ইন হ্যান্ড (৳)
                </label>
                <input
                  type="number"
                  value={editingWallet.cash_in_hand || 0}
                  onChange={(e) =>
                    setEditingWallet({
                      ...editingWallet,
                      cash_in_hand: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full px-3 py-2 bg-[#F4F5F2] dark:bg-[#0B1210] border border-[#E2E5DE] dark:border-[#1F2D28] rounded-lg font-mono text-xs"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#ECEFE9] dark:border-[#1B2823]">
              <button
                type="button"
                onClick={() => setIsWalletModalOpen(false)}
                className="px-3.5 py-2 rounded-lg border border-[#E2E5DE] dark:border-[#1F2D28] text-xs font-semibold text-[#3C4D46] dark:text-[#A9BCB3]"
              >
                বাতিল
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onUpdateWallet(editingWallet);
                  setIsWalletModalOpen(false);
                }}
                className="px-4 py-2 rounded-lg bg-[#0F3D34] text-[#F4F5F2] dark:bg-[#14B8A6] dark:text-[#081210] font-bold text-xs"
              >
                সংরক্ষণ করুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
