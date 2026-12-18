import { ensureCashOpeningSynced } from '../utils/cashInHandOpening.js';
import express from 'express';
import {
  getDDDMISReport,
  saveDDDMISReport,
  updateDDDMISReport,
} from '../controllers/dairyMISReportController.js';
import { getMilkStatement } from '../controllers/milkStatementController.js';
import { getMonthlyMISReport } from '../controllers/monthlyMISController.js';
import {
  getReceiptsDisbursementReport,
  getTradingAccount,
  getProfitLoss,
  getBalanceSheet,
  getSalesReport,
  getStockReport,
  getSubsidyReport,
  getStockRegister,
  getInventoryPurchaseRegister,
  getSalesRegister,
  getMilkBillAbstractReport,
  getDairyAbstractReport,
  getDairyRegisterReport,
  getCooperativeRDReport,
  getMISReport,
  getTradingAccountV2,
  getProfitLossV2,
  getBalanceSheetV2,
  getTrialBalance as getDairyTrialBalance
} from '../controllers/reportController.js';
import { getDayBook, deleteDayBookEntry } from '../controllers/dayBookController.js';
import { getGSTReport } from '../controllers/gstReportController.js';
import {
  getCashBook,
  getGeneralLedger,
  getGeneralLedgerAbstract,
  getReceiptsDisbursementEnhanced,
  getLedgersForDropdown,
  getReceiptsPayments,
  getLedgerAbstractGrouped,
  getRDStatementDynamic,
  getRDStatementUnified,
  getReceiptsPaymentsDynamic
} from '../controllers/accountingReportsController.js';
import {
  getSaleReport,
  getPurchaseReport,
  getPartyStatement,
  getCashflowReport,
  getCashInHandReport,
  getAllTransactions,
  getVyaparProfitLoss,
  getVyaparBalanceSheet,
  getBillWiseProfit,
  getPartyWiseProfit,
  getTrialBalance,
  getStockSummary,
  getItemByParty,
  getItemWiseProfit,
  getLowStockSummary,
  getBankStatement,
  getAllPartiesReport,
  getGSTR1Report,
  getGSTR2Report,
  getStockStatement,
  getVyaparDayBook,
  getVyaparCashBook,
  getVyaparTradingAccount,
  getVyaparRD
} from '../controllers/vyaparReportsController.js';

const router = express.Router();

// Existing routes
router.get('/receipts-disbursement', getReceiptsDisbursementReport);
router.get('/trading-account', ensureCashOpeningSynced, getTradingAccount);
router.get('/profit-loss', ensureCashOpeningSynced, getProfitLoss);
router.get('/balance-sheet', ensureCashOpeningSynced, getBalanceSheet);
router.get('/sales', getSalesReport);
router.get('/stock', getStockReport);
router.get('/subsidy', getSubsidyReport);
router.get('/day-book', ensureCashOpeningSynced, getDayBook);
router.delete('/day-book-entry', deleteDayBookEntry);
router.get('/stock-register', getStockRegister);
router.get('/inventory-purchase-register', getInventoryPurchaseRegister);
router.get('/sales-register', getSalesRegister);
router.get('/milk-bill-abstract', getMilkBillAbstractReport);
router.get('/gst', getGSTReport);
router.get('/dairy-abstract', getDairyAbstractReport);
router.get('/dairy-register', getDairyRegisterReport);
router.get('/cooperative-rd', getCooperativeRDReport);
router.get('/mis-report', getMISReport);

// Monthly MIS Report (government form)
router.get('/monthly-mis', getMonthlyMISReport);

// Milk Statement
router.get('/milk-statement', getMilkStatement);

// DDD Government MIS Report
router.get('/ddd-mis-report', getDDDMISReport);
router.post('/ddd-mis-report', saveDDDMISReport);
router.put('/ddd-mis-report/:id', updateDDDMISReport);

// New accounting reports routes
router.get('/cash-book', ensureCashOpeningSynced, getCashBook);
router.get('/general-ledger', ensureCashOpeningSynced, getGeneralLedger);
router.get('/ledger-abstract', ensureCashOpeningSynced, getGeneralLedgerAbstract);
router.get('/rd-enhanced', getReceiptsDisbursementEnhanced);
router.get('/ledgers-dropdown', getLedgersForDropdown);
router.get('/receipts-payments', getReceiptsPayments);
// Dynamic (ac_ledgers-driven) accounting reports
router.get('/ledger-abstract-grouped', ensureCashOpeningSynced, getLedgerAbstractGrouped);
router.get('/rd-statement', ensureCashOpeningSynced, getRDStatementDynamic);
router.get('/rd-statement-unified', ensureCashOpeningSynced, getRDStatementUnified);
router.get('/receipts-payments-statement', getReceiptsPaymentsDynamic);
router.get('/trading-account-v2', ensureCashOpeningSynced, getTradingAccountV2);
router.get('/profit-loss-v2', ensureCashOpeningSynced, getProfitLossV2);
router.get('/balance-sheet-v2', ensureCashOpeningSynced, getBalanceSheetV2);
// Dairy Cooperative Trial Balance (distinct from /vyapar/trial-balance below)
router.get('/trial-balance', getDairyTrialBalance);

// Vyapar Reports - Private Firm
router.get('/vyapar/sale-report', getSaleReport);
router.get('/vyapar/purchase-report', getPurchaseReport);
router.get('/vyapar/party-statement', getPartyStatement);
router.get('/vyapar/cashflow', getCashflowReport);
router.get('/vyapar/cash-in-hand', getCashInHandReport);
router.get('/vyapar/all-transactions', getAllTransactions);
router.get('/vyapar/profit-loss', getVyaparProfitLoss);
router.get('/vyapar/balance-sheet', getVyaparBalanceSheet);
router.get('/vyapar/bill-profit', getBillWiseProfit);
router.get('/vyapar/party-profit', getPartyWiseProfit);
router.get('/vyapar/trial-balance', getTrialBalance);
router.get('/vyapar/stock-summary', getStockSummary);
router.get('/vyapar/item-by-party', getItemByParty);
router.get('/vyapar/item-profit', getItemWiseProfit);
router.get('/vyapar/low-stock', getLowStockSummary);
router.get('/vyapar/bank-statement', getBankStatement);
router.get('/vyapar/all-parties', getAllPartiesReport);
router.get('/vyapar/gstr1', getGSTR1Report);
router.get('/vyapar/gstr2', getGSTR2Report);
router.get('/vyapar/stock-statement', getStockStatement);
router.get('/vyapar/day-book', getVyaparDayBook);
router.get('/vyapar/cash-book', getVyaparCashBook);
router.get('/vyapar/trading-account', getVyaparTradingAccount);
router.get('/vyapar/rd', getVyaparRD);

export default router;
