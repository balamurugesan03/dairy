import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import { AppProvider } from './context/AppContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CompanyProvider, useCompany } from './context/CompanyContext';
import MainLayout from './components/Layout/MainLayout';
import CompanySelection from './components/company/CompanySelection';
import Login from './pages/Login';
import BusinessTypeGuard from './components/common/BusinessTypeGuard';
import AdminOnlyGuard from './components/common/AdminOnlyGuard';
import PasswordGate from './components/common/PasswordGate';
import './styles/theme.css';

// Loading fallback component
const LoadingFallback = () => (
  <div style={{
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '80vh',
    background: 'var(--bg-base)'
  }}>
    <div style={{
      width: '40px',
      height: '40px',
      border: '3px solid var(--border-color)',
      borderTopColor: 'var(--primary-color)',
      borderRadius: '50%',
      animation: 'spin 0.8s linear infinite'
    }}></div>
    <style>{`
      @keyframes spin {
        to { transform: rotate(360deg); }
      }
    `}</style>
  </div>
);

// Lazy load all page components
const Dashboard = lazy(() => import('./pages/Dashboard'));

// Society Info & Document Management
const SocietyInfoPage = lazy(() => import('./components/society/SocietyInfoPage'));

// Farmer Components
const FarmerManagement = lazy(() => import('./components/farmer/FarmerManagement'));
const FarmerView = lazy(() => import('./components/farmer/FarmerView'));
const MemberList = lazy(() => import('./components/farmer/MemberList'));
const MemberRegister = lazy(() => import('./components/farmer/MemberRegister'));
const CropStatementList = lazy(() => import('./components/farmer/CropStatementList'));
const FarmerApplicationList = lazy(() => import('./components/farmer/FarmerApplicationList'));
const LsgdMithramStatement = lazy(() => import('./components/farmer/LsgdMithramStatement'));
const AgriStatsReportList = lazy(() => import('./components/farmer/AgriStatsReportList'));
const BankMasterList = lazy(() => import('./components/farmer/BankMasterList'));
const FarmerReport = lazy(() => import('./components/farmer/FarmerReport'));

// Customer Components
const CustomerManagement = lazy(() => import('./components/customer/CustomerManagement'));
const BusinessCustomerList = lazy(() => import('./components/business-customer/BusinessCustomerList'));

// Business Supplier Components (Private Firm)
const BusinessSupplierList = lazy(() => import('./components/business-supplier/BusinessSupplierList'));

// Supplier Components
const SupplierList = lazy(() => import('./components/supplier/SupplierList'));
const SupplierForm = lazy(() => import('./components/supplier/SupplierForm'));
const SupplierView = lazy(() => import('./components/supplier/SupplierView'));

// Inventory Components (Dairy)
const ItemList = lazy(() => import('./components/inventory/ItemList'));
const StockInManagement = lazy(() => import('./components/inventory/StockInManagement'));
const StockOutManagement = lazy(() => import('./components/inventory/StockOutManagement'));
const StockReport = lazy(() => import('./components/inventory/StockReport'));
const StockDashboard = lazy(() => import('./components/inventory/StockDashboard'));
const DairyReturnForm = lazy(() => import('./components/inventory/DairyReturnForm'));
const DairyPurchaseReturnList = lazy(() => import('./components/inventory/DairyPurchaseReturnList'));
const DairySalesReturnList = lazy(() => import('./components/inventory/DairySalesReturnList'));

// Business Inventory Components (Private Firm / Vyapar)
const BusinessItemList = lazy(() => import('./components/business-inventory/BusinessItemList'));
const BusinessStockInManagement = lazy(() => import('./components/business-inventory/BusinessStockInManagement'));
const BusinessStockReport = lazy(() => import('./components/business-inventory/BusinessStockReport'));
const BusinessBillingForm = lazy(() => import('./components/business-inventory/BusinessBillingForm'));
const BusinessSalesList = lazy(() => import('./components/business-inventory/BusinessSalesList'));
const PurchaseReturnForm = lazy(() => import('./components/business-inventory/PurchaseReturnForm'));
const PurchaseReturnList = lazy(() => import('./components/business-inventory/PurchaseReturnList'));
const SalesReturnList = lazy(() => import('./components/business-inventory/SalesReturnList'));
const SalesmanList = lazy(() => import('./components/business-inventory/SalesmanList'));
const BusinessSalesInvoicePrint = lazy(() => import('./components/business-inventory/BusinessSalesInvoicePrint'));

// Business Accounting Components (Private Firm - Separate from Dairy)
const BusinessLedgerList = lazy(() => import('./components/business-accounting/BusinessLedgerList'));
const BusinessIncomeVoucher = lazy(() => import('./components/business-accounting/BusinessIncomeVoucher'));
const BusinessExpenseVoucher = lazy(() => import('./components/business-accounting/BusinessExpenseVoucher'));
const BusinessJournalVoucher = lazy(() => import('./components/business-accounting/BusinessJournalVoucher'));
const BusinessVoucherList = lazy(() => import('./components/business-accounting/BusinessVoucherList'));

// Sales Components
const BillingForm = lazy(() => import('./components/sales/BillingForm'));
const SalesList = lazy(() => import('./components/sales/SalesList'));
const SalesView = lazy(() => import('./components/sales/SalesView'));

// Accounting Components
const VoucherList = lazy(() => import('./components/accounting/VoucherList'));
const LedgerList = lazy(() => import('./components/accounting/LedgerList'));
const LedgerView = lazy(() => import('./components/accounting/LedgerView'));
const ReceiptVoucher = lazy(() => import('./components/accounting/ReceiptVoucher'));
const PaymentVoucher = lazy(() => import('./components/accounting/PaymentVoucher'));
// Cash Book Entry is rendered by MainLayout as a popup (see CASH_BOOK_ENTRY_ROUTE)
const JournalVoucher = lazy(() => import('./components/accounting/JournalVoucher'));
const OutstandingReport = lazy(() => import('./components/accounting/OutstandingReport'));

// Daily Collections Components
const DailyCollectionList    = lazy(() => import('./components/daily-collections/DailyCollectionList'));
const FarmerWiseSummary      = lazy(() => import('./components/daily-collections/FarmerWiseSummary'));
const FarmerCriteriaReport   = lazy(() => import('./components/daily-collections/FarmerCriteriaReport'));
const ProducerReport         = lazy(() => import('./components/reports/ProducerReport'));
const RateChartSettings      = lazy(() => import('./components/daily-collections/RateChartSettings'));
const MilkPurchaseSettings   = lazy(() => import('./components/daily-collections/MilkPurchaseSettings'));
const RateChargeTable        = lazy(() => import('./components/daily-collections/RateChargeTable'));
const UnionSalesSlip         = lazy(() => import('./components/daily-collections/UnionSalesSlip'));
const MilkSalesRateList      = lazy(() => import('./components/daily-collections/MilkSalesRateList'));
const TransportRouteList     = lazy(() => import('./components/daily-collections/TransportRouteList'));
const MilkReceiptShortage    = lazy(() => import('./components/daily-collections/MilkReceiptShortage'));
const ShiftIncentiveList     = lazy(() => import('./components/daily-collections/ShiftIncentiveList'));
const TimeIncentiveList      = lazy(() => import('./components/daily-collections/TimeIncentiveList'));
const IncentiveRegister      = lazy(() => import('./components/reports/IncentiveRegister'));
const BonusRegister          = lazy(() => import('./components/reports/BonusRegister'));
const ProducerOpenings       = lazy(() => import('./components/daily-collections/ProducerOpenings'));
const IntelligentQuery       = lazy(() => import('./components/daily-collections/IntelligentQuery'));
const MilkCollectionAnalysis = lazy(() => import('./components/daily-collections/MilkCollectionAnalysis'));

// Payment Components
const IndividualMilkPayment = lazy(() => import('./components/payments/IndividualMilkPayment'));
const MilkPaymentRegister = lazy(() => import('./components/payments/MilkPaymentRegister'));
// Payment Register Detailed is rendered by MainLayout as a popup (see PAYMENT_REGISTER_ROUTE)
const LedgerPaymentHistory  = lazy(() => import('./components/payments/LedgerPaymentHistory'));
const CattleFeedAdvance = lazy(() => import('./components/payments/CattleFeedAdvance'));

const ProducerLoanManagement = lazy(() => import('./components/payments/ProducerLoanManagement'));
const LoanAdvanceSummary = lazy(() => import('./components/payments/LoanAdvanceSummary'));
const ProducerLoanView = lazy(() => import('./components/payments/ProducerLoanView'));
const CashAdvanceSummary = lazy(() => import('./components/payments/CashAdvanceSummary'));
const EarningDeductionMaster = lazy(() => import('./components/payments/EarningDeductionMaster'));
const IndividualDeductionEarning = lazy(() => import('./components/payments/IndividualDeductionEarning'));
const HistoricalDeductionEarning  = lazy(() => import('./components/payments/HistoricalDeductionEarning'));
const PeriodicalDeductionEarning  = lazy(() => import('./components/payments/PeriodicalDeductionEarning'));
const ProducerReceiptManagement = lazy(() => import('./components/payments/ProducerReceiptManagement'));
const FarmerLedgerView = lazy(() => import('./components/payments/FarmerLedgerView'));
const ProducerRegister = lazy(() => import('./components/payments/ProducerRegister'));
const ProducerRegisterSummary = lazy(() => import('./components/payments/ProducerRegisterSummary'));
const BankTransferManagement = lazy(() => import('./components/payments/BankTransferManagement'));
const PaymentRegisterCreditor  = lazy(() => import('./components/payments/PaymentRegisterCreditor'));
const PaymentRegisterProducers = lazy(() => import('./components/payments/PaymentRegisterProducers'));
const PaymentToProducer = lazy(() => import('./components/payments/PaymentToProducer'));
const PaymentRegisterReport = lazy(() => import('./components/payments/PaymentRegisterReport'));
const PaymentPaidReport     = lazy(() => import('./components/payments/PaymentPaidReport'));
const PaymentReport         = lazy(() => import('./components/payments/PaymentReport'));
const PaymentRegisterKarur  = lazy(() => import('./components/payments/PaymentRegisterKarur'));

// Report Components
const ReportsDashboard = lazy(() => import('./components/reports/ReportsDashboard'));
const FinancialReports = lazy(() => import('./components/reports/FinancialReports'));
const SalesReportView = lazy(() => import('./components/reports/SalesReportView'));
const StockReportView = lazy(() => import('./components/reports/StockReportView'));
const SubsidyReport = lazy(() => import('./components/reports/SubsidyReport'));
const DayBook = lazy(() => import('./components/reports/DayBook'));
const CashBook = lazy(() => import('./components/reports/CashBook'));
const GeneralLedger = lazy(() => import('./components/reports/GeneralLedger'));
const ReceiptsPayments = lazy(() => import('./components/reports/ReceiptsPayments'));
const LedgerAbstract = lazy(() => import('./components/reports/LedgerAbstract'));
const TrialBalance = lazy(() => import('./components/reports/TrialBalance'));
const ReceiptsDisbursement = lazy(() => import('./components/reports/ReceiptsDisbursement'));
const FinalAccounts = lazy(() => import('./components/reports/FinalAccounts'));
const BalanceSheet = lazy(() => import('./components/reports/BalanceSheet'));
const InventoryPurchaseRegister = lazy(() => import('./components/reports/InventoryPurchaseRegister'));
const StockRegister = lazy(() => import('./components/reports/StockRegister'));
const CfAbstractReport = lazy(() => import('./components/reports/CfAbstractReport'));
const MilkBillAbstract = lazy(() => import('./components/reports/MilkBillAbstract'));
const GSTReport = lazy(() => import('./components/reports/GSTReport'));
const DairyAbstractReport = lazy(() => import('./components/reports/DairyAbstractReport'));
const DairyRegisterReport = lazy(() => import('./components/reports/DairyRegisterReport'));
const SalesmanBalanceReport = lazy(() => import('./components/reports/SalesmanBalanceReport'));
const CooperativeRDReport = lazy(() => import('./components/reports/CooperativeRDReport'));
const MilkBillReport      = lazy(() => import('./components/reports/MilkBillReport'));
const MilkBillKarur = lazy(() => import('./components/reports/MilkBillKarur'));
const MISReport           = lazy(() => import('./components/reports/MISReport'));
const DairyMISReport      = lazy(() => import('./components/reports/DairyMISReport'));
const DDDMISReport        = lazy(() => import('./components/reports/DDDMISReport'));
const MonthlyMISReport    = lazy(() => import('./components/reports/MonthlyMISReport'));
const InspectionReport    = lazy(() => import('./components/reports/InspectionReport'));
const MilkPurchaseReport  = lazy(() => import('./components/reports/MilkPurchaseReport'));
const MilkPurchaseCollectionReport = lazy(() => import('./components/reports/MilkPurchaseCollectionReport'));
const MilkSalesReport     = lazy(() => import('./components/reports/MilkSalesReport'));
const UnionSalesReport    = lazy(() => import('./components/reports/UnionSalesReport'));
const UnionQualityComparison = lazy(() => import('./components/reports/UnionQualityComparison'));
const MilkStatementReport        = lazy(() => import('./components/reports/MilkStatementReport'));
const BMCCOperatingCostReport    = lazy(() => import('./components/reports/BMCCOperatingCostReport'));

// Vyapar Report Components - Private Firm
const VyaparReportsHub = lazy(() => import('./components/reports/vyapar/VyaparReportsHub'));
const VyaparSaleReport = lazy(() => import('./components/reports/vyapar/VyaparSaleReport'));
const VyaparLowStockSummary = lazy(() => import('./components/reports/vyapar/VyaparLowStockSummary'));
const VyaparPartyStatement = lazy(() => import('./components/reports/vyapar/VyaparPartyStatement'));
const VyaparAllParties = lazy(() => import('./components/reports/vyapar/VyaparAllParties'));
const VyaparProfitLoss = lazy(() => import('./components/reports/vyapar/VyaparProfitLoss'));
const VyaparPurchaseReport = lazy(() => import('./components/reports/vyapar/VyaparPurchaseReport'));
const VyaparCashflowReport = lazy(() => import('./components/reports/vyapar/VyaparCashflowReport'));
const VyaparAllTransactions = lazy(() => import('./components/reports/vyapar/VyaparAllTransactions'));
const VyaparBalanceSheet = lazy(() => import('./components/reports/vyapar/VyaparBalanceSheet'));
const VyaparBillWiseProfit = lazy(() => import('./components/reports/vyapar/VyaparBillWiseProfit'));
const VyaparPartyWiseProfit = lazy(() => import('./components/reports/vyapar/VyaparPartyWiseProfit'));
const VyaparTrialBalance = lazy(() => import('./components/reports/vyapar/VyaparTrialBalance'));
const VyaparStockSummary = lazy(() => import('./components/reports/vyapar/VyaparStockSummary'));
const VyaparStockStatement = lazy(() => import('./components/reports/vyapar/VyaparStockStatement'));
const VyaparItemReportByParty = lazy(() => import('./components/reports/vyapar/VyaparItemReportByParty'));
const VyaparItemWiseProfit = lazy(() => import('./components/reports/vyapar/VyaparItemWiseProfit'));
const VyaparBankStatement = lazy(() => import('./components/reports/vyapar/VyaparBankStatement'));
const VyaparCashInHand = lazy(() => import('./components/reports/vyapar/VyaparCashInHand'));
const VyaparGSTR1 = lazy(() => import('./components/reports/vyapar/VyaparGSTR1'));
const VyaparGSTR2 = lazy(() => import('./components/reports/vyapar/VyaparGSTR2'));
const VyaparDayBook = lazy(() => import('./components/reports/vyapar/VyaparDayBook'));
const VyaparCashBook = lazy(() => import('./components/reports/vyapar/VyaparCashBook'));
const VyaparTradingAccount = lazy(() => import('./components/reports/vyapar/VyaparTradingAccount'));
const VyaparRDReport = lazy(() => import('./components/reports/vyapar/VyaparRDReport'));

// Additional Module Components
const WarrantyList = lazy(() => import('./components/additional/WarrantyList'));
const WarrantyForm = lazy(() => import('./components/additional/WarrantyForm'));
const WarrantyView = lazy(() => import('./components/additional/WarrantyView'));
const MachineList = lazy(() => import('./components/additional/MachineList'));
const MachineForm = lazy(() => import('./components/additional/MachineForm'));
const MachineView = lazy(() => import('./components/additional/MachineView'));
const QuotationList = lazy(() => import('./components/additional/QuotationList'));
const QuotationForm = lazy(() => import('./components/additional/QuotationForm'));
const QuotationView = lazy(() => import('./components/additional/QuotationView'));
const QuotationPrint = lazy(() => import('./components/additional/QuotationPrint'));
const QuotationProposalLetter = lazy(() => import('./components/additional/QuotationProposalLetter'));
const QuotationGTechTemplate = lazy(() => import('./components/additional/QuotationGTechTemplate'));
const BusinessProposal = lazy(() => import('./components/additional/BusinessProposal'));
const PromotionList = lazy(() => import('./components/additional/PromotionList'));
const PromotionForm = lazy(() => import('./components/additional/PromotionForm'));
const PromotionView = lazy(() => import('./components/additional/PromotionView'));

// Subsidy Components
const SubsidyList = lazy(() => import('./components/subsidy/SubsidyList'));
const SubsidyView = lazy(() => import('./components/subsidy/SubsidyView'));

// Collection Center Components
const CollectionCenterManagement = lazy(() => import('./components/collectioncenter/CollectionCenterManagement'));

// Agent Components
const AgentManagement = lazy(() => import('./components/agents/AgentManagement'));

// Milk Analyzer
const MilkAnalyzerDashboard = lazy(() => import('./components/milk-analyzer/MilkAnalyzerDashboard'));

// HRM Components
const EmployeeList = lazy(() => import('./components/hrm/EmployeeList'));
const AttendanceList = lazy(() => import('./components/hrm/AttendanceList'));
const MarkAttendance = lazy(() => import('./components/hrm/MarkAttendance'));
const LeaveList = lazy(() => import('./components/hrm/LeaveList'));
const LeaveApply = lazy(() => import('./components/hrm/LeaveApply'));
const SalaryList = lazy(() => import('./components/hrm/SalaryList'));
const ProcessSalary = lazy(() => import('./components/hrm/ProcessSalary'));
const LoanList = lazy(() => import('./components/hrm/LoanList'));

// Business Promotions Components (Private Firm)
const PromotionDashboard = lazy(() => import('./components/business-promotions/PromotionDashboard'));
const CouponManager = lazy(() => import('./components/business-promotions/CouponManager'));
const OfferManager = lazy(() => import('./components/business-promotions/OfferManager'));
const CampaignManager = lazy(() => import('./components/business-promotions/CampaignManager'));
const MessageTemplates = lazy(() => import('./components/business-promotions/MessageTemplates'));

// User Management
const UserManagement = lazy(() => import('./pages/UserManagement'));

// Financial Year Management
const FinancialYearManagement = lazy(() => import('./components/settings/FinancialYearManagement'));

// Payment & Account Settings
const PaymentSettings = lazy(() => import('./components/settings/PaymentSettings'));

// OpenLyssa Data Merge Tool
const OpenLyssaMergeTool = lazy(() => import('./components/settings/OpenLyssaMergeTool'));

// App content component that uses auth and company context
const AppContent = () => {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const { selectedCompany, selectedBusinessType, loading: companyLoading } = useCompany();

  // Show loading state while checking auth
  if (authLoading) {
    return (
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
        background: 'var(--bg-base)'
      }}>
        <div className="spinner" style={{ width: '40px', height: '40px', border: '3px solid var(--border-color)', borderTopColor: 'var(--primary-color)', borderRadius: '50%' }}></div>
      </div>
    );
  }

  // If not authenticated, show login page
  if (!isAuthenticated) {
    return <Login />;
  }

  // Show loading state while checking for saved company
  if (companyLoading) {
    return (
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
        background: 'var(--bg-base)'
      }}>
        <div className="spinner" style={{ width: '40px', height: '40px', border: '3px solid var(--border-color)', borderTopColor: 'var(--primary-color)', borderRadius: '50%' }}></div>
      </div>
    );
  }

  // If no company is selected, show company selection screen
  if (!selectedCompany || !selectedBusinessType) {
    return <CompanySelection />;
  }

  // Otherwise, show the main app.
  // basename = Vite's build base (e.g. /admin/ in production) so routes match under that path.
  return (
    <Router basename={import.meta.env.BASE_URL.replace(/\/+$/, '')}>
      <Suspense fallback={<LoadingFallback />}>
        <Routes>
          <Route path="/login" element={<Navigate to="/" replace />} />
          {/* Print routes — no sidebar/layout */}
          <Route path="/business-inventory/sales/print/:id" element={<BusinessSalesInvoicePrint />} />

          <Route path="/" element={<MainLayout />}>
              {/* Dashboard */}
              <Route index element={<Dashboard />} />

              {/* Farmer Management Routes */}
              <Route path="farmers">
                <Route index element={<FarmerManagement />} />
                <Route path="view/:id" element={<FarmerView />} />
                <Route path="members" element={<MemberList />} />
                <Route path="member-register" element={<MemberRegister />} />
                <Route path="crop-statements" element={<CropStatementList />} />
                {/* LSGD Dairy Reports — Panchayath milk subsidy / incentive applications */}
                <Route path="lsgd/milk-subsidy" element={<FarmerApplicationList key="SUBSIDY" formType="SUBSIDY" />} />
                <Route path="lsgd/milk-incentive" element={<FarmerApplicationList key="INCENTIVE" formType="INCENTIVE" />} />
                <Route path="lsgd/mithram-statement" element={<LsgdMithramStatement />} />
                <Route path="applications" element={<Navigate to="/farmers/lsgd/milk-subsidy" replace />} />
                <Route path="agri-stats" element={<AgriStatsReportList />} />
                <Route path="report" element={<FarmerReport />} />
              </Route>
              <Route path="farmer-bank-details" element={<BankMasterList />} />

              {/* Customer Management Routes */}
              <Route path="customers">
                <Route index element={<CustomerManagement />} />
              </Route>

              {/* Business Customer Routes (Private Firm) */}
              <Route path="business-customers">
                <Route index element={<BusinessCustomerList />} />
              </Route>

              {/* Business Supplier Routes (Private Firm) */}
              <Route path="business-suppliers">
                <Route index element={<BusinessSupplierList />} />
              </Route>

              {/* Supplier Management Routes */}
              <Route path="suppliers">
                <Route index element={<SupplierList />} />
                <Route path="add" element={<SupplierForm />} />
                <Route path="edit/:id" element={<SupplierForm />} />
                <Route path="view/:id" element={<SupplierView />} />
              </Route>

              {/* Inventory Routes (Dairy) */}
              <Route path="inventory">
                <Route index element={<StockDashboard />} />
                <Route path="items" element={<ItemList />} />
                <Route path="stock-in" element={<StockInManagement />} />
                <Route path="stock-out" element={<StockOutManagement />} />
                <Route path="report" element={<StockReport />} />
                {/* Dairy Purchase Returns - Debit Notes */}
                <Route path="purchase-returns/new" element={<DairyReturnForm />} />
                <Route path="purchase-returns/list" element={<DairyPurchaseReturnList />} />
                <Route path="purchase-returns/edit/:id" element={<DairyReturnForm />} />
                <Route path="purchase-returns/:id" element={<DairyReturnForm />} />
                {/* Dairy Sales Returns - Credit Notes */}
                <Route path="sales-returns/new" element={<DairyReturnForm />} />
                <Route path="sales-returns/list" element={<DairySalesReturnList />} />
                <Route path="sales-returns/edit/:id" element={<DairyReturnForm />} />
                <Route path="sales-returns/:id" element={<DairyReturnForm />} />
              </Route>

              {/* Business Inventory Routes (Private Firm / Vyapar) */}
              <Route path="business-inventory">
                <Route index element={<BusinessItemList />} />
                <Route path="items" element={<BusinessItemList />} />
                <Route path="stock-in" element={<BusinessStockInManagement />} />
                <Route path="stock-out" element={<BusinessStockInManagement />} />
                <Route path="stock-report" element={<BusinessStockReport />} />
                {/* Business Sales - Vyapar Style Billing */}
                <Route path="sales/new" element={<BusinessBillingForm />} />
                <Route path="sales/list" element={<BusinessSalesList />} />
                <Route path="sales/edit/:id" element={<BusinessBillingForm />} />
                <Route path="sales/:id" element={<BusinessBillingForm />} />
                {/* Purchase Returns - Debit Notes */}
                <Route path="purchase-returns/new" element={<PurchaseReturnForm />} />
                <Route path="purchase-returns/list" element={<PurchaseReturnList />} />
                <Route path="purchase-returns/edit/:id" element={<PurchaseReturnForm />} />
                <Route path="purchase-returns/:id" element={<PurchaseReturnForm />} />
                {/* Sales Returns - Credit Notes */}
                <Route path="sales-returns/new" element={<PurchaseReturnForm />} />
                <Route path="sales-returns/list" element={<SalesReturnList />} />
                <Route path="sales-returns/edit/:id" element={<PurchaseReturnForm />} />
                <Route path="sales-returns/:id" element={<PurchaseReturnForm />} />
                {/* Salesman Management */}
                <Route path="salesman" element={<SalesmanList />} />
              </Route>

              {/* Sales & Billing Routes */}
              <Route path="sales">
                <Route path="new" element={<BillingForm />} />
                <Route path="list" element={<SalesList />} />
                <Route path="view/:id" element={<SalesView />} />
              </Route>

              {/* Accounting Routes (Dairy) */}
              <Route path="accounting">
                <Route path="vouchers" element={<VoucherList />} />
                <Route path="ledgers" element={<LedgerList />} />
                <Route path="ledgers/:id" element={<LedgerView />} />
                <Route path="receipt" element={<ReceiptVoucher />} />
                <Route path="payment" element={<PaymentVoucher />} />
                <Route path="cash-book-entry" element={null} />{/* opens as the MainLayout popup */}
                <Route path="day-book-entry" element={null} />{/* opens as the MainLayout popup */}
                <Route path="journal" element={<JournalVoucher />} />
                <Route path="outstanding" element={<OutstandingReport />} />
              </Route>

              {/* Business Accounting Routes (Private Firm - Separate Data) */}
              <Route path="business-accounting">
                <Route path="ledgers" element={<BusinessLedgerList />} />
                <Route path="ledgers/:id" element={<BusinessLedgerList />} />
                <Route path="income" element={<BusinessIncomeVoucher />} />
                <Route path="expense" element={<BusinessExpenseVoucher />} />
                <Route path="journal" element={<BusinessJournalVoucher />} />
                <Route path="vouchers" element={<BusinessVoucherList />} />
              </Route>

              {/* Daily Collections Routes */}
              <Route path="daily-collections">
                {/* Milk Purchase / Milk Sales are popups — MainLayout opens them for these URLs */}
                <Route path="milk-purchase"          element={null} />
                <Route path="milk-sales"             element={null} />
                <Route path="list"                   element={<DailyCollectionList />} />
                <Route path="farmer-wise-summary"    element={<FarmerWiseSummary />} />
                <Route path="farmer-criteria-report" element={<FarmerCriteriaReport />} />
                <Route path="producer-report"        element={<ProducerReport />} />
                <Route element={<AdminOnlyGuard />}>
                  <Route path="rate-chart-settings"    element={<RateChartSettings />} />
                </Route>
                <Route path="milk-purchase-settings" element={<PasswordGate><MilkPurchaseSettings /></PasswordGate>} />
                <Route path="rate-charge-table"      element={<RateChargeTable />} />
                <Route path="union-sales-slip"       element={<UnionSalesSlip />} />
                <Route path="milk-sales-rate"        element={<MilkSalesRateList />} />
                <Route path="transport"              element={<TransportRouteList />} />
                <Route path="milk-receipt"           element={<MilkReceiptShortage />} />
                <Route path="shift-incentive"        element={<ShiftIncentiveList />} />
                <Route path="time-incentive"         element={<TimeIncentiveList />} />
                <Route path="incentive-register"     element={<IncentiveRegister />} />
                <Route path="bonus-register"         element={<BonusRegister />} />
                <Route path="producer-openings"      element={<ProducerOpenings />} />
                <Route path="intelligent-query"      element={<IntelligentQuery />} />
                <Route path="collection-analysis"    element={<MilkCollectionAnalysis />} />
              </Route>

              {/* Farmer Payments Routes */}
              <Route path="payments">
                <Route index element={<Navigate to="/payments/producer-payment" replace />} />
                <Route path="register" element={<MilkPaymentRegister />} />
                <Route path="register-ledger" element={null} />{/* opens as the MainLayout popup */}
                <Route path="ledger-history"  element={<LedgerPaymentHistory />} />
                <Route path="individual" element={<IndividualMilkPayment />} />
                <Route path="loans" element={<LoanAdvanceSummary />} />
                <Route path="loans/manage" element={<ProducerLoanManagement />} />
                <Route path="loans/:id" element={<ProducerLoanView />} />
                <Route path="cash-advance" element={<CashAdvanceSummary />} />
                {/* F5 and old links land on the same Recoveries → Cash Advance page */}
                <Route path="cash-advance/voucher" element={<Navigate to="/payments/cash-advance" replace />} />
                <Route path="receipts" element={<ProducerReceiptManagement />} />
                <Route path="farmer-ledger" element={<FarmerLedgerView />} />
                <Route path="producer-register" element={<ProducerRegister />} />
                <Route path="producer-register-summary" element={<ProducerRegisterSummary />} />
                <Route path="bank-transfer" element={<BankTransferManagement />} />
                <Route path="earning-deduction-master" element={<EarningDeductionMaster />} />
                <Route path="individual-deduction-earning"  element={<IndividualDeductionEarning />} />
                <Route path="historical-deduction-earning"  element={<HistoricalDeductionEarning />} />
                <Route path="periodical-deduction-earning" element={<PeriodicalDeductionEarning />} />
                <Route path="creditor-bill"       element={<PaymentRegisterCreditor />} />
                <Route path="producer-payment"    element={<PaymentRegisterProducers />} />
                <Route path="payment-register-karur" element={<PaymentRegisterKarur />} />
                <Route path="payment-to-producer"    element={<PaymentToProducer />} />
                <Route path="cattle-feed-advance"    element={<CattleFeedAdvance />} />
                <Route path="payment-register-report" element={<PaymentRegisterReport />} />
                <Route path="payment-paid-report"     element={<PaymentPaidReport />} />
                <Route path="payment-report"          element={<PaymentReport />} />
              </Route>

              {/* Reports Routes */}
              <Route path="reports">
                <Route index element={<ReportsDashboard />} />
                {/* Vyapar Reports Hub and Individual Reports - Private Firm */}
                <Route path="vyapar" element={<VyaparReportsHub />} />
                <Route path="vyapar/sale-report" element={<VyaparSaleReport />} />
                <Route path="vyapar/purchase-report" element={<VyaparPurchaseReport />} />
                <Route path="vyapar/low-stock" element={<VyaparLowStockSummary />} />
                <Route path="vyapar/party-statement" element={<VyaparPartyStatement />} />
                <Route path="vyapar/all-parties" element={<VyaparAllParties />} />
                <Route path="vyapar/profit-loss" element={<VyaparProfitLoss />} />
                <Route path="vyapar/cashflow" element={<VyaparCashflowReport />} />
                <Route path="vyapar/all-transactions" element={<VyaparAllTransactions />} />
                <Route path="vyapar/balance-sheet" element={<VyaparBalanceSheet />} />
                <Route path="vyapar/bill-profit" element={<VyaparBillWiseProfit />} />
                <Route path="vyapar/party-profit" element={<VyaparPartyWiseProfit />} />
                <Route path="vyapar/trial-balance" element={<VyaparTrialBalance />} />
                <Route path="vyapar/stock-summary" element={<VyaparStockSummary />} />
                <Route path="vyapar/stock-statement" element={<VyaparStockStatement />} />
                <Route path="vyapar/item-by-party" element={<VyaparItemReportByParty />} />
                <Route path="vyapar/item-profit" element={<VyaparItemWiseProfit />} />
                <Route path="vyapar/bank-statement" element={<VyaparBankStatement />} />
                <Route path="vyapar/cash-in-hand" element={<VyaparCashInHand />} />
                <Route path="vyapar/gstr1" element={<VyaparGSTR1 />} />
                <Route path="vyapar/gstr2" element={<VyaparGSTR2 />} />
                <Route path="vyapar/day-book" element={<VyaparDayBook />} />
                <Route path="vyapar/cash-book" element={<VyaparCashBook />} />
                <Route path="vyapar/trading-account" element={<VyaparTradingAccount />} />
                <Route path="vyapar/rd" element={<VyaparRDReport />} />

                {/* Dairy Society Reports */}
                <Route path="cash-book" element={<CashBook />} />
                <Route path="general-ledger" element={<GeneralLedger />} />
                <Route path="receipts-payments" element={<ReceiptsPayments />} />
                <Route path="ledger-abstract" element={<LedgerAbstract />} />
                <Route path="trial-balance" element={<TrialBalance />} />
                <Route path="rd-enhanced" element={<ReceiptsDisbursement />} />
                <Route path="final-accounts" element={<FinalAccounts />} />
                <Route path="daybook" element={<DayBook />} />
                <Route path="rd" element={<FinancialReports reportType="rd" />} />
                <Route path="trading" element={<FinancialReports reportType="trading" />} />
                <Route path="pl" element={<FinancialReports reportType="pl" />} />
                <Route path="balance-sheet" element={<BalanceSheet />} />
                <Route path="sales" element={<SalesReportView />} />
                <Route path="stock" element={<StockReportView />} />
                <Route path="subsidy" element={<SubsidyReport />} />
                <Route path="stock-register" element={<StockRegister />} />
                <Route path="cf-abstract" element={<CfAbstractReport />} />
                <Route path="purchase-register" element={<InventoryPurchaseRegister />} />
                <Route path="milk-bill-abstract"    element={<MilkBillAbstract />} />
                <Route path="gst-report"            element={<GSTReport />} />
                <Route path="dairy-abstract"        element={<DairyAbstractReport />} />
                <Route path="dairy-register"        element={<DairyRegisterReport />} />
                <Route path="salesman-balance"      element={<SalesmanBalanceReport />} />
                <Route path="cooperative-rd"        element={<CooperativeRDReport />} />
                <Route path="milk-bill-report"      element={<MilkBillReport />} />
                <Route path="milk-bill-karur"       element={<MilkBillKarur />} />
                <Route path="mis-report"            element={<MISReport />} />
                <Route path="dairy-mis-report"      element={<DairyMISReport />} />
                <Route path="ddd-mis-report"        element={<DDDMISReport />} />
                <Route path="monthly-mis-report"    element={<MonthlyMISReport />} />
                <Route path="inspection-report"       element={<InspectionReport />} />
                <Route path="milk-purchase-report"  element={<MilkPurchaseReport />} />
                <Route path="milk-purchase-collection-report" element={<MilkPurchaseCollectionReport />} />
                <Route path="milk-sales-report"     element={<MilkSalesReport />} />
                <Route path="union-sales-report"    element={<UnionSalesReport />} />
                <Route path="union-sale-quality-comparison" element={<UnionQualityComparison />} />
                <Route path="milk-statement"        element={<MilkStatementReport />} />
                <Route path="cc-operating-cost"     element={<BMCCOperatingCostReport />} />
              </Route>

              {/* MIS Report Department — Standalone Module */}
              <Route path="mis-department">
                <Route path="report" element={<DairyMISReport />} />
              </Route>

              {/* Warranty Routes */}
              <Route path="warranty">
                <Route index element={<WarrantyList />} />
                <Route path="add" element={<WarrantyForm />} />
                <Route path="edit/:id" element={<WarrantyForm />} />
                <Route path="view/:id" element={<WarrantyView />} />
              </Route>

              {/* Machine Routes */}
              <Route path="machines">
                <Route index element={<MachineList />} />
                <Route path="add" element={<MachineForm />} />
                <Route path="edit/:id" element={<MachineForm />} />
                <Route path="view/:id" element={<MachineView />} />
              </Route>

              {/* Quotation Routes */}
              <Route path="quotations">
                <Route index element={<QuotationList />} />
                <Route path="add" element={<QuotationForm />} />
                <Route path="edit/:id" element={<QuotationForm />} />
                <Route path="view/:id" element={<QuotationView />} />
                <Route path="print/:id" element={<QuotationPrint />} />
                <Route path="proposal-letter/:id" element={<QuotationProposalLetter />} />
                <Route path="gtech-template/:id" element={<QuotationGTechTemplate />} />
                <Route path="proposal" element={<BusinessProposal />} />
              </Route>

              {/* Promotion Routes (Basic - Dairy) */}
              <Route path="promotions">
                <Route index element={<PromotionList />} />
                <Route path="add" element={<PromotionForm />} />
                <Route path="edit/:id" element={<PromotionForm />} />
                <Route path="view/:id" element={<PromotionView />} />
              </Route>

              {/* Business Promotions Routes (Vyapar - Private Firm) */}
              <Route path="business-promotions">
                <Route index element={<PromotionDashboard />} />
                <Route path="coupons" element={<CouponManager />} />
                <Route path="offers" element={<OfferManager />} />
                <Route path="campaigns" element={<CampaignManager />} />
                <Route path="templates" element={<MessageTemplates />} />
              </Route>

       

              {/* Subsidy Routes */}
              <Route path="subsidies">
                <Route index element={<SubsidyList />} />
                <Route path="view/:id" element={<SubsidyView />} />
              </Route>

              {/* Collection Center Routes */}
              <Route path="collection-centers">
                <Route index element={<CollectionCenterManagement />} />
              </Route>

              {/* Agent Routes */}
              <Route path="agents">
                <Route index element={<AgentManagement />} />
              </Route>

              {/* Milk Analyzer Routes */}
              <Route path="milk-analyzer" element={<MilkAnalyzerDashboard />} />

              {/* HRM Routes */}
              <Route path="hrm">
                {/* Employee Routes */}
                <Route path="employees">
                  <Route index element={<EmployeeList />} />
                </Route>

                {/* Attendance Routes */}
                <Route path="attendance">
                  <Route index element={<AttendanceList />} />
                  <Route path="mark" element={<MarkAttendance />} />
                </Route>

                {/* Leave Routes */}
                <Route path="leaves">
                  <Route index element={<LeaveList />} />
                  <Route path="apply" element={<LeaveApply />} />
                </Route>

                {/* Salary / Payroll Routes */}
                <Route path="salary">
                  <Route index element={<SalaryList />} />
                  <Route path="process" element={<ProcessSalary />} />
                </Route>

                {/* Loan Routes */}
                <Route path="loans">
                  <Route index element={<LoanList />} />
                </Route>
              </Route>

              {/* Settings pages — admins, or users granted the page in User Management → Settings */}
              <Route element={<AdminOnlyGuard perm="settings.societyInfo" />}>
                {/* Society Info & Document Management */}
                <Route path="society-info" element={<SocietyInfoPage />} />
              </Route>
              <Route element={<AdminOnlyGuard perm="settings.userManagement" />}>
                <Route path="user-management" element={<UserManagement />} />
              </Route>
              <Route element={<AdminOnlyGuard perm="settings.financialYear" />}>
                {/* Financial Year Management */}
                <Route path="financial-year" element={<FinancialYearManagement />} />
              </Route>
              <Route element={<AdminOnlyGuard perm="settings.openLyssaMerge" />}>
                {/* OpenLyssa Data Merge Tool */}
                <Route path="openlyssa-merge" element={<OpenLyssaMergeTool />} />
              </Route>

              {/* Payment & Account Settings */}
              <Route path="payment-settings" element={<PaymentSettings />} />
            </Route>

        </Routes>
      </Suspense>
    </Router>
  );
};

// Main App component with providers
// Note: ThemeProvider is now in main.jsx wrapping MantineProvider
function App() {
  return (
    <AuthProvider>
      <CompanyProvider>
        <AppProvider>
          <AppContent />
        </AppProvider>
      </CompanyProvider>
    </AuthProvider>
  );
}

export default App;
