import React from 'react';
import { ArrowRight, ArrowUpRight, ArrowDownRight, FileSpreadsheet, FileText, Trash2 } from 'lucide-react';
import { DateFilterType, Transaction } from '../types';
import { exportTransactionsToExcel, TWELVE_HOURS_MS } from '../lib/api';

interface OverviewActivityProps {
  transactions: Transaction[];
  selectedDateFilter: DateFilterType;
  customDate: string;
  customStartDate: string;
  customEndDate: string;
  shopName: string;
  title?: string;
  subtitle?: string;
  filterType?: 'all' | 'sale' | 'expense';
  maxRows?: number;
  onViewAll?: () => void;
  onDeleteTransaction: (id: string) => Promise<void>;
  onViewReceipt?: (url: string) => void;
  isLoading: boolean;
}

function getLocalDateString(dateInput: Date | string | number): string {
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const OverviewActivity: React.FC<OverviewActivityProps> = ({
  transactions,
  selectedDateFilter,
  customDate,
  customStartDate,
  customEndDate,
  shopName,
  title = 'Recent Transactions',
  subtitle = 'Latest activity matching selected period',
  filterType = 'all',
  maxRows = 10,
  onViewAll,
  onDeleteTransaction,
  onViewReceipt,
  isLoading,
}) => {
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  const filtered = React.useMemo(() => {
    const todayStr = getLocalDateString(new Date());
    const yesterdayStr = getLocalDateString(new Date(Date.now() - 86400000));
    const startOfWeek = Date.now() - 7 * 86400000;
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

    return transactions.filter((tx) => {
      if (filterType !== 'all' && tx.type !== filterType) return false;

      const txDate = getLocalDateString(tx.created_at);
      const txTime = new Date(tx.created_at).getTime();

      switch (selectedDateFilter) {
        case 'today':
          return txDate === todayStr;
        case 'yesterday':
          return txDate === yesterdayStr;
        case 'week':
          return txTime >= startOfWeek;
        case 'month':
          return txTime >= startOfMonth;
        case 'custom':
          return customDate ? txDate === customDate : true;
        case 'range':
          if (customStartDate && customEndDate) {
            return txDate >= customStartDate && txDate <= customEndDate;
          }
          if (customStartDate) return txDate >= customStartDate;
          if (customEndDate) return txDate <= customEndDate;
          return true;
        case 'all':
        default:
          return true;
      }
    });
  }, [transactions, selectedDateFilter, customDate, customStartDate, customEndDate, filterType]);

  const displayed = filtered.slice(0, maxRows);

  const handleDelete = async (tx: Transaction) => {
    if (Date.now() - new Date(tx.created_at).getTime() > TWELVE_HOURS_MS) return;
    if (!window.confirm(`Delete "${tx.category}" (৳${tx.amount})?`)) return;
    setDeletingId(tx.id);
    try {
      await onDeleteTransaction(tx.id);
    } finally {
      setDeletingId(null);
    }
  };

  const methodLabel = (m: string) =>
    m === 'bkash' ? 'bKash' : m === 'nagad' ? 'Nagad' : 'Cash';

  return (
    <section className="bg-white dark:bg-[#111A17] rounded-xl border border-[#E3E6E0] dark:border-[#1E2B26] overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-[#ECEFE9] dark:border-[#1B2823] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-[#14201C] dark:text-[#EDF4F0]">
            {title}
          </h2>
          <p className="text-xs text-[#6A7B73] dark:text-[#7E948A] mt-0.5">
            {subtitle} · <span className="font-mono tabular-nums">{filtered.length}</span> entries
          </p>
        </div>

        <div className="flex items-center gap-2">
          {filtered.length > 0 && (
            <button
              type="button"
              onClick={() => exportTransactionsToExcel(filtered, shopName)}
              title="Export Excel (.xlsx)"
              className="h-8 inline-flex items-center gap-1.5 px-3 rounded-lg border border-[#E3E6E0] dark:border-[#1E2B26] bg-white dark:bg-[#0E1614] hover:border-[#0F3D34]/40 dark:hover:border-[#2DD4BF]/40 text-xs font-semibold text-[#14201C] dark:text-[#D9E4DE] transition-colors whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#0E7A5F] dark:text-[#34D399]" />
              <span>Export</span>
            </button>
          )}

          {onViewAll && (
            <button
              type="button"
              onClick={onViewAll}
              className="h-8 inline-flex items-center gap-1 px-3 rounded-lg text-xs font-semibold text-[#0F3D34] hover:bg-[#F0F4F1] dark:text-[#2DD4BF] dark:hover:bg-[#162420] transition-colors whitespace-nowrap"
            >
              <span>View all</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Table / Empty / Loading */}
      {isLoading ? (
        <div className="p-5 space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-10 rounded-lg bg-[#F4F5F2] dark:bg-[#16221D] animate-pulse"
            />
          ))}
        </div>
      ) : displayed.length === 0 ? (
        <div className="px-6 py-12 text-center">
          <p className="text-sm font-semibold text-[#14201C] dark:text-[#EDF4F0]">
            No entries for this period
          </p>
          <p className="text-xs text-[#6A7B73] dark:text-[#7E948A] mt-1">
            Use the quick entry panel to record your first transaction.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[#ECEFE9] dark:border-[#1B2823] text-[#6A7B73] dark:text-[#7E948A] font-medium bg-[#FAFBF9] dark:bg-[#0E1614]">
                <th className="py-2.5 px-5 text-left">Entry</th>
                <th className="py-2.5 px-3 text-left">Method</th>
                <th className="py-2.5 px-3 text-left">Time</th>
                <th className="py-2.5 px-4 text-right">Amount</th>
                <th className="py-2.5 px-4 text-right w-20">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F2EE] dark:divide-[#18241F]">
              {displayed.map((tx) => {
                const isSale = tx.type === 'sale';
                const dt = new Date(tx.created_at);
                const timeStr = isNaN(dt.getTime())
                  ? '-'
                  : dt.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
                const canDelete = Date.now() - dt.getTime() <= TWELVE_HOURS_MS;

                return (
                  <tr
                    key={tx.id}
                    className="hover:bg-[#F7F9F6] dark:hover:bg-[#16221D] transition-colors"
                  >
                    <td className="py-3 px-5 min-w-[180px]">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`h-7 w-7 rounded-md shrink-0 inline-flex items-center justify-center ${
                            isSale
                              ? 'bg-[#E6F4EE] text-[#0E7A5F] dark:bg-[#13322B] dark:text-[#34D399]'
                              : 'bg-[#FDECEB] text-[#C0392B] dark:bg-[#3A1616] dark:text-[#F87171]'
                          }`}
                        >
                          {isSale ? (
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          ) : (
                            <ArrowDownRight className="w-3.5 h-3.5" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="font-semibold text-[#14201C] dark:text-[#EDF4F0] truncate max-w-[240px]">
                            {tx.category}
                          </div>
                          {(tx.description || tx.customer_name) && (
                            <div className="text-[11px] text-[#6A7B73] dark:text-[#7E948A] truncate max-w-[240px]">
                              {tx.customer_name ? `${tx.customer_name} · ` : ''}
                              {tx.description !== tx.category ? tx.description : isSale ? 'Sale' : 'Expense'}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap font-medium text-[#4A5952] dark:text-[#9BB0A6]">
                      {methodLabel(tx.payment_method)}
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap font-mono tabular-nums text-[#6A7B73] dark:text-[#7E948A]">
                      {timeStr}
                    </td>

                    <td
                      className={`py-3 px-4 whitespace-nowrap text-right font-mono tabular-nums font-bold ${
                        isSale
                          ? 'text-[#0E7A5F] dark:text-[#34D399]'
                          : 'text-[#C0392B] dark:text-[#F87171]'
                      }`}
                    >
                      {isSale ? '+' : '-'}৳{Number(tx.amount).toLocaleString('en-IN')}
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1">
                        {tx.receipt_url && onViewReceipt && (
                          <button
                            type="button"
                            onClick={() => onViewReceipt(tx.receipt_url!)}
                            title="View Receipt"
                            className="p-1.5 rounded-md text-[#5A6A63] hover:text-[#0F3D34] hover:bg-[#ECEFE9] dark:text-[#8CA097] dark:hover:text-[#2DD4BF] dark:hover:bg-[#1E2B26] transition-colors"
                          >
                            <FileText className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => handleDelete(tx)}
                            disabled={deletingId === tx.id}
                            title="Delete Entry"
                            className="p-1.5 rounded-md text-[#8A9891] hover:text-[#C0392B] hover:bg-[#FEF2F2] dark:text-[#6B8077] dark:hover:text-[#F87171] dark:hover:bg-[#3A1616]/50 transition-colors disabled:opacity-40"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
