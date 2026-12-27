import React from 'react';
import {
  ArrowUpRight,
  ArrowDownRight,
  TrendingUp,
  TrendingDown,
  Calendar,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from 'lucide-react';
import { Transaction, DateFilterType } from '../types';
import { DateFilterDropdown } from './DateFilterDropdown';

interface FinancialDashboardProps {
  transactions: Transaction[];
  selectedDateFilter: DateFilterType;
  onDateFilterChange: (filter: DateFilterType) => void;
  customDate?: string;
  onCustomDateChange?: (date: string) => void;
  customStartDate?: string;
  onCustomStartDateChange?: (date: string) => void;
  customEndDate?: string;
  onCustomEndDateChange?: (date: string) => void;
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

export const FinancialDashboard: React.FC<FinancialDashboardProps> = ({
  transactions,
  selectedDateFilter,
  onDateFilterChange,
  customDate = getLocalDateString(new Date()),
  onCustomDateChange,
  customStartDate = getLocalDateString(new Date(Date.now() - 6 * 86400000)),
  customEndDate = getLocalDateString(new Date()),
  onCustomEndDateChange,
  onCustomStartDateChange,
}) => {
  const filteredTransactions = React.useMemo(() => {
    const todayStr = getLocalDateString(new Date());
    const yesterdayStr = getLocalDateString(new Date(Date.now() - 24 * 60 * 60 * 1000));
    const startOfWeek = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

    return transactions.filter((tx) => {
      const txLocalDate = getLocalDateString(tx.created_at);
      const txTime = new Date(tx.created_at).getTime();

      switch (selectedDateFilter) {
        case 'today':
          return txLocalDate === todayStr;
        case 'yesterday':
          return txLocalDate === yesterdayStr;
        case 'week':
          return txTime >= startOfWeek;
        case 'month':
          return txTime >= startOfMonth;
        case 'custom':
          return customDate ? txLocalDate === customDate : true;
        case 'range':
          if (customStartDate && customEndDate) {
            return txLocalDate >= customStartDate && txLocalDate <= customEndDate;
          } else if (customStartDate) {
            return txLocalDate >= customStartDate;
          } else if (customEndDate) {
            return txLocalDate <= customEndDate;
          }
          return true;
        case 'all':
        default:
          return true;
      }
    });
  }, [transactions, selectedDateFilter, customDate, customStartDate, customEndDate]);

  const metrics = React.useMemo(() => {
    let totalSale = 0;
    let saleCash = 0;
    let saleBkash = 0;
    let saleNagad = 0;

    let totalExpense = 0;
    let expenseCash = 0;
    let expenseBkash = 0;
    let expenseNagad = 0;

    for (const tx of filteredTransactions) {
      const amt = Number(tx.amount) || 0;
      if (tx.type === 'sale') {
        totalSale += amt;
        if (tx.payment_method === 'cash') saleCash += amt;
        else if (tx.payment_method === 'bkash') saleBkash += amt;
        else if (tx.payment_method === 'nagad') saleNagad += amt;
      } else if (tx.type === 'expense') {
        totalExpense += amt;
        if (tx.payment_method === 'cash') expenseCash += amt;
        else if (tx.payment_method === 'bkash') expenseBkash += amt;
        else if (tx.payment_method === 'nagad') expenseNagad += amt;
      }
    }

    return {
      totalSale,
      saleCash,
      saleBkash,
      saleNagad,
      totalExpense,
      expenseCash,
      expenseBkash,
      expenseNagad,
      netProfit: totalSale - totalExpense,
      salesCount: filteredTransactions.filter((t) => t.type === 'sale').length,
      expenseCount: filteredTransactions.filter((t) => t.type === 'expense').length,
    };
  }, [filteredTransactions]);

  const filterTabs = [
    { id: 'today', label: 'Today (আজ)' },
    { id: 'yesterday', label: 'Yesterday (গতকাল)' },
    { id: 'week', label: '7 Days (৭ দিন)' },
    { id: 'month', label: 'This Month (চলতি মাস)' },
    { id: 'all', label: 'All Time (সব সময়)' },
    { id: 'custom', label: 'Custom Date (নির্দিষ্ট তারিখ)' },
    { id: 'range', label: 'Date Range (পরিসীমা)' },
  ];

  const isProfit = metrics.netProfit >= 0;

  const handlePrevDay = () => {
    try {
      const [y, m, d] = customDate.split('-').map(Number);
      const prev = new Date(y, m - 1, d - 1);
      onCustomDateChange?.(getLocalDateString(prev));
    } catch {
      // ignore
    }
  };

  const handleNextDay = () => {
    try {
      const [y, m, d] = customDate.split('-').map(Number);
      const next = new Date(y, m - 1, d + 1);
      onCustomDateChange?.(getLocalDateString(next));
    } catch {
      // ignore
    }
  };

  const handleJumpToday = () => {
    onCustomDateChange?.(getLocalDateString(new Date()));
  };

  const getActiveFilterLabel = () => {
    if (selectedDateFilter === 'custom') return formatDisplayDate(customDate);
    if (selectedDateFilter === 'range') return `${customStartDate} to ${customEndDate}`;
    return filterTabs.find((f) => f.id === selectedDateFilter)?.label || 'Overview';
  };

  return (
    <section className="space-y-4">
      {/* Toolbar Row */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 text-xs text-[#5A6A63] dark:text-[#8CA097]">
            <h2 className="text-sm font-semibold text-[#14201C] dark:text-[#EDF4F0]">
              Financial Overview
            </h2>
            <span aria-hidden="true">·</span>
            <span>{getActiveFilterLabel()}</span>
          </div>

          <div className="self-start sm:self-auto">
            <DateFilterDropdown
              value={selectedDateFilter}
              onChange={onDateFilterChange}
              options={filterTabs.map((t) => ({ id: t.id as DateFilterType, label: t.label }))}
              activeLabelOverride={
                selectedDateFilter === 'custom'
                  ? formatDisplayDate(customDate)
                  : selectedDateFilter === 'range'
                  ? `${customStartDate} → ${customEndDate}`
                  : undefined
              }
              align="right"
            />
          </div>
        </div>

        {/* Custom Single Date Bar */}
        {selectedDateFilter === 'custom' && (
          <div className="bg-white dark:bg-[#111A17] border border-[#E2E5DE] dark:border-[#1F2D28] rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold text-[#14201C] dark:text-[#EDF4F0] flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-[#0F3D34] dark:text-[#2DD4BF]" />
                Select Date
              </span>
              <div className="flex items-center gap-1 border border-[#E2E5DE] dark:border-[#1F2D28] rounded-lg p-0.5 bg-[#F4F5F2] dark:bg-[#0B1210]">
                <button
                  type="button"
                  onClick={handlePrevDay}
                  title="Previous Day"
                  className="p-1.5 hover:bg-white dark:hover:bg-[#1A2722] text-[#2D3E37] dark:text-[#C8D6CE] rounded-md transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <input
                  type="date"
                  value={customDate}
                  onChange={(e) => onCustomDateChange?.(e.target.value)}
                  className="px-2 py-1 text-xs font-mono font-semibold text-[#14201C] dark:text-[#EDF4F0] bg-transparent border-0 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleNextDay}
                  title="Next Day"
                  className="p-1.5 hover:bg-white dark:hover:bg-[#1A2722] text-[#2D3E37] dark:text-[#C8D6CE] rounded-md transition-colors"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <button
                type="button"
                onClick={handleJumpToday}
                className="px-3 py-1.5 bg-[#0F3D34] hover:bg-[#155E4E] text-[#F4F5F2] dark:bg-[#14B8A6] dark:text-[#081210] font-semibold rounded-lg transition-colors"
              >
                Today (আজ)
              </button>
            </div>
            <button
              type="button"
              onClick={() => onDateFilterChange('today')}
              className="text-[#0F3D34] dark:text-[#2DD4BF] hover:underline font-semibold flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
          </div>
        )}

        {/* Date Range Bar */}
        {selectedDateFilter === 'range' && (
          <div className="bg-white dark:bg-[#111A17] border border-[#E2E5DE] dark:border-[#1F2D28] rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold text-[#14201C] dark:text-[#EDF4F0] flex items-center gap-1.5">
                <CalendarRange className="w-4 h-4 text-[#0F3D34] dark:text-[#2DD4BF]" />
                Date Range
              </span>
              <input
                type="date"
                value={customStartDate}
                onChange={(e) => onCustomStartDateChange?.(e.target.value)}
                className="px-2.5 py-1 text-xs font-mono font-semibold text-[#14201C] dark:text-[#EDF4F0] bg-[#F4F5F2] dark:bg-[#0B1210] border border-[#E2E5DE] dark:border-[#1F2D28] rounded-lg focus:outline-none"
              />
              <span className="text-[#5A6A63] dark:text-[#8CA097]">to</span>
              <input
                type="date"
                value={customEndDate}
                onChange={(e) => onCustomEndDateChange?.(e.target.value)}
                className="px-2.5 py-1 text-xs font-mono font-semibold text-[#14201C] dark:text-[#EDF4F0] bg-[#F4F5F2] dark:bg-[#0B1210] border border-[#E2E5DE] dark:border-[#1F2D28] rounded-lg focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  const start = new Date(now.getFullYear(), now.getMonth(), 1);
                  onCustomStartDateChange?.(getLocalDateString(start));
                  onCustomEndDateChange?.(getLocalDateString(now));
                }}
                className="font-semibold text-[#2D3E37] dark:text-[#C8D6CE] hover:text-[#0F3D34] dark:hover:text-[#2DD4BF]"
              >
                This Month
              </button>
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  const start = new Date(Date.now() - 30 * 86400000);
                  onCustomStartDateChange?.(getLocalDateString(start));
                  onCustomEndDateChange?.(getLocalDateString(now));
                }}
                className="font-semibold text-[#2D3E37] dark:text-[#C8D6CE] hover:text-[#0F3D34] dark:hover:text-[#2DD4BF]"
              >
                Last 30 Days
              </button>
              <button
                type="button"
                onClick={() => onDateFilterChange('today')}
                className="text-[#0F3D34] dark:text-[#2DD4BF] hover:underline font-semibold flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Unified 3-Column Financial Metric Panel (Single Elevation, Hairline Dividers) */}
      <div className="grid grid-cols-1 md:grid-cols-3 bg-white dark:bg-[#111A17] rounded-xl border border-[#E2E5DE] dark:border-[#1F2D28] divide-y md:divide-y-0 md:divide-x divide-[#E2E5DE] dark:divide-[#1F2D28] overflow-hidden">
        {/* Total Sales */}
        <div className="p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#5A6A63] dark:text-[#8CA097]">
                Total Sales (মোট বিক্রি)
              </span>
              <ArrowUpRight className="w-4 h-4 text-[#0E7A5F] dark:text-[#34D399]" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-bold tracking-tight text-[#14201C] dark:text-[#EDF4F0] font-mono tabular-nums">
                ৳{metrics.totalSale.toLocaleString('en-IN')}
              </span>
              <span className="text-xs text-[#6A7B73] dark:text-[#7A9086] tabular-nums">
                {metrics.salesCount} entries
              </span>
            </div>
          </div>

          <div className="pt-3.5 border-t border-[#ECEFE9] dark:border-[#1B2823] grid grid-cols-3 gap-3 text-xs">
            <div>
              <div className="text-[11px] text-[#5A6A63] dark:text-[#8CA097]">Cash</div>
              <div className="font-mono tabular-nums font-semibold text-[#0E7A5F] dark:text-[#34D399] mt-0.5">
                ৳{metrics.saleCash.toLocaleString('en-IN')}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#5A6A63] dark:text-[#8CA097]">bKash</div>
              <div className="font-mono tabular-nums font-semibold text-[#D12053] dark:text-[#F472B6] mt-0.5">
                ৳{metrics.saleBkash.toLocaleString('en-IN')}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#5A6A63] dark:text-[#8CA097]">Nagad</div>
              <div className="font-mono tabular-nums font-semibold text-[#E05212] dark:text-[#FB923C] mt-0.5">
                ৳{metrics.saleNagad.toLocaleString('en-IN')}
              </div>
            </div>
          </div>
        </div>

        {/* Total Expenses */}
        <div className="p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#5A6A63] dark:text-[#8CA097]">
                Total Expenses (মোট খরচ)
              </span>
              <ArrowDownRight className="w-4 h-4 text-[#C0392B] dark:text-[#F87171]" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-bold tracking-tight text-[#14201C] dark:text-[#EDF4F0] font-mono tabular-nums">
                ৳{metrics.totalExpense.toLocaleString('en-IN')}
              </span>
              <span className="text-xs text-[#6A7B73] dark:text-[#7A9086] tabular-nums">
                {metrics.expenseCount} entries
              </span>
            </div>
          </div>

          <div className="pt-3.5 border-t border-[#ECEFE9] dark:border-[#1B2823] grid grid-cols-3 gap-3 text-xs">
            <div>
              <div className="text-[11px] text-[#5A6A63] dark:text-[#8CA097]">Cash</div>
              <div className="font-mono tabular-nums font-semibold text-[#14201C] dark:text-[#E8EFEA] mt-0.5">
                ৳{metrics.expenseCash.toLocaleString('en-IN')}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#5A6A63] dark:text-[#8CA097]">bKash</div>
              <div className="font-mono tabular-nums font-semibold text-[#D12053] dark:text-[#F472B6] mt-0.5">
                ৳{metrics.expenseBkash.toLocaleString('en-IN')}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#5A6A63] dark:text-[#8CA097]">Nagad</div>
              <div className="font-mono tabular-nums font-semibold text-[#E05212] dark:text-[#FB923C] mt-0.5">
                ৳{metrics.expenseNagad.toLocaleString('en-IN')}
              </div>
            </div>
          </div>
        </div>

        {/* Net Profit / Loss — Authoritative Focal Cell */}
        <div
          className={`p-5 sm:p-6 flex flex-col justify-between gap-4 ${
            isProfit
              ? 'bg-[#0F3D34] text-[#F4F5F2] dark:bg-[#13322B]'
              : 'bg-[#7F1D1D] text-[#FEF2F2] dark:bg-[#3A1616]'
          }`}
        >
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white/80">
                Net Profit / Loss (লাভ বা লোকসান)
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-white/95">
                {isProfit ? (
                  <TrendingUp className="w-4 h-4 text-[#6EE7B7]" />
                ) : (
                  <TrendingDown className="w-4 h-4 text-[#FCA5A5]" />
                )}
                <span>{isProfit ? 'Profit' : 'Loss'}</span>
              </span>
            </div>

            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-bold tracking-tight font-mono tabular-nums text-white">
                {isProfit ? '' : '-'}৳{Math.abs(metrics.netProfit).toLocaleString('en-IN')}
              </span>
              <span className="text-xs text-white/70">
                {isProfit ? 'Net gain' : 'Deficit'}
              </span>
            </div>
          </div>

          <div className="pt-3.5 border-t border-white/15 flex items-center justify-between text-xs">
            <span className="text-white/75">Net cash in hand</span>
            <span className="font-mono tabular-nums font-bold text-sm text-white">
              ৳{(metrics.saleCash - metrics.expenseCash).toLocaleString('en-IN')}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
