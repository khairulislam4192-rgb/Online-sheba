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
  hideToolbar?: boolean;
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
  hideToolbar = false,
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
  const totalFlow = metrics.totalSale + metrics.totalExpense;
  const saleRatio = totalFlow > 0 ? Math.round((metrics.totalSale / totalFlow) * 100) : 0;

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

  const methodRows = [
    {
      label: 'Cash',
      sales: metrics.saleCash,
      expense: metrics.expenseCash,
      net: metrics.saleCash - metrics.expenseCash,
      accent: 'text-[#0E7A5F] dark:text-[#34D399]',
    },
    {
      label: 'bKash',
      sales: metrics.saleBkash,
      expense: metrics.expenseBkash,
      net: metrics.saleBkash - metrics.expenseBkash,
      accent: 'text-[#D12053] dark:text-[#F472B6]',
    },
    {
      label: 'Nagad',
      sales: metrics.saleNagad,
      expense: metrics.expenseNagad,
      net: metrics.saleNagad - metrics.expenseNagad,
      accent: 'text-[#E05212] dark:text-[#FB923C]',
    },
  ];

  return (
    <section className="space-y-4">
      {/* Optional Toolbar Row */}
      {(!hideToolbar || selectedDateFilter === 'custom' || selectedDateFilter === 'range') && (
        <div className="flex flex-col gap-3">
          {!hideToolbar && (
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
          )}

          {/* Custom Single Date Bar */}
          {selectedDateFilter === 'custom' && (
            <div className="bg-white dark:bg-[#111A17] border border-[#E3E6E0] dark:border-[#1E2B26] rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-[#14201C] dark:text-[#EDF4F0] flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-[#0F3D34] dark:text-[#2DD4BF]" />
                  Select Date
                </span>
                <div className="flex items-center gap-1 border border-[#E3E6E0] dark:border-[#1E2B26] rounded-lg p-0.5 bg-[#F4F5F2] dark:bg-[#0B1210]">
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
            <div className="bg-white dark:bg-[#111A17] border border-[#E3E6E0] dark:border-[#1E2B26] rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-[#14201C] dark:text-[#EDF4F0] flex items-center gap-1.5">
                  <CalendarRange className="w-4 h-4 text-[#0F3D34] dark:text-[#2DD4BF]" />
                  Date Range
                </span>
                <input
                  type="date"
                  value={customStartDate}
                  onChange={(e) => onCustomStartDateChange?.(e.target.value)}
                  className="px-2.5 py-1 text-xs font-mono font-semibold text-[#14201C] dark:text-[#EDF4F0] bg-[#F4F5F2] dark:bg-[#0B1210] border border-[#E3E6E0] dark:border-[#1E2B26] rounded-lg focus:outline-none"
                />
                <span className="text-[#5A6A63] dark:text-[#8CA097]">to</span>
                <input
                  type="date"
                  value={customEndDate}
                  onChange={(e) => onCustomEndDateChange?.(e.target.value)}
                  className="px-2.5 py-1 text-xs font-mono font-semibold text-[#14201C] dark:text-[#EDF4F0] bg-[#F4F5F2] dark:bg-[#0B1210] border border-[#E3E6E0] dark:border-[#1E2B26] rounded-lg focus:outline-none"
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
      )}

      {/* Asymmetric Executive Layout: 5-col Hero Net Balance + 7-col Cashflow Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Hero Net Balance Card */}
        <div
          className={`lg:col-span-5 rounded-xl p-6 flex flex-col justify-between gap-6 ${
            isProfit
              ? 'bg-[#0F3D34] text-[#F4F5F2] dark:bg-[#112E28]'
              : 'bg-[#7F1D1D] text-[#FEF2F2] dark:bg-[#3A1616]'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-white/75">
                Net Profit / Loss (লাভ বা লোকসান)
              </p>
              <p className="mt-2 text-4xl font-bold tracking-tight font-mono tabular-nums text-white">
                {isProfit ? '' : '-'}৳{Math.abs(metrics.netProfit).toLocaleString('en-IN')}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-white/90 shrink-0 mt-0.5">
              {isProfit ? (
                <TrendingUp className="w-4 h-4 text-[#6EE7B7]" />
              ) : (
                <TrendingDown className="w-4 h-4 text-[#FCA5A5]" />
              )}
              <span>{isProfit ? 'Profit' : 'Loss'}</span>
            </span>
          </div>

          <div className="space-y-4">
            {/* Sales vs Expense Visual Ratio */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-white/75 font-mono tabular-nums">
                <span>Sales {saleRatio}%</span>
                <span>Expenses {totalFlow > 0 ? 100 - saleRatio : 0}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-white/15 overflow-hidden flex">
                <div
                  className="h-full bg-[#34D399] transition-all duration-300"
                  style={{ width: `${saleRatio}%` }}
                />
                {totalFlow > 0 && saleRatio < 100 && (
                  <div
                    className="h-full bg-[#F87171] transition-all duration-300"
                    style={{ width: `${100 - saleRatio}%` }}
                  />
                )}
              </div>
            </div>

            <div className="pt-3.5 border-t border-white/15 flex items-center justify-between text-xs">
              <span className="text-white/75">Net cash in hand · {getActiveFilterLabel()}</span>
              <span className="font-mono tabular-nums font-bold text-sm text-white">
                ৳{(metrics.saleCash - metrics.expenseCash).toLocaleString('en-IN')}
              </span>
            </div>
          </div>
        </div>

        {/* Right Flow & Payment Method Matrix */}
        <div className="lg:col-span-7 bg-white dark:bg-[#111A17] rounded-xl border border-[#E3E6E0] dark:border-[#1E2B26] overflow-hidden flex flex-col justify-between">
          {/* Top KPI Pair */}
          <div className="grid grid-cols-2 divide-x divide-[#ECEFE9] dark:divide-[#1B2823] border-b border-[#ECEFE9] dark:border-[#1B2823]">
            <div className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#5A6A63] dark:text-[#8CA097]">
                  Total Sales (মোট বিক্রি)
                </span>
                <ArrowUpRight className="w-4 h-4 text-[#0E7A5F] dark:text-[#34D399]" />
              </div>
              <div className="mt-1.5 flex items-baseline gap-2 flex-wrap">
                <span className="text-2xl sm:text-[28px] font-bold tracking-tight font-mono tabular-nums text-[#14201C] dark:text-[#EDF4F0]">
                  ৳{metrics.totalSale.toLocaleString('en-IN')}
                </span>
                <span className="text-xs text-[#6A7B73] dark:text-[#7E948A] tabular-nums">
                  {metrics.salesCount} entries
                </span>
              </div>
            </div>

            <div className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#5A6A63] dark:text-[#8CA097]">
                  Total Expenses (মোট খরচ)
                </span>
                <ArrowDownRight className="w-4 h-4 text-[#C0392B] dark:text-[#F87171]" />
              </div>
              <div className="mt-1.5 flex items-baseline gap-2 flex-wrap">
                <span className="text-2xl sm:text-[28px] font-bold tracking-tight font-mono tabular-nums text-[#14201C] dark:text-[#EDF4F0]">
                  ৳{metrics.totalExpense.toLocaleString('en-IN')}
                </span>
                <span className="text-xs text-[#6A7B73] dark:text-[#7E948A] tabular-nums">
                  {metrics.expenseCount} entries
                </span>
              </div>
            </div>
          </div>

          {/* Compact Payment Channel Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#ECEFE9] dark:border-[#1B2823] text-[#6A7B73] dark:text-[#7E948A] font-medium">
                  <th className="py-2.5 px-5 text-left">Payment Channel</th>
                  <th className="py-2.5 px-4 text-right">Sales</th>
                  <th className="py-2.5 px-4 text-right">Expenses</th>
                  <th className="py-2.5 px-5 text-right">Net</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F2EE] dark:divide-[#18241F]">
                {methodRows.map((row) => (
                  <tr
                    key={row.label}
                    className="hover:bg-[#F7F9F6] dark:hover:bg-[#16221D] transition-colors"
                  >
                    <td className={`py-2.5 px-5 font-semibold ${row.accent}`}>{row.label}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#14201C] dark:text-[#E8EFEA]">
                      ৳{row.sales.toLocaleString('en-IN')}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#6A7B73] dark:text-[#8CA097]">
                      ৳{row.expense.toLocaleString('en-IN')}
                    </td>
                    <td
                      className={`py-2.5 px-5 text-right font-mono tabular-nums font-bold ${
                        row.net >= 0
                          ? 'text-[#0E7A5F] dark:text-[#34D399]'
                          : 'text-[#C0392B] dark:text-[#F87171]'
                      }`}
                    >
                      {row.net < 0 ? '-' : ''}৳{Math.abs(row.net).toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
};
