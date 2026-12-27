import React, { useState } from 'react';
import { Plus, Banknote, Check } from 'lucide-react';
import { Category, PaymentMethod, Transaction } from '../types';

interface QuickBillingProps {
  categories: Category[];
  onAddSale: (sale: Omit<Transaction, 'id' | 'created_at'>) => Promise<void>;
  isLoading: boolean;
}

export const QuickBilling: React.FC<QuickBillingProps> = ({
  categories,
  onAddSale,
  isLoading,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [description, setDescription] = useState<string>('');
  const [customerName, setCustomerName] = useState<string>('');
  const [showSuccessBadge, setShowSuccessBadge] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  React.useEffect(() => {
    if (categories.length > 0 && !selectedCategory) {
      setSelectedCategory(categories[0].name);
    }
  }, [categories, selectedCategory]);

  const presetAmounts = [10, 20, 30, 50, 100, 150, 200, 500];

  const handleAddPreset = (val: number) => {
    const current = Number(amount) || 0;
    setAmount(String(current + val));
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const numAmount = parseFloat(amount);
    if (!numAmount || numAmount <= 0) return;

    const catName = selectedCategory || (categories[0]?.name ?? 'General Sale');
    setErrorMessage(null);

    try {
      await onAddSale({
        type: 'sale',
        category: catName,
        description: description.trim() || catName,
        amount: numAmount,
        payment_method: paymentMethod,
        customer_name: customerName.trim() || undefined,
      });

      setAmount('');
      setDescription('');
      setCustomerName('');
      setShowSuccessBadge(true);
      setTimeout(() => setShowSuccessBadge(false), 2000);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to record sale');
    }
  };

  return (
    <section className="bg-white dark:bg-[#111A17] rounded-xl border border-[#E2E5DE] dark:border-[#1F2D28] p-5 sm:p-6">
      <div className="flex items-start justify-between pb-4 border-b border-[#ECEFE9] dark:border-[#1B2823] mb-5">
        <div>
          <h3 className="text-sm font-bold text-[#14201C] dark:text-[#EDF4F0]">
            Quick Billing Counter
          </h3>
          <p className="text-xs text-[#5A6A63] dark:text-[#8CA097] mt-0.5">
            Select a service and record cash or mobile sales
          </p>
        </div>

        {showSuccessBadge && (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0E7A5F] dark:text-[#34D399]">
            <Check className="w-3.5 h-3.5" /> Saved
          </span>
        )}
      </div>

      {errorMessage && (
        <div className="mb-4 p-3 rounded-lg bg-[#FEF2F2] dark:bg-[#3A1616] border border-[#FECACA] dark:border-[#7F1D1D] text-[#991B1B] dark:text-[#FCA5A5] text-xs font-medium">
          {errorMessage}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Service Categories */}
        <div>
          <label className="block text-xs font-semibold text-[#3C4D46] dark:text-[#A9BCB3] mb-2">
            Service Category
          </label>
          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => {
              const isSelected = selectedCategory === cat.name;
              return (
                <button
                  type="button"
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.name)}
                  className={`text-xs px-3 py-1.5 rounded-lg font-medium border transition-colors text-left ${
                    isSelected
                      ? 'bg-[#0F3D34] text-[#F4F5F2] border-[#0F3D34] dark:bg-[#14B8A6] dark:text-[#081210] dark:border-[#14B8A6] font-semibold'
                      : 'bg-[#F4F5F2] text-[#2D3E37] border-[#E2E5DE] hover:border-[#0F3D34]/40 dark:bg-[#0E1614] dark:text-[#C8D6CE] dark:border-[#1F2D28] dark:hover:border-[#2DD4BF]/40'
                  }`}
                >
                  {cat.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Amount Input & Presets */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-[#3C4D46] dark:text-[#A9BCB3]">
              Amount (৳)
            </label>
            {amount && (
              <button
                type="button"
                onClick={() => setAmount('')}
                className="text-xs text-[#5A6A63] hover:text-[#14201C] dark:text-[#8CA097] dark:hover:text-[#EDF4F0] font-medium"
              >
                Clear
              </button>
            )}
          </div>

          <div className="relative">
            <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#6A7B73] dark:text-[#7A9086] font-mono font-semibold text-lg">
              ৳
            </span>
            <input
              type="number"
              step="any"
              min="1"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="w-full pl-9 pr-4 py-2.5 bg-[#F4F5F2] dark:bg-[#0B1210] border border-[#E2E5DE] dark:border-[#1F2D28] rounded-lg text-xl font-mono tabular-nums font-bold text-[#14201C] dark:text-[#EDF4F0] placeholder:text-[#9BA8A1] dark:placeholder:text-[#42554D] focus:outline-none focus:border-[#0F3D34] dark:focus:border-[#2DD4BF] transition-colors"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5 mt-2">
            {presetAmounts.map((val) => (
              <button
                type="button"
                key={val}
                onClick={() => handleAddPreset(val)}
                className="text-xs font-mono tabular-nums font-medium px-2.5 py-1 bg-[#F4F5F2] hover:bg-[#E7EBE3] text-[#24342E] dark:bg-[#0E1614] dark:hover:bg-[#1A2722] dark:text-[#C8D6CE] rounded-md border border-[#E2E5DE] dark:border-[#1F2D28] transition-colors"
              >
                +৳{val}
              </button>
            ))}
          </div>
        </div>

        {/* Payment Method */}
        <div>
          <label className="block text-xs font-semibold text-[#3C4D46] dark:text-[#A9BCB3] mb-2">
            Payment Method
          </label>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setPaymentMethod('cash')}
              className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg border text-xs font-semibold transition-colors ${
                paymentMethod === 'cash'
                  ? 'bg-[#0E7A5F] text-white border-[#0E7A5F]'
                  : 'bg-[#F4F5F2] text-[#0E7A5F] border-[#E2E5DE] hover:border-[#0E7A5F]/50 dark:bg-[#0E1614] dark:text-[#34D399] dark:border-[#1F2D28]'
              }`}
            >
              <Banknote className="w-4 h-4" />
              <span>Cash</span>
            </button>

            <button
              type="button"
              onClick={() => setPaymentMethod('bkash')}
              className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg border text-xs font-semibold transition-colors ${
                paymentMethod === 'bkash'
                  ? 'bg-[#D12053] text-white border-[#D12053]'
                  : 'bg-[#F4F5F2] text-[#D12053] border-[#E2E5DE] hover:border-[#D12053]/50 dark:bg-[#0E1614] dark:text-[#F472B6] dark:border-[#1F2D28]'
              }`}
            >
              <span className="font-mono font-bold">৳</span>
              <span>bKash</span>
            </button>

            <button
              type="button"
              onClick={() => setPaymentMethod('nagad')}
              className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg border text-xs font-semibold transition-colors ${
                paymentMethod === 'nagad'
                  ? 'bg-[#E05212] text-white border-[#E05212]'
                  : 'bg-[#F4F5F2] text-[#E05212] border-[#E2E5DE] hover:border-[#E05212]/50 dark:bg-[#0E1614] dark:text-[#FB923C] dark:border-[#1F2D28]'
              }`}
            >
              <span className="font-mono font-bold">৳</span>
              <span>Nagad</span>
            </button>
          </div>
        </div>

        {/* Optional Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Note (optional)"
            className="w-full px-3 py-2 bg-[#F4F5F2] dark:bg-[#0B1210] border border-[#E2E5DE] dark:border-[#1F2D28] rounded-lg text-xs text-[#14201C] dark:text-[#EDF4F0] placeholder:text-[#7A8A82] dark:placeholder:text-[#556B61] focus:outline-none focus:border-[#0F3D34] dark:focus:border-[#2DD4BF]"
          />
          <input
            type="text"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Customer name (optional)"
            className="w-full px-3 py-2 bg-[#F4F5F2] dark:bg-[#0B1210] border border-[#E2E5DE] dark:border-[#1F2D28] rounded-lg text-xs text-[#14201C] dark:text-[#EDF4F0] placeholder:text-[#7A8A82] dark:placeholder:text-[#556B61] focus:outline-none focus:border-[#0F3D34] dark:focus:border-[#2DD4BF]"
          />
        </div>

        <button
          type="submit"
          disabled={isLoading || !amount || Number(amount) <= 0}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#0F3D34] hover:bg-[#155E4E] text-[#F4F5F2] dark:bg-[#14B8A6] dark:hover:bg-[#2DD4BF] dark:text-[#081210] text-sm font-bold transition-colors disabled:opacity-45"
        >
          <Plus className="w-4 h-4" />
          <span>Record Sale {amount ? `(৳${amount})` : ''}</span>
        </button>
      </form>
    </section>
  );
};
