import React, { useState, useMemo } from 'react';
import {
  Trash2,
  Search,
  ArrowUpRight,
  ArrowDownRight,
  FileSpreadsheet,
  FileText,
  Filter,
  Lock,
  Clock,
  Check,
  X,
  Calendar,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { PaymentMethod, Transaction, DateFilterType } from '../types';
import { exportTransactionsToExcel, TWELVE_HOURS_MS } from '../lib/api';
import { DateFilterDropdown } from './DateFilterDropdown';

interface TransactionHistoryProps {
  transactions: Transaction[];
  onDeleteTransaction: (id: string) => Promise<void>;
  isLoading: boolean;
  selectedDateFilter?: DateFilterType;
  onDateFilterChange?: (filter: DateFilterType) => void;
  customDate?: string;
  onCustomDateChange?: (date: string) => void;
  customStartDate?: string;
  onCustomStartDateChange?: (date: string) => void;
  customEndDate?: string;
  onCustomEndDateChange?: (date: string) => void;
  shopName: string;
  onViewReceipt?: (url: string) => void;
}

function getLocalDateString(dateInput: Date | string | number): string {
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDisplayDate(dateStr: string): string {
  try {
    const [y, m, d] = dateStr.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    return date.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      weekday: 'short',
    });
  } catch {
    return dateStr;
  }
}

export const TransactionHistory: React.FC<TransactionHistoryProps> = ({
  transactions,
  onDeleteTransaction,
  isLoading,
  selectedDateFilter = 'today',
  onDateFilterChange,
  customDate = getLocalDateString(new Date()),
  onCustomDateChange,
  customStartDate = getLocalDateString(new Date(Date.now() - 6 * 86400000)),
  onCustomStartDateChange,
  customEndDate = getLocalDateString(new Date()),
  onCustomEndDateChange,
  shopName,
  onViewReceipt,
}) => {
  // Local state if not controlled from parent
  const [localDateFilter, setLocalDateFilter] = useState<DateFilterType>(selectedDateFilter);
  const [localCustomDate, setLocalCustomDate] = useState<string>(customDate);
  const [localStartDate, setLocalStartDate] = useState<string>(customStartDate);
  const [localEndDate, setLocalEndDate] = useState<string>(customEndDate);

  const activeDateFilter = onDateFilterChange ? selectedDateFilter : localDateFilter;
  const activeCustomDate = onCustomDateChange ? customDate : localCustomDate;
  const activeStartDate = onCustomStartDateChange ? customStartDate : localStartDate;
  const activeEndDate = onCustomEndDateChange ? customEndDate : localEndDate;

  const handleSetDateFilter = (filter: DateFilterType) => {
    if (onDateFilterChange) onDateFilterChange(filter);
    else setLocalDateFilter(filter);
  };

  const handleSetCustomDate = (date: string) => {
    if (onCustomDateChange) onCustomDateChange(date);
    else setLocalCustomDate(date);
  };

  const handleSetStartDate = (date: string) => {
    if (onCustomStartDateChange) onCustomStartDateChange(date);
    else setLocalStartDate(date);
  };

  const handleSetEndDate = (date: string) => {
    if (onCustomEndDateChange) onCustomEndDateChange(date);
    else setLocalEndDate(date);
  };

  const [filterType, setFilterType] = useState<'all' | 'sale' | 'expense'>('all');
  const [filterPayment, setFilterPayment] = useState<'all' | PaymentMethod>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [showDatePanel, setShowDatePanel] = useState<boolean>(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Day step handlers
  const handlePrevDay = () => {
    try {
      const [y, m, d] = activeCustomDate.split('-').map(Number);
      const prev = new Date(y, m - 1, d - 1);
      handleSetCustomDate(getLocalDateString(prev));
    } catch {
      // ignore
    }
  };

  const handleNextDay = () => {
    try {
      const [y, m, d] = activeCustomDate.split('-').map(Number);
      const next = new Date(y, m - 1, d + 1);
      handleSetCustomDate(getLocalDateString(next));
    } catch {
      // ignore
    }
  };

  const handleJumpToday = () => {
    handleSetCustomDate(getLocalDateString(new Date()));
  };

  // Filtered transactions list
  const filteredList = useMemo(() => {
    const todayStr = getLocalDateString(new Date());
    const yesterdayStr = getLocalDateString(new Date(Date.now() - 24 * 60 * 60 * 1000));
    const startOfWeek = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

    return transactions.filter((tx) => {
      const txLocalDate = getLocalDateString(tx.created_at);
      const txTime = new Date(tx.created_at).getTime();

      // 1. Date filter matching
      let matchesDate = true;
      switch (activeDateFilter) {
        case 'today':
          matchesDate = txLocalDate === todayStr;
          break;
        case 'yesterday':
          matchesDate = txLocalDate === yesterdayStr;
          break;
        case 'week':
          matchesDate = txTime >= startOfWeek;
          break;
        case 'month':
          matchesDate = txTime >= startOfMonth;
          break;
        case 'custom':
          matchesDate = activeCustomDate ? txLocalDate === activeCustomDate : true;
          break;
        case 'range':
          if (activeStartDate && activeEndDate) {
            matchesDate = txLocalDate >= activeStartDate && txLocalDate <= activeEndDate;
          } else if (activeStartDate) {
            matchesDate = txLocalDate >= activeStartDate;
          } else if (activeEndDate) {
            matchesDate = txLocalDate <= activeEndDate;
          }
          break;
        case 'all':
        default:
          matchesDate = true;
          break;
      }

      if (!matchesDate) return false;

      // 2. Type filter
      if (filterType !== 'all' && tx.type !== filterType) return false;

      // 3. Payment method filter
      if (filterPayment !== 'all' && tx.payment_method !== filterPayment) return false;

      // 4. Smart search filter (matches category, description, customer name, phone, AND dates)
      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase().trim();
        const catMatch = tx.category.toLowerCase().includes(query);
        const descMatch = (tx.description || '').toLowerCase().includes(query);
        const nameMatch = (tx.customer_name || '').toLowerCase().includes(query);
        const phoneMatch = (tx.customer_phone || '').includes(query);

        // Date search matching: enables typing e.g. "2026-10-15", "15-10", "15/10", "15 Oct", "October"
        let dateMatch = false;
        try {
          const d = new Date(tx.created_at);
          const isoDate = txLocalDate; // YYYY-MM-DD
          const [yr, mn, dy] = isoDate.split('-');
          const dmyHyphen = `${dy}-${mn}-${yr}`; // DD-MM-YYYY
          const dmySlash = `${dy}/${mn}/${yr}`; // DD/MM/YYYY
          const shortDmy = `${dy}/${mn}`;
          const shortDmyHyphen = `${dy}-${mn}`;
          const formattedEn = d.toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          }).toLowerCase(); // e.g. "15 oct 2026"
          const formattedFull = d.toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          }).toLowerCase(); // e.g. "15 october 2026"

          if (
            isoDate.includes(query) ||
            dmyHyphen.includes(query) ||
            dmySlash.includes(query) ||
            shortDmy.includes(query) ||
            shortDmyHyphen.includes(query) ||
            formattedEn.includes(query) ||
            formattedFull.includes(query)
          ) {
            dateMatch = true;
          }
        } catch {
          // ignore
        }

        return catMatch || descMatch || nameMatch || phoneMatch || dateMatch;
      }

      return true;
    });
  }, [
    transactions,
    activeDateFilter,
    activeCustomDate,
    activeStartDate,
    activeEndDate,
    filterType,
    filterPayment,
    searchTerm,
  ]);

  // Metrics specifically for current filtered transactions view
  const summaryMetrics = useMemo(() => {
    let salesTotal = 0;
    let salesCount = 0;
    let expenseTotal = 0;
    let expenseCount = 0;
    let cashSales = 0;
    let bkashSales = 0;
    let nagadSales = 0;

    for (const tx of filteredList) {
      const amt = Number(tx.amount) || 0;
      if (tx.type === 'sale') {
        salesTotal += amt;
        salesCount += 1;
        if (tx.payment_method === 'cash') cashSales += amt;
        else if (tx.payment_method === 'bkash') bkashSales += amt;
        else if (tx.payment_method === 'nagad') nagadSales += amt;
      } else {
        expenseTotal += amt;
        expenseCount += 1;
      }
    }

    return {
      salesTotal,
      salesCount,
      expenseTotal,
      expenseCount,
      cashSales,
      bkashSales,
      nagadSales,
    };
  }, [filteredList]);

  // Execute deletion directly without browser window.confirm
  const executeDelete = async (tx: Transaction) => {
    const ageMs = Date.now() - new Date(tx.created_at).getTime();
    if (ageMs > TWELVE_HOURS_MS) {
      setDeleteError('This transaction is older than 12 hours and is permanently locked.');
      setConfirmDeleteId(null);
      return;
    }

    setDeletingId(tx.id);
    setDeleteError(null);
    try {
      await onDeleteTransaction(tx.id);
      setConfirmDeleteId(null);
    } catch (err: any) {
      setDeleteError(err.message || 'Could not delete entry.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleExportXLSX = () => {
    exportTransactionsToExcel(filteredList, shopName);
  };

  const formatItemDateTime = (isoString: string) => {
    try {
      const date = new Date(isoString);
      const todayStr = getLocalDateString(new Date());
      const itemDateStr = getLocalDateString(isoString);
      const yesterdayStr = getLocalDateString(new Date(Date.now() - 24 * 60 * 60 * 1000));

      const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });

      if (itemDateStr === todayStr) {
        return `Today, ${timeStr}`;
      } else if (itemDateStr === yesterdayStr) {
        return `Yesterday, ${timeStr}`;
      } else {
        const dStr = date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
        return `${dStr}, ${timeStr}`;
      }
    } catch {
      return '';
    }
  };

  const renderPaymentBadge = (method: PaymentMethod) => {
    switch (method) {
      case 'cash':
        return <span className="text-[11px] font-semibold text-[#0E7A5F] dark:text-[#34D399]">Cash</span>;
      case 'bkash':
        return <span className="text-[11px] font-semibold text-[#D12053] dark:text-[#F472B6]">bKash</span>;
      case 'nagad':
        return <span className="text-[11px] font-semibold text-[#E05212] dark:text-[#FB923C]">Nagad</span>;
    }
  };

  const dateFilterButtons = [
    { id: 'today', label: 'Today (আজ)' },
    { id: 'yesterday', label: 'Yesterday (গতকাল)' },
    { id: 'week', label: '7 Days (৭ দিন)' },
    { id: 'month', label: 'This Month (চলতি মাস)' },
    { id: 'all', label: 'All Dates (সব)' },
    { id: 'custom', label: 'Pick Date (তারিখ বাছুন)' },
    { id: 'range', label: 'Date Range (পরিসীমা)' },
  ];

  return (
    <section className="bg-white dark:bg-[#111A17] rounded-xl border border-[#E2E5DE] dark:border-[#1F2D28] overflow-hidden flex flex-col h-full">
      {/* Header Bar */}
      <div className="p-5 border-b border-[#ECEFE9] dark:border-[#1B2823] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-[#14201C] dark:text-[#EDF4F0]">
              Transaction Ledger
            </h3>
            <span aria-hidden="true" className="text-[#9BA8A1] dark:text-[#4D6359]">·</span>
            <span className="text-xs font-medium text-[#5A6A63] dark:text-[#8CA097] tabular-nums">
              {filteredList.length} records
            </span>
          </div>
          <p className="text-xs text-[#5A6A63] dark:text-[#8CA097] mt-0.5">
            {shopName} · Entries lock after 12 hours
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#7A8A82] dark:text-[#5E756B]" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search ledger..."
              className="w-full pl-8 pr-7 py-2 bg-[#F4F5F2] dark:bg-[#0B1210] border border-[#E2E5DE] dark:border-[#1F2D28] rounded-lg text-xs text-[#14201C] dark:text-[#EDF4F0] placeholder:text-[#7A8A82] dark:placeholder:text-[#556B61] focus:outline-none focus:border-[#0F3D34] dark:focus:border-[#2DD4BF]"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#7A8A82] hover:text-[#14201C] dark:hover:text-[#EDF4F0]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleExportXLSX}
            disabled={filteredList.length === 0}
            title="Export Excel (.xlsx)"
            className="h-9 px-3 rounded-lg border border-[#E2E5DE] dark:border-[#1F2D28] bg-[#F4F5F2] hover:bg-[#E7EBE3] dark:bg-[#0E1614] dark:hover:bg-[#1A2722] text-[#0E7A5F] dark:text-[#34D399] text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-45 shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Excel</span>
          </button>
        </div>
      </div>

      {deleteError && (
        <div className="mx-5 mt-3 p-2.5 rounded-lg bg-[#FEF2F2] dark:bg-[#3A1616] border border-[#FECACA] dark:border-[#7F1D1D] text-[#991B1B] dark:text-[#FCA5A5] text-xs font-medium flex items-center justify-between">
          <span>{deleteError}</span>
          <button onClick={() => setDeleteError(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Date Filter & Inline Stats Strip */}
      <div className="border-b border-[#ECEFE9] dark:border-[#1B2823] bg-[#F8F9F7] dark:bg-[#0E1614] px-5 py-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-[#3C4D46] dark:text-[#A9BCB3]">
            <span className="font-semibold">
              {activeDateFilter === 'custom'
                ? formatDisplayDate(activeCustomDate)
                : activeDateFilter === 'today'
                ? "Today's Sales"
                : activeDateFilter === 'yesterday'
                ? "Yesterday's Sales"
                : 'Filtered Sales'}
            </span>
            <span className="font-mono tabular-nums font-bold text-[#14201C] dark:text-[#EDF4F0]">
              ৳{summaryMetrics.salesTotal.toLocaleString('en-IN')}
            </span>
            <span className="hidden sm:inline text-[#6A7B73] dark:text-[#7A9086]">
              · Cash ৳{summaryMetrics.cashSales.toLocaleString('en-IN')} · bKash ৳{summaryMetrics.bkashSales.toLocaleString('en-IN')} · Nagad ৳{summaryMetrics.nagadSales.toLocaleString('en-IN')}
            </span>
          </div>

          <DateFilterDropdown
            value={activeDateFilter}
            onChange={(val) => handleSetDateFilter(val)}
            options={dateFilterButtons.map((b) => ({ id: b.id as DateFilterType, label: b.label }))}
            activeLabelOverride={
              activeDateFilter === 'custom'
                ? formatDisplayDate(activeCustomDate)
                : activeDateFilter === 'range'
                ? `${activeStartDate} → ${activeEndDate}`
                : undefined
            }
            align="right"
            size="sm"
          />
        </div>

        {activeDateFilter === 'custom' && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#ECEFE9] dark:border-[#1B2823]">
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={handlePrevDay}
                className="p-1.5 rounded-lg border border-[#E2E5DE] dark:border-[#1F2D28] bg-white dark:bg-[#111A17] hover:bg-[#F4F5F2] dark:hover:bg-[#1A2722]"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <input
                type="date"
                value={activeCustomDate}
                onChange={(e) => handleSetCustomDate(e.target.value)}
                className="px-2.5 py-1 text-xs font-mono font-semibold bg-white dark:bg-[#111A17] border border-[#E2E5DE] dark:border-[#1F2D28] rounded-lg focus:outline-none"
              />
              <button
                type="button"
                onClick={handleNextDay}
                className="p-1.5 rounded-lg border border-[#E2E5DE] dark:border-[#1F2D28] bg-white dark:bg-[#111A17] hover:bg-[#F4F5F2] dark:hover:bg-[#1A2722]"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleJumpToday}
                className="px-2.5 py-1 bg-[#0F3D34] text-white dark:bg-[#14B8A6] dark:text-[#081210] font-semibold rounded-lg text-xs"
              >
                Today
              </button>
            </div>
            <button
              type="button"
              onClick={() => handleSetDateFilter('all')}
              className="text-xs font-semibold text-[#0F3D34] dark:text-[#2DD4BF] hover:underline flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" /> Show All
            </button>
          </div>
        )}

        {activeDateFilter === 'range' && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#ECEFE9] dark:border-[#1B2823] text-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <CalendarRange className="w-3.5 h-3.5 text-[#0F3D34] dark:text-[#2DD4BF]" />
              <input
                type="date"
                value={activeStartDate}
                onChange={(e) => handleSetStartDate(e.target.value)}
                className="px-2 py-1 text-xs font-mono font-semibold bg-white dark:bg-[#111A17] border border-[#E2E5DE] dark:border-[#1F2D28] rounded-lg"
              />
              <span className="text-[#6A7B73]">to</span>
              <input
                type="date"
                value={activeEndDate}
                onChange={(e) => handleSetEndDate(e.target.value)}
                className="px-2 py-1 text-xs font-mono font-semibold bg-white dark:bg-[#111A17] border border-[#E2E5DE] dark:border-[#1F2D28] rounded-lg"
              />
            </div>
            <button
              type="button"
              onClick={() => handleSetDateFilter('all')}
              className="text-xs font-semibold text-[#0F3D34] dark:text-[#2DD4BF] hover:underline flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" /> Show All
            </button>
          </div>
        )}
      </div>

      {/* Interactive Filter Tabs */}
      <div className="border-b border-[#ECEFE9] dark:border-[#1B2823] px-5 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          {(
            [
              { id: 'all', label: `All (${filteredList.length})` },
              { id: 'sale', label: `Sales (${filteredList.filter((t) => t.type === 'sale').length})` },
              { id: 'expense', label: `Expenses (${filteredList.filter((t) => t.type === 'expense').length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setFilterType(t.id)}
              className={`py-1 px-2.5 text-xs font-semibold rounded-md transition-colors tabular-nums ${
                filterType === t.id
                  ? 'bg-[#0F3D34] text-[#F4F5F2] dark:bg-[#14B8A6] dark:text-[#081210]'
                  : 'text-[#5A6A63] hover:text-[#14201C] hover:bg-[#F4F5F2] dark:text-[#8CA097] dark:hover:text-[#EDF4F0] dark:hover:bg-[#1A2722]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 text-xs">
          <Filter className="w-3 h-3 text-[#7A8A82] mr-0.5" />
          {(['all', 'cash', 'bkash', 'nagad'] as const).map((m) => (
            <button
              key={m}
              onClick={() => setFilterPayment(m)}
              className={`px-2 py-1 rounded-md font-medium capitalize transition-colors ${
                filterPayment === m
                  ? 'bg-[#E7EBE3] text-[#14201C] dark:bg-[#1F2D28] dark:text-[#EDF4F0] font-semibold'
                  : 'text-[#5A6A63] hover:bg-[#F4F5F2] dark:text-[#8CA097] dark:hover:bg-[#1A2722]'
              }`}
            >
              {m === 'bkash' ? 'bKash' : m}
            </button>
          ))}
        </div>
      </div>

      {/* Ledger Rows */}
      <div className="divide-y divide-[#ECEFE9] dark:divide-[#1B2823] overflow-y-auto max-h-[600px] flex-1">
        {filteredList.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-2">
            <p className="text-sm font-semibold text-[#24342E] dark:text-[#D9E4DE]">
              No matching records found
            </p>
            <p className="text-xs text-[#6A7B73] dark:text-[#7A9086]">
              কোনো রেকর্ড পাওয়া যায়নি। অন্য তারিখ বাছুন অথবা সব রেকর্ড দেখুন।
            </p>
            <button
              type="button"
              onClick={() => {
                handleSetDateFilter('all');
                setSearchTerm('');
                setFilterType('all');
                setFilterPayment('all');
              }}
              className="mt-3 px-4 py-2 rounded-lg bg-[#0F3D34] hover:bg-[#155E4E] text-[#F4F5F2] dark:bg-[#14B8A6] dark:text-[#081210] font-semibold text-xs transition-colors"
            >
              View All Records
            </button>
          </div>
        ) : (
          filteredList.map((tx) => {
            const isSale = tx.type === 'sale';
            const displayCustName = tx.customer_name?.trim() ? tx.customer_name.trim() : 'Walk-in';
            const ageMs = Date.now() - new Date(tx.created_at).getTime();
            const isDeletable = ageMs <= TWELVE_HOURS_MS;
            const hoursRemaining = Math.max(0, Math.floor((TWELVE_HOURS_MS - ageMs) / (60 * 60 * 1000)));
            const minsRemaining = Math.max(0, Math.floor(((TWELVE_HOURS_MS - ageMs) % (60 * 60 * 1000)) / (60 * 1000)));
            const isConfirming = confirmDeleteId === tx.id;

            return (
              <div
                key={tx.id}
                className="px-5 py-3.5 hover:bg-[#F8F9F7] dark:hover:bg-[#15201C] transition-colors flex items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`mt-0.5 p-1.5 rounded-lg flex-shrink-0 ${
                      isSale
                        ? 'text-[#0E7A5F] bg-[#E8F4EF] dark:text-[#34D399] dark:bg-[#102E25]'
                        : 'text-[#C0392B] bg-[#FDECEC] dark:text-[#F87171] dark:bg-[#331818]'
                    }`}
                  >
                    {isSale ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-semibold text-[13px] text-[#14201C] dark:text-[#EDF4F0] truncate">
                        {tx.category}
                      </span>
                      <span aria-hidden="true" className="text-[#B8C1B8] dark:text-[#3A4F46]">·</span>
                      {renderPaymentBadge(tx.payment_method)}
                    </div>

                    {tx.description && tx.description !== tx.category && (
                      <p className="text-xs text-[#4A5952] dark:text-[#9BB0A6] truncate mt-0.5">
                        {tx.description}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5 text-[11px] text-[#6A7B73] dark:text-[#7A9086]">
                      <span className="font-mono tabular-nums">{formatItemDateTime(tx.created_at)}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {displayCustName}
                        {tx.customer_phone ? ` (${tx.customer_phone})` : ''}
                      </span>
                      <span aria-hidden="true">·</span>
                      {!isDeletable ? (
                        <span className="inline-flex items-center gap-1">
                          <Lock className="w-2.5 h-2.5" /> Locked
                        </span>
                      ) : (
                        <span className="text-[#B45309] dark:text-[#FBBF24] inline-flex items-center gap-1">
                          <Clock className="w-2.5 h-2.5" /> {hoursRemaining}h {minsRemaining}m left
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                  <div
                    className={`font-mono tabular-nums text-sm sm:text-[15px] font-bold ${
                      isSale ? 'text-[#0E7A5F] dark:text-[#34D399]' : 'text-[#C0392B] dark:text-[#F87171]'
                    }`}
                  >
                    {isSale ? '+' : '-'}৳{Number(tx.amount).toLocaleString('en-IN')}
                  </div>

                  {tx.receipt_url && (
                    <button
                      type="button"
                      onClick={() =>
                        onViewReceipt ? onViewReceipt(tx.receipt_url!) : window.open(tx.receipt_url, '_blank')
                      }
                      title="View Receipt"
                      className="p-1.5 rounded-lg text-[#0F3D34] dark:text-[#2DD4BF] hover:bg-[#E7EBE3] dark:hover:bg-[#1F2D28] transition-colors"
                    >
                      <FileText className="w-4 h-4" />
                    </button>
                  )}

                  {isDeletable ? (
                    isConfirming ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => executeDelete(tx)}
                          disabled={deletingId === tx.id}
                          className="px-2.5 py-1 rounded-md bg-[#C0392B] text-white text-[11px] font-semibold"
                        >
                          {deletingId === tx.id ? '...' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="p-1 rounded-md text-[#6A7B73] hover:bg-[#E7EBE3] dark:hover:bg-[#1F2D28]"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteError(null);
                          setConfirmDeleteId(tx.id);
                        }}
                        title={`Delete (${hoursRemaining}h ${minsRemaining}m remaining)`}
                        className="p-1.5 rounded-lg text-[#7A8A82] hover:text-[#C0392B] hover:bg-[#FEF2F2] dark:hover:text-[#F87171] dark:hover:bg-[#3A1616] transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )
                  ) : (
                    <span className="p-1.5 text-[#C1C9C1] dark:text-[#33463E]" title="Locked after 12 hours">
                      <Lock className="w-3.5 h-3.5" />
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
};
