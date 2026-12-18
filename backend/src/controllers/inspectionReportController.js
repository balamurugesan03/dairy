import InspectionReport from '../models/InspectionReport.js';
import MilkCollection   from '../models/MilkCollection.js';
import MilkSales        from '../models/MilkSales.js';
import UnionSalesSlip   from '../models/UnionSalesSlip.js';
import Farmer           from '../models/Farmer.js';
import Advance          from '../models/Advance.js';
import FarmerPayment    from '../models/FarmerPayment.js';
import Ledger           from '../models/Ledger.js';
import Voucher          from '../models/Voucher.js';
import Company          from '../models/Company.js';
import SocietyInfo      from '../models/SocietyInfo.js';
import Item             from '../models/Item.js';
import StockTransaction from '../models/StockTransaction.js';
import { getCashInHandOpening } from '../utils/cashInHandOpening.js';
import mongoose         from 'mongoose';

const f2   = v => +Number(v || 0).toFixed(2);
const isSC = c => /\bsc\b/i.test(c);
const isST = c => /\bst\b/i.test(c);

const dayRange = (dateStr) => {
  const d     = new Date(dateStr);
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
  const end   = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
  return { start, end };
};

// Sum of balances for ledgers of given types as of a specific date
const ledgerBalanceAsOf = async (companyId, ledgerTypes, asOfDate) => {
  const cid     = new mongoose.Types.ObjectId(String(companyId));
  const ledgers = await Ledger.find({
    companyId,
    ledgerType: { $in: ledgerTypes },
    status: 'Active',
  }).lean();
  if (!ledgers.length) return 0;

  const ledgerIds = ledgers.map(l => l._id);

  const entries = await Voucher.aggregate([
    { $match: { companyId: cid, voucherDate: { $lte: asOfDate }, status: 'Posted' } },
    { $unwind: '$entries' },
    { $match: { 'entries.ledgerId': { $in: ledgerIds } } },
    { $group: {
        _id:         '$entries.ledgerId',
        totalDebit:  { $sum: '$entries.debitAmount' },
        totalCredit: { $sum: '$entries.creditAmount' },
    }},
  ]);

  const entryMap = {};
  entries.forEach(e => { entryMap[String(e._id)] = e; });

  let total = 0;
  for (const ledger of ledgers) {
    const e   = entryMap[String(ledger._id)] || {};
    const dr  = e.totalDebit  || 0;
    const cr  = e.totalCredit || 0;
    const ob  = ledger.openingBalance || 0;
    // Assets (Cash, Bank) carry a Dr balance
    const obN = ledger.openingBalanceType === 'Dr' ? ob : -ob;
    total += obN + dr - cr;
  }
  return f2(Math.max(0, total));
};

// ── Compute live values from dairy data for a given date ─────────────────────
const computeFromData = async (companyId, date) => {
  const { start, end } = dayRange(date);
  const df   = { $gte: start, $lte: end };
  const base = { companyId };
  const cid  = new mongoose.Types.ObjectId(String(companyId));

  // Last day of the previous month (for bank balance field)
  const d            = new Date(date);
  const prevMonthEnd = new Date(d.getFullYear(), d.getMonth(), 0, 23, 59, 59, 999);

  const [
    collections, salesDocs, unionSlips, allFarmers, cfAdvances,
    company, producerDueAgg,
    cashBal, bankBal,
  ] = await Promise.all([
    MilkCollection.find({ ...base, date: df })
      .populate('farmer', 'isMembership personalDetails.caste')
      .lean(),
    MilkSales.find({ ...base, date: df }).lean(),
    UnionSalesSlip.find({ ...base, date: df }).lean(),
    Farmer.find({ ...base, status: 'Active' })
      .select('isMembership personalDetails.caste')
      .lean(),
    Advance.find({
      ...base,
      advanceCategory: 'CF Advance',
      status: { $in: ['Active', 'Partially Adjusted', 'Overdue'] },
    }).lean(),
    Company.findById(companyId).lean(),
    FarmerPayment.aggregate([
      { $match: { companyId: cid, status: { $in: ['Pending', 'Partial'] } } },
      { $group: { _id: null, total: { $sum: '$balanceAmount' } } },
    ]),
    getCashInHandOpening(companyId, new Date(end.getTime() + 1)).then(r => f2(r.openingBalance)).catch(() => 0),
    ledgerBalanceAsOf(companyId, ['Bank Accounts', 'Bank'], prevMonthEnd),
  ]);

  // ── Milk Collection ─────────────────────────────────────────────────────────
  const memberSet    = new Set();
  const nonMemberSet = new Set();
  let mQty = 0, nmQty = 0, nmAmt = 0;
  const farmerQtyMap = {};

  collections.forEach(c => {
    const fId = String(c.farmer?._id || c.farmerNumber || '');
    const qty = c.qty  || 0;
    const mem = c.farmer?.isMembership === true;
    farmerQtyMap[fId] = (farmerQtyMap[fId] || 0) + qty;
    if (mem) { memberSet.add(fId);    mQty  += qty; }
    else     { nonMemberSet.add(fId); nmQty += qty; nmAmt += (c.amount || 0); }
  });

  const nonMembersMilkPrice = nmQty > 0 ? f2(nmAmt / nmQty) : 0;

  // ── SC/ST ───────────────────────────────────────────────────────────────────
  const farmerMap = {};
  allFarmers.forEach(f => { farmerMap[String(f._id)] = f; });

  const activeFarmerIds = [
    ...Array.from(memberSet),
    ...Array.from(nonMemberSet),
  ].filter(id => /^[0-9a-fA-F]{24}$/.test(id));

  let scStCount = 0, scStQty = 0;
  activeFarmerIds.forEach(fId => {
    const f = farmerMap[fId];
    if (!f) return;
    const caste = (f.personalDetails?.caste || '').trim();
    const qty   = farmerQtyMap[fId] || 0;
    if (isSC(caste) || isST(caste)) { scStCount++; scStQty += qty; }
  });

  // ── Milk Sales ──────────────────────────────────────────────────────────────
  let locQ = 0, locA = 0, credQ = 0, credA = 0, sampQ = 0, sampA = 0;
  salesDocs.forEach(s => {
    const q = s.litre || 0, a = s.amount || 0;
    if (s.saleMode === 'LOCAL')  { locQ  += q; locA  += a; }
    if (s.saleMode === 'CREDIT') { credQ += q; credA += a; }
    if (s.saleMode === 'SAMPLE') { sampQ += q; sampA += a; }
  });

  let uniQ = 0, uniA = 0;
  unionSlips.forEach(u => { uniQ += (u.qty || 0); uniA += (u.amount || 0); });

  // ── Cattle Feed Advance Outstanding ─────────────────────────────────────────
  const cfOutstanding = f2(cfAdvances.reduce((s, a) => s + (a.balanceAmount || 0), 0));

  // ── Auto-calculated totals ──────────────────────────────────────────────────
  const totalMilkQty           = f2(mQty + nmQty);
  const totalMilkAmount        = f2(nmAmt);
  const totalSalesQty          = f2(locQ + credQ + sampQ + uniQ);
  const totalSalesAmount       = f2(locA + credA + sampA + uniA);
  const milkShortfallExcess    = f2(totalMilkQty - totalSalesQty);
  const dailyProfitMilkTrading = f2(totalSalesAmount - totalMilkAmount);

  // Society name: Settings → Society Info first, then the company record
  const info = await SocietyInfo.findOne({ companyId }).select('societyName societyCode city noOfStaff').lean();
  const societyName = info?.societyName?.trim() || company?.societyName || company?.companyName || '';

  return {
    // Company defaults (only used when no saved value)
    district:                     company?.district    || info?.city || '',
    society:                      societyName,
    nameOfSociety:                societyName,
    dairyDevelopmentUnit:         company?.district    || '',
    permanentEmployeesCount:      info?.noOfStaff || 0,

    // Milk collection
    membersMillingCount:          memberSet.size,
    membersMilkQty:               f2(mQty),
    nonMembersMillingCount:       nonMemberSet.size,
    nonMembersMilkQty:            f2(nmQty),
    nonMembersMilkPrice,
    totalMilkQty,
    totalMilkAmount,

    // SC/ST
    scStFarmersCount:             scStCount,
    scStMilkQty:                  f2(scStQty),

    // Sales
    localSalesQty:                f2(locQ),
    localSalesPrice:              f2(locA),
    schoolSalesQty:               f2(credQ),
    schoolSalesPrice:             f2(credA),
    productionUnitQty:            f2(sampQ),
    productionUnitPrice:          f2(sampA),
    dairySalesQty:                f2(uniQ),
    dairySalesPrice:              f2(uniA),
    totalSalesQty,
    totalSalesAmount,
    milkShortfallExcess,
    dailyProfitMilkTrading,

    // Financial — auto-computed from ledger & FarmerPayment
    cattleFeedAdvanceOutstanding: cfOutstanding,
    cashBalanceAsOnDate:          cashBal,
    bankBalancePreviousMonth:     bankBal,
    producerDueAmountOutstanding: f2(producerDueAgg[0]?.total || 0),
  };
};

// ── "Previous Year" sections (I, J, K, M) for a Financial Year ──────────────
// fy = '2025' → 1 Apr 2025 – 31 Mar 2026; 'all' → everything up to the
// inspection date. Default (no fy): the financial year before the inspection.
export const fyRange = (fy, date) => {
  const d = new Date(date);
  if (fy === 'all') return { start: new Date(2000, 0, 1), end: new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999) };
  let y = parseInt(fy, 10);
  if (!Number.isInteger(y)) y = (d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1) - 1;
  return { start: new Date(y, 3, 1), end: new Date(y + 1, 2, 31, 23, 59, 59, 999), year: y };
};

const EXPENSE_TYPES = ['Trade Expenses', 'Contingencies', 'Expense', 'Miscellaneous Expenses', 'Establishment Charges'];
const TRADE_EXPENSE_TYPES = ['Trade Expenses'];
const SALARY_TYPES = ['Establishment Charges'];
const MINERAL_RE = /mineral|min\s*mix|salt/i;

const computeYear = async (companyId, start, end) => {
  const base = { companyId };
  const df = { $gte: start, $lte: end };
  const txnDay = { $ifNull: ['$purchaseDate', '$date'] };
  const [collections, salesDocs, unionSlips, items, stockToEnd, stockInYear, vouchers, welfareMembers] = await Promise.all([
    MilkCollection.find({ ...base, date: df }).select('qty amount').lean(),
    MilkSales.find({ ...base, date: df }).select('litre amount saleMode').lean(),
    UnionSalesSlip.find({ ...base, date: df }).select('qty amount').lean(),
    Item.find({ ...base, status: { $ne: 'Inactive' } }).select('itemName category openingBalance purchaseRate salesRate').lean(),
    StockTransaction.find({ ...base, referenceType: { $ne: 'Opening Balance Adjustment' }, $expr: { $lte: [txnDay, end] } })
      .select('itemId transactionType quantity').lean(),
    StockTransaction.find({ ...base, referenceType: { $ne: 'Opening Balance Adjustment' }, $expr: { $and: [{ $gte: [txnDay, start] }, { $lte: [txnDay, end] }] } })
      .select('itemId transactionType referenceType quantity rate ledgerEntries').populate('ledgerEntries.ledgerId', 'ledgerName').lean(),
    Voucher.find({ ...base, status: { $ne: 'Cancelled' }, voucherDate: df }).populate('entries.ledgerId', 'ledgerType').select('entries').lean(),
    Farmer.countDocuments({ ...base, status: 'Active', 'identityDetails.welfareNo': { $nin: [null, ''] } }),
  ]);

  // Milk (Section I)
  const purQ = collections.reduce((s, c) => s + (c.qty || 0), 0);
  const purA = collections.reduce((s, c) => s + (c.amount || 0), 0);
  const mode = { LOCAL: [0, 0], CREDIT: [0, 0], SAMPLE: [0, 0] };
  salesDocs.forEach(x => { if (mode[x.saleMode]) { mode[x.saleMode][0] += x.litre || 0; mode[x.saleMode][1] += x.amount || 0; } });
  const uniQ = unionSlips.reduce((s, u) => s + (u.qty || 0), 0);
  const uniA = unionSlips.reduce((s, u) => s + (u.amount || 0), 0);
  const saleQ = mode.LOCAL[0] + mode.CREDIT[0] + mode.SAMPLE[0] + uniQ;
  const saleA = mode.LOCAL[1] + mode.CREDIT[1] + mode.SAMPLE[1] + uniA;

  // Cattle feed (Section J) — Stock Register rules; minerals left out
  const cf = new Map(items.filter(it => !(MINERAL_RE.test(it.category || '') || MINERAL_RE.test(it.itemName || '')))
    .map(it => [String(it._id), it]));
  const qtyAtEnd = new Map([...cf].map(([id, it]) => [id, Number(it.openingBalance || 0)]));
  stockToEnd.forEach(t => {
    const id = String(t.itemId);
    if (qtyAtEnd.has(id)) qtyAtEnd.set(id, qtyAtEnd.get(id) + (t.transactionType === 'Stock In' ? 1 : -1) * (t.quantity || 0));
  });
  let cfClosing = 0;
  qtyAtEnd.forEach((q, id) => { const it = cf.get(id); cfClosing += q * (it.purchaseRate || it.salesRate || 0); });
  let cfPurch = 0, cfSales = 0, cfCommission = 0;
  stockInYear.forEach(t => {
    if (!cf.has(String(t.itemId)) || t.referenceType === 'Return' || t.referenceType === 'Opening') return;
    const q = t.quantity || 0;
    if (t.transactionType === 'Stock In') {
      cfPurch += q * (t.rate || 0);
      (t.ledgerEntries || []).forEach(le => {
        if (/cattle\s*feed\s*commission/i.test(le.ledgerId?.ledgerName || '')) cfCommission += (le.amount || 0) * q;
      });
    } else if (t.transactionType === 'Stock Out') cfSales += q * (t.rate || 0);
  });

  // Expenses (Section K) — debit postings to expense ledgers in the year
  const dr = (types) => vouchers.reduce((s, v) => s + (v.entries || [])
    .filter(e => types.includes(e.ledgerId?.ledgerType)).reduce((a, e) => a + (e.debitAmount || 0) - (e.creditAmount || 0), 0), 0);

  return {
    prevYearMilkPurchaseQty:        f2(purQ),
    prevYearMilkPurchasePrice:      f2(purA),
    prevYearLocalSalesQty:          f2(mode.LOCAL[0]),
    prevYearLocalSalesPrice:        f2(mode.LOCAL[1]),
    prevYearSchoolSalesQty:         f2(mode.CREDIT[0]),
    prevYearSchoolSalesPrice:       f2(mode.CREDIT[1]),
    prevYearProductionUnitQty:      f2(mode.SAMPLE[0]),
    prevYearProductionUnitPrice:    f2(mode.SAMPLE[1]),
    prevYearDairySalesQty:          f2(uniQ),
    prevYearDairySalesPrice:        f2(uniA),
    prevYearMilkShortfallExcess:    f2(purQ - saleQ),
    prevYearMilkProcurementProfit:  f2(saleA - purA),
    prevYearCattleFeedStock:        f2(cfClosing),
    prevYearCattleFeedPurchasePrice:   f2(cfPurch),
    prevYearCattleFeedSalesPrice:      f2(cfSales),
    prevYearCattleFeedClosingStock:    f2(cfClosing),
    prevYearCattleFeedSalesCommission: f2(cfCommission),
    prevYearTradeExpenses:          f2(dr(TRADE_EXPENSE_TYPES)),
    totalSalaryExpenses:            f2(dr(SALARY_TYPES)),
    totalOperatingExpenses:         f2(dr(EXPENSE_TYPES)),
    welfareFundMembersCount:        welfareMembers,
  };
};

// ── GET /api/inspection-report?date=YYYY-MM-DD ───────────────────────────────
export const getInspectionReport = async (req, res) => {
  try {
    const companyId = req.companyId;
    const { date, fy }  = req.query;

    if (!date) {
      const reports = await InspectionReport.find({ companyId })
        .sort({ dateOfInspection: -1 })
        .limit(30)
        .lean();
      return res.json({ success: true, data: reports });
    }

    const { start, end } = dayRange(date);

    // 1. Saved manual data
    const saved = await InspectionReport.findOne({
      companyId,
      dateOfInspection: { $gte: start, $lte: end },
    }).lean();

    // 2. Live computed data from dairy transactions, plus the Financial Year
    //    figures for the "Previous Year" sections (query fy, else the saved
    //    one, else the year before the inspection)
    const fyChoice = fy || saved?.financialYear || '';
    const range = fyRange(fyChoice, date);
    const [live, yearLive] = await Promise.all([
      computeFromData(companyId, date),
      computeYear(companyId, range.start, range.end),
    ]);

    // 3. Merge: saved non-zero values override computed; always re-compute totals
    const pick = (savedVal, liveVal) => {
      if (savedVal !== undefined && savedVal !== null && savedVal !== 0 && savedVal !== '')
        return savedVal;
      return liveVal;
    };

    // Every saved field comes back (sections H – O used to be dropped on
    // reload); computed values fill whatever was never entered.
    const yearFields = {};
    // A different year picked than the one saved -> that year's figures replace the saved ones
    const freshYear = !!fy && fy !== (saved?.financialYear || '');
    Object.keys(yearLive).forEach(k => { yearFields[k] = freshYear ? yearLive[k] : pick(saved?.[k], yearLive[k]); });
    const { companyId: _c, __v: _v, createdAt: _ca, updatedAt: _ua, ...savedRest } = saved || {};

    const data = {
      ...savedRest,
      ...yearFields,
      permanentEmployeesCount:      pick(saved?.permanentEmployeesCount, live.permanentEmployeesCount),
      financialYear:                fy || saved?.financialYear || String(range.year ?? 'all'),
      _id:                          saved?._id   || null,
      dateOfInspection:             date,

      // Text fields: saved first, then company defaults
      district:             saved?.district          || live.district,
      society:              saved?.society            || live.society,
      dairyDevelopmentUnit: saved?.dairyDevelopmentUnit || live.dairyDevelopmentUnit,
      nameOfSociety:        saved?.nameOfSociety       || live.nameOfSociety,

      // DB-primary numeric fields (saved overrides only if non-zero)
      membersMillingCount:          pick(saved?.membersMillingCount,    live.membersMillingCount),
      membersMilkQty:               pick(saved?.membersMilkQty,         live.membersMilkQty),
      nonMembersMillingCount:       pick(saved?.nonMembersMillingCount,  live.nonMembersMillingCount),
      nonMembersMilkQty:            pick(saved?.nonMembersMilkQty,       live.nonMembersMilkQty),
      nonMembersMilkPrice:          pick(saved?.nonMembersMilkPrice,     live.nonMembersMilkPrice),

      // Always re-computed
      totalMilkQty:                 live.totalMilkQty,
      totalMilkAmount:              live.totalMilkAmount,

      scStFarmersCount:             pick(saved?.scStFarmersCount, live.scStFarmersCount),
      scStMilkQty:                  pick(saved?.scStMilkQty,      live.scStMilkQty),

      localSalesQty:                pick(saved?.localSalesQty,        live.localSalesQty),
      localSalesPrice:              pick(saved?.localSalesPrice,       live.localSalesPrice),
      schoolSalesQty:               pick(saved?.schoolSalesQty,        live.schoolSalesQty),
      schoolSalesPrice:             pick(saved?.schoolSalesPrice,      live.schoolSalesPrice),
      productionUnitQty:            pick(saved?.productionUnitQty,     live.productionUnitQty),
      productionUnitPrice:          pick(saved?.productionUnitPrice,   live.productionUnitPrice),
      dairySalesQty:                pick(saved?.dairySalesQty,         live.dairySalesQty),
      dairySalesPrice:              pick(saved?.dairySalesPrice,       live.dairySalesPrice),

      // Always re-computed
      totalSalesQty:                live.totalSalesQty,
      totalSalesAmount:             live.totalSalesAmount,
      milkShortfallExcess:          live.milkShortfallExcess,
      dailyProfitMilkTrading:       live.dailyProfitMilkTrading,

      // Financial — computed from ledger/advances; saved override if user manually entered
      cashBalanceAsOnDate:          pick(saved?.cashBalanceAsOnDate,      live.cashBalanceAsOnDate),
      bankBalancePreviousMonth:     pick(saved?.bankBalancePreviousMonth,  live.bankBalancePreviousMonth),
      cattleFeedAdvanceOutstanding: pick(saved?.cattleFeedAdvanceOutstanding, live.cattleFeedAdvanceOutstanding),

      // Producer due always live from FarmerPayment
      producerDueAmountOutstanding: live.producerDueAmountOutstanding,
    };

    res.json({ success: true, data });
  } catch (err) {
    console.error('Get inspection report error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── POST /api/inspection-report ──────────────────────────────────────────────
export const saveInspectionReport = async (req, res) => {
  try {
    const companyId = req.companyId;
    const { dateOfInspection, ...rest } = req.body;

    if (!dateOfInspection)
      return res.status(400).json({ success: false, message: 'dateOfInspection is required' });

    const { start, end } = dayRange(dateOfInspection);
    const doc = await InspectionReport.findOneAndUpdate(
      { companyId, dateOfInspection: { $gte: start, $lte: end } },
      { companyId, dateOfInspection: new Date(dateOfInspection), ...rest },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    res.json({ success: true, data: doc });
  } catch (err) {
    console.error('Save inspection report error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── PUT /api/inspection-report/:id ───────────────────────────────────────────
export const updateInspectionReport = async (req, res) => {
  try {
    const doc = await InspectionReport.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!doc) return res.status(404).json({ success: false, message: 'Not found' });
    res.json({ success: true, data: doc });
  } catch (err) {
    console.error('Update inspection report error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
};
