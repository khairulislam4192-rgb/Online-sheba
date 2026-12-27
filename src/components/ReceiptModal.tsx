import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  X,
  Printer,
  Download,
  CloudUpload,
  Check,
  Copy,
  AlertCircle,
  Plus,
  Trash2,
  Banknote,
  FileText,
  RotateCcw,
  Receipt,
  CheckCircle2,
  Info,
} from 'lucide-react';
import html2canvas from 'html2canvas';
import { toPng } from 'html-to-image';
import { Category, PaymentMethod, Transaction, PaperSize } from '../types';
import { uploadReceipt } from '../lib/api';

interface ReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  categories: Category[];
  shopName: string;
  onSaveReceiptTransaction: (tx: Omit<Transaction, 'id' | 'created_at' | 'user_id'>) => Promise<Transaction>;
}

interface ItemRow {
  description: string;
  quantity: number;
  rate: number;
  total: number;
}

const SHOP_CONTACT_KEY = 'online_sheba_shop_contact';
const MEMO_NOTE_KEY = 'online_sheba_memo_note';

function generateMemoNumber(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const rand = String(now.getTime()).slice(-4);
  return `CM-${dd}${mm}-${rand}`;
}

function numberToWordsBDT(rawAmount: number): string {
  const amount = Math.round(Math.max(0, Number(rawAmount) || 0));
  if (amount === 0) return 'Zero Taka Only';

  const ones = [
    '',
    'One',
    'Two',
    'Three',
    'Four',
    'Five',
    'Six',
    'Seven',
    'Eight',
    'Nine',
    'Ten',
    'Eleven',
    'Twelve',
    'Thirteen',
    'Fourteen',
    'Fifteen',
    'Sixteen',
    'Seventeen',
    'Eighteen',
    'Nineteen',
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const twoDigits = (n: number): string => {
    if (n < 20) return ones[n];
    const t = tens[Math.floor(n / 10)];
    const o = ones[n % 10];
    return o ? `${t} ${o}` : t;
  };

  const parts: string[] = [];
  const crore = Math.floor(amount / 10000000);
  const lakh = Math.floor((amount % 10000000) / 100000);
  const thousand = Math.floor((amount % 100000) / 1000);
  const hundred = Math.floor((amount % 1000) / 100);
  const rest = amount % 100;

  if (crore > 0) parts.push(`${numberToWordsBDT(crore).replace(' Taka Only', '')} Crore`);
  if (lakh > 0) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${twoDigits(thousand)} Thousand`);
  if (hundred > 0) parts.push(`${ones[hundred]} Hundred`);
  if (rest > 0) parts.push(twoDigits(rest));

  return `${parts.join(' ').trim()} Taka Only`;
}

function formatBDT(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return safe.toLocaleString('en-IN');
}

function buildDynamicPrintCss(paperSize: PaperSize): string {
  if (paperSize === 'thermal') {
    return `
      @page {
        size: 80mm auto;
        margin: 2mm;
      }
      @media print {
        html, html.dark, body, body.printing-active {
          width: 100% !important;
          background: #ffffff !important;
          color: #000000 !important;
        }
        body.printing-active > #print-mount-container {
          width: 76mm !important;
          max-width: 76mm !important;
          margin: 0 auto !important;
          padding: 0 !important;
        }
        body.printing-active > #print-mount-container #printable-receipt {
          width: 76mm !important;
          max-width: 76mm !important;
          padding: 2mm 1.5mm !important;
          margin: 0 auto !important;
          border: none !important;
          border-radius: 0 !important;
          box-shadow: none !important;
          background: #ffffff !important;
          color: #000000 !important;
        }
      }
    `;
  }

  return `
    @page {
      size: A4 portrait;
      margin: 10mm;
    }
    @media print {
      html, html.dark, body, body.printing-active {
        width: 100% !important;
        background: #ffffff !important;
        color: #111827 !important;
      }
      body.printing-active > #print-mount-container {
        width: 100% !important;
        max-width: 190mm !important;
        margin: 0 auto !important;
        padding: 0 !important;
      }
      body.printing-active > #print-mount-container #printable-receipt {
        width: 100% !important;
        max-width: 190mm !important;
        padding: 0 !important;
        margin: 0 auto !important;
        border: none !important;
        border-radius: 0 !important;
        box-shadow: none !important;
        background: #ffffff !important;
      }
    }
  `;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  isOpen,
  onClose,
  categories,
  shopName,
  onSaveReceiptTransaction,
}) => {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [shopContact, setShopContact] = useState<string>(() => {
    try {
      return localStorage.getItem(SHOP_CONTACT_KEY) || '';
    } catch {
      return '';
    }
  });
  const [footerNote, setFooterNote] = useState<string>(() => {
    try {
      return localStorage.getItem(MEMO_NOTE_KEY) || 'Thank you for your business. Please keep this memo for future reference.';
    } catch {
      return 'Thank you for your business. Please keep this memo for future reference.';
    }
  });
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [paperSize, setPaperSize] = useState<PaperSize>('a4');
  const [discount, setDiscount] = useState<number>(0);
  const [paidAmount, setPaidAmount] = useState<string>('');
  const [receiptNumber, setReceiptNumber] = useState<string>(() => generateMemoNumber());
  const [issuedAt, setIssuedAt] = useState<Date>(() => new Date());
  const [items, setItems] = useState<ItemRow[]>([
    { description: 'Online Form Fill-Up & Print', quantity: 1, rate: 150, total: 150 },
  ]);

  const [isUploading, setIsUploading] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isSavedInDb, setIsSavedInDb] = useState(false);
  const [printNotice, setPrintNotice] = useState<{ type: 'info' | 'success' | 'error'; text: string } | null>(null);

  const receiptRef = useRef<HTMLDivElement>(null);
  const printCleanupRef = useRef<(() => void) | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wasOpenRef = useRef<boolean>(false);

  const showNotice = (type: 'info' | 'success' | 'error', text: string, duration = 6000) => {
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    setPrintNotice({ type, text });
    if (duration > 0) {
      noticeTimerRef.current = setTimeout(() => setPrintNotice(null), duration);
    }
  };

  const resetMemo = () => {
    setCustomerName('');
    setCustomerPhone('');
    setPaymentMethod('cash');
    setDiscount(0);
    setPaidAmount('');
    setReceiptNumber(generateMemoNumber());
    setIssuedAt(new Date());
    setItems([{ description: '', quantity: 1, rate: 0, total: 0 }]);
    setUploadedUrl(null);
    setUploadError(null);
    setCopiedLink(false);
    setIsSavedInDb(false);
    setPrintNotice(null);
  };

  // Refresh memo timestamp & generate new number if reopened after previous save
  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      if (isSavedInDb) {
        resetMemo();
      } else {
        setIssuedAt(new Date());
      }
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, isSavedInDb]);

  // Persist optional shop contact & footer note
  useEffect(() => {
    try {
      localStorage.setItem(SHOP_CONTACT_KEY, shopContact);
    } catch {
      // ignore storage errors
    }
  }, [shopContact]);

  useEffect(() => {
    try {
      localStorage.setItem(MEMO_NOTE_KEY, footerNote);
    } catch {
      // ignore storage errors
    }
  }, [footerNote]);

  // Cleanup any active print hooks on unmount
  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
      if (printCleanupRef.current) printCleanupRef.current();
    };
  }, []);

  // Close with Escape when not actively printing
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isPrinting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isPrinting, onClose]);

  const sortedCategories = useMemo(
    () => categories.filter((c) => c.name?.trim()).map((c) => c.name.trim()),
    [categories]
  );

  if (!isOpen) return null;

  const subtotal = items.reduce((sum, item) => sum + (Number.isFinite(item.total) ? item.total : 0), 0);
  const safeDiscount = Math.max(0, Math.min(subtotal, Number(discount) || 0));
  const grandTotal = Math.max(0, subtotal - safeDiscount);
  const paid = paidAmount !== '' ? Math.max(0, Number(paidAmount) || 0) : grandTotal;
  const due = Math.max(0, grandTotal - paid);
  const changeReturn = Math.max(0, paid - grandTotal);
  const isFullyPaid = due <= 0;

  const dateDisplay = issuedAt.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timeDisplay = issuedAt.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  const paymentLabel =
    paymentMethod === 'cash' ? 'Cash' : paymentMethod === 'bkash' ? 'bKash' : 'Nagad';

  const handleItemChange = (index: number, field: keyof ItemRow, value: string) => {
    setItems((prev) => {
      const updated = [...prev];
      const current = { ...updated[index] };

      if (field === 'description') {
        current.description = value;
      } else if (field === 'quantity') {
        const q = value === '' ? 0 : Math.max(0, Number(value) || 0);
        current.quantity = q;
        current.total = q * (Number(current.rate) || 0);
      } else if (field === 'rate') {
        const r = value === '' ? 0 : Math.max(0, Number(value) || 0);
        current.rate = r;
        current.total = (Number(current.quantity) || 0) * r;
      }

      updated[index] = current;
      return updated;
    });
  };

  const addItem = (presetDescription = '') => {
    setItems((prev) => [...prev, { description: presetDescription, quantity: 1, rate: 0, total: 0 }]);
  };

  const removeItem = (index: number) => {
    if (items.length > 1) {
      setItems((prev) => prev.filter((_, i) => i !== index));
    }
  };

  // Capture crisp white PNG image (toPng first, html2canvas fallback)
  const captureReceiptImage = async (): Promise<string | null> => {
    if (!receiptRef.current) return null;
    const el = receiptRef.current;

    const prevShadow = el.style.boxShadow;
    const prevRadius = el.style.borderRadius;
    el.style.boxShadow = 'none';
    el.style.borderRadius = '0px';

    try {
      const dataUrl = await toPng(el, {
        pixelRatio: 2.5,
        backgroundColor: '#ffffff',
        cacheBust: true,
        skipFonts: true,
      });
      return dataUrl;
    } catch (err) {
      console.warn('toPng failed, falling back to html2canvas:', err);
      try {
        const canvas = await html2canvas(el, {
          scale: 2.5,
          useCORS: true,
          logging: false,
          backgroundColor: '#ffffff',
        });
        return canvas.toDataURL('image/png');
      } catch (canvasErr) {
        console.error('All capture methods failed:', canvasErr);
        return null;
      }
    } finally {
      el.style.boxShadow = prevShadow;
      el.style.borderRadius = prevRadius;
    }
  };

  const handleDownloadImage = async () => {
    try {
      setIsDownloading(true);
      const dataUrl = await captureReceiptImage();
      if (!dataUrl) {
        throw new Error('Could not generate receipt image.');
      }
      const link = document.createElement('a');
      const cleanShopName = (shopName || 'Online_Sheba').replace(/[^a-zA-Z0-9]+/g, '_');
      link.download = `${cleanShopName}_Memo_${receiptNumber}.png`;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showNotice('success', 'Cash Memo PNG সফলভাবে ডাউনলোড হয়েছে!');
    } catch (err: any) {
      showNotice('error', 'ডাউনলোড ব্যর্থ: ' + (err.message || 'Unknown error'));
    } finally {
      setIsDownloading(false);
    }
  };

  // Synchronous print pipeline preserving user activation gesture & dynamic @page sizing
  const handlePrint = () => {
    if (!receiptRef.current) return;

    if (typeof window.print !== 'function') {
      showNotice('error', 'এই ব্রাউজারে সরাসরি প্রিন্ট সাপোর্ট নেই। অনুগ্রহ করে Download PNG ব্যবহার করুন।', 0);
      return;
    }

    // Run any previous pending cleanup first
    if (printCleanupRef.current) {
      printCleanupRef.current();
    }

    setIsPrinting(true);
    const originalTitle = document.title;
    const cleanShop = (shopName || 'Online_Sheba').replace(/\s+/g, '_');
    const htmlSnapshot = receiptRef.current.outerHTML;
    const printContainer = document.getElementById('print-mount-container');

    if (printContainer) {
      // Inject format-specific @page rule dynamically (80mm POS vs A4 Portrait)
      const oldStyle = document.getElementById('dynamic-print-page-style');
      if (oldStyle) oldStyle.remove();

      const pageStyleEl = document.createElement('style');
      pageStyleEl.id = 'dynamic-print-page-style';
      pageStyleEl.textContent = buildDynamicPrintCss(paperSize);
      document.head.appendChild(pageStyleEl);

      // Mount HTML synchronously and trigger reflow so print engine renders immediately
      printContainer.innerHTML = htmlSnapshot;
      document.body.classList.add('printing-active');
      document.title = `${cleanShop}_Cash_Memo_${receiptNumber}`;
      void printContainer.offsetHeight;

      let cleaned = false;
      let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
      const printMql = window.matchMedia ? window.matchMedia('print') : null;

      const onMediaChange = (e: MediaQueryListEvent) => {
        if (!e.matches) cleanup();
      };

      const cleanup = () => {
        if (cleaned) return;
        cleaned = true;
        if (fallbackTimer) clearTimeout(fallbackTimer);
        window.removeEventListener('afterprint', cleanup);
        if (printMql && typeof printMql.removeEventListener === 'function') {
          printMql.removeEventListener('change', onMediaChange);
        }
        document.body.classList.remove('printing-active');
        printContainer.innerHTML = '';
        const injected = document.getElementById('dynamic-print-page-style');
        if (injected) injected.remove();
        document.title = originalTitle;
        setIsPrinting(false);
        printCleanupRef.current = null;
      };

      printCleanupRef.current = cleanup;
      window.addEventListener('afterprint', cleanup, { once: true });
      if (printMql && typeof printMql.addEventListener === 'function') {
        printMql.addEventListener('change', onMediaChange);
      }

      // Generous 60s safety net ONLY if a browser never fires afterprint (never wipes preview in 3s!)
      fallbackTimer = setTimeout(cleanup, 60000);

      try {
        window.print();
        showNotice(
          'info',
          `Print dialog triggered (${paperSize === 'thermal' ? '80mm Thermal POS' : 'A4 Portrait'}). প্রিভিউ ফ্রেম ব্লক করলে Download PNG ব্যবহার করুন।`,
          7000
        );
      } catch (e) {
        console.warn('Direct print error:', e);
        cleanup();
        showNotice('error', 'ব্রাউজার সরাসরি প্রিন্ট ব্লক করেছে। পাশের Download PNG দিয়ে সেভ করে প্রিন্ট করুন।', 0);
      }
      return;
    }

    // Fallback hidden iframe (only if #print-mount-container is absent)
    const oldIframes = document.querySelectorAll('.receipt-print-iframe');
    oldIframes.forEach((el) => el.remove());

    const iframe = document.createElement('iframe');
    iframe.className = 'receipt-print-iframe';
    iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document || iframe.contentDocument;
    if (!doc) {
      iframe.remove();
      setIsPrinting(false);
      showNotice('error', 'প্রিন্ট ফ্রেম তৈরি করা যায়নি। Download PNG ব্যবহার করুন।');
      return;
    }

    doc.open();
    doc.write(`<!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>${cleanShop}_Cash_Memo_${receiptNumber}</title>
          <style>
            * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
            html, body { background: #fff; color: #111827; margin: 0; padding: 0; font-family: 'Plus Jakarta Sans', 'Hind Siliguri', sans-serif; }
            table { border-collapse: collapse; width: 100%; }
            ${buildDynamicPrintCss(paperSize)}
          </style>
        </head>
        <body>${htmlSnapshot}</body>
      </html>`);
    doc.close();

    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      showNotice('info', 'Print dialog triggered.');
    } catch {
      showNotice('error', 'প্রিন্ট ব্লক হয়েছে। Download PNG দিয়ে সেভ করে প্রিন্ট করুন।');
    } finally {
      setIsPrinting(false);
      setTimeout(() => iframe.remove(), 60000);
    }
  };

  const handleUploadAndSave = async () => {
    setIsUploading(true);
    setUploadError(null);

    try {
      let receiptUrl: string | undefined = undefined;

      try {
        const dataUrl = await captureReceiptImage();
        if (dataUrl) {
          const uploadRes = await uploadReceipt(dataUrl, `receipt_${receiptNumber}`);
          receiptUrl = uploadRes.url;
          setUploadedUrl(uploadRes.url);
        }
      } catch (err: any) {
        console.warn('Receipt image render fallback:', err);
      }

      const itemDescriptions = items
        .map((i) => i.description.trim())
        .filter(Boolean)
        .join(', ');

      await onSaveReceiptTransaction({
        type: 'sale',
        category: items[0]?.description?.trim() || 'Cash Memo Sale',
        description: `Memo #${receiptNumber}${itemDescriptions ? ` - ${itemDescriptions}` : ''}`,
        amount: grandTotal,
        payment_method: paymentMethod,
        customer_name: customerName.trim() || undefined,
        customer_phone: customerPhone.trim() || undefined,
        receipt_url: receiptUrl,
      });

      setIsSavedInDb(true);
      showNotice('success', 'Cash Memo অ্যাকাউন্টস লেজারে সফলভাবে সেভ হয়েছে!');
    } catch (err: any) {
      setUploadError(err.message || 'Failed to save transaction');
    } finally {
      setIsUploading(false);
    }
  };

  const copyUrlToClipboard = () => {
    if (uploadedUrl) {
      navigator.clipboard.writeText(uploadedUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const inputClass =
    'w-full px-3 py-2 bg-[#F8F9F7] dark:bg-[#0E1614] border border-[#D8DFDA] dark:border-[#24342F] rounded-lg text-xs font-medium text-[#14201C] dark:text-[#E8EFEA] placeholder:text-[#7E8E88] dark:placeholder:text-[#5F736B] focus:outline-none focus:border-[#0F3D34] dark:focus:border-[#14B8A6] focus:ring-2 focus:ring-[#0F3D34]/10 dark:focus:ring-[#14B8A6]/15 transition-colors';

  const labelClass =
    'block text-[11px] font-semibold text-[#475751] dark:text-[#9DB0A8] mb-1';

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[#070E0C]/70 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-4">
      <div className="bg-white dark:bg-[#111A17] rounded-2xl max-w-6xl w-full border border-[#D8DFDA] dark:border-[#24342F] shadow-2xl overflow-hidden flex flex-col max-h-[95vh]">
        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-[#E3E8E4] dark:border-[#1E2B26] flex items-center justify-between gap-3 bg-[#F8F9F7] dark:bg-[#0E1614]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#0F3D34] dark:bg-[#14B8A6] text-white dark:text-[#071512] flex items-center justify-center shrink-0">
              <Receipt className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h3 className="text-sm sm:text-[15px] font-bold text-[#14201C] dark:text-[#E8EFEA] tracking-tight">
                  Cash Memo / Tax Invoice
                </h3>
                <span className="font-mono text-[11px] font-semibold text-[#0F3D34] dark:text-[#2DD4BF] tabular-nums">
                  #{receiptNumber}
                </span>
              </div>
              <p className="text-[11px] text-[#5F716A] dark:text-[#869B93] truncate">
                Print-ready A4 Classic Invoice & 80mm POS Thermal Slip
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={resetMemo}
              className="px-2.5 py-1.5 rounded-lg border border-[#D4DCD7] dark:border-[#24342F] bg-white dark:bg-[#111A17] text-[11px] font-semibold text-[#2E3F39] dark:text-[#C8D6D0] hover:bg-[#F0F3F0] dark:hover:bg-[#192622] flex items-center gap-1.5 transition-colors"
              title="Clear fields and generate new memo number"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">New Memo</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#667871] dark:text-[#869B93] hover:text-[#14201C] dark:hover:text-[#E8EFEA] hover:bg-[#E7ECE8] dark:hover:bg-[#1E2B26] transition-colors"
              aria-label="Close Cash Memo"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main Body */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 min-h-0">
          {/* Left Form Panel */}
          <div className="lg:col-span-5 p-4 sm:p-5 space-y-4 border-b lg:border-b-0 lg:border-r border-[#E3E8E4] dark:border-[#1E2B26] bg-white dark:bg-[#111A17] overflow-y-auto">
            {/* Format Switcher */}
            <div>
              <label className={labelClass}>Print Format</label>
              <div className="grid grid-cols-2 p-1 rounded-lg bg-[#EFF2EE] dark:bg-[#0B1210] border border-[#DCE2DD] dark:border-[#1E2B26] gap-1">
                <button
                  type="button"
                  onClick={() => setPaperSize('a4')}
                  className={`py-2 px-3 rounded-md text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
                    paperSize === 'a4'
                      ? 'bg-[#0F3D34] text-white dark:bg-[#14B8A6] dark:text-[#071512] shadow-xs'
                      : 'text-[#4B5B55] dark:text-[#8FA39B] hover:text-[#14201C] dark:hover:text-[#E8EFEA]'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  A4 Classic Invoice
                </button>
                <button
                  type="button"
                  onClick={() => setPaperSize('thermal')}
                  className={`py-2 px-3 rounded-md text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
                    paperSize === 'thermal'
                      ? 'bg-[#0F3D34] text-white dark:bg-[#14B8A6] dark:text-[#071512] shadow-xs'
                      : 'text-[#4B5B55] dark:text-[#8FA39B] hover:text-[#14201C] dark:hover:text-[#E8EFEA]'
                  }`}
                >
                  <Receipt className="w-3.5 h-3.5" />
                  80mm Thermal POS
                </button>
              </div>
            </div>

            {/* Customer Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>Customer Name</label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Walk-in Customer"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Mobile Number</label>
                <input
                  type="text"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className={`${inputClass} font-mono`}
                />
              </div>
            </div>

            {/* Saved Shop Contact / Address */}
            <div>
              <label className={labelClass}>
                Shop Address / Phone <span className="font-normal text-[#7E8E88]">(Auto-saved for future memos)</span>
              </label>
              <input
                type="text"
                value={shopContact}
                onChange={(e) => setShopContact(e.target.value)}
                placeholder="e.g. Station Road, Bogura • 017XX-XXXXXX"
                className={inputClass}
              />
            </div>

            {/* Line Items Table */}
            <div className="pt-2 border-t border-[#E6EBE7] dark:border-[#1E2B26]">
              <div className="flex items-center justify-between mb-2">
                <label className="text-[11px] font-semibold text-[#475751] dark:text-[#9DB0A8]">
                  Items / Services ({items.length})
                </label>
                <div className="flex items-center gap-1.5">
                  {sortedCategories.length > 0 && (
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        if (e.target.value) {
                          addItem(e.target.value);
                          e.target.value = '';
                        }
                      }}
                      className="text-[11px] font-medium px-2 py-1 rounded-md border border-[#D4DCD7] dark:border-[#24342F] bg-[#F8F9F7] dark:bg-[#0E1614] text-[#2F413B] dark:text-[#C8D6D0] focus:outline-none max-w-[130px]"
                      title="Quick add from service categories"
                    >
                      <option value="">+ From category</option>
                      {sortedCategories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    onClick={() => addItem('')}
                    className="text-[11px] font-semibold text-[#0F3D34] dark:text-[#2DD4BF] hover:bg-[#EAF1ED] dark:hover:bg-[#172823] px-2.5 py-1 rounded-md border border-[#CFD9D3] dark:border-[#243933] flex items-center gap-1 transition-colors"
                  >
                    <Plus className="w-3 h-3" /> Add Row
                  </button>
                </div>
              </div>

              <datalist id="memo-category-suggestions">
                {sortedCategories.map((cat) => (
                  <option key={cat} value={cat} />
                ))}
              </datalist>

              <div className="space-y-2">
                <div className="grid grid-cols-12 gap-1.5 px-1 text-[10px] font-semibold text-[#6F817B] dark:text-[#788D85]">
                  <span className="col-span-6">Description</span>
                  <span className="col-span-2 text-center">Qty</span>
                  <span className="col-span-2 text-center">Rate</span>
                  <span className="col-span-2 text-right pr-6">Total</span>
                </div>

                {items.map((item, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                    <input
                      type="text"
                      list="memo-category-suggestions"
                      value={item.description}
                      onChange={(e) => handleItemChange(idx, 'description', e.target.value)}
                      placeholder="Service / item"
                      className="col-span-6 px-2.5 py-1.5 bg-[#F8F9F7] dark:bg-[#0E1614] border border-[#D8DFDA] dark:border-[#24342F] rounded-md text-xs text-[#14201C] dark:text-[#E8EFEA] focus:outline-none focus:border-[#0F3D34] dark:focus:border-[#14B8A6]"
                    />
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={item.quantity === 0 ? '' : item.quantity}
                      onChange={(e) => handleItemChange(idx, 'quantity', e.target.value)}
                      placeholder="0"
                      className="col-span-2 px-1.5 py-1.5 bg-[#F8F9F7] dark:bg-[#0E1614] border border-[#D8DFDA] dark:border-[#24342F] rounded-md text-xs text-center font-mono tabular-nums text-[#14201C] dark:text-[#E8EFEA] focus:outline-none focus:border-[#0F3D34] dark:focus:border-[#14B8A6]"
                    />
                    <input
                      type="number"
                      min="0"
                      value={item.rate === 0 ? '' : item.rate}
                      onChange={(e) => handleItemChange(idx, 'rate', e.target.value)}
                      placeholder="0"
                      className="col-span-2 px-1.5 py-1.5 bg-[#F8F9F7] dark:bg-[#0E1614] border border-[#D8DFDA] dark:border-[#24342F] rounded-md text-xs text-center font-mono tabular-nums text-[#14201C] dark:text-[#E8EFEA] focus:outline-none focus:border-[#0F3D34] dark:focus:border-[#14B8A6]"
                    />
                    <div className="col-span-2 flex items-center justify-end gap-1">
                      <span className="text-[11px] font-mono font-semibold tabular-nums text-[#14201C] dark:text-[#E8EFEA] truncate">
                        {formatBDT(item.total)}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeItem(idx)}
                        disabled={items.length <= 1}
                        className="p-1 text-[#9AA9A3] dark:text-[#556B63] hover:text-rose-600 dark:hover:text-rose-400 disabled:opacity-30 transition-colors"
                        title="Remove row"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Discount / Paid / Due */}
            <div className="grid grid-cols-3 gap-2.5 pt-2.5 border-t border-[#E6EBE7] dark:border-[#1E2B26]">
              <div>
                <label className={labelClass}>Discount (৳)</label>
                <input
                  type="number"
                  min="0"
                  value={discount === 0 ? '' : discount}
                  onChange={(e) => setDiscount(Math.max(0, Number(e.target.value) || 0))}
                  placeholder="0"
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className={labelClass}>Paid (৳)</label>
                <input
                  type="number"
                  min="0"
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(e.target.value)}
                  placeholder={String(grandTotal)}
                  className={`${inputClass} font-mono font-semibold tabular-nums text-[#0D5C43] dark:text-[#2DD4BF]`}
                />
              </div>
              <div>
                <label className={labelClass}>{due > 0 ? 'Due (৳)' : 'Change (৳)'}</label>
                <div
                  className={`px-3 py-2 rounded-lg border text-xs font-mono font-bold tabular-nums ${
                    due > 0
                      ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-400'
                      : 'bg-[#EFF2EE] dark:bg-[#0B1210] border-[#D8DFDA] dark:border-[#1E2B26] text-[#475751] dark:text-[#9DB0A8]'
                  }`}
                >
                  ৳{formatBDT(due > 0 ? due : changeReturn)}
                </div>
              </div>
            </div>

            {/* Payment Channel */}
            <div>
              <label className={labelClass}>Payment Method</label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('cash')}
                  className={`py-2 px-2 text-xs font-semibold rounded-lg border flex items-center justify-center gap-1.5 transition-all ${
                    paymentMethod === 'cash'
                      ? 'bg-[#0F3D34] text-white border-[#0F3D34] dark:bg-[#14B8A6] dark:text-[#071512] dark:border-[#14B8A6]'
                      : 'bg-[#F8F9F7] dark:bg-[#0E1614] text-[#2F413B] dark:text-[#C8D6D0] border-[#D8DFDA] dark:border-[#24342F] hover:border-[#0F3D34]/40'
                  }`}
                >
                  <Banknote className="w-3.5 h-3.5" />
                  Cash
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('bkash')}
                  className={`py-2 px-2 text-xs font-semibold rounded-lg border flex items-center justify-center gap-1.5 transition-all ${
                    paymentMethod === 'bkash'
                      ? 'bg-[#C91060] text-white border-[#C91060]'
                      : 'bg-[#F8F9F7] dark:bg-[#0E1614] text-[#C91060] dark:text-[#F472B6] border-[#D8DFDA] dark:border-[#24342F] hover:border-[#C91060]/50'
                  }`}
                >
                  <span className="font-bold">৳</span>
                  bKash
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('nagad')}
                  className={`py-2 px-2 text-xs font-semibold rounded-lg border flex items-center justify-center gap-1.5 transition-all ${
                    paymentMethod === 'nagad'
                      ? 'bg-[#D9531E] text-white border-[#D9531E]'
                      : 'bg-[#F8F9F7] dark:bg-[#0E1614] text-[#D9531E] dark:text-[#FB923C] border-[#D8DFDA] dark:border-[#24342F] hover:border-[#D9531E]/50'
                  }`}
                >
                  <span className="font-bold">৳</span>
                  Nagad
                </button>
              </div>
            </div>

            {/* Footer Note */}
            <div>
              <label className={labelClass}>Footer Note / Terms</label>
              <input
                type="text"
                value={footerNote}
                onChange={(e) => setFooterNote(e.target.value)}
                placeholder="Thank you for your business!"
                className={inputClass}
              />
            </div>

            {uploadError && (
              <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{uploadError}</span>
              </div>
            )}

            {isSavedInDb && (
              <div className="p-2.5 rounded-lg bg-[#EAF4F0] dark:bg-[#102620] border border-[#BBDAD0] dark:border-[#1E4B3E] text-[#0F3D34] dark:text-[#7CEAD2] text-xs flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold">
                  <Check className="w-4 h-4 shrink-0" />
                  <span>Saved to Accounts Ledger</span>
                </div>
                {uploadedUrl && (
                  <button
                    type="button"
                    onClick={copyUrlToClipboard}
                    className="flex items-center gap-1 text-[11px] font-bold underline shrink-0"
                  >
                    <Copy className="w-3 h-3" />
                    {copiedLink ? 'Copied' : 'Copy Link'}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Right Live Preview Desk */}
          <div className="lg:col-span-7 flex flex-col items-center justify-between bg-[#EAEEEA] dark:bg-[#0A110F] p-4 sm:p-6 overflow-x-auto gap-4">
            <div className="w-full flex flex-col items-center">
              {/* Printable Paper Surface — ALWAYS pure crisp light theme for accurate print & PNG output */}
              <div
                id="printable-receipt"
                ref={receiptRef}
                style={{
                  backgroundColor: '#FFFFFF',
                  color: '#111827',
                  colorScheme: 'light',
                }}
                className={`transition-all ${
                  paperSize === 'thermal'
                    ? 'w-[304px] p-4 border border-[#C6CFC9] shadow-md font-mono text-[11px]'
                    : 'w-full max-w-[660px] p-6 sm:p-8 border border-[#C6CFC9] shadow-md font-sans text-xs'
                }`}
              >
                {paperSize === 'a4' ? (
                  /* ==================== A4 CLASSIC EXECUTIVE INVOICE ==================== */
                  <div style={{ color: '#14201C', fontFamily: "'Plus Jakarta Sans', 'Hind Siliguri', sans-serif" }}>
                    {/* Top Forest Pine Rule */}
                    <div
                      style={{
                        height: '5px',
                        backgroundColor: '#0F3D34',
                        marginBottom: '18px',
                      }}
                    />

                    {/* Letterhead Header */}
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: '16px',
                        paddingBottom: '14px',
                        borderBottom: '1.5px solid #0F3D34',
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <h2
                          style={{
                            margin: 0,
                            fontSize: '24px',
                            fontWeight: 800,
                            letterSpacing: '-0.02em',
                            color: '#0F3D34',
                            lineHeight: 1.15,
                            textTransform: 'uppercase',
                          }}
                        >
                          {shopName || 'Online Sheba'}
                        </h2>
                        <div
                          style={{
                            fontSize: '10px',
                            fontWeight: 700,
                            letterSpacing: '0.12em',
                            color: '#3B5951',
                            textTransform: 'uppercase',
                            marginTop: '4px',
                          }}
                        >
                          Computer &amp; Online Digital Service Center
                        </div>
                        {shopContact.trim() ? (
                          <div
                            style={{
                              fontSize: '11px',
                              color: '#4B5B55',
                              marginTop: '4px',
                              fontWeight: 500,
                            }}
                          >
                            {shopContact.trim()}
                          </div>
                        ) : (
                          <div
                            style={{
                              fontSize: '10px',
                              color: '#6B7A74',
                              marginTop: '3px',
                            }}
                          >
                            Photocopy &bull; Composing &bull; Online Govt/Job Forms &bull; Photo Print
                          </div>
                        )}
                      </div>

                      <div style={{ textAlign: 'right', flexShrink: 0 }}>
                        <div
                          style={{
                            fontSize: '18px',
                            fontWeight: 800,
                            letterSpacing: '0.08em',
                            color: '#0F3D34',
                            lineHeight: 1.1,
                          }}
                        >
                          CASH MEMO
                        </div>
                        <table
                          style={{
                            marginTop: '6px',
                            marginLeft: 'auto',
                            fontSize: '10.5px',
                            borderCollapse: 'collapse',
                            color: '#2F3F39',
                          }}
                        >
                          <tbody>
                            <tr>
                              <td style={{ padding: '1px 8px 1px 0', color: '#64756E', textAlign: 'right' }}>
                                Memo No:
                              </td>
                              <td
                                style={{
                                  padding: '1px 0',
                                  fontFamily: "'IBM Plex Mono', monospace",
                                  fontWeight: 700,
                                  color: '#0F3D34',
                                }}
                              >
                                {receiptNumber}
                              </td>
                            </tr>
                            <tr>
                              <td style={{ padding: '1px 8px 1px 0', color: '#64756E', textAlign: 'right' }}>
                                Date:
                              </td>
                              <td
                                style={{
                                  padding: '1px 0',
                                  fontFamily: "'IBM Plex Mono', monospace",
                                  fontWeight: 600,
                                }}
                              >
                                {dateDisplay}
                              </td>
                            </tr>
                            <tr>
                              <td style={{ padding: '1px 8px 1px 0', color: '#64756E', textAlign: 'right' }}>
                                Time:
                              </td>
                              <td
                                style={{
                                  padding: '1px 0',
                                  fontFamily: "'IBM Plex Mono', monospace",
                                  color: '#4B5B55',
                                }}
                              >
                                {timeDisplay}
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Customer & Payment Information Box */}
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '1.2fr 0.8fr',
                        border: '1px solid #BFCBC5',
                        marginTop: '14px',
                        marginBottom: '16px',
                        backgroundColor: '#F8FAF9',
                      }}
                    >
                      <div
                        style={{
                          padding: '10px 12px',
                          borderRight: '1px solid #BFCBC5',
                        }}
                      >
                        <div
                          style={{
                            fontSize: '9.5px',
                            fontWeight: 700,
                            letterSpacing: '0.09em',
                            color: '#64756E',
                            textTransform: 'uppercase',
                            marginBottom: '3px',
                          }}
                        >
                          Billed To
                        </div>
                        <div style={{ fontSize: '13px', fontWeight: 700, color: '#14201C' }}>
                          {customerName.trim() || 'Walk-in Customer'}
                        </div>
                        <div
                          style={{
                            fontSize: '11px',
                            fontFamily: "'IBM Plex Mono', monospace",
                            color: '#475751',
                            marginTop: '2px',
                          }}
                        >
                          {customerPhone.trim() ? `Mob: ${customerPhone.trim()}` : 'Mob: —'}
                        </div>
                      </div>

                      <div style={{ padding: '10px 12px', textAlign: 'right' }}>
                        <div
                          style={{
                            fontSize: '9.5px',
                            fontWeight: 700,
                            letterSpacing: '0.09em',
                            color: '#64756E',
                            textTransform: 'uppercase',
                            marginBottom: '3px',
                          }}
                        >
                          Payment Details
                        </div>
                        <div style={{ fontSize: '12px', fontWeight: 700, color: '#14201C' }}>
                          Via: <span style={{ color: '#0F3D34' }}>{paymentLabel}</span>
                        </div>
                        <div
                          style={{
                            fontSize: '10.5px',
                            fontWeight: 800,
                            letterSpacing: '0.06em',
                            marginTop: '3px',
                            color: isFullyPaid ? '#0D5C43' : '#9B1C1C',
                            textTransform: 'uppercase',
                          }}
                        >
                          Status: {isFullyPaid ? 'Paid in Full' : 'Balance Due'}
                        </div>
                      </div>
                    </div>

                    {/* Full-Border Classic Accounting Items Table */}
                    <table
                      style={{
                        width: '100%',
                        borderCollapse: 'collapse',
                        border: '1px solid #0F3D34',
                        fontSize: '11.5px',
                      }}
                    >
                      <thead>
                        <tr style={{ backgroundColor: '#0F3D34', color: '#FFFFFF' }}>
                          <th
                            style={{
                              width: '38px',
                              padding: '8px 6px',
                              textAlign: 'center',
                              fontWeight: 700,
                              fontSize: '10px',
                              letterSpacing: '0.05em',
                              borderRight: '1px solid #2A5B50',
                            }}
                          >
                            SL
                          </th>
                          <th
                            style={{
                              padding: '8px 10px',
                              textAlign: 'left',
                              fontWeight: 700,
                              fontSize: '10px',
                              letterSpacing: '0.05em',
                              borderRight: '1px solid #2A5B50',
                            }}
                          >
                            DESCRIPTION OF SERVICE / ITEM
                          </th>
                          <th
                            style={{
                              width: '54px',
                              padding: '8px 6px',
                              textAlign: 'center',
                              fontWeight: 700,
                              fontSize: '10px',
                              letterSpacing: '0.05em',
                              borderRight: '1px solid #2A5B50',
                            }}
                          >
                            QTY
                          </th>
                          <th
                            style={{
                              width: '86px',
                              padding: '8px 10px',
                              textAlign: 'right',
                              fontWeight: 700,
                              fontSize: '10px',
                              letterSpacing: '0.05em',
                              borderRight: '1px solid #2A5B50',
                            }}
                          >
                            RATE (৳)
                          </th>
                          <th
                            style={{
                              width: '100px',
                              padding: '8px 10px',
                              textAlign: 'right',
                              fontWeight: 700,
                              fontSize: '10px',
                              letterSpacing: '0.05em',
                            }}
                          >
                            AMOUNT (৳)
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((it, i) => (
                          <tr
                            key={i}
                            style={{
                              backgroundColor: i % 2 === 1 ? '#F6F8F7' : '#FFFFFF',
                            }}
                          >
                            <td
                              style={{
                                padding: '8px 6px',
                                textAlign: 'center',
                                borderTop: '1px solid #C8D2CD',
                                borderRight: '1px solid #C8D2CD',
                                fontFamily: "'IBM Plex Mono', monospace",
                                fontSize: '10.5px',
                                color: '#5D6E68',
                              }}
                            >
                              {i + 1}
                            </td>
                            <td
                              style={{
                                padding: '8px 10px',
                                borderTop: '1px solid #C8D2CD',
                                borderRight: '1px solid #C8D2CD',
                                fontWeight: 600,
                                color: '#14201C',
                              }}
                            >
                              {it.description.trim() || 'Service / Item'}
                            </td>
                            <td
                              style={{
                                padding: '8px 6px',
                                textAlign: 'center',
                                borderTop: '1px solid #C8D2CD',
                                borderRight: '1px solid #C8D2CD',
                                fontFamily: "'IBM Plex Mono', monospace",
                              }}
                            >
                              {it.quantity}
                            </td>
                            <td
                              style={{
                                padding: '8px 10px',
                                textAlign: 'right',
                                borderTop: '1px solid #C8D2CD',
                                borderRight: '1px solid #C8D2CD',
                                fontFamily: "'IBM Plex Mono', monospace",
                              }}
                            >
                              {formatBDT(it.rate)}
                            </td>
                            <td
                              style={{
                                padding: '8px 10px',
                                textAlign: 'right',
                                borderTop: '1px solid #C8D2CD',
                                fontFamily: "'IBM Plex Mono', monospace",
                                fontWeight: 700,
                                color: '#0F3D34',
                              }}
                            >
                              {formatBDT(it.total)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    {/* Amount in Words + Accounting Summary Table */}
                    <div
                      className="print-avoid-break"
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '1.15fr 0.85fr',
                        gap: '16px',
                        alignItems: 'start',
                        marginTop: '14px',
                      }}
                    >
                      <div
                        style={{
                          padding: '10px 12px',
                          border: '1px solid #D3DDD8',
                          backgroundColor: '#F8FAF9',
                          fontSize: '10.5px',
                          lineHeight: 1.5,
                        }}
                      >
                        <div
                          style={{
                            fontSize: '9px',
                            fontWeight: 700,
                            letterSpacing: '0.09em',
                            textTransform: 'uppercase',
                            color: '#64756E',
                            marginBottom: '2px',
                          }}
                        >
                          Amount In Words
                        </div>
                        <div style={{ fontWeight: 700, color: '#14201C' }}>
                          {numberToWordsBDT(grandTotal)}
                        </div>
                        {footerNote.trim() && (
                          <div
                            style={{
                              marginTop: '8px',
                              paddingTop: '6px',
                              borderTop: '1px dashed #CBD5D0',
                              fontSize: '10px',
                              color: '#5D6E68',
                            }}
                          >
                            Note: {footerNote.trim()}
                          </div>
                        )}
                      </div>

                      <table
                        style={{
                          width: '100%',
                          borderCollapse: 'collapse',
                          fontSize: '11.5px',
                          border: '1px solid #BFCBC5',
                        }}
                      >
                        <tbody>
                          <tr>
                            <td
                              style={{
                                padding: '6px 10px',
                                color: '#4B5B55',
                                borderBottom: '1px solid #DCE3DF',
                              }}
                            >
                              Subtotal
                            </td>
                            <td
                              style={{
                                padding: '6px 10px',
                                textAlign: 'right',
                                fontFamily: "'IBM Plex Mono', monospace",
                                fontWeight: 600,
                                borderBottom: '1px solid #DCE3DF',
                              }}
                            >
                              ৳{formatBDT(subtotal)}
                            </td>
                          </tr>
                          {safeDiscount > 0 && (
                            <tr>
                              <td
                                style={{
                                  padding: '6px 10px',
                                  color: '#4B5B55',
                                  borderBottom: '1px solid #DCE3DF',
                                }}
                              >
                                Discount
                              </td>
                              <td
                                style={{
                                  padding: '6px 10px',
                                  textAlign: 'right',
                                  fontFamily: "'IBM Plex Mono', monospace",
                                  fontWeight: 600,
                                  color: '#0D5C43',
                                  borderBottom: '1px solid #DCE3DF',
                                }}
                              >
                                −৳{formatBDT(safeDiscount)}
                              </td>
                            </tr>
                          )}
                          <tr style={{ backgroundColor: '#EDF3F0' }}>
                            <td
                              style={{
                                padding: '8px 10px',
                                fontWeight: 800,
                                color: '#0F3D34',
                                borderTop: '1.5px solid #0F3D34',
                                borderBottom: '3px double #0F3D34',
                              }}
                            >
                              NET TOTAL
                            </td>
                            <td
                              style={{
                                padding: '8px 10px',
                                textAlign: 'right',
                                fontFamily: "'IBM Plex Mono', monospace",
                                fontWeight: 800,
                                fontSize: '13px',
                                color: '#0F3D34',
                                borderTop: '1.5px solid #0F3D34',
                                borderBottom: '3px double #0F3D34',
                              }}
                            >
                              ৳{formatBDT(grandTotal)}
                            </td>
                          </tr>
                          <tr>
                            <td
                              style={{
                                padding: '6px 10px',
                                fontWeight: 600,
                                color: '#2F413B',
                                borderBottom: due > 0 || changeReturn > 0 ? '1px solid #DCE3DF' : 'none',
                              }}
                            >
                              Paid ({paymentLabel})
                            </td>
                            <td
                              style={{
                                padding: '6px 10px',
                                textAlign: 'right',
                                fontFamily: "'IBM Plex Mono', monospace",
                                fontWeight: 700,
                                color: '#0D5C43',
                                borderBottom: due > 0 || changeReturn > 0 ? '1px solid #DCE3DF' : 'none',
                              }}
                            >
                              ৳{formatBDT(paid)}
                            </td>
                          </tr>
                          {due > 0 && (
                            <tr>
                              <td style={{ padding: '6px 10px', fontWeight: 700, color: '#9B1C1C' }}>
                                Balance Due
                              </td>
                              <td
                                style={{
                                  padding: '6px 10px',
                                  textAlign: 'right',
                                  fontFamily: "'IBM Plex Mono', monospace",
                                  fontWeight: 800,
                                  color: '#9B1C1C',
                                }}
                              >
                                ৳{formatBDT(due)}
                              </td>
                            </tr>
                          )}
                          {changeReturn > 0 && (
                            <tr>
                              <td style={{ padding: '6px 10px', fontWeight: 600, color: '#4B5B55' }}>
                                Change Return
                              </td>
                              <td
                                style={{
                                  padding: '6px 10px',
                                  textAlign: 'right',
                                  fontFamily: "'IBM Plex Mono', monospace",
                                  fontWeight: 700,
                                  color: '#14201C',
                                }}
                              >
                                ৳{formatBDT(changeReturn)}
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>

                    {/* Signature Block */}
                    <div
                      className="print-avoid-break"
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr',
                        gap: '48px',
                        marginTop: '44px',
                        paddingTop: '6px',
                        textAlign: 'center',
                      }}
                    >
                      <div>
                        <div style={{ borderTop: '1px solid #72827C', width: '150px', margin: '0 auto 5px' }} />
                        <div style={{ fontSize: '11px', fontWeight: 700, color: '#2F413B' }}>
                          Customer Signature
                        </div>
                        <div style={{ fontSize: '9.5px', color: '#6E7F79' }}>(গ্রাহকের স্বাক্ষর)</div>
                      </div>
                      <div>
                        <div style={{ borderTop: '1px solid #72827C', width: '170px', margin: '0 auto 5px' }} />
                        <div style={{ fontSize: '11px', fontWeight: 700, color: '#0F3D34' }}>
                          Authorized Signature &amp; Seal
                        </div>
                        <div style={{ fontSize: '9.5px', color: '#6E7F79' }}>(কর্তৃপক্ষের স্বাক্ষর ও সিল)</div>
                      </div>
                    </div>

                    {/* Bottom Rule */}
                    <div
                      style={{
                        marginTop: '20px',
                        paddingTop: '8px',
                        borderTop: '1px solid #D5DED9',
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: '9.5px',
                        color: '#6E7F79',
                      }}
                    >
                      <span>{shopName || 'Online Sheba'} • Official Cash Memo</span>
                      <span style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
                        REF: {receiptNumber}
                      </span>
                    </div>
                  </div>
                ) : (
                  /* ==================== 80MM THERMAL POS RECEIPT ==================== */
                  <div
                    style={{
                      color: '#000000',
                      fontFamily: "'IBM Plex Mono', ui-monospace, Menlo, monospace",
                      fontSize: '10.5px',
                      lineHeight: 1.4,
                    }}
                  >
                    {/* Header */}
                    <div
                      style={{
                        textAlign: 'center',
                        paddingBottom: '8px',
                        borderBottom: '2px double #000000',
                      }}
                    >
                      <div
                        style={{
                          fontSize: '17px',
                          fontWeight: 800,
                          letterSpacing: '-0.02em',
                          textTransform: 'uppercase',
                          lineHeight: 1.15,
                        }}
                      >
                        {shopName || 'Online Sheba'}
                      </div>
                      <div style={{ fontSize: '9px', fontWeight: 700, marginTop: '2px', letterSpacing: '0.06em' }}>
                        COMPUTER &amp; ONLINE SERVICES
                      </div>
                      {shopContact.trim() && (
                        <div style={{ fontSize: '9px', marginTop: '2px', color: '#222222' }}>
                          {shopContact.trim()}
                        </div>
                      )}
                      <div
                        style={{
                          marginTop: '6px',
                          fontSize: '10px',
                          fontWeight: 800,
                          letterSpacing: '0.1em',
                          borderTop: '1px solid #000000',
                          borderBottom: '1px solid #000000',
                          display: 'inline-block',
                          padding: '1px 10px',
                        }}
                      >
                        CASH MEMO
                      </div>
                    </div>

                    {/* Meta */}
                    <div
                      style={{
                        padding: '7px 0',
                        borderBottom: '1px dashed #333333',
                        fontSize: '9.5px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>NO:</span>
                        <span style={{ fontWeight: 700 }}>{receiptNumber}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>DATE:</span>
                        <span>
                          {dateDisplay} {timeDisplay}
                        </span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                        <span>NAME:</span>
                        <span style={{ fontWeight: 700, textAlign: 'right' }}>
                          {customerName.trim() || 'Walk-in'}
                        </span>
                      </div>
                      {customerPhone.trim() && (
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span>MOB:</span>
                          <span>{customerPhone.trim()}</span>
                        </div>
                      )}
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>PAY VIA:</span>
                        <span style={{ fontWeight: 700 }}>{paymentLabel.toUpperCase()}</span>
                      </div>
                    </div>

                    {/* Items Table */}
                    <table
                      style={{
                        width: '100%',
                        borderCollapse: 'collapse',
                        marginTop: '6px',
                        marginBottom: '6px',
                        fontSize: '9.5px',
                      }}
                    >
                      <thead>
                        <tr style={{ borderBottom: '1px solid #000000' }}>
                          <th style={{ textAlign: 'left', paddingBottom: '4px', fontWeight: 800 }}>ITEM</th>
                          <th style={{ textAlign: 'center', paddingBottom: '4px', width: '28px', fontWeight: 800 }}>
                            QTY
                          </th>
                          <th style={{ textAlign: 'right', paddingBottom: '4px', width: '44px', fontWeight: 800 }}>
                            RATE
                          </th>
                          <th style={{ textAlign: 'right', paddingBottom: '4px', width: '52px', fontWeight: 800 }}>
                            AMT
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((it, i) => (
                          <tr key={i} style={{ borderBottom: '1px dotted #888888' }}>
                            <td style={{ padding: '4px 4px 4px 0', fontWeight: 600 }}>
                              {it.description.trim() || 'Item'}
                            </td>
                            <td style={{ padding: '4px 2px', textAlign: 'center', verticalAlign: 'top' }}>
                              {it.quantity}
                            </td>
                            <td style={{ padding: '4px 2px', textAlign: 'right', verticalAlign: 'top' }}>
                              {formatBDT(it.rate)}
                            </td>
                            <td
                              style={{
                                padding: '4px 0 4px 2px',
                                textAlign: 'right',
                                fontWeight: 700,
                                verticalAlign: 'top',
                              }}
                            >
                              {formatBDT(it.total)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    {/* Totals */}
                    <div
                      style={{
                        paddingTop: '5px',
                        paddingBottom: '7px',
                        borderTop: '1px solid #000000',
                        borderBottom: '2px double #000000',
                        fontSize: '10px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>SUBTOTAL</span>
                        <span style={{ fontWeight: 700 }}>৳{formatBDT(subtotal)}</span>
                      </div>
                      {safeDiscount > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span>DISCOUNT</span>
                          <span>−৳{formatBDT(safeDiscount)}</span>
                        </div>
                      )}
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontWeight: 800,
                          fontSize: '12px',
                          marginTop: '3px',
                          paddingTop: '3px',
                          borderTop: '1px dashed #333333',
                        }}
                      >
                        <span>NET TOTAL</span>
                        <span>৳{formatBDT(grandTotal)}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, marginTop: '2px' }}>
                        <span>PAID ({paymentLabel.toUpperCase()})</span>
                        <span>৳{formatBDT(paid)}</span>
                      </div>
                      {due > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}>
                          <span>BALANCE DUE</span>
                          <span>৳{formatBDT(due)}</span>
                        </div>
                      )}
                      {changeReturn > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span>CHANGE</span>
                          <span>৳{formatBDT(changeReturn)}</span>
                        </div>
                      )}
                    </div>

                    {/* Status & Sign */}
                    <div style={{ textAlign: 'center', fontWeight: 800, fontSize: '9.5px', padding: '5px 0' }}>
                      *** {isFullyPaid ? 'PAID IN FULL' : 'PARTIAL / DUE'} ***
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        marginTop: '18px',
                        fontSize: '8.5px',
                        color: '#222222',
                      }}
                    >
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ width: '88px', borderTop: '1px solid #000000', marginBottom: '2px' }} />
                        <span>Customer</span>
                      </div>
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ width: '88px', borderTop: '1px solid #000000', marginBottom: '2px' }} />
                        <span>Authorized</span>
                      </div>
                    </div>

                    {/* Footer */}
                    <div
                      style={{
                        textAlign: 'center',
                        marginTop: '10px',
                        paddingTop: '6px',
                        borderTop: '1px dashed #444444',
                        fontSize: '8.5px',
                      }}
                    >
                      <div style={{ letterSpacing: '3px', fontWeight: 700, fontSize: '10px', marginBottom: '4px' }}>
                        ||| | |||| || ||| | |||
                      </div>
                      <div style={{ fontWeight: 700 }}>
                        {footerNote.trim() || 'THANK YOU, PLEASE COME AGAIN!'}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Print Feedback Banner & Actions */}
            <div className="w-full max-w-[660px] space-y-2.5 no-print">
              {printNotice && (
                <div
                  className={`px-3 py-2 rounded-lg border text-[11.5px] font-medium flex items-start gap-2 ${
                    printNotice.type === 'success'
                      ? 'bg-[#EAF4F0] dark:bg-[#102620] border-[#BBDAD0] dark:border-[#1E4B3E] text-[#0F3D34] dark:text-[#7CEAD2]'
                      : printNotice.type === 'error'
                      ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-300'
                      : 'bg-white dark:bg-[#111A17] border-[#CFD8D2] dark:border-[#24342F] text-[#2F413B] dark:text-[#C8D6D0]'
                  }`}
                >
                  {printNotice.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : printNotice.type === 'error' ? (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#0F3D34] dark:text-[#2DD4BF]" />
                  )}
                  <span className="leading-snug">{printNotice.text}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handlePrint}
                  disabled={isPrinting}
                  className="py-2.5 px-4 bg-[#0F3D34] hover:bg-[#0B2E27] dark:bg-[#14B8A6] dark:hover:bg-[#2DD4BF] text-white dark:text-[#071512] rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-colors shadow-xs disabled:opacity-60"
                >
                  <Printer className="w-4 h-4" />
                  <span>
                    {isPrinting
                      ? 'Opening Print Preview...'
                      : `Print Memo (${paperSize === 'thermal' ? '80mm POS' : 'A4'})`}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadImage}
                  disabled={isDownloading}
                  className="py-2.5 px-4 bg-white dark:bg-[#111A17] border border-[#C9D3CD] dark:border-[#293B35] hover:bg-[#F3F6F3] dark:hover:bg-[#192622] text-[#1A2A25] dark:text-[#E8EFEA] rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                >
                  <Download className="w-4 h-4 text-[#0F3D34] dark:text-[#2DD4BF]" />
                  <span>{isDownloading ? 'Saving PNG...' : 'Download PNG'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Bar */}
        <div className="px-5 py-3 border-t border-[#E3E8E4] dark:border-[#1E2B26] bg-[#F8F9F7] dark:bg-[#0E1614] flex flex-wrap items-center justify-between gap-3">
          <div className="text-[11px] font-medium text-[#5A6C66] dark:text-[#869B93] flex items-center gap-3">
            <span>
              Format:{' '}
              <strong className="text-[#14201C] dark:text-[#E8EFEA]">
                {paperSize === 'thermal' ? '80mm Thermal POS' : 'A4 Portrait Invoice'}
              </strong>
            </span>
            <span className="hidden sm:inline text-[#C2CCC6] dark:text-[#2A3B35]">|</span>
            <span className="font-mono font-bold text-[#0F3D34] dark:text-[#2DD4BF] tabular-nums">
              Net Total: ৳{formatBDT(grandTotal)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-[#D4DCD7] dark:border-[#24342F] bg-white dark:bg-[#111A17] text-xs font-semibold text-[#3C4E47] dark:text-[#C0D0C9] hover:bg-[#EFF2EE] dark:hover:bg-[#1A2723] transition-colors"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleUploadAndSave}
              disabled={isUploading || isSavedInDb}
              className="px-4 py-2 rounded-lg bg-[#14201C] hover:bg-[#0F3D34] dark:bg-[#E8EFEA] dark:hover:bg-white text-white dark:text-[#0B1210] text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50"
            >
              <CloudUpload className="w-3.5 h-3.5" />
              <span>
                {isUploading ? 'Saving...' : isSavedInDb ? 'Saved to Accounts' : 'Save & Record Memo'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
