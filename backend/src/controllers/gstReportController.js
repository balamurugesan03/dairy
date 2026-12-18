import mongoose from 'mongoose';
import Sales from '../models/Sales.js';
import StockTransaction from '../models/StockTransaction.js';
import DairySalesReturn from '../models/DairySalesReturn.js';
import DairyPurchaseReturn from '../models/DairyPurchaseReturn.js';
import Item from '../models/Item.js';

// GST Report (Accounts → Reports → GST Report) — Dairy Cooperative inventory.
//   Outward  : Sales bills (GST charged on top of the line amount, as the
//              sales screen computes it) less Sales Returns (credit notes).
//   Inward   : Inventory purchases less Purchase Returns (debit notes).
//              Purchases do not store GST, so it is worked out from the
//              item's GST % on the purchase value (qty × rate) and flagged
//              as calculated. Returns carry their own CGST / SGST / IGST.
//   HSN-wise summary of both, and Net GST payable (Outward − Inward).
// CGST / SGST split half-and-half when only a total GST is stored.

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

const dayRange = (from, to) => {
  const start = new Date(`${from}T00:00:00.000`);
  const end = new Date(`${to}T23:59:59.999`);
  return { start, end };
};

const line = (o) => {
  const gst = r2(o.cgst + o.sgst + o.igst);
  return { ...o, taxable: r2(o.taxable), cgst: r2(o.cgst), sgst: r2(o.sgst), igst: r2(o.igst), gst, total: r2(o.taxable + gst) };
};

const sumLines = (lines) => lines.reduce((t, l) => ({
  taxable: r2(t.taxable + l.sign * l.taxable),
  cgst: r2(t.cgst + l.sign * l.cgst),
  sgst: r2(t.sgst + l.sign * l.sgst),
  igst: r2(t.igst + l.sign * l.igst),
  gst: r2(t.gst + l.sign * l.gst),
  total: r2(t.total + l.sign * l.total),
}), { taxable: 0, cgst: 0, sgst: 0, igst: 0, gst: 0, total: 0 });

const hsnSummary = (lines) => {
  const map = new Map();
  lines.forEach(l => {
    const key = `${l.hsnCode || '-'}|${l.gstPercent || 0}`;
    if (!map.has(key)) map.set(key, { hsnCode: l.hsnCode || '-', gstPercent: l.gstPercent || 0, items: new Set(), quantity: 0, taxable: 0, cgst: 0, sgst: 0, igst: 0, gst: 0, total: 0 });
    const h = map.get(key);
    h.items.add(l.itemName);
    h.quantity += l.sign * (l.quantity || 0);
    ['taxable', 'cgst', 'sgst', 'igst', 'gst', 'total'].forEach(k => { h[k] = r2(h[k] + l.sign * l[k]); });
  });
  return [...map.values()]
    .map(h => ({ ...h, items: [...h.items].join(', '), quantity: r2(h.quantity) }))
    .sort((a, b) => String(a.hsnCode).localeCompare(String(b.hsnCode)) || a.gstPercent - b.gstPercent);
};

// GET /api/reports/gst?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD
export const getGSTReport = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate || '') || !/^\d{4}-\d{2}-\d{2}$/.test(endDate || '')) {
      return res.status(400).json({ success: false, message: 'Start date and end date are required' });
    }
    const { start, end } = dayRange(startDate, endDate);
    const companyId = new mongoose.Types.ObjectId(String(req.companyId));

    const [sales, purchases, salesReturns, purchaseReturns] = await Promise.all([
      Sales.find({ companyId, billDate: { $gte: start, $lte: end } }).sort({ billDate: 1, billNumber: 1 }).lean(),
      StockTransaction.find({ companyId, transactionType: 'Stock In', referenceType: 'Purchase', date: { $gte: start, $lte: end } })
        .sort({ date: 1, invoiceNumber: 1 }).lean(),
      DairySalesReturn.find({ companyId, status: { $ne: 'Cancelled' }, returnDate: { $gte: start, $lte: end } }).sort({ returnDate: 1 }).lean(),
      DairyPurchaseReturn.find({ companyId, status: { $ne: 'Cancelled' }, returnDate: { $gte: start, $lte: end } }).sort({ returnDate: 1 }).lean(),
    ]);

    // Item master: HSN + GST % (sales lines and purchases store neither)
    const itemIds = new Set();
    sales.forEach(s => (s.items || []).forEach(i => i.itemId && itemIds.add(String(i.itemId))));
    purchases.forEach(p => p.itemId && itemIds.add(String(p.itemId)));
    const items = await Item.find({ _id: { $in: [...itemIds] } }).select('itemName hsnCode gstPercent').lean();
    const itemMap = new Map(items.map(i => [String(i._id), i]));

    // ── Outward ──
    const outward = [];
    sales.forEach(s => (s.items || []).forEach(i => {
      const it = itemMap.get(String(i.itemId)) || {};
      const taxable = Number(i.amount) || 0;
      const gstAmt = Number(i.gstAmount) || 0;
      if (!(taxable > 0) && !(gstAmt > 0)) return;
      outward.push(line({
        kind: 'Sale', sign: 1, date: s.billDate, docNo: s.billNumber, party: s.customerName || '-',
        itemName: i.itemName || it.itemName || '-', hsnCode: it.hsnCode || '', quantity: Number(i.quantity) || 0,
        gstPercent: taxable > 0 && gstAmt > 0 ? r2((gstAmt / taxable) * 100) : (it.gstPercent || 0),
        taxable, cgst: gstAmt / 2, sgst: gstAmt / 2, igst: 0,
      }));
    }));
    salesReturns.forEach(rt => (rt.items || []).forEach(i => {
      outward.push(line({
        kind: 'Sales Return', sign: -1, date: rt.returnDate, docNo: rt.returnNumber, party: rt.customerName || '-',
        itemName: i.itemName || '-', hsnCode: i.hsnCode || '', quantity: Number(i.quantity) || 0, gstPercent: Number(i.gstPercent) || 0,
        taxable: Number(i.taxableAmount) || 0, cgst: Number(i.cgstAmount) || 0, sgst: Number(i.sgstAmount) || 0, igst: Number(i.igstAmount) || 0,
      }));
    }));

    // ── Inward ──
    const inward = [];
    purchases.forEach(p => {
      const it = itemMap.get(String(p.itemId)) || {};
      const taxable = (Number(p.quantity) || 0) * (Number(p.rate) || 0);
      if (!(taxable > 0)) return;
      const pct = Number(it.gstPercent) || 0;
      const gstAmt = (taxable * pct) / 100;
      inward.push(line({
        kind: 'Purchase', sign: 1, date: p.invoiceDate || p.purchaseDate || p.date, docNo: p.invoiceNumber || '-', party: p.supplierName || '-',
        itemName: it.itemName || '-', hsnCode: it.hsnCode || '', quantity: Number(p.quantity) || 0, gstPercent: pct,
        taxable, cgst: gstAmt / 2, sgst: gstAmt / 2, igst: 0, calculated: true,
      }));
    });
    purchaseReturns.forEach(rt => (rt.items || []).forEach(i => {
      inward.push(line({
        kind: 'Purchase Return', sign: -1, date: rt.returnDate, docNo: rt.returnNumber, party: rt.supplierName || '-',
        itemName: i.itemName || '-', hsnCode: i.hsnCode || '', quantity: Number(i.quantity) || 0, gstPercent: Number(i.gstPercent) || 0,
        taxable: Number(i.taxableAmount) || 0, cgst: Number(i.cgstAmount) || 0, sgst: Number(i.sgstAmount) || 0, igst: Number(i.igstAmount) || 0,
      }));
    }));

    const byDate = (a, b) => new Date(a.date) - new Date(b.date);
    outward.sort(byDate);
    inward.sort(byDate);
    const outwardTotal = sumLines(outward);
    const inwardTotal = sumLines(inward);

    res.json({
      success: true,
      data: {
        startDate, endDate,
        outward, inward,
        outwardTotal, inwardTotal,
        hsnOutward: hsnSummary(outward),
        hsnInward: hsnSummary(inward),
        net: {
          cgst: r2(outwardTotal.cgst - inwardTotal.cgst),
          sgst: r2(outwardTotal.sgst - inwardTotal.sgst),
          igst: r2(outwardTotal.igst - inwardTotal.igst),
          gst: r2(outwardTotal.gst - inwardTotal.gst),
        },
      },
    });
  } catch (error) {
    console.error('Error in getGSTReport:', error);
    res.status(500).json({ success: false, message: error.message || 'Error generating GST report' });
  }
};
