/**
 * Classic Client-Ready Excel (.xlsx) Export Engine
 * Built with ExcelJS for full cell borders, accounting double-underlines,
 * live formulas, zebra striping, dynamic widths, AutoFilter, and print setup.
 */

import ExcelJS from 'exceljs';
import type { Transaction, AgentTransaction, CashBoxEntry } from '../types';

// Classic Executive "Forest Slate" palette (cohesive, high-contrast, prints crisply in B&W too)
const PALETTE = {
  brandDark: 'FF0F3D34',     // Primary banner & table header
  brandMid: 'FF1F4E44',      // Summary card headers
  sectionBg: 'FFE8F0EC',     // Section divider bar
  metaBg: 'FFF4F7F5',        // Subtitle info strip
  zebraBg: 'FFF7F9F8',       // Subtle alternating row fill
  totalBg: 'FFE6EEE9',       // Totals / Net Balance highlight
  white: 'FFFFFFFF',
  textDark: 'FF0F2924',
  textBody: 'FF1E293B',
  textMuted: 'FF64748B',
  textGreen: 'FF0D5C43',     // Sales / Cash In / Profit
  textRed: 'FF9B1C1C',       // Expenses / Cash Out / Loss
  textBlue: 'FF1E4E8C',      // Bill Pay / Neutral highlight
  borderThin: 'FF8FA09A',    // Crisp classic cell border
  borderOuter: 'FF0F3D34',   // Strong frame border
};

const FONT_FAMILY = 'Calibri';

const thinSide: Partial<ExcelJS.Border> = {
  style: 'thin',
  color: { argb: PALETTE.borderThin },
};

const mediumOuterSide: Partial<ExcelJS.Border> = {
  style: 'medium',
  color: { argb: PALETTE.borderOuter },
};

const doubleBottomSide: Partial<ExcelJS.Border> = {
  style: 'double',
  color: { argb: PALETTE.borderOuter },
};

const ALL_THIN_BORDERS: Partial<ExcelJS.Borders> = {
  top: thinSide,
  bottom: thinSide,
  left: thinSide,
  right: thinSide,
};

function applyOuterBorderToRange(
  ws: ExcelJS.Worksheet,
  startRow: number,
  endRow: number,
  startCol: number,
  endCol: number
) {
  for (let r = startRow; r <= endRow; r++) {
    for (let c = startCol; c <= endCol; c++) {
      const cell = ws.getCell(r, c);
      const existing = cell.border || {};
      cell.border = {
        top: r === startRow ? mediumOuterSide : existing.top || thinSide,
        bottom: r === endRow ? mediumOuterSide : existing.bottom || thinSide,
        left: c === startCol ? mediumOuterSide : existing.left || thinSide,
        right: c === endCol ? mediumOuterSide : existing.right || thinSide,
      };
    }
  }
}

function applyBoxBorder(
  ws: ExcelJS.Worksheet,
  startRow: number,
  endRow: number,
  startCol: number,
  endCol: number,
  keepDoubleBottom = false
) {
  for (let r = startRow; r <= endRow; r++) {
    for (let c = startCol; c <= endCol; c++) {
      const cell = ws.getCell(r, c);
      const existing = cell.border || {};
      cell.border = {
        top: r === startRow ? mediumOuterSide : existing.top || thinSide,
        bottom:
          r === endRow
            ? keepDoubleBottom && existing.bottom?.style === 'double'
              ? doubleBottomSide
              : mediumOuterSide
            : existing.bottom || thinSide,
        left: c === startCol ? mediumOuterSide : existing.left || thinSide,
        right: c === endCol ? mediumOuterSide : existing.right || thinSide,
      };
    }
  }
}

function formatDateDisplay(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatTimeDisplay(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '-';
  return d.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function formatGeneratedTimestamp(): string {
  const now = new Date();
  const datePart = now.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timePart = now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  return `${datePart}, ${timePart}`;
}

function estimateRowHeight(texts: Array<{ text: string; colWidth: number }>, minHeight = 22): number {
  let maxLines = 1;
  for (const item of texts) {
    if (!item.text) continue;
    const effectiveCharsPerLine = Math.max(10, Math.floor(item.colWidth * 0.92));
    const paragraphs = String(item.text).split('\n');
    let lines = 0;
    for (const p of paragraphs) {
      lines += Math.max(1, Math.ceil(p.length / effectiveCharsPerLine));
    }
    if (lines > maxLines) maxLines = lines;
  }
  return Math.max(minHeight, maxLines * 15 + 8);
}

function triggerWorkbookDownload(buffer: ArrayBuffer, filename: string) {
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function inferPeriodLabel(dates: string[]): string {
  const valid = dates
    .map((iso) => new Date(iso))
    .filter((d) => !isNaN(d.getTime()))
    .sort((a, b) => a.getTime() - b.getTime());
  if (valid.length === 0) return 'All Records';
  const first = valid[0].toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const last = valid[valid.length - 1].toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  return first === last ? first : `${first} to ${last}`;
}

function safeFilePart(value: string): string {
  return value.trim().replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'Report';
}

// ---------------- SHOP ACCOUNTS & SALES LEDGER ----------------

export async function buildAccountsLedgerWorkbook(
  transactions: Transaction[],
  shopName: string = 'Online Sheba'
): Promise<ExcelJS.Workbook> {
  const wb = new ExcelJS.Workbook();
  wb.creator = shopName;
  wb.created = new Date();
  wb.title = `${shopName} - Accounts & Sales Ledger`;

  const ws = wb.addWorksheet('Accounts Ledger', {
    views: [{ state: 'frozen', ySplit: 11, showGridLines: false }],
    pageSetup: {
      paperSize: 9, // A4
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      horizontalCentered: true,
      margins: { left: 0.35, right: 0.35, top: 0.45, bottom: 0.45, header: 0.2, footer: 0.2 },
    },
  });

  // Sort chronologically (oldest first for clean ledger reading)
  const sorted = [...transactions].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );

  const paymentLabels: Record<string, string> = {
    cash: 'Cash',
    bkash: 'bKash',
    nagad: 'Nagad',
  };

  // Base column widths (refined dynamically below after populating rows)
  const colWidths = [8, 15, 12, 12, 26, 32, 16, 18, 22, 17];
  ws.columns = colWidths.map((w) => ({ width: w }));

  const totalCols = 10;
  const generatedAt = formatGeneratedTimestamp();
  const periodLabel = inferPeriodLabel(sorted.map((t) => t.created_at));

  // Pre-compute fallback numeric results for formula caches (so viewers without recalc show accurate values)
  const totalSales = sorted
    .filter((t) => t.type === 'sale')
    .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
  const totalExpense = sorted
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
  const netBalance = totalSales - totalExpense;

  const methodTotals = (['cash', 'bkash', 'nagad'] as const).map((m) => {
    const sales = sorted
      .filter((t) => t.payment_method === m && t.type === 'sale')
      .reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const expense = sorted
      .filter((t) => t.payment_method === m && t.type === 'expense')
      .reduce((s, t) => s + (Number(t.amount) || 0), 0);
    return { label: paymentLabels[m], sales, expense, net: sales - expense };
  });

  const dataStartRow = 12;
  const dataEndRow = dataStartRow + sorted.length - 1;

  // ---- ROW 1: TITLE BANNER ----
  ws.mergeCells(1, 1, 1, totalCols);
  const titleCell = ws.getCell(1, 1);
  titleCell.value = `${shopName.toUpperCase()}  —  ACCOUNTS & SALES LEDGER`;
  titleCell.font = { name: FONT_FAMILY, size: 15, bold: true, color: { argb: PALETTE.white } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.brandDark } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'center' };
  ws.getRow(1).height = 36;
  applyOuterBorderToRange(ws, 1, 1, 1, totalCols);

  // ---- ROW 2: REPORT META BAR ----
  ws.mergeCells(2, 1, 2, totalCols);
  const metaCell = ws.getCell(2, 1);
  metaCell.value = `Period: ${periodLabel}   |   Generated: ${generatedAt}   |   Currency: BDT (৳)   |   Total Entries: ${sorted.length}`;
  metaCell.font = { name: FONT_FAMILY, size: 9.5, bold: false, color: { argb: PALETTE.textBody } };
  metaCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.metaBg } };
  metaCell.alignment = { vertical: 'middle', horizontal: 'center' };
  ws.getRow(2).height = 22;
  applyOuterBorderToRange(ws, 2, 2, 1, totalCols);

  // ---- ROW 3: SPACER ----
  ws.getRow(3).height = 10;

  // ---- ROWS 4-8: CLASSIC SIDE-BY-SIDE SUMMARY TABLES ----
  // Left Card: FINANCIAL SUMMARY (Cols A-E)
  ws.mergeCells('A4:E4');
  const finHdr = ws.getCell('A4');
  finHdr.value = 'FINANCIAL SUMMARY';
  finHdr.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: PALETTE.white } };
  finHdr.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.brandMid } };
  finHdr.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

  // Right Card: PAYMENT METHOD BREAKDOWN (Cols F-J)
  ws.mergeCells('F4:J4');
  const payHdr = ws.getCell('F4');
  payHdr.value = 'PAYMENT METHOD BREAKDOWN (BDT)';
  payHdr.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: PALETTE.white } };
  payHdr.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.brandMid } };
  payHdr.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(4).height = 24;

  // Left Card Rows 5-8
  const summaryItems: Array<{
    row: number;
    label: string;
    formula: string;
    result: number;
    numFmt: string;
    color: string;
    isHighlight?: boolean;
  }> = [
    {
      row: 5,
      label: 'Total Sales (মোট বিক্রয়)',
      formula: `SUMIF(D${dataStartRow}:D${dataEndRow},"Sale",H${dataStartRow}:H${dataEndRow})`,
      result: totalSales,
      numFmt: '#,##0.00',
      color: PALETTE.textGreen,
    },
    {
      row: 6,
      label: 'Total Expenses (মোট খরচ)',
      formula: `SUMIF(D${dataStartRow}:D${dataEndRow},"Expense",H${dataStartRow}:H${dataEndRow})`,
      result: totalExpense,
      numFmt: '#,##0.00',
      color: PALETTE.textRed,
    },
    {
      row: 7,
      label: 'Net Balance / Profit (নীট ব্যালেন্স)',
      formula: 'D5-D6',
      result: netBalance,
      numFmt: '#,##0.00',
      color: netBalance >= 0 ? PALETTE.textGreen : PALETTE.textRed,
      isHighlight: true,
    },
    {
      row: 8,
      label: 'Total Transactions (মোট লেনদেন)',
      formula: `COUNTA(A${dataStartRow}:A${dataEndRow})`,
      result: sorted.length,
      numFmt: '#,##0',
      color: PALETTE.textDark,
    },
  ];

  for (const item of summaryItems) {
    ws.mergeCells(item.row, 1, item.row, 3);
    ws.mergeCells(item.row, 4, item.row, 5);
    const labelCell = ws.getCell(item.row, 1);
    const valCell = ws.getCell(item.row, 4);

    labelCell.value = item.label;
    labelCell.font = {
      name: FONT_FAMILY,
      size: 10,
      bold: Boolean(item.isHighlight),
      color: { argb: PALETTE.textDark },
    };
    labelCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: item.isHighlight ? PALETTE.totalBg : item.row % 2 === 0 ? PALETTE.zebraBg : PALETTE.white },
    };
    labelCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

    valCell.value = { formula: item.formula, result: item.result };
    valCell.numFmt = item.numFmt;
    valCell.font = {
      name: FONT_FAMILY,
      size: 10.5,
      bold: true,
      color: { argb: item.color },
    };
    valCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: item.isHighlight ? PALETTE.totalBg : item.row % 2 === 0 ? PALETTE.zebraBg : PALETTE.white },
    };
    valCell.alignment = { vertical: 'middle', horizontal: 'right', indent: 1 };

    for (let c = 1; c <= 5; c++) {
      ws.getCell(item.row, c).border = item.isHighlight
        ? { top: thinSide, bottom: doubleBottomSide, left: thinSide, right: thinSide }
        : ALL_THIN_BORDERS;
    }
    ws.getRow(item.row).height = 22;
  }

  // Right Card Sub-header Row 5
  ws.mergeCells('F5:G5');
  const paySubHeaders: Array<{ col: number; label: string; align: ExcelJS.Alignment['horizontal'] }> = [
    { col: 6, label: 'Method', align: 'center' },
    { col: 8, label: 'Sales', align: 'right' },
    { col: 9, label: 'Expenses', align: 'right' },
    { col: 10, label: 'Net', align: 'right' },
  ];
  for (const h of paySubHeaders) {
    const cell = ws.getCell(5, h.col);
    cell.value = h.label;
    cell.font = { name: FONT_FAMILY, size: 9.5, bold: true, color: { argb: PALETTE.textDark } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.sectionBg } };
    cell.alignment = { vertical: 'middle', horizontal: h.align, indent: h.align === 'right' ? 1 : 0 };
  }
  for (let c = 6; c <= 10; c++) {
    ws.getCell(5, c).border = ALL_THIN_BORDERS;
  }

  // Right Card Data Rows 6-8 (Cash, bKash, Nagad)
  methodTotals.forEach((m, idx) => {
    const r = 6 + idx;
    ws.mergeCells(r, 6, r, 7);
    const bg = idx % 2 === 1 ? PALETTE.zebraBg : PALETTE.white;

    const methodCell = ws.getCell(r, 6);
    methodCell.value = m.label;
    methodCell.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: PALETTE.textBody } };
    methodCell.alignment = { vertical: 'middle', horizontal: 'center' };
    methodCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };

    const sCell = ws.getCell(r, 8);
    sCell.value = {
      formula: `SUMIFS(H${dataStartRow}:H${dataEndRow},G${dataStartRow}:G${dataEndRow},"${m.label}",D${dataStartRow}:D${dataEndRow},"Sale")`,
      result: m.sales,
    };
    sCell.numFmt = '#,##0.00';
    sCell.font = { name: FONT_FAMILY, size: 10, color: { argb: PALETTE.textGreen } };
    sCell.alignment = { vertical: 'middle', horizontal: 'right', indent: 1 };
    sCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };

    const eCell = ws.getCell(r, 9);
    eCell.value = {
      formula: `SUMIFS(H${dataStartRow}:H${dataEndRow},G${dataStartRow}:G${dataEndRow},"${m.label}",D${dataStartRow}:D${dataEndRow},"Expense")`,
      result: m.expense,
    };
    eCell.numFmt = '#,##0.00';
    eCell.font = { name: FONT_FAMILY, size: 10, color: { argb: PALETTE.textRed } };
    eCell.alignment = { vertical: 'middle', horizontal: 'right', indent: 1 };
    eCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };

    const nCell = ws.getCell(r, 10);
    nCell.value = { formula: `H${r}-I${r}`, result: m.net };
    nCell.numFmt = '#,##0.00';
    nCell.font = {
      name: FONT_FAMILY,
      size: 10,
      bold: true,
      color: { argb: m.net >= 0 ? PALETTE.textDark : PALETTE.textRed },
    };
    nCell.alignment = { vertical: 'middle', horizontal: 'right', indent: 1 };
    nCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };

    for (let c = 6; c <= 10; c++) {
      ws.getCell(r, c).border = ALL_THIN_BORDERS;
    }
  });

  // Outer medium borders around both summary cards
  applyBoxBorder(ws, 4, 8, 1, 5);
  applyBoxBorder(ws, 4, 8, 6, 10);

  // ---- ROW 9: SPACER ----
  ws.getRow(9).height = 12;

  // ---- ROW 10: SECTION HEADER ----
  ws.mergeCells(10, 1, 10, totalCols);
  const secHdr = ws.getCell(10, 1);
  secHdr.value = 'TRANSACTION DETAILS';
  secHdr.font = { name: FONT_FAMILY, size: 10.5, bold: true, color: { argb: PALETTE.brandDark } };
  secHdr.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.sectionBg } };
  secHdr.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(10).height = 24;
  for (let c = 1; c <= totalCols; c++) {
    ws.getCell(10, c).border = {
      top: mediumOuterSide,
      bottom: thinSide,
      left: c === 1 ? mediumOuterSide : undefined,
      right: c === totalCols ? mediumOuterSide : undefined,
    };
  }

  // ---- ROW 11: TABLE COLUMN HEADERS ----
  const headers: Array<{ label: string; align: ExcelJS.Alignment['horizontal'] }> = [
    { label: 'SL', align: 'center' },
    { label: 'Date', align: 'center' },
    { label: 'Time', align: 'center' },
    { label: 'Type', align: 'center' },
    { label: 'Category', align: 'left' },
    { label: 'Description', align: 'left' },
    { label: 'Payment', align: 'center' },
    { label: 'Amount (BDT)', align: 'right' },
    { label: 'Customer Name', align: 'left' },
    { label: 'Mobile Number', align: 'center' },
  ];

  headers.forEach((h, i) => {
    const cell = ws.getCell(11, i + 1);
    cell.value = h.label;
    cell.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: PALETTE.white } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.brandDark } };
    cell.alignment = {
      vertical: 'middle',
      horizontal: h.align,
      wrapText: true,
      indent: h.align === 'left' || h.align === 'right' ? 1 : 0,
    };
    cell.border = {
      top: mediumOuterSide,
      bottom: mediumOuterSide,
      left: i === 0 ? mediumOuterSide : { style: 'thin', color: { argb: 'FF2E5C52' } },
      right: i === totalCols - 1 ? mediumOuterSide : { style: 'thin', color: { argb: 'FF2E5C52' } },
    };
  });
  ws.getRow(11).height = 28;

  // ---- ROWS 12..: TRANSACTION DATA ----
  sorted.forEach((tx, idx) => {
    const r = dataStartRow + idx;
    const isSale = tx.type === 'sale';
    const bg = idx % 2 === 1 ? PALETTE.zebraBg : PALETTE.white;

    const dateStr = formatDateDisplay(tx.created_at);
    const timeStr = formatTimeDisplay(tx.created_at);
    const typeStr = isSale ? 'Sale' : 'Expense';
    const methodStr = paymentLabels[tx.payment_method] || tx.payment_method;
    const descStr = tx.description?.trim() || '-';
    const custStr = tx.customer_name?.trim() || '-';
    const phoneStr = tx.customer_phone?.trim() || '-';
    const amountVal = Number(tx.amount) || 0;

    const rowValues = [
      idx + 1,
      dateStr,
      timeStr,
      typeStr,
      tx.category,
      descStr,
      methodStr,
      amountVal,
      custStr,
      phoneStr,
    ];

    rowValues.forEach((val, cIdx) => {
      const cell = ws.getCell(r, cIdx + 1);
      cell.value = val;
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
      cell.border = {
        top: thinSide,
        bottom: thinSide,
        left: cIdx === 0 ? mediumOuterSide : thinSide,
        right: cIdx === totalCols - 1 ? mediumOuterSide : thinSide,
      };

      const col = cIdx + 1;
      if (col === 1 || col === 2 || col === 3 || col === 7 || col === 10) {
        cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: false };
        cell.font = {
          name: FONT_FAMILY,
          size: 9.5,
          color: { argb: val === '-' ? PALETTE.textMuted : PALETTE.textBody },
        };
      } else if (col === 4) {
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
        cell.font = {
          name: FONT_FAMILY,
          size: 9.5,
          bold: true,
          color: { argb: isSale ? PALETTE.textGreen : PALETTE.textRed },
        };
      } else if (col === 8) {
        cell.numFmt = '#,##0.00';
        cell.alignment = { vertical: 'middle', horizontal: 'right', indent: 1 };
        cell.font = {
          name: FONT_FAMILY,
          size: 10,
          bold: true,
          color: { argb: isSale ? PALETTE.textGreen : PALETTE.textRed },
        };
      } else {
        cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true, indent: 1 };
        cell.font = {
          name: FONT_FAMILY,
          size: 9.5,
          color: { argb: val === '-' ? PALETTE.textMuted : PALETTE.textBody },
        };
      }
    });

    // Dynamic width expansion for long fields
    colWidths[4] = Math.min(38, Math.max(colWidths[4], String(tx.category || '').length + 4));
    colWidths[5] = Math.min(44, Math.max(colWidths[5], descStr.length + 4));
    colWidths[8] = Math.min(28, Math.max(colWidths[8], custStr.length + 4));
    colWidths[9] = Math.min(20, Math.max(colWidths[9], phoneStr.length + 4));

    ws.getRow(r).height = estimateRowHeight([
      { text: tx.category, colWidth: colWidths[4] },
      { text: descStr, colWidth: colWidths[5] },
      { text: custStr, colWidth: colWidths[8] },
    ]);
  });

  // ---- ACCOUNTING TOTALS BLOCK (Sales / Expenses / Net Balance) ----
  const salesRow = dataEndRow + 1;
  const expRow = dataEndRow + 2;
  const netRow = dataEndRow + 3;

  const totalsSpec = [
    {
      row: salesRow,
      label: 'TOTAL SALES',
      formula: `SUMIF(D${dataStartRow}:D${dataEndRow},"Sale",H${dataStartRow}:H${dataEndRow})`,
      result: totalSales,
      color: PALETTE.textGreen,
      bg: PALETTE.metaBg,
      isNet: false,
    },
    {
      row: expRow,
      label: 'TOTAL EXPENSES',
      formula: `SUMIF(D${dataStartRow}:D${dataEndRow},"Expense",H${dataStartRow}:H${dataEndRow})`,
      result: totalExpense,
      color: PALETTE.textRed,
      bg: PALETTE.metaBg,
      isNet: false,
    },
    {
      row: netRow,
      label: 'NET BALANCE (Sales - Expenses)',
      formula: `H${salesRow}-H${expRow}`,
      result: netBalance,
      color: netBalance >= 0 ? PALETTE.textGreen : PALETTE.textRed,
      bg: PALETTE.totalBg,
      isNet: true,
    },
  ];

  totalsSpec.forEach((t, i) => {
    ws.mergeCells(t.row, 1, t.row, 7);
    ws.mergeCells(t.row, 9, t.row, 10);

    const labelCell = ws.getCell(t.row, 1);
    labelCell.value = t.label;
    labelCell.font = { name: FONT_FAMILY, size: t.isNet ? 10.5 : 9.5, bold: true, color: { argb: PALETTE.textDark } };
    labelCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: t.bg } };
    labelCell.alignment = { vertical: 'middle', horizontal: 'right', indent: 1 };

    const amtCell = ws.getCell(t.row, 8);
    amtCell.value = { formula: t.formula, result: t.result };
    amtCell.numFmt = '#,##0.00';
    amtCell.font = { name: FONT_FAMILY, size: t.isNet ? 11 : 10, bold: true, color: { argb: t.color } };
    amtCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: t.bg } };
    amtCell.alignment = { vertical: 'middle', horizontal: 'right', indent: 1 };

    const noteCell = ws.getCell(t.row, 9);
    noteCell.value = t.isNet
      ? netBalance >= 0
        ? 'Net Profit'
        : 'Net Deficit'
      : i === 0
      ? `${sorted.filter((x) => x.type === 'sale').length} sales`
      : `${sorted.filter((x) => x.type === 'expense').length} expenses`;
    noteCell.font = {
      name: FONT_FAMILY,
      size: 9.5,
      bold: t.isNet,
      italic: !t.isNet,
      color: { argb: t.isNet ? t.color : PALETTE.textMuted },
    };
    noteCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: t.bg } };
    noteCell.alignment = { vertical: 'middle', horizontal: 'center' };

    for (let c = 1; c <= totalCols; c++) {
      ws.getCell(t.row, c).border = {
        top: i === 0 || t.isNet ? mediumOuterSide : thinSide,
        bottom: t.isNet ? doubleBottomSide : thinSide,
        left: c === 1 ? mediumOuterSide : thinSide,
        right: c === totalCols ? mediumOuterSide : thinSide,
      };
    }
    ws.getRow(t.row).height = t.isNet ? 26 : 22;
  });

  // ---- FOOTER NOTE ----
  const footerSpacer = netRow + 1;
  ws.getRow(footerSpacer).height = 8;

  const footerRow = netRow + 2;
  ws.mergeCells(footerRow, 1, footerRow, totalCols);
  const footerCell = ws.getCell(footerRow, 1);
  footerCell.value = `Prepared by: ${shopName}   •   Generated on: ${generatedAt}   •   All monetary values are in Bangladeshi Taka (BDT ৳)`;
  footerCell.font = { name: FONT_FAMILY, size: 8.5, italic: true, color: { argb: PALETTE.textMuted } };
  footerCell.alignment = { vertical: 'middle', horizontal: 'center' };
  ws.getRow(footerRow).height = 18;

  // Apply finalized widths
  colWidths.forEach((w, i) => {
    ws.getColumn(i + 1).width = w;
  });

  // AutoFilter on ledger table only (keeps totals row intact when sorting/filtering)
  ws.autoFilter = {
    from: { row: 11, column: 1 },
    to: { row: dataEndRow, column: totalCols },
  };

  // Repeat header row when printed across multiple pages
  ws.pageSetup.printTitlesRow = '11:11';
  ws.pageSetup.printArea = `A1:J${footerRow}`;

  return wb;
}

export async function downloadAccountsLedgerExcel(
  transactions: Transaction[],
  shopName: string = 'Online Sheba'
): Promise<void> {
  if (transactions.length === 0) return;
  const wb = await buildAccountsLedgerWorkbook(transactions, shopName);
  const buffer = await wb.xlsx.writeBuffer();
  const todayStr = new Date().toISOString().slice(0, 10);
  const cleanShop = safeFilePart(shopName);
  triggerWorkbookDownload(buffer, `${cleanShop}_Accounts_Ledger_${todayStr}.xlsx`);
}

// ---------------- MFS AGENT LEDGER ----------------

export async function buildAgentLedgerWorkbook(
  transactions: AgentTransaction[],
  shopName: string = 'Online Sheba',
  dateLabel?: string
): Promise<ExcelJS.Workbook> {
  const wb = new ExcelJS.Workbook();
  wb.creator = shopName;
  wb.created = new Date();
  wb.title = `${shopName} - MFS Agent Ledger`;

  const ws = wb.addWorksheet('Agent Ledger', {
    views: [{ state: 'frozen', ySplit: 13, showGridLines: false }],
    pageSetup: {
      paperSize: 9, // A4
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      horizontalCentered: true,
      margins: { left: 0.3, right: 0.3, top: 0.45, bottom: 0.45, header: 0.2, footer: 0.2 },
    },
  });

  const sorted = [...transactions].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );

  const typeLabels: Record<string, string> = {
    cash_in: 'Cash In',
    cash_out: 'Cash Out',
    bill_pay: 'Bill Pay',
    dsr_balance_in: 'DSR Load',
    balance_adjustment: 'Adjustment',
  };

  const providerLabels: Record<string, string> = {
    bkash: 'bKash',
    nagad: 'Nagad',
    rocket: 'Rocket',
    upay: 'Upay',
  };

  const colWidths = [7, 14, 11, 12, 14, 16, 15, 16, 18, 18, 22, 22];
  ws.columns = colWidths.map((w) => ({ width: w }));

  const totalCols = 12;
  const generatedAt = formatGeneratedTimestamp();
  const periodLabel = dateLabel
    ? dateLabel.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
    : inferPeriodLabel(sorted.map((t) => t.created_at));

  const dataStartRow = 14;
  const dataEndRow = dataStartRow + sorted.length - 1;

  const totalAmount = sorted.reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const totalCommission = sorted.reduce((s, t) => s + (Number(t.commission) || 0), 0);
  const totalCashIn = sorted.filter((t) => t.type === 'cash_in').reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const totalCashOut = sorted.filter((t) => t.type === 'cash_out').reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const totalBillPay = sorted.filter((t) => t.type === 'bill_pay').reduce((s, t) => s + (Number(t.amount) || 0), 0);

  const allProviders = ['bkash', 'nagad', 'rocket', 'upay'] as const;
  const providerRows = allProviders.map((p) => {
    const label = providerLabels[p];
    const items = sorted.filter((t) => t.provider === p);
    return {
      label,
      cashIn: items.filter((t) => t.type === 'cash_in').reduce((s, t) => s + (Number(t.amount) || 0), 0),
      cashOut: items.filter((t) => t.type === 'cash_out').reduce((s, t) => s + (Number(t.amount) || 0), 0),
      billPay: items.filter((t) => t.type === 'bill_pay').reduce((s, t) => s + (Number(t.amount) || 0), 0),
      commission: items.reduce((s, t) => s + (Number(t.commission) || 0), 0),
      total: items.reduce((s, t) => s + (Number(t.amount) || 0), 0),
    };
  });

  // ---- ROW 1: TITLE BANNER ----
  ws.mergeCells(1, 1, 1, totalCols);
  const titleCell = ws.getCell(1, 1);
  titleCell.value = `${shopName.toUpperCase()}  —  MFS AGENT LEDGER REPORT`;
  titleCell.font = { name: FONT_FAMILY, size: 15, bold: true, color: { argb: PALETTE.white } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.brandDark } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'center' };
  ws.getRow(1).height = 36;
  applyOuterBorderToRange(ws, 1, 1, 1, totalCols);

  // ---- ROW 2: REPORT META BAR ----
  ws.mergeCells(2, 1, 2, totalCols);
  const metaCell = ws.getCell(2, 1);
  metaCell.value = `Period: ${periodLabel}   |   Generated: ${generatedAt}   |   Currency: BDT (৳)   |   Total Entries: ${sorted.length}`;
  metaCell.font = { name: FONT_FAMILY, size: 9.5, color: { argb: PALETTE.textBody } };
  metaCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.metaBg } };
  metaCell.alignment = { vertical: 'middle', horizontal: 'center' };
  ws.getRow(2).height = 22;
  applyOuterBorderToRange(ws, 2, 2, 1, totalCols);

  // ---- ROW 3: SPACER ----
  ws.getRow(3).height = 10;

  // ---- ROWS 4-10: SIDE-BY-SIDE SUMMARY CARDS ----
  // Left Card: AGENT SUMMARY (Cols A-F)
  ws.mergeCells('A4:F4');
  const leftHdr = ws.getCell('A4');
  leftHdr.value = 'AGENT LEDGER SUMMARY (BDT)';
  leftHdr.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: PALETTE.white } };
  leftHdr.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.brandMid } };
  leftHdr.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

  // Right Card: PROVIDER BREAKDOWN (Cols G-L)
  ws.mergeCells('G4:L4');
  const rightHdr = ws.getCell('G4');
  rightHdr.value = 'PROVIDER BREAKDOWN (BDT)';
  rightHdr.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: PALETTE.white } };
  rightHdr.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.brandMid } };
  rightHdr.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(4).height = 24;

  const summaryRows = [
    {
      row: 5,
      label: 'Total Volume (মোট লেনদেন)',
      formula: `SUM(F${dataStartRow}:F${dataEndRow})`,
      result: totalAmount,
      numFmt: '#,##0.00',
      color: PALETTE.textDark,
    },
    {
      row: 6,
      label: 'Total Cash In (ক্যাশ ইন)',
      formula: `SUMIF(E${dataStartRow}:E${dataEndRow},"Cash In",F${dataStartRow}:F${dataEndRow})`,
      result: totalCashIn,
      numFmt: '#,##0.00',
      color: PALETTE.textGreen,
    },
    {
      row: 7,
      label: 'Total Cash Out (ক্যাশ আউট)',
      formula: `SUMIF(E${dataStartRow}:E${dataEndRow},"Cash Out",F${dataStartRow}:F${dataEndRow})`,
      result: totalCashOut,
      numFmt: '#,##0.00',
      color: PALETTE.textRed,
    },
    {
      row: 8,
      label: 'Total Bill Pay (বিল পে)',
      formula: `SUMIF(E${dataStartRow}:E${dataEndRow},"Bill Pay",F${dataStartRow}:F${dataEndRow})`,
      result: totalBillPay,
      numFmt: '#,##0.00',
      color: PALETTE.textBlue,
    },
    {
      row: 9,
      label: 'Total Transactions (মোট এন্ট্রি)',
      formula: `COUNTA(A${dataStartRow}:A${dataEndRow})`,
      result: sorted.length,
      numFmt: '#,##0',
      color: PALETTE.textDark,
    },
    {
      row: 10,
      label: 'Total Commission Earned (মোট কমিশন)',
      formula: `SUM(G${dataStartRow}:G${dataEndRow})`,
      result: totalCommission,
      numFmt: '#,##0.00',
      color: PALETTE.textGreen,
      isHighlight: true,
    },
  ];

  for (const s of summaryRows) {
    ws.mergeCells(s.row, 1, s.row, 4);
    ws.mergeCells(s.row, 5, s.row, 6);
    const bg = s.isHighlight ? PALETTE.totalBg : s.row % 2 === 0 ? PALETTE.zebraBg : PALETTE.white;

    const lCell = ws.getCell(s.row, 1);
    lCell.value = s.label;
    lCell.font = { name: FONT_FAMILY, size: 9.5, bold: Boolean(s.isHighlight), color: { argb: PALETTE.textDark } };
    lCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
    lCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

    const vCell = ws.getCell(s.row, 5);
    vCell.value = { formula: s.formula, result: s.result };
    vCell.numFmt = s.numFmt;
    vCell.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: s.color } };
    vCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
    vCell.alignment = { vertical: 'middle', horizontal: 'right', indent: 1 };

    for (let c = 1; c <= 6; c++) {
      ws.getCell(s.row, c).border = s.isHighlight
        ? { top: thinSide, bottom: doubleBottomSide, left: thinSide, right: thinSide }
        : ALL_THIN_BORDERS;
    }
    ws.getRow(s.row).height = 22;
  }

  // Right Card Sub-Header Row 5 (Cols G-L)
  const pCols: Array<{ col: number; label: string; align: ExcelJS.Alignment['horizontal'] }> = [
    { col: 7, label: 'Provider', align: 'center' },
    { col: 8, label: 'Cash In', align: 'right' },
    { col: 9, label: 'Cash Out', align: 'right' },
    { col: 10, label: 'Bill Pay', align: 'right' },
    { col: 11, label: 'Commission', align: 'right' },
    { col: 12, label: 'Total Vol.', align: 'right' },
  ];
  for (const h of pCols) {
    const c = ws.getCell(5, h.col);
    c.value = h.label;
    c.font = { name: FONT_FAMILY, size: 9.5, bold: true, color: { argb: PALETTE.textDark } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.sectionBg } };
    c.alignment = { vertical: 'middle', horizontal: h.align, indent: h.align === 'right' ? 1 : 0 };
    c.border = ALL_THIN_BORDERS;
  }

  // Right Card Data Rows (Rows 6-9: bKash, Nagad, Rocket, Upay)
  providerRows.forEach((p, i) => {
    const r = 6 + i;
    const bg = i % 2 === 1 ? PALETTE.zebraBg : PALETTE.white;

    const pCell = ws.getCell(r, 7);
    pCell.value = p.label;
    pCell.font = { name: FONT_FAMILY, size: 9.5, bold: true, color: { argb: PALETTE.textBody } };
    pCell.alignment = { vertical: 'middle', horizontal: 'center' };
    pCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
    pCell.border = ALL_THIN_BORDERS;

    const metrics = [
      { col: 8, formula: `SUMIFS(F${dataStartRow}:F${dataEndRow},D${dataStartRow}:D${dataEndRow},"${p.label}",E${dataStartRow}:E${dataEndRow},"Cash In")`, val: p.cashIn, color: PALETTE.textGreen },
      { col: 9, formula: `SUMIFS(F${dataStartRow}:F${dataEndRow},D${dataStartRow}:D${dataEndRow},"${p.label}",E${dataStartRow}:E${dataEndRow},"Cash Out")`, val: p.cashOut, color: PALETTE.textRed },
      { col: 10, formula: `SUMIFS(F${dataStartRow}:F${dataEndRow},D${dataStartRow}:D${dataEndRow},"${p.label}",E${dataStartRow}:E${dataEndRow},"Bill Pay")`, val: p.billPay, color: PALETTE.textBlue },
      { col: 11, formula: `SUMIF(D${dataStartRow}:D${dataEndRow},"${p.label}",G${dataStartRow}:G${dataEndRow})`, val: p.commission, color: PALETTE.textGreen },
      { col: 12, formula: `SUMIF(D${dataStartRow}:D${dataEndRow},"${p.label}",F${dataStartRow}:F${dataEndRow})`, val: p.total, color: PALETTE.textDark },
    ];

    for (const m of metrics) {
      const cell = ws.getCell(r, m.col);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
      cell.border = ALL_THIN_BORDERS;
      cell.value = { formula: m.formula, result: m.val };
      cell.numFmt = '#,##0.00';
      cell.font = { name: FONT_FAMILY, size: 9.5, bold: m.col === 12, color: { argb: m.color } };
      cell.alignment = { vertical: 'middle', horizontal: 'right', indent: 1 };
    }
  });

  // Right Card Total Row (Row 10)
  const ptLabel = ws.getCell(10, 7);
  ptLabel.value = 'TOTAL';
  ptLabel.font = { name: FONT_FAMILY, size: 9.5, bold: true, color: { argb: PALETTE.textDark } };
  ptLabel.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.totalBg } };
  ptLabel.alignment = { vertical: 'middle', horizontal: 'center' };
  ptLabel.border = { top: thinSide, bottom: doubleBottomSide, left: thinSide, right: thinSide };

  const rightTotalCols: Array<{ col: number; formula: string; result: number; color: string }> = [
    { col: 8, formula: `SUMIF(E${dataStartRow}:E${dataEndRow},"Cash In",F${dataStartRow}:F${dataEndRow})`, result: totalCashIn, color: PALETTE.textGreen },
    { col: 9, formula: `SUMIF(E${dataStartRow}:E${dataEndRow},"Cash Out",F${dataStartRow}:F${dataEndRow})`, result: totalCashOut, color: PALETTE.textRed },
    { col: 10, formula: `SUMIF(E${dataStartRow}:E${dataEndRow},"Bill Pay",F${dataStartRow}:F${dataEndRow})`, result: totalBillPay, color: PALETTE.textBlue },
    { col: 11, formula: `SUM(G${dataStartRow}:G${dataEndRow})`, result: totalCommission, color: PALETTE.textGreen },
    { col: 12, formula: `SUM(F${dataStartRow}:F${dataEndRow})`, result: totalAmount, color: PALETTE.textDark },
  ];
  for (const rt of rightTotalCols) {
    const cell = ws.getCell(10, rt.col);
    cell.value = { formula: rt.formula, result: rt.result };
    cell.numFmt = '#,##0.00';
    cell.font = { name: FONT_FAMILY, size: 9.5, bold: true, color: { argb: rt.color } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.totalBg } };
    cell.alignment = { vertical: 'middle', horizontal: 'right', indent: 1 };
    cell.border = { top: thinSide, bottom: doubleBottomSide, left: thinSide, right: thinSide };
  }

  applyBoxBorder(ws, 4, 10, 1, 6, true);
  applyBoxBorder(ws, 4, 10, 7, 12, true);

  // ---- ROW 11: SPACER ----
  ws.getRow(11).height = 12;

  // ---- ROW 12: SECTION HEADER ----
  ws.mergeCells(12, 1, 12, totalCols);
  const secHdr = ws.getCell(12, 1);
  secHdr.value = 'AGENT TRANSACTION DETAILS';
  secHdr.font = { name: FONT_FAMILY, size: 10.5, bold: true, color: { argb: PALETTE.brandDark } };
  secHdr.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.sectionBg } };
  secHdr.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(12).height = 24;
  for (let c = 1; c <= totalCols; c++) {
    ws.getCell(12, c).border = {
      top: mediumOuterSide,
      bottom: thinSide,
      left: c === 1 ? mediumOuterSide : undefined,
      right: c === totalCols ? mediumOuterSide : undefined,
    };
  }

  // ---- ROW 13: TABLE COLUMN HEADERS ----
  const headers: Array<{ label: string; align: ExcelJS.Alignment['horizontal'] }> = [
    { label: 'SL', align: 'center' },
    { label: 'Date', align: 'center' },
    { label: 'Time', align: 'center' },
    { label: 'Provider', align: 'center' },
    { label: 'Type', align: 'center' },
    { label: 'Amount (BDT)', align: 'right' },
    { label: 'Commission (BDT)', align: 'right' },
    { label: 'Mobile Number', align: 'center' },
    { label: 'Customer Name', align: 'left' },
    { label: 'TrxID', align: 'center' },
    { label: 'Bill Info', align: 'left' },
    { label: 'Note', align: 'left' },
  ];

  headers.forEach((h, i) => {
    const cell = ws.getCell(13, i + 1);
    cell.value = h.label;
    cell.font = { name: FONT_FAMILY, size: 9.5, bold: true, color: { argb: PALETTE.white } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.brandDark } };
    cell.alignment = {
      vertical: 'middle',
      horizontal: h.align,
      wrapText: true,
      indent: h.align === 'left' || h.align === 'right' ? 1 : 0,
    };
    cell.border = {
      top: mediumOuterSide,
      bottom: mediumOuterSide,
      left: i === 0 ? mediumOuterSide : { style: 'thin', color: { argb: 'FF2E5C52' } },
      right: i === totalCols - 1 ? mediumOuterSide : { style: 'thin', color: { argb: 'FF2E5C52' } },
    };
  });
  ws.getRow(13).height = 28;

  // ---- ROWS 14..: AGENT TRANSACTION DATA ----
  sorted.forEach((at, idx) => {
    const r = dataStartRow + idx;
    const bg = idx % 2 === 1 ? PALETTE.zebraBg : PALETTE.white;

    const dateStr = formatDateDisplay(at.created_at);
    const timeStr = formatTimeDisplay(at.created_at);
    const providerStr = providerLabels[at.provider] || String(at.provider).toUpperCase();
    const typeStr = typeLabels[at.type] || at.type;
    const amountVal = Number(at.amount) || 0;
    const commVal = Number(at.commission) || 0;
    const phoneStr = at.customer_phone?.trim() || '-';
    const custStr = at.customer_name?.trim() || '-';
    const trxStr = at.trx_id?.trim() || '-';
    const billStr = at.bill_type ? `${at.bill_type}${at.bill_number ? ` (${at.bill_number})` : ''}` : '-';
    const noteStr = at.note?.trim() || '-';

    const typeColor =
      at.type === 'cash_in'
        ? PALETTE.textGreen
        : at.type === 'cash_out'
        ? PALETTE.textRed
        : at.type === 'bill_pay'
        ? PALETTE.textBlue
        : PALETTE.textDark;

    const rowValues = [
      idx + 1,
      dateStr,
      timeStr,
      providerStr,
      typeStr,
      amountVal,
      commVal,
      phoneStr,
      custStr,
      trxStr,
      billStr,
      noteStr,
    ];

    rowValues.forEach((val, cIdx) => {
      const cell = ws.getCell(r, cIdx + 1);
      cell.value = val;
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
      cell.border = {
        top: thinSide,
        bottom: thinSide,
        left: cIdx === 0 ? mediumOuterSide : thinSide,
        right: cIdx === totalCols - 1 ? mediumOuterSide : thinSide,
      };

      const col = cIdx + 1;
      if (col === 1 || col === 2 || col === 3 || col === 8 || col === 10) {
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
        cell.font = {
          name: FONT_FAMILY,
          size: 9.5,
          color: { argb: val === '-' ? PALETTE.textMuted : PALETTE.textBody },
        };
      } else if (col === 4) {
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
        cell.font = { name: FONT_FAMILY, size: 9.5, bold: true, color: { argb: PALETTE.textDark } };
      } else if (col === 5) {
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
        cell.font = { name: FONT_FAMILY, size: 9.5, bold: true, color: { argb: typeColor } };
      } else if (col === 6) {
        cell.numFmt = '#,##0.00';
        cell.alignment = { vertical: 'middle', horizontal: 'right', indent: 1 };
        cell.font = { name: FONT_FAMILY, size: 9.5, bold: true, color: { argb: PALETTE.textDark } };
      } else if (col === 7) {
        cell.numFmt = '#,##0.00';
        cell.alignment = { vertical: 'middle', horizontal: 'right', indent: 1 };
        cell.font = {
          name: FONT_FAMILY,
          size: 9.5,
          bold: commVal > 0,
          color: { argb: commVal > 0 ? PALETTE.textGreen : PALETTE.textMuted },
        };
      } else {
        cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true, indent: 1 };
        cell.font = {
          name: FONT_FAMILY,
          size: 9.5,
          color: { argb: val === '-' ? PALETTE.textMuted : PALETTE.textBody },
        };
      }
    });

    colWidths[8] = Math.min(26, Math.max(colWidths[8], custStr.length + 4));
    colWidths[9] = Math.min(24, Math.max(colWidths[9], trxStr.length + 4));
    colWidths[10] = Math.min(30, Math.max(colWidths[10], billStr.length + 4));
    colWidths[11] = Math.min(34, Math.max(colWidths[11], noteStr.length + 4));

    ws.getRow(r).height = estimateRowHeight([
      { text: custStr, colWidth: colWidths[8] },
      { text: billStr, colWidth: colWidths[10] },
      { text: noteStr, colWidth: colWidths[11] },
    ]);
  });

  // ---- TOTALS ROW (Double-underlined accounting finish) ----
  const totalRow = dataEndRow + 1;
  ws.mergeCells(totalRow, 1, totalRow, 5);
  ws.mergeCells(totalRow, 8, totalRow, 12);

  const totLbl = ws.getCell(totalRow, 1);
  totLbl.value = 'GRAND TOTAL';
  totLbl.font = { name: FONT_FAMILY, size: 10.5, bold: true, color: { argb: PALETTE.textDark } };
  totLbl.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.totalBg } };
  totLbl.alignment = { vertical: 'middle', horizontal: 'right', indent: 1 };

  const totAmt = ws.getCell(totalRow, 6);
  totAmt.value = { formula: `SUM(F${dataStartRow}:F${dataEndRow})`, result: totalAmount };
  totAmt.numFmt = '#,##0.00';
  totAmt.font = { name: FONT_FAMILY, size: 10.5, bold: true, color: { argb: PALETTE.textDark } };
  totAmt.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.totalBg } };
  totAmt.alignment = { vertical: 'middle', horizontal: 'right', indent: 1 };

  const totComm = ws.getCell(totalRow, 7);
  totComm.value = { formula: `SUM(G${dataStartRow}:G${dataEndRow})`, result: totalCommission };
  totComm.numFmt = '#,##0.00';
  totComm.font = { name: FONT_FAMILY, size: 10.5, bold: true, color: { argb: PALETTE.textGreen } };
  totComm.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.totalBg } };
  totComm.alignment = { vertical: 'middle', horizontal: 'right', indent: 1 };

  const totCount = ws.getCell(totalRow, 8);
  totCount.value = `Total ${sorted.length} Transaction${sorted.length === 1 ? '' : 's'}`;
  totCount.font = { name: FONT_FAMILY, size: 9.5, italic: true, color: { argb: PALETTE.textMuted } };
  totCount.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.totalBg } };
  totCount.alignment = { vertical: 'middle', horizontal: 'center' };

  for (let c = 1; c <= totalCols; c++) {
    ws.getCell(totalRow, c).border = {
      top: mediumOuterSide,
      bottom: doubleBottomSide,
      left: c === 1 ? mediumOuterSide : thinSide,
      right: c === totalCols ? mediumOuterSide : thinSide,
    };
  }
  ws.getRow(totalRow).height = 26;

  // ---- FOOTER NOTE ----
  ws.getRow(totalRow + 1).height = 8;
  const footerRow = totalRow + 2;
  ws.mergeCells(footerRow, 1, footerRow, totalCols);
  const footerCell = ws.getCell(footerRow, 1);
  footerCell.value = `Prepared by: ${shopName}   •   Generated on: ${generatedAt}   •   All monetary values are in Bangladeshi Taka (BDT ৳)`;
  footerCell.font = { name: FONT_FAMILY, size: 8.5, italic: true, color: { argb: PALETTE.textMuted } };
  footerCell.alignment = { vertical: 'middle', horizontal: 'center' };
  ws.getRow(footerRow).height = 18;

  // Finalize column widths
  colWidths.forEach((w, i) => {
    ws.getColumn(i + 1).width = w;
  });

  // AutoFilter & Print Setup
  ws.autoFilter = {
    from: { row: 13, column: 1 },
    to: { row: dataEndRow, column: totalCols },
  };
  ws.pageSetup.printTitlesRow = '13:13';
  ws.pageSetup.printArea = `A1:L${footerRow}`;

  return wb;
}

export async function downloadAgentLedgerExcel(
  transactions: AgentTransaction[],
  shopName: string = 'Online Sheba',
  dateLabel?: string
): Promise<void> {
  if (transactions.length === 0) return;
  const wb = await buildAgentLedgerWorkbook(transactions, shopName, dateLabel);
  const buffer = await wb.xlsx.writeBuffer();
  const todayStr = dateLabel ? safeFilePart(dateLabel) : new Date().toISOString().slice(0, 10);
  const cleanShop = safeFilePart(shopName);
  triggerWorkbookDownload(buffer, `${cleanShop}_Agent_Ledger_${todayStr}.xlsx`);
}

// ---------------- DAILY CASH BOX LEDGER ----------------

export async function buildCashBoxWorkbook(
  entries: CashBoxEntry[],
  shopName: string = 'Online Sheba'
): Promise<ExcelJS.Workbook> {
  const wb = new ExcelJS.Workbook();
  wb.creator = shopName;
  wb.created = new Date();
  wb.title = `${shopName} - Daily Cash Box Statement`;

  const ws = wb.addWorksheet('Cash Box', {
    views: [{ state: 'frozen', ySplit: 10, showGridLines: false }],
    pageSetup: {
      paperSize: 9,
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      horizontalCentered: true,
      margins: { left: 0.35, right: 0.35, top: 0.45, bottom: 0.45, header: 0.2, footer: 0.2 },
    },
  });

  // Sort chronologically for running balance accuracy
  const sorted = [...entries].sort((a, b) => {
    const cmp = a.entry_date.localeCompare(b.entry_date);
    if (cmp !== 0) return cmp;
    return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
  });

  const colWidths = [8, 15, 13, 14, 34, 16, 16, 18];
  ws.columns = colWidths.map((w) => ({ width: w }));
  const totalCols = 8;
  const generatedAt = formatGeneratedTimestamp();

  const totalDeposits = sorted
    .filter((e) => e.type === 'deposit' || e.type === 'opening')
    .reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const totalWithdrawals = sorted
    .filter((e) => e.type === 'withdraw')
    .reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const currentBalance = totalDeposits - totalWithdrawals;

  const dataStartRow = 11;
  const dataEndRow = dataStartRow + sorted.length - 1;

  // Title Banner
  ws.mergeCells(1, 1, 1, totalCols);
  const titleCell = ws.getCell(1, 1);
  titleCell.value = `${shopName.toUpperCase()}  —  DAILY CASH BOX STATEMENT`;
  titleCell.font = { name: FONT_FAMILY, size: 15, bold: true, color: { argb: PALETTE.white } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.brandDark } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'center' };
  ws.getRow(1).height = 36;
  applyOuterBorderToRange(ws, 1, 1, 1, totalCols);

  // Meta Bar
  ws.mergeCells(2, 1, 2, totalCols);
  const metaCell = ws.getCell(2, 1);
  metaCell.value = `Generated: ${generatedAt}   |   Currency: BDT (৳)   |   Total Entries: ${sorted.length}`;
  metaCell.font = { name: FONT_FAMILY, size: 9.5, color: { argb: PALETTE.textBody } };
  metaCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.metaBg } };
  metaCell.alignment = { vertical: 'middle', horizontal: 'center' };
  ws.getRow(2).height = 22;
  applyOuterBorderToRange(ws, 2, 2, 1, totalCols);

  ws.getRow(3).height = 10;

  // Summary Card (A4:H7)
  ws.mergeCells('A4:H4');
  const sumHdr = ws.getCell('A4');
  sumHdr.value = 'CASH BOX SUMMARY (BDT)';
  sumHdr.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: PALETTE.white } };
  sumHdr.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.brandMid } };
  sumHdr.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(4).height = 24;

  const summaryItems = [
    { row: 5, label: 'Total Deposited & Opening (মোট জমা)', formula: `SUM(F${dataStartRow}:F${dataEndRow})`, val: totalDeposits, color: PALETTE.textGreen },
    { row: 6, label: 'Total Withdrawn (মোট উত্তোলন)', formula: `SUM(G${dataStartRow}:G${dataEndRow})`, val: totalWithdrawals, color: PALETTE.textRed },
    { row: 7, label: 'Current Cash Box Balance (বর্তমান জমা ব্যালেন্স)', formula: 'F5-F6', val: currentBalance, color: currentBalance >= 0 ? PALETTE.textGreen : PALETTE.textRed, isNet: true },
  ];

  for (const s of summaryItems) {
    ws.mergeCells(s.row, 1, s.row, 5);
    ws.mergeCells(s.row, 6, s.row, 8);
    const bg = s.isNet ? PALETTE.totalBg : s.row % 2 === 0 ? PALETTE.zebraBg : PALETTE.white;

    const l = ws.getCell(s.row, 1);
    l.value = s.label;
    l.font = { name: FONT_FAMILY, size: 10, bold: Boolean(s.isNet), color: { argb: PALETTE.textDark } };
    l.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
    l.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

    const v = ws.getCell(s.row, 6);
    v.value = { formula: s.formula, result: s.val };
    v.numFmt = '#,##0.00';
    v.font = { name: FONT_FAMILY, size: s.isNet ? 11 : 10, bold: true, color: { argb: s.color } };
    v.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
    v.alignment = { vertical: 'middle', horizontal: 'right', indent: 1 };

    for (let c = 1; c <= totalCols; c++) {
      ws.getCell(s.row, c).border = s.isNet
        ? { top: thinSide, bottom: doubleBottomSide, left: thinSide, right: thinSide }
        : ALL_THIN_BORDERS;
    }
    ws.getRow(s.row).height = s.isNet ? 25 : 22;
  }
  applyBoxBorder(ws, 4, 7, 1, totalCols, true);

  ws.getRow(8).height = 12;

  // Section Header
  ws.mergeCells(9, 1, 9, totalCols);
  const secHdr = ws.getCell(9, 1);
  secHdr.value = 'CASH BOX TRANSACTION HISTORY';
  secHdr.font = { name: FONT_FAMILY, size: 10.5, bold: true, color: { argb: PALETTE.brandDark } };
  secHdr.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.sectionBg } };
  secHdr.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(9).height = 24;
  for (let c = 1; c <= totalCols; c++) {
    ws.getCell(9, c).border = {
      top: mediumOuterSide,
      bottom: thinSide,
      left: c === 1 ? mediumOuterSide : undefined,
      right: c === totalCols ? mediumOuterSide : undefined,
    };
  }

  // Table Headers (Row 10)
  const headers: Array<{ label: string; align: ExcelJS.Alignment['horizontal'] }> = [
    { label: 'SL', align: 'center' },
    { label: 'Date', align: 'center' },
    { label: 'Time', align: 'center' },
    { label: 'Type', align: 'center' },
    { label: 'Note / Reason', align: 'left' },
    { label: 'Cash In (+)', align: 'right' },
    { label: 'Cash Out (-)', align: 'right' },
    { label: 'Running Balance', align: 'right' },
  ];

  headers.forEach((h, i) => {
    const cell = ws.getCell(10, i + 1);
    cell.value = h.label;
    cell.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: PALETTE.white } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.brandDark } };
    cell.alignment = {
      vertical: 'middle',
      horizontal: h.align,
      indent: h.align === 'left' || h.align === 'right' ? 1 : 0,
    };
    cell.border = {
      top: mediumOuterSide,
      bottom: mediumOuterSide,
      left: i === 0 ? mediumOuterSide : { style: 'thin', color: { argb: 'FF2E5C52' } },
      right: i === totalCols - 1 ? mediumOuterSide : { style: 'thin', color: { argb: 'FF2E5C52' } },
    };
  });
  ws.getRow(10).height = 26;

  // Data Rows with cumulative running balance
  let running = 0;
  sorted.forEach((entry, idx) => {
    const r = dataStartRow + idx;
    const isOut = entry.type === 'withdraw';
    const amt = Number(entry.amount) || 0;
    const inVal = isOut ? 0 : amt;
    const outVal = isOut ? amt : 0;
    running += inVal - outVal;
    const bg = idx % 2 === 1 ? PALETTE.zebraBg : PALETTE.white;

    const typeText = entry.type === 'opening' ? 'Opening' : entry.type === 'deposit' ? 'Deposit' : 'Withdraw';

    const rowValues = [
      idx + 1,
      entry.entry_date,
      formatTimeDisplay(entry.created_at),
      typeText,
      entry.note || '-',
      inVal,
      outVal,
      running,
    ];

    rowValues.forEach((val, cIdx) => {
      const cell = ws.getCell(r, cIdx + 1);
      if (cIdx === 7) {
        cell.value =
          idx === 0
            ? { formula: `F${r}-G${r}`, result: running }
            : { formula: `H${r - 1}+F${r}-G${r}`, result: running };
      } else {
        cell.value = val;
      }
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
      cell.border = {
        top: thinSide,
        bottom: thinSide,
        left: cIdx === 0 ? mediumOuterSide : thinSide,
        right: cIdx === totalCols - 1 ? mediumOuterSide : thinSide,
      };

      const col = cIdx + 1;
      if (col <= 3) {
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
        cell.font = { name: FONT_FAMILY, size: 9.5, color: { argb: PALETTE.textBody } };
      } else if (col === 4) {
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
        cell.font = {
          name: FONT_FAMILY,
          size: 9.5,
          bold: true,
          color: { argb: isOut ? PALETTE.textRed : PALETTE.textGreen },
        };
      } else if (col === 5) {
        cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true, indent: 1 };
        cell.font = { name: FONT_FAMILY, size: 9.5, color: { argb: PALETTE.textBody } };
      } else if (col === 6) {
        cell.numFmt = '#,##0.00';
        cell.alignment = { vertical: 'middle', horizontal: 'right', indent: 1 };
        cell.font = {
          name: FONT_FAMILY,
          size: 9.5,
          bold: inVal > 0,
          color: { argb: inVal > 0 ? PALETTE.textGreen : PALETTE.textMuted },
        };
      } else if (col === 7) {
        cell.numFmt = '#,##0.00';
        cell.alignment = { vertical: 'middle', horizontal: 'right', indent: 1 };
        cell.font = {
          name: FONT_FAMILY,
          size: 9.5,
          bold: outVal > 0,
          color: { argb: outVal > 0 ? PALETTE.textRed : PALETTE.textMuted },
        };
      } else {
        cell.numFmt = '#,##0.00';
        cell.alignment = { vertical: 'middle', horizontal: 'right', indent: 1 };
        cell.font = {
          name: FONT_FAMILY,
          size: 9.5,
          bold: true,
          color: { argb: running >= 0 ? PALETTE.textDark : PALETTE.textRed },
        };
      }
    });

    colWidths[4] = Math.min(44, Math.max(colWidths[4], String(entry.note || '').length + 4));
    ws.getRow(r).height = estimateRowHeight([{ text: entry.note, colWidth: colWidths[4] }]);
  });

  // Totals Row
  const totalRow = dataEndRow + 1;
  ws.mergeCells(totalRow, 1, totalRow, 5);
  const totLbl = ws.getCell(totalRow, 1);
  totLbl.value = 'TOTAL / CLOSING BALANCE';
  totLbl.font = { name: FONT_FAMILY, size: 10.5, bold: true, color: { argb: PALETTE.textDark } };
  totLbl.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.totalBg } };
  totLbl.alignment = { vertical: 'middle', horizontal: 'right', indent: 1 };

  const totIn = ws.getCell(totalRow, 6);
  totIn.value = { formula: `SUM(F${dataStartRow}:F${dataEndRow})`, result: totalDeposits };
  totIn.numFmt = '#,##0.00';
  totIn.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: PALETTE.textGreen } };
  totIn.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.totalBg } };
  totIn.alignment = { vertical: 'middle', horizontal: 'right', indent: 1 };

  const totOut = ws.getCell(totalRow, 7);
  totOut.value = { formula: `SUM(G${dataStartRow}:G${dataEndRow})`, result: totalWithdrawals };
  totOut.numFmt = '#,##0.00';
  totOut.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: PALETTE.textRed } };
  totOut.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.totalBg } };
  totOut.alignment = { vertical: 'middle', horizontal: 'right', indent: 1 };

  const totBal = ws.getCell(totalRow, 8);
  totBal.value = { formula: `F${totalRow}-G${totalRow}`, result: currentBalance };
  totBal.numFmt = '#,##0.00';
  totBal.font = {
    name: FONT_FAMILY,
    size: 10.5,
    bold: true,
    color: { argb: currentBalance >= 0 ? PALETTE.textGreen : PALETTE.textRed },
  };
  totBal.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.totalBg } };
  totBal.alignment = { vertical: 'middle', horizontal: 'right', indent: 1 };

  for (let c = 1; c <= totalCols; c++) {
    ws.getCell(totalRow, c).border = {
      top: mediumOuterSide,
      bottom: doubleBottomSide,
      left: c === 1 ? mediumOuterSide : thinSide,
      right: c === totalCols ? mediumOuterSide : thinSide,
    };
  }
  ws.getRow(totalRow).height = 26;

  // Footer
  ws.getRow(totalRow + 1).height = 8;
  const footerRow = totalRow + 2;
  ws.mergeCells(footerRow, 1, footerRow, totalCols);
  const fCell = ws.getCell(footerRow, 1);
  fCell.value = `Prepared by: ${shopName}   •   Generated on: ${generatedAt}   •   All monetary values are in Bangladeshi Taka (BDT ৳)`;
  fCell.font = { name: FONT_FAMILY, size: 8.5, italic: true, color: { argb: PALETTE.textMuted } };
  fCell.alignment = { vertical: 'middle', horizontal: 'center' };
  ws.getRow(footerRow).height = 18;

  colWidths.forEach((w, i) => {
    ws.getColumn(i + 1).width = w;
  });

  ws.autoFilter = {
    from: { row: 10, column: 1 },
    to: { row: dataEndRow, column: totalCols },
  };
  ws.pageSetup.printTitlesRow = '10:10';
  ws.pageSetup.printArea = `A1:H${footerRow}`;

  return wb;
}

export async function downloadCashBoxExcel(
  entries: CashBoxEntry[],
  shopName: string = 'Online Sheba'
): Promise<void> {
  if (entries.length === 0) return;
  const wb = await buildCashBoxWorkbook(entries, shopName);
  const buffer = await wb.xlsx.writeBuffer();
  const todayStr = new Date().toISOString().slice(0, 10);
  const cleanShop = safeFilePart(shopName);
  triggerWorkbookDownload(buffer, `${cleanShop}_Cash_Box_${todayStr}.xlsx`);
}
