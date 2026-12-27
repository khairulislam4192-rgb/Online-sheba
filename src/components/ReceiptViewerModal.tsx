import React, { useState } from 'react';
import { X, ExternalLink, Copy, Check, Download, Printer } from 'lucide-react';

interface ReceiptViewerModalProps {
  receiptUrl: string | null;
  onClose: () => void;
}

export const ReceiptViewerModal: React.FC<ReceiptViewerModalProps> = ({
  receiptUrl,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);

  if (!receiptUrl) return null;

  const fullUrl = receiptUrl.startsWith('http')
    ? receiptUrl
    : `${window.location.origin}${receiptUrl}`;

  const handleCopy = () => {
    navigator.clipboard.writeText(fullUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const link = document.createElement('a');
    link.href = fullUrl;
    link.download = `Cash_Memo_${Date.now()}.png`;
    link.target = '_blank';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrint = () => {
    setIsPrinting(true);
    try {
      const old = document.querySelectorAll('.receipt-viewer-print-iframe');
      old.forEach((el) => el.remove());

      const iframe = document.createElement('iframe');
      iframe.className = 'receipt-viewer-print-iframe';
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      document.body.appendChild(iframe);

      const doc = iframe.contentWindow?.document || iframe.contentDocument;
      if (!doc) {
        window.print();
        return;
      }

      doc.open();
      doc.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8" />
            <title>Cash Memo Print</title>
            <style>
              * { box-sizing: border-box; }
              @page { margin: 5mm; size: auto; }
              body { margin: 0; padding: 10px; display: flex; justify-content: center; align-items: center; background: #fff; }
              img { max-width: 100%; height: auto; display: block; margin: 0 auto; }
            </style>
          </head>
          <body>
            <img src="${fullUrl}" onload="window.focus(); window.print();" />
          </body>
        </html>
      `);
      doc.close();

      setTimeout(() => {
        iframe.remove();
      }, 5000);
    } catch (e) {
      console.error('Print failed:', e);
      window.open(fullUrl, '_blank')?.print();
    } finally {
      setIsPrinting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[#0B1210]/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#111A17] rounded-xl max-w-lg w-full border border-[#E2E5DE] dark:border-[#1F2D28] overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 border-b border-[#ECEFE9] dark:border-[#1B2823] flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-[#14201C] dark:text-[#EDF4F0]">
              Cash Memo Preview
            </h3>
            <p className="text-xs text-[#6A7B73] dark:text-[#7A9086]">
              Archived digital receipt
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#6A7B73] hover:text-[#14201C] dark:hover:text-[#EDF4F0]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 flex items-center justify-center bg-[#F4F5F2] dark:bg-[#0B1210] min-h-[300px]">
          <img
            src={receiptUrl}
            alt="Digital Cash Memo"
            className="max-w-full h-auto rounded-lg border border-[#E2E5DE] dark:border-[#1F2D28]"
          />
        </div>

        <div className="p-4 border-t border-[#ECEFE9] dark:border-[#1B2823] bg-[#F8F9F7] dark:bg-[#0E1614] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handlePrint}
              disabled={isPrinting}
              className="px-3 py-2 rounded-lg bg-[#0F3D34] hover:bg-[#155E4E] text-[#F4F5F2] dark:bg-[#14B8A6] dark:text-[#081210] text-xs font-bold flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{isPrinting ? 'Printing...' : 'Print'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="px-3 py-2 rounded-lg border border-[#E2E5DE] dark:border-[#1F2D28] bg-white dark:bg-[#111A17] text-xs font-semibold text-[#14201C] dark:text-[#EDF4F0] flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-[#0F3D34] dark:text-[#2DD4BF]" />
              <span>Download</span>
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="px-3 py-2 rounded-lg border border-[#E2E5DE] dark:border-[#1F2D28] bg-white dark:bg-[#111A17] text-xs font-semibold text-[#14201C] dark:text-[#EDF4F0] flex items-center gap-1.5"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#0E7A5F]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={fullUrl}
              target="_blank"
              rel="noreferrer"
              className="px-3 py-2 rounded-lg border border-[#E2E5DE] dark:border-[#1F2D28] bg-white dark:bg-[#111A17] text-xs font-semibold text-[#14201C] dark:text-[#EDF4F0] flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Open</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg border border-[#E2E5DE] dark:border-[#1F2D28] bg-white dark:bg-[#111A17] text-[#3C4D46] dark:text-[#A9BCB3] text-xs font-semibold"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
