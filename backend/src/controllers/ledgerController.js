import Ledger from '../models/Ledger.js';
import Voucher from '../models/Voucher.js';
import {
  syncSettingsFromCashLedger, ensureCashLedgersMerged, isCashInHandName, CASH_LEDGER_TYPES,
  getOrCreateCashLedger
} from '../utils/cashInHandOpening.js';
import Supplier from '../models/Supplier.js';
import Customer from '../models/Customer.js';
import MilkSales from '../models/MilkSales.js';
import mongoose from 'mongoose';
import { seedDairyLedgersForCompany } from '../scripts/seedDairyLedgers.js';
import { getDefaultVoucherType } from '../utils/balanceCalculator.js';

const CASH_DUP_MSG = 'A Cash in Hand ledger already exists. Only one is allowed — its opening balance is set in Payment Settings → Account Opening Balance.';

// True when `data` would be a second Cash in Hand ledger for the company.
const cashInHandAlreadyExists = async (data, companyId, excludeId = null) => {
  if (!isCashInHandName(data?.ledgerName)) return false;
  const others = await Ledger.find({
    companyId,
    ledgerType: { $in: CASH_LEDGER_TYPES },
    ...(excludeId ? { _id: { $ne: excludeId } } : {})
  }).select('ledgerName').lean();
  return others.some(l => isCashInHandName(l.ledgerName));
};

// GET /ledgers/cash-in-hand — the society's single Cash in Hand ledger
// (created once if the society has none). Voucher screens use this for
// their automatic cash leg instead of guessing from the ledger list.
export const getCashInHandLedger = async (req, res) => {
  try {
    await ensureCashLedgersMerged(req.companyId).catch(e => console.error('Cash in Hand merge:', e.message));
    const ledger = await getOrCreateCashLedger(req.companyId);
    res.status(200).json({ success: true, data: ledger });
  } catch (error) {
    console.error('Error resolving Cash in Hand ledger:', error);
    res.status(500).json({ success: false, message: error.message || 'Error resolving Cash in Hand ledger' });
  }
};

// Get all ledgers
export const getAllLedgers = async (req, res) => {
  try {
    // Fold any duplicate Cash in Hand ledgers before listing (once per company)
    await ensureCashLedgersMerged(req.companyId).catch(e => console.error('Cash in Hand merge:', e.message));

    const {
      ledgerType = '',
      status = 'Active',
      search = ''
    } = req.query;

    const query = { companyId: req.companyId };

    // Exclude farmer ledgers (bulk records) from general ledger list; agents should be visible
    query['linkedEntity.entityType'] = { $nin: ['Farmer'] };

    if (status) {
      query.status = status;
    }

    if (ledgerType) {
      // Support comma-separated types (e.g. "Bank,Bank Accounts").
      // Auto-alias legacy short names to include their formal counterparts so
      // user-created ledgers (type 'Bank Accounts' / 'Cash in Hand') show up
      // alongside auto-created ones (type 'Bank' / 'Cash').
      const TYPE_ALIASES = {
        'Bank': ['Bank', 'Bank Accounts'],
        'Cash': ['Cash', 'Cash in Hand'],
      };
      const rawTypes = ledgerType.split(',').map(t => t.trim()).filter(Boolean);
      const expanded = [...new Set(rawTypes.flatMap(t => TYPE_ALIASES[t] || [t]))];
      query.ledgerType = expanded.length === 1 ? expanded[0] : { $in: expanded };
    }

    if (search) {
      query.ledgerName = { $regex: search, $options: 'i' };
    }

    // Full documents — voucher screens filter on voucherType (R/P/B) and status
    const ledgers = await Ledger.find(query).sort({ ledgerName: 1 });

    res.status(200).json({
      success: true,
      data: ledgers
    });
  } catch (error) {
    console.error('Error fetching ledgers:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Error fetching ledgers'
    });
  }
};

// Create new ledger
export const createLedger = async (req, res) => {
  try {
    const ledgerData = req.body;

    const companyId = req.companyId;

    // Check for duplicate ledger name per company
    const existingLedger = await Ledger.findOne({
      ledgerName: ledgerData.ledgerName,
      status: 'Active',
      companyId
    });

    if (existingLedger) {
      return res.status(400).json({
        success: false,
        message: 'Ledger with this name already exists'
      });
    }

    // Only one Cash in Hand ledger per society (any spelling / case / cash type)
    if (await cashInHandAlreadyExists(ledgerData, companyId)) {
      return res.status(400).json({ success: false, message: CASH_DUP_MSG });
    }

    // Set current balance same as opening balance
    ledgerData.currentBalance = ledgerData.openingBalance || 0;
    ledgerData.balanceType = ledgerData.openingBalanceType || 'Dr';
    ledgerData.companyId = companyId;
    // The Add Ledger form no longer has a Voucher Type field: derive it from
    // the Account Group (Income → R, Expense → P, others → B).
    if (!['B', 'P', 'R'].includes(ledgerData.voucherType)) {
      ledgerData.voucherType = getDefaultVoucherType(ledgerData.ledgerType);
    }

    const ledger = new Ledger(ledgerData);
    await ledger.save();

    res.status(201).json({
      success: true,
      message: 'Ledger created successfully',
      data: ledger
    });
  } catch (error) {
    console.error('Error creating ledger:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Error creating ledger'
    });
  }
};

// Get ledger by ID
export const getLedgerById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ success: false, message: 'Ledger not found' });
    }
    const ledger = await Ledger.findOne({ _id: req.params.id, companyId: req.companyId });

    if (!ledger) {
      return res.status(404).json({
        success: false,
        message: 'Ledger not found'
      });
    }

    // Voucher history for Ledger View (opening + running balance, Dr positive)
    const { startDate, endDate } = req.query;
    const vq = { companyId: req.companyId, status: { $ne: 'Cancelled' }, 'entries.ledgerId': ledger._id };
    if (startDate || endDate) {
      vq.voucherDate = {};
      if (startDate) vq.voucherDate.$gte = new Date(startDate);
      if (endDate) vq.voucherDate.$lte = /^\d{4}-\d{2}-\d{2}$/.test(endDate) ? new Date(`${endDate}T23:59:59.999Z`) : new Date(endDate);
    }
    const vouchers = await Voucher.find(vq).sort({ voucherDate: 1, createdAt: 1 }).lean();
    let running = (ledger.openingBalanceType === 'Cr' ? -1 : 1) * (ledger.openingBalance || 0);
    const transactions = [];
    for (const v of vouchers) {
      for (const e of v.entries || []) {
        if (String(e.ledgerId) !== String(ledger._id)) continue;
        running += (e.debitAmount || 0) - (e.creditAmount || 0);
        const contra = (v.entries || []).filter(x => String(x.ledgerId) !== String(ledger._id)).map(x => x.ledgerName).filter(Boolean);
        transactions.push({
          date: v.voucherDate,
          voucherNumber: v.voucherNumber,
          voucherType: v.voucherType,
          particulars: contra.join(', ') || v.narration || '',
          debit: e.debitAmount || 0,
          credit: e.creditAmount || 0,
          balance: Math.abs(running),
          balanceType: running < 0 ? 'Cr' : 'Dr',
          narration: e.narration || v.narration
        });
      }
    }

    res.status(200).json({
      success: true,
      data: { ...ledger.toObject(), transactions }
    });
  } catch (error) {
    console.error('Error fetching ledger:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Error fetching ledger'
    });
  }
};

// Update ledger
export const updateLedger = async (req, res) => {
  try {
    // Renaming / retyping a ledger into a second Cash in Hand is blocked too
    if (req.body.ledgerName !== undefined || req.body.ledgerType !== undefined) {
      const current = await Ledger.findOne({ _id: req.params.id, companyId: req.companyId }).lean();
      if (current && await cashInHandAlreadyExists({ ...current, ...req.body }, req.companyId, current._id)) {
        return res.status(400).json({ success: false, message: CASH_DUP_MSG });
      }
      // No Voucher Type field in the form: when the Account Group changes,
      // follow the new group's default; otherwise the stored type is kept.
      if (current && req.body.voucherType === undefined &&
          req.body.ledgerType !== undefined && req.body.ledgerType !== current.ledgerType) {
        req.body.voucherType = getDefaultVoucherType(req.body.ledgerType);
      }
    }

    const ledger = await Ledger.findOneAndUpdate(
      { _id: req.params.id, companyId: req.companyId },
      req.body,
      { new: true, runValidators: true }
    );

    if (!ledger) {
      return res.status(404).json({
        success: false,
        message: 'Ledger not found'
      });
    }

    // Cash in Hand opening edited here → keep Account Settings (the source) in step
    if (req.body.openingBalance !== undefined || req.body.openingBalanceType !== undefined) {
      await syncSettingsFromCashLedger(ledger).catch(e => console.error('Cash opening → settings:', e.message));
    }

    res.status(200).json({
      success: true,
      message: 'Ledger updated successfully',
      data: ledger
    });
  } catch (error) {
    console.error('Error updating ledger:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Error updating ledger'
    });
  }
};

// Delete ledger (soft delete)
export const deleteLedger = async (req, res) => {
  try {
    const ledger = await Ledger.findOne({ _id: req.params.id, companyId: req.companyId });

    if (!ledger) {
      return res.status(404).json({
        success: false,
        message: 'Ledger not found'
      });
    }

    ledger.status = 'Inactive';
    await ledger.save();

    res.status(200).json({
      success: true,
      message: 'Ledger deactivated successfully'
    });
  } catch (error) {
    console.error('Error deleting ledger:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Error deleting ledger'
    });
  }
};

// Outstanding report — balance as of toDate (opening + voucher movements up to toDate)
export const getOutstandingReport = async (req, res) => {
  try {
    const { fromDate, toDate } = req.query;
    const companyId = req.companyId;

    const partyTypes = [
      'Party',
      'Accounts Due To (Sundry Creditors)',
      'Accounts Due From (Sundry Debtors)'
    ];

    // Supplier ledgers post under 'Advance due by Society' — pick them up by link
    const partyLedgers = await Ledger.find({
      companyId, status: 'Active',
      $or: [{ ledgerType: { $in: partyTypes } }, { 'linkedEntity.entityType': 'Supplier' }]
    });

    const dateFilter = {};
    if (fromDate) dateFilter.$gte = new Date(fromDate);
    if (toDate) {
      const end = new Date(toDate);
      end.setHours(23, 59, 59, 999);
      dateFilter.$lte = end;
    }

    const voucherQuery = { companyId };
    if (fromDate || toDate) voucherQuery.voucherDate = dateFilter;

    const vouchers = await Voucher.find(voucherQuery).select('voucherDate entries');

    // Build ledger → net movements map from vouchers
    const movements = {};
    for (const v of vouchers) {
      for (const e of v.entries) {
        const key = e.ledgerId.toString();
        if (!movements[key]) movements[key] = { debit: 0, credit: 0 };
        movements[key].debit  += e.debitAmount  || 0;
        movements[key].credit += e.creditAmount || 0;
      }
    }

    const debitNormalTypes = ['Party', 'Accounts Due From (Sundry Debtors)'];

    const results = [];
    for (const ledger of partyLedgers) {
      const key = ledger._id.toString();
      const mv = movements[key] || { debit: 0, credit: 0 };

      if (mv.debit === 0 && mv.credit === 0) continue;

      const isDebitNormal = debitNormalTypes.includes(ledger.ledgerType);
      const netBalance = isDebitNormal
        ? mv.debit - mv.credit
        : mv.credit - mv.debit;

      if (Math.abs(netBalance) < 0.01) continue;

      results.push({
        _id: ledger._id,
        ledgerName: ledger.ledgerName,
        ledgerType: ledger.ledgerType,
        linkedEntity: ledger.linkedEntity,
        periodDebit: mv.debit,
        periodCredit: mv.credit,
        currentBalance: Math.abs(netBalance),
        balanceType: netBalance >= 0 ? 'Dr' : 'Cr'
      });
    }

    res.json({ success: true, data: results });
  } catch (error) {
    console.error('Error in outstanding report:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ── Party outstanding for the Outstanding Report ───────────────────────────
// GET /ledgers/outstanding-parties?fromDate=&toDate=
//  suppliers (To Pay)    — Dairy Inventory → Supplier. Balance of the
//    supplier's own ledger (linkedEntity Supplier): opening (Cr) + credit
//    purchases − payments.
//  customers (To Receive) — Farmers Management → Customers. Same rule as the
//    Milk Sales "Opening Credit" (getCreditorBalance): opening balance +
//    CREDIT milk sales − Receipt vouchers on the customer's ledger.
// Each row: { code, name, opening, debit, credit, balance } where debit =
// added to the outstanding in the period, credit = settled in the period.
export const getPartyOutstanding = async (req, res) => {
  try {
    const { fromDate, toDate } = req.query;
    const companyId = req.companyId;
    const r2 = (v) => Math.round((v || 0) * 100) / 100;
    const start = fromDate ? new Date(fromDate) : new Date('2000-01-01');
    start.setHours(0, 0, 0, 0);
    const end = toDate ? new Date(toDate) : new Date();
    end.setHours(23, 59, 59, 999);

    const [suppliers, customers] = await Promise.all([
      Supplier.find({ companyId }).select('supplierId name openingBalance dueToLedgerId').lean(),
      Customer.find({ companyId }).select('customerId name openingBalance ledgerId').lean()
    ]);

    // ── Suppliers ──
    const supplierLedgers = await Ledger.find({
      companyId,
      $or: [
        { 'linkedEntity.entityType': 'Supplier', 'linkedEntity.entityId': { $in: suppliers.map(s => s._id) } },
        { _id: { $in: suppliers.map(s => s.dueToLedgerId).filter(Boolean) } }
      ]
    }).select('openingBalance openingBalanceType linkedEntity').lean();
    const ledgerOfSupplier = {};
    supplierLedgers.forEach(l => { if (l.linkedEntity?.entityId) ledgerOfSupplier[String(l.linkedEntity.entityId)] = l; });
    suppliers.forEach(s => {
      if (!ledgerOfSupplier[String(s._id)] && s.dueToLedgerId) {
        const l = supplierLedgers.find(x => String(x._id) === String(s.dueToLedgerId));
        if (l) ledgerOfSupplier[String(s._id)] = l;
      }
    });

    const supLedgerIds = Object.values(ledgerOfSupplier).map(l => l._id);
    const supVouchers = supLedgerIds.length ? await Voucher.find({
      companyId, status: { $ne: 'Cancelled' }, voucherDate: { $lte: end }, 'entries.ledgerId': { $in: supLedgerIds }
    }).select('voucherDate entries').lean() : [];
    const supMv = {}; // ledgerId → { prior, debit, credit } in Cr sense
    supVouchers.forEach(v => {
      const before = v.voucherDate < start;
      v.entries.forEach(e => {
        const k = String(e.ledgerId);
        if (!supLedgerIds.some(id => String(id) === k)) return;
        const m = (supMv[k] ||= { prior: 0, debit: 0, credit: 0 });
        if (before) m.prior += (e.creditAmount || 0) - (e.debitAmount || 0);
        else { m.debit += e.creditAmount || 0; m.credit += e.debitAmount || 0; }
      });
    });

    const supplierRows = suppliers.map(s => {
      const l = ledgerOfSupplier[String(s._id)];
      const base = l ? (l.openingBalanceType === 'Dr' ? -1 : 1) * (l.openingBalance || 0) : (s.openingBalance || 0);
      const m = (l && supMv[String(l._id)]) || { prior: 0, debit: 0, credit: 0 };
      const opening = r2(base + m.prior);
      return { id: s._id, code: s.supplierId || '', name: s.name, opening, debit: r2(m.debit), credit: r2(m.credit), balance: r2(opening + m.debit - m.credit) };
    }).filter(r => r.opening || r.debit || r.credit || r.balance);

    // ── Customers ──
    const salesAgg = await MilkSales.aggregate([
      { $match: { companyId: new mongoose.Types.ObjectId(String(companyId)), saleMode: 'CREDIT', creditorId: { $ne: null }, date: { $lte: end } } },
      { $group: {
        _id: '$creditorId',
        prior:  { $sum: { $cond: [{ $lt: ['$date', start] }, '$amount', 0] } },
        period: { $sum: { $cond: [{ $gte: ['$date', start] }, '$amount', 0] } }
      } }
    ]);
    const salesOf = Object.fromEntries(salesAgg.map(a => [String(a._id), a]));

    const custLedgerIds = customers.map(c => c.ledgerId).filter(Boolean);
    const rcptVouchers = custLedgerIds.length ? await Voucher.find({
      companyId, voucherType: 'Receipt', status: { $ne: 'Cancelled' }, voucherDate: { $lte: end }, 'entries.ledgerId': { $in: custLedgerIds }
    }).select('voucherDate entries').lean() : [];
    const rcptOf = {}; // ledgerId → { prior, period }
    rcptVouchers.forEach(v => {
      const before = v.voucherDate < start;
      v.entries.forEach(e => {
        const k = String(e.ledgerId);
        if (!custLedgerIds.some(id => String(id) === k) || !e.creditAmount) return;
        const m = (rcptOf[k] ||= { prior: 0, period: 0 });
        if (before) m.prior += e.creditAmount; else m.period += e.creditAmount;
      });
    });

    const customerRows = customers.map(c => {
      const s = salesOf[String(c._id)] || { prior: 0, period: 0 };
      const rc = (c.ledgerId && rcptOf[String(c.ledgerId)]) || { prior: 0, period: 0 };
      const opening = r2((c.openingBalance || 0) + s.prior - rc.prior);
      return { id: c._id, code: c.customerId || '', name: c.name, opening, debit: r2(s.period), credit: r2(rc.period), balance: r2(opening + s.period - rc.period) };
    }).filter(r => r.opening || r.debit || r.credit || r.balance);

    const byName = (a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });
    res.json({ success: true, data: { suppliers: supplierRows.sort(byName), customers: customerRows.sort(byName) } });
  } catch (error) {
    console.error('Error in party outstanding:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

export const seedDefaultLedgers = async (req, res) => {
  try {
    const result = await seedDairyLedgersForCompany(req.companyId);
    res.json({
      success: true,
      message: `${result.created} ledgers created, ${result.skipped} already existed, ${result.groupUpdated} account groups corrected, ${result.voucherTypeUpdated} voucher types updated`,
      data: result
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

export default {
  getAllLedgers,
  createLedger,
  getLedgerById,
  updateLedger,
  deleteLedger,
  getOutstandingReport,
  getPartyOutstanding,
  seedDefaultLedgers
};
