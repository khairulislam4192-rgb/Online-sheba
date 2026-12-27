import React, { useMemo, useState } from 'react';
import {
  Vault,
  ArrowDownLeft,
  ArrowUpRight,
  Calculator,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  Trash2,
  Check,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { CashBoxEntry, CashBoxEntryType, Transaction } from '../types';
import { exportCashBoxToExcel } from '../lib/api';

interface CashBoxSectionProps {
  entries: CashBoxEntry[];
  transactions: Transaction[];
  shopName: string;
  isLoading: boolean;
  onAddEntry: (entry: Omit<CashBoxEntry, 'id' | 'created_at' | 'user_id'>) => Promise<void>;
  onDeleteEntry: (id: string) => Promise<void>;
}

const DENOMINATIONS = [1000, 500, 200, 100, 50, 20, 10, 5, 2, 1];
const PRESET_AMOUNTS = [100, 500, 1000, 2000, 5000];

const QUICK_NOTES: Record<CashBoxEntryType, string[]> = {
  deposit: ['আজকের দোকানের ক্যাশ', 'বিকাশ/নগদ থেকে ক্যাশ', 'অতিরিক্ত জমা'],
  withdraw: ['মাল কেনার জন্য', 'পার্সোনাল খরচ', 'ব্যাংকে জমা', 'দোকান ভাড়া / বিল'],
  opening: ['শুরুর ক্যাশ ব্যালেন্স'],
};

function getTodayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getLocalDateStr(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatReadableDate(dateStr: string): string {
  try {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      weekday: 'short',
    });
  } catch {
    return dateStr;
  }
}

export const CashBoxSection: React.FC<CashBoxSectionProps> = ({
  entries,
  transactions,
  shopName,
  isLoading,
  onAddEntry,
  onDeleteEntry,
}) => {
  const todayStr = getTodayStr();

  // Entry Form state
  const [entryType, setEntryType] = useState<CashBoxEntryType>('deposit');
  const [amount, setAmount] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [entryDate, setEntryDate] = useState<string>(todayStr);
  const [isSaving, setIsSaving] = useState(false);
  const [isDepositingToday, setIsDepositingToday] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // History view state
  const [historyTab, setHistoryTab] = useState<'daily' | 'entries'>('daily');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Note Counter state
  const [showNoteCounter, setShowNoteCounter] = useState<boolean>(false);
  const [noteCounts, setNoteCounts] = useState<Record<number, string>>({});

  // Totals from Cash Box ledger
  const summary = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    let todayIn = 0;
    let todayOut = 0;
    let todayDailyCashDeposited = 0;

    for (const e of entries) {
      const amt = Number(e.amount) || 0;
      const isOut = e.type === 'withdraw';
      if (isOut) {
        totalOut += amt;
        if (e.entry_date === todayStr) todayOut += amt;
      } else {
        totalIn += amt;
        if (e.entry_date === todayStr) {
          todayIn += amt;
          if (e.source === 'daily_cash') {
            todayDailyCashDeposited += amt;
          }
        }
      }
    }

    return {
      totalIn,
      totalOut,
      balance: totalIn - totalOut,
      todayIn,
      todayOut,
      todayNet: todayIn - todayOut,
      todayDailyCashDeposited,
    };
  }, [entries, todayStr]);

  // Auto-calculated today's cash sales & cash expenses from main shop transactions
  const todayShopCash = useMemo(() => {
    let sales = 0;
    let expenses = 0;
    let salesCount = 0;
    let expenseCount = 0;

    for (const tx of transactions) {
      if (tx.payment_method !== 'cash') continue;
      if (getLocalDateStr(tx.created_at) !== todayStr) continue;
      const amt = Number(tx.amount) || 0;
      if (tx.type === 'sale') {
        sales += amt;
        salesCount += 1;
      } else if (tx.type === 'expense') {
        expenses += amt;
        expenseCount += 1;
      }
    }

    const net = sales - expenses;
    const remainingToDeposit = Math.max(0, net - summary.todayDailyCashDeposited);

    return {
      sales,
      expenses,
      net,
      salesCount,
      expenseCount,
      remainingToDeposit,
    };
  }, [transactions, todayStr, summary.todayDailyCashDeposited]);

  // Daily grouped summary with cumulative running balance
  const dailySummaryRows = useMemo(() => {
    const map = new Map<string, { date: string; cashIn: number; cashOut: number; count: number }>();

    for (const e of entries) {
      const amt = Number(e.amount) || 0;
      const current = map.get(e.entry_date) || { date: e.entry_date, cashIn: 0, cashOut: 0, count: 0 };
      if (e.type === 'withdraw') current.cashOut += amt;
      else current.cashIn += amt;
      current.count += 1;
      map.set(e.entry_date, current);
    }

    // Compute cumulative balance chronologically, then display newest first
    const asc = Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
    let running = 0;
    const withBalance = asc.map((row) => {
      const dayNet = row.cashIn - row.cashOut;
      running += dayNet;
      return { ...row, dayNet, runningBalance: running };
    });

    return withBalance.reverse();
  }, [entries]);

  // Filtered individual entries
  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...entries]
      .sort((a, b) => {
        const cmp = b.entry_date.localeCompare(a.entry_date);
        if (cmp !== 0) return cmp;
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      })
      .filter((e) => {
        if (!q) return true;
        return (
          e.note.toLowerCase().includes(q) ||
          e.entry_date.includes(q) ||
          e.type.toLowerCase().includes(q)
        );
      });
  }, [entries, searchQuery]);

  // Note counter total
  const noteTotal = useMemo(() => {
    return DENOMINATIONS.reduce((sum, denom) => {
      const qty = parseInt(noteCounts[denom] || '0', 10);
      return sum + (Number.isFinite(qty) && qty > 0 ? qty * denom : 0);
    }, 0);
  }, [noteCounts]);

  const showToast = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 2600);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = parseFloat(amount);
    if (!numeric || numeric <= 0) {
      setErrorMsg('সঠিক টাকার পরিমাণ লিখুন।');
      return;
    }

    setErrorMsg(null);
    setIsSaving(true);
    try {
      await onAddEntry({
        type: entryType,
        amount: numeric,
        note:
          note.trim() ||
          (entryType === 'withdraw'
            ? 'ক্যাশ উত্তোলন'
            : entryType === 'opening'
            ? 'শুরুর ক্যাশ ব্যালেন্স'
            : 'দৈনিক ক্যাশ জমা'),
        entry_date: entryDate || todayStr,
        source: noteTotal > 0 && Number(amount) === noteTotal ? 'note_counter' : 'manual',
      });
      setAmount('');
      setNote('');
      showToast(
        entryType === 'withdraw'
          ? `৳${numeric.toLocaleString('en-IN')} ক্যাশ বক্স থেকে উত্তোলন হয়েছে`
          : `৳${numeric.toLocaleString('en-IN')} ক্যাশ বক্সে জমা হয়েছে`
      );
    } catch (err: any) {
      setErrorMsg(err.message || 'Could not save cash box entry.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDepositTodaysCash = async () => {
    if (todayShopCash.remainingToDeposit <= 0) return;
    setErrorMsg(null);
    setIsDepositingToday(true);
    try {
      await onAddEntry({
        type: 'deposit',
        amount: todayShopCash.remainingToDeposit,
        note: `আজকের দোকানের নগদ ক্যাশ (${formatReadableDate(todayStr)})`,
        entry_date: todayStr,
        source: 'daily_cash',
      });
      showToast(
        `আজকের ৳${todayShopCash.remainingToDeposit.toLocaleString('en-IN')} ক্যাশ বক্সে জমা হয়েছে!`
      );
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to deposit today cash.');
    } finally {
      setIsDepositingToday(false);
    }
  };

  const handleDelete = async (entry: CashBoxEntry) => {
    if (!window.confirm(`Delete "${entry.note}" (৳${Number(entry.amount).toLocaleString('en-IN')})?`)) {
      return;
    }
    setDeletingId(entry.id);
    try {
      await onDeleteEntry(entry.id);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to delete entry.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleUseNoteTotal = () => {
    if (noteTotal <= 0) return;
    setEntryType('deposit');
    setAmount(String(noteTotal));
    setNote(
      note.trim() ||
        `নোট গণনা করে জমা (${DENOMINATIONS.filter((d) => parseInt(noteCounts[d] || '0', 10) > 0)
          .map((d) => `${d}×${noteCounts[d]}`)
          .join(', ')})`
    );
    setShowNoteCounter(false);
  };

  return (
    <div className="space-y-6">
      {/* Top Asymmetric Hero: Total Cash Box Vault + Today's Shop Cash Sync */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Cash Box Total Balance Hero */}
        <div className="lg:col-span-5 rounded-xl bg-[#0F3D34] text-[#F4F5F2] dark:bg-[#112E28] p-6 flex flex-col justify-between gap-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-white/75">
                Cash Box Balance (মোট জমা ক্যাশ)
              </p>
              <p className="mt-2 text-4xl font-bold tracking-tight font-mono tabular-nums text-white">
                {summary.balance < 0 ? '-' : ''}৳{Math.abs(summary.balance).toLocaleString('en-IN')}
              </p>
            </div>
            <span className="h-10 w-10 rounded-lg bg-white/12 inline-flex items-center justify-center shrink-0">
              <Vault className="w-5 h-5 text-[#6EE7B7]" />
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-4 border-t border-white/15 text-xs">
            <div>
              <p className="text-white/70">Total Deposited (মোট জমা)</p>
              <p className="mt-1 font-mono tabular-nums font-bold text-sm text-[#6EE7B7]">
                +৳{summary.totalIn.toLocaleString('en-IN')}
              </p>
            </div>
            <div>
              <p className="text-white/70">Total Withdrawn (উত্তোলন)</p>
              <p className="mt-1 font-mono tabular-nums font-bold text-sm text-[#FCA5A5]">
                -৳{summary.totalOut.toLocaleString('en-IN')}
              </p>
            </div>
          </div>
        </div>

        {/* Today's Shop Cash Auto-Sync Card */}
        <div className="lg:col-span-7 bg-white dark:bg-[#111A17] rounded-xl border border-[#E3E6E0] dark:border-[#1E2B26] p-6 flex flex-col justify-between gap-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-[#14201C] dark:text-[#EDF4F0]">
                Today&apos;s Shop Cash (আজকের দোকানের নগদ ক্যাশ)
              </h2>
              <p className="text-xs text-[#6A7B73] dark:text-[#7E948A] mt-0.5">
                Auto-calculated from Cash Sales &amp; Cash Expenses · {formatReadableDate(todayStr)}
              </p>
            </div>
            <button
              type="button"
              onClick={handleDepositTodaysCash}
              disabled={isDepositingToday || todayShopCash.remainingToDeposit <= 0}
              className={`h-9 px-4 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                todayShopCash.remainingToDeposit > 0
                  ? 'bg-[#0F3D34] hover:bg-[#155E4E] text-[#F4F5F2] dark:bg-[#14B8A6] dark:hover:bg-[#2DD4BF] dark:text-[#06201B]'
                  : 'bg-[#ECEFE9] text-[#6A7B73] dark:bg-[#1A2622] dark:text-[#7E948A]'
              }`}
            >
              {todayShopCash.remainingToDeposit > 0 ? (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {isDepositingToday
                      ? 'Depositing...'
                      : `Deposit ৳${todayShopCash.remainingToDeposit.toLocaleString('en-IN')}`}
                  </span>
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>
                    {todayShopCash.net > 0 ? "Today's Cash Deposited" : 'No Cash to Deposit'}
                  </span>
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-[#ECEFE9] dark:border-[#1B2823] text-xs">
            <div>
              <p className="text-[#6A7B73] dark:text-[#7E948A]">Cash Sales</p>
              <p className="mt-1 font-mono tabular-nums font-bold text-sm text-[#0E7A5F] dark:text-[#34D399]">
                +৳{todayShopCash.sales.toLocaleString('en-IN')}
              </p>
              <p className="text-[11px] text-[#7E8E87] dark:text-[#667B72] tabular-nums">
                {todayShopCash.salesCount} sales
              </p>
            </div>
            <div>
              <p className="text-[#6A7B73] dark:text-[#7E948A]">Cash Expenses</p>
              <p className="mt-1 font-mono tabular-nums font-bold text-sm text-[#C0392B] dark:text-[#F87171]">
                -৳{todayShopCash.expenses.toLocaleString('en-IN')}
              </p>
              <p className="text-[11px] text-[#7E8E87] dark:text-[#667B72] tabular-nums">
                {todayShopCash.expenseCount} expenses
              </p>
            </div>
            <div>
              <p className="text-[#6A7B73] dark:text-[#7E948A]">Today Net Cash</p>
              <p className="mt-1 font-mono tabular-nums font-bold text-sm text-[#14201C] dark:text-[#EDF4F0]">
                {todayShopCash.net < 0 ? '-' : ''}৳{Math.abs(todayShopCash.net).toLocaleString('en-IN')}
              </p>
              <p className="text-[11px] text-[#7E8E87] dark:text-[#667B72]">Shop drawer</p>
            </div>
            <div>
              <p className="text-[#6A7B73] dark:text-[#7E948A]">Box Today</p>
              <p
                className={`mt-1 font-mono tabular-nums font-bold text-sm ${
                  summary.todayNet >= 0
                    ? 'text-[#0E7A5F] dark:text-[#34D399]'
                    : 'text-[#C0392B] dark:text-[#F87171]'
                }`}
              >
                {summary.todayNet >= 0 ? '+' : '-'}৳{Math.abs(summary.todayNet).toLocaleString('en-IN')}
              </p>
              <p className="text-[11px] text-[#7E8E87] dark:text-[#667B72]">
                In {summary.todayIn.toLocaleString('en-IN')} · Out {summary.todayOut.toLocaleString('en-IN')}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main 12-Col Cash Box Workbench */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Entry Form + Denomination Note Counter */}
        <div className="xl:col-span-5 space-y-5">
          <section className="bg-white dark:bg-[#111A17] rounded-xl border border-[#E3E6E0] dark:border-[#1E2B26] p-5 sm:p-6 space-y-5">
            <div className="flex items-start justify-between border-b border-[#ECEFE9] dark:border-[#1B2823] pb-4">
              <div>
                <h3 className="text-sm font-bold text-[#14201C] dark:text-[#EDF4F0]">
                  Record Cash Entry
                </h3>
                <p className="text-xs text-[#6A7B73] dark:text-[#7E948A] mt-0.5">
                  দৈনিক ক্যাশ জমা বা উত্তোলন করুন
                </p>
              </div>
              {successMsg && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0E7A5F] dark:text-[#34D399]">
                  <Check className="w-3.5 h-3.5" />
                  Saved
                </span>
              )}
            </div>

            {successMsg && (
              <div className="p-2.5 rounded-lg bg-[#E6F4EE] dark:bg-[#13322B] text-[#0E7A5F] dark:text-[#6EE7B7] text-xs font-semibold flex items-center justify-between gap-2">
                <span>{successMsg}</span>
                <button type="button" onClick={() => setSuccessMsg(null)}>
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {errorMsg && (
              <div className="p-2.5 rounded-lg bg-[#FEF2F2] dark:bg-[#3A1616] text-[#991B1B] dark:text-[#FCA5A5] text-xs font-semibold flex items-center justify-between gap-2">
                <span>{errorMsg}</span>
                <button type="button" onClick={() => setErrorMsg(null)}>
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Type Segmented Switcher */}
              <div className="p-1 bg-[#EFF2ED] dark:bg-[#0B1210] rounded-lg grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'deposit', label: 'Deposit (+)' },
                    { id: 'withdraw', label: 'Withdraw (-)' },
                    { id: 'opening', label: 'Opening' },
                  ] as const
                ).map((t) => {
                  const active = entryType === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setEntryType(t.id)}
                      className={`py-2 px-2 rounded-md text-xs font-bold transition-colors whitespace-nowrap ${
                        active
                          ? t.id === 'withdraw'
                            ? 'bg-white text-[#9B1C1C] shadow-sm dark:bg-[#331B1B] dark:text-[#FCA5A5]'
                            : 'bg-white text-[#0F3D34] shadow-sm dark:bg-[#1F312B] dark:text-[#5EEAD4]'
                          : 'text-[#5A6A63] hover:text-[#14201C] dark:text-[#8CA097] dark:hover:text-[#EDF4F0]'
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>

              {/* Amount Input + Quick Presets */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[#2D3E37] dark:text-[#C8D6CE]">
                  Amount (BDT ৳)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono font-bold text-[#6A7B73] dark:text-[#7E948A]">
                    ৳
                  </span>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0"
                    className="w-full pl-8 pr-4 py-2.5 bg-[#F7F8F5] dark:bg-[#0B1210] border border-[#DDE2DA] dark:border-[#1E2B26] rounded-lg text-lg font-mono tabular-nums font-bold text-[#14201C] dark:text-[#EDF4F0] placeholder:text-[#98A69F] focus:outline-none focus:border-[#0F3D34] dark:focus:border-[#2DD4BF]"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_AMOUNTS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAmount(String((Number(amount) || 0) + preset))}
                      className="px-2.5 py-1 rounded-md border border-[#E3E6E0] dark:border-[#1E2B26] bg-[#F7F8F5] dark:bg-[#0B1210] hover:border-[#0F3D34]/40 dark:hover:border-[#2DD4BF]/40 text-[11px] font-mono font-semibold text-[#2D3E37] dark:text-[#C8D6CE] transition-colors"
                    >
                      +{preset}
                    </button>
                  ))}
                  {amount && (
                    <button
                      type="button"
                      onClick={() => setAmount('')}
                      className="px-2.5 py-1 rounded-md text-[11px] font-semibold text-[#C0392B] dark:text-[#F87171] hover:underline"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {/* Date */}
              <div>
                <label className="block text-xs font-semibold text-[#2D3E37] dark:text-[#C8D6CE] mb-1.5">
                  Entry Date (তারিখ)
                </label>
                <input
                  type="date"
                  value={entryDate}
                  onChange={(e) => setEntryDate(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F7F8F5] dark:bg-[#0B1210] border border-[#DDE2DA] dark:border-[#1E2B26] rounded-lg text-xs font-mono font-semibold text-[#14201C] dark:text-[#EDF4F0] focus:outline-none focus:border-[#0F3D34] dark:focus:border-[#2DD4BF]"
                />
              </div>

              {/* Note + Quick Notes */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#2D3E37] dark:text-[#C8D6CE]">
                  Note / Reason (বিবরণ)
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={
                    entryType === 'withdraw'
                      ? 'যেমন: মাল কেনার জন্য উত্তোলন'
                      : 'যেমন: আজকের দোকানের ক্যাশ জমা'
                  }
                  className="w-full px-3 py-2 bg-[#F7F8F5] dark:bg-[#0B1210] border border-[#DDE2DA] dark:border-[#1E2B26] rounded-lg text-xs text-[#14201C] dark:text-[#EDF4F0] placeholder:text-[#8A9891] focus:outline-none focus:border-[#0F3D34] dark:focus:border-[#2DD4BF]"
                />
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {QUICK_NOTES[entryType].map((qn) => (
                    <button
                      key={qn}
                      type="button"
                      onClick={() => setNote(qn)}
                      className="text-[11px] font-medium text-[#5A6A63] dark:text-[#8CA097] hover:text-[#0F3D34] dark:hover:text-[#2DD4BF] underline underline-offset-2"
                    >
                      {qn}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={isSaving || isLoading}
                className={`w-full h-11 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-50 ${
                  entryType === 'withdraw'
                    ? 'bg-[#991B1B] hover:bg-[#7F1D1D] text-white'
                    : 'bg-[#0F3D34] hover:bg-[#155E4E] text-[#F4F5F2] dark:bg-[#14B8A6] dark:hover:bg-[#2DD4BF] dark:text-[#06201B]'
                }`}
              >
                {entryType === 'withdraw' ? (
                  <ArrowUpRight className="w-4 h-4" />
                ) : (
                  <ArrowDownLeft className="w-4 h-4" />
                )}
                <span>
                  {isSaving
                    ? 'Saving...'
                    : entryType === 'withdraw'
                    ? 'Withdraw from Cash Box'
                    : entryType === 'opening'
                    ? 'Save Opening Balance'
                    : 'Add to Cash Box'}
                </span>
              </button>
            </form>
          </section>

          {/* Collapsible Note Denomination Calculator */}
          <section className="bg-white dark:bg-[#111A17] rounded-xl border border-[#E3E6E0] dark:border-[#1E2B26] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowNoteCounter((prev) => !prev)}
              className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-[#F7F9F6] dark:hover:bg-[#16221D] transition-colors"
            >
              <span className="flex items-center gap-2 text-xs font-bold text-[#14201C] dark:text-[#EDF4F0]">
                <Calculator className="w-4 h-4 text-[#0F3D34] dark:text-[#2DD4BF]" />
                <span>Note Counter (নোট গণনা ক্যালকুলেটর)</span>
              </span>
              <span className="flex items-center gap-2 text-xs font-mono tabular-nums font-bold text-[#0E7A5F] dark:text-[#34D399]">
                {noteTotal > 0 && <span>৳{noteTotal.toLocaleString('en-IN')}</span>}
                {showNoteCounter ? (
                  <ChevronUp className="w-4 h-4 text-[#6A7B73]" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#6A7B73]" />
                )}
              </span>
            </button>

            {showNoteCounter && (
              <div className="px-5 pb-5 pt-2 border-t border-[#ECEFE9] dark:border-[#1B2823] space-y-4">
                <div className="grid grid-cols-2 gap-2.5">
                  {DENOMINATIONS.map((denom) => {
                    const qty = parseInt(noteCounts[denom] || '0', 10) || 0;
                    const subtotal = qty * denom;
                    return (
                      <div
                        key={denom}
                        className="flex items-center justify-between gap-2 border border-[#E8ECE6] dark:border-[#1E2B26] rounded-lg px-2.5 py-1.5 bg-[#FAFBF9] dark:bg-[#0B1210]"
                      >
                        <span className="text-xs font-mono font-bold text-[#14201C] dark:text-[#EDF4F0] w-11">
                          ৳{denom}
                        </span>
                        <input
                          type="number"
                          min="0"
                          value={noteCounts[denom] || ''}
                          onChange={(e) =>
                            setNoteCounts((prev) => ({ ...prev, [denom]: e.target.value }))
                          }
                          placeholder="0"
                          className="w-12 text-center py-0.5 text-xs font-mono bg-white dark:bg-[#111A17] border border-[#DDE2DA] dark:border-[#24342E] rounded text-[#14201C] dark:text-[#EDF4F0] focus:outline-none focus:border-[#0F3D34]"
                        />
                        <span className="text-[11px] font-mono tabular-nums text-[#5A6A63] dark:text-[#8CA097] w-14 text-right">
                          {subtotal > 0 ? subtotal.toLocaleString('en-IN') : '-'}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#ECEFE9] dark:border-[#1B2823]">
                  <div>
                    <p className="text-[11px] text-[#6A7B73] dark:text-[#7E948A]">Total Counted</p>
                    <p className="text-lg font-mono tabular-nums font-bold text-[#0F3D34] dark:text-[#2DD4BF]">
                      ৳{noteTotal.toLocaleString('en-IN')}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setNoteCounts({})}
                      className="h-8 px-3 rounded-lg border border-[#E3E6E0] dark:border-[#1E2B26] text-xs font-semibold text-[#5A6A63] dark:text-[#8CA097] hover:text-[#14201C] dark:hover:text-[#EDF4F0]"
                    >
                      Reset
                    </button>
                    <button
                      type="button"
                      disabled={noteTotal <= 0}
                      onClick={handleUseNoteTotal}
                      className="h-8 px-3 rounded-lg bg-[#0F3D34] hover:bg-[#155E4E] text-white dark:bg-[#14B8A6] dark:text-[#06201B] text-xs font-bold disabled:opacity-40"
                    >
                      Use as Deposit
                    </button>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Right: Daily Summary & All Cash Box Entries */}
        <section className="xl:col-span-7 bg-white dark:bg-[#111A17] rounded-xl border border-[#E3E6E0] dark:border-[#1E2B26] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#ECEFE9] dark:border-[#1B2823] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-[#EFF2ED] dark:bg-[#0B1210] rounded-lg">
              <button
                type="button"
                onClick={() => setHistoryTab('daily')}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors whitespace-nowrap ${
                  historyTab === 'daily'
                    ? 'bg-white text-[#0F3D34] shadow-sm dark:bg-[#1F312B] dark:text-[#5EEAD4]'
                    : 'text-[#5A6A63] hover:text-[#14201C] dark:text-[#8CA097]'
                }`}
              >
                Daily Summary ({dailySummaryRows.length})
              </button>
              <button
                type="button"
                onClick={() => setHistoryTab('entries')}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors whitespace-nowrap ${
                  historyTab === 'entries'
                    ? 'bg-white text-[#0F3D34] shadow-sm dark:bg-[#1F312B] dark:text-[#5EEAD4]'
                    : 'text-[#5A6A63] hover:text-[#14201C] dark:text-[#8CA097]'
                }`}
              >
                All Entries ({entries.length})
              </button>
            </div>

            <div className="flex items-center gap-2">
              {historyTab === 'entries' && (
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#7A8A82]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search note..."
                    className="h-8 w-40 pl-8 pr-3 rounded-lg bg-[#F4F5F2] dark:bg-[#0B1210] border border-[#E3E6E0] dark:border-[#1E2B26] text-xs text-[#14201C] dark:text-[#EDF4F0] focus:outline-none focus:border-[#0F3D34]"
                  />
                </div>
              )}

              <button
                type="button"
                onClick={() => exportCashBoxToExcel(entries, shopName)}
                disabled={entries.length === 0}
                className="h-8 px-3 rounded-lg border border-[#E3E6E0] dark:border-[#1E2B26] bg-[#F7F8F5] hover:bg-[#EAECE7] dark:bg-[#0E1614] dark:hover:bg-[#1A2722] text-[#0E7A5F] dark:text-[#34D399] text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-45 whitespace-nowrap"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Excel</span>
              </button>
            </div>
          </div>

          {entries.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <Vault className="w-8 h-8 text-[#A2B0A9] dark:text-[#4D6158] mx-auto mb-2.5" />
              <p className="text-sm font-semibold text-[#14201C] dark:text-[#EDF4F0]">
                আপনার ক্যাশ বক্স এখনও খালি
              </p>
              <p className="text-xs text-[#6A7B73] dark:text-[#7E948A] mt-1">
                বাম পাশ থেকে শুরুর ব্যালেন্স অথবা আজকের ক্যাশ জমা করে শুরু করুন।
              </p>
            </div>
          ) : historyTab === 'daily' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#ECEFE9] dark:border-[#1B2823] bg-[#FAFBF9] dark:bg-[#0E1614] text-[#6A7B73] dark:text-[#7E948A] font-medium">
                    <th className="py-2.5 px-5 text-left">Date</th>
                    <th className="py-2.5 px-4 text-right">Cash In (+)</th>
                    <th className="py-2.5 px-4 text-right">Cash Out (-)</th>
                    <th className="py-2.5 px-4 text-right">Day Net</th>
                    <th className="py-2.5 px-5 text-right">Running Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F2EE] dark:divide-[#18241F]">
                  {dailySummaryRows.map((row) => (
                    <tr
                      key={row.date}
                      className="hover:bg-[#F7F9F6] dark:hover:bg-[#16221D] transition-colors"
                    >
                      <td className="py-3 px-5 whitespace-nowrap">
                        <div className="font-semibold text-[#14201C] dark:text-[#EDF4F0]">
                          {formatReadableDate(row.date)}
                        </div>
                        <div className="text-[11px] text-[#6A7B73] dark:text-[#7E948A] tabular-nums">
                          {row.count} {row.count === 1 ? 'entry' : 'entries'}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#0E7A5F] dark:text-[#34D399]">
                        {row.cashIn > 0 ? `+৳${row.cashIn.toLocaleString('en-IN')}` : '-'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#C0392B] dark:text-[#F87171]">
                        {row.cashOut > 0 ? `-৳${row.cashOut.toLocaleString('en-IN')}` : '-'}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums font-bold ${
                          row.dayNet >= 0
                            ? 'text-[#0E7A5F] dark:text-[#34D399]'
                            : 'text-[#C0392B] dark:text-[#F87171]'
                        }`}
                      >
                        {row.dayNet >= 0 ? '+' : '-'}৳{Math.abs(row.dayNet).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-5 text-right font-mono tabular-nums font-bold text-[#14201C] dark:text-[#EDF4F0]">
                        {row.runningBalance < 0 ? '-' : ''}৳
                        {Math.abs(row.runningBalance).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#ECEFE9] dark:border-[#1B2823] bg-[#FAFBF9] dark:bg-[#0E1614] text-[#6A7B73] dark:text-[#7E948A] font-medium">
                    <th className="py-2.5 px-5 text-left">Entry</th>
                    <th className="py-2.5 px-3 text-left">Date</th>
                    <th className="py-2.5 px-4 text-right">Amount</th>
                    <th className="py-2.5 px-4 text-right w-14">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F2EE] dark:divide-[#18241F]">
                  {filteredEntries.map((entry) => {
                    const isOut = entry.type === 'withdraw';
                    const timeStr = new Date(entry.created_at).toLocaleTimeString('en-US', {
                      hour: '2-digit',
                      minute: '2-digit',
                      hour12: true,
                    });
                    return (
                      <tr
                        key={entry.id}
                        className="hover:bg-[#F7F9F6] dark:hover:bg-[#16221D] transition-colors"
                      >
                        <td className="py-3 px-5">
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`h-7 w-7 rounded-md shrink-0 inline-flex items-center justify-center ${
                                isOut
                                  ? 'bg-[#FDECEB] text-[#C0392B] dark:bg-[#3A1616] dark:text-[#F87171]'
                                  : 'bg-[#E6F4EE] text-[#0E7A5F] dark:bg-[#13322B] dark:text-[#34D399]'
                              }`}
                            >
                              {isOut ? (
                                <ArrowUpRight className="w-3.5 h-3.5" />
                              ) : (
                                <ArrowDownLeft className="w-3.5 h-3.5" />
                              )}
                            </span>
                            <div className="min-w-0">
                              <div className="font-semibold text-[#14201C] dark:text-[#EDF4F0] truncate max-w-[260px]">
                                {entry.note}
                              </div>
                              <div className="text-[11px] text-[#6A7B73] dark:text-[#7E948A]">
                                {entry.type === 'opening'
                                  ? 'Opening Balance'
                                  : entry.type === 'deposit'
                                  ? 'Deposit'
                                  : 'Withdraw'}{' '}
                                · {timeStr}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap font-mono tabular-nums text-[#5A6A63] dark:text-[#8CA097]">
                          {entry.entry_date}
                        </td>
                        <td
                          className={`py-3 px-4 whitespace-nowrap text-right font-mono tabular-nums font-bold ${
                            isOut
                              ? 'text-[#C0392B] dark:text-[#F87171]'
                              : 'text-[#0E7A5F] dark:text-[#34D399]'
                          }`}
                        >
                          {isOut ? '-' : '+'}৳{Number(entry.amount).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleDelete(entry)}
                            disabled={deletingId === entry.id}
                            title="Delete Entry"
                            className="p-1.5 rounded-md text-[#8A9891] hover:text-[#C0392B] hover:bg-[#FEF2F2] dark:text-[#6B8077] dark:hover:text-[#F87171] dark:hover:bg-[#3A1616]/50 transition-colors disabled:opacity-40"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
