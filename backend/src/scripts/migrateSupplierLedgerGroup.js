import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Ledger from '../models/Ledger.js';

dotenv.config();

// ─────────────────────────────────────────────────────────────────────────
// One-time fix: Dairy Inventory suppliers' ledgers move from
// "Accounts Due To (Sundry Creditors)" to "Advance due by Society".
//
// New suppliers are already created under "Advance due by Society"
// (supplierController.createSupplier). This moves the existing ones:
//   ledgerType  → 'Advance due by Society'
//   parentGroup → 'LIABILITY'
//   ledgerName  → drops the " - Due To" part ("X - Due To (SUP0001)" → "X (SUP0001)")
// Balances and vouchers are untouched. Vouchers reference the ledger by id,
// so all past entries stay on the same ledger.
//
// DRY RUN BY DEFAULT — prints what it would change, writes nothing.
// Usage (from the backend folder):
//   node src/scripts/migrateSupplierLedgerGroup.js                  # dry run
//   APPLY=true node src/scripts/migrateSupplierLedgerGroup.js       # apply
//   COMPANY_ID=<id> ... to limit to one company
// ─────────────────────────────────────────────────────────────────────────

const APPLY = process.env.APPLY === 'true';
const COMPANY_ID = process.env.COMPANY_ID;

const run = async () => {
  await mongoose.connect(process.env.MONGODB_URI);

  const query = {
    'linkedEntity.entityType': 'Supplier',
    ledgerType: 'Accounts Due To (Sundry Creditors)',
    ...(COMPANY_ID && { companyId: COMPANY_ID })
  };
  const ledgers = await Ledger.find(query);
  console.log(`${APPLY ? 'APPLY' : 'DRY RUN'} — ${ledgers.length} supplier ledger(s) to move`);

  for (const l of ledgers) {
    const newName = l.ledgerName.replace(/\s*-\s*Due To\s*(?=\()/i, ' ');
    console.log(`  ${l.ledgerName}  →  ${newName}  [Advance due by Society]`);
    if (!APPLY) continue;
    l.ledgerType = 'Advance due by Society';
    l.parentGroup = 'LIABILITY';
    l.ledgerName = newName;
    await l.save();
  }

  if (!APPLY && ledgers.length) console.log('\nNothing written. Re-run with APPLY=true to apply.');
  await mongoose.disconnect();
};

run().catch(async (err) => {
  console.error(err);
  await mongoose.disconnect();
  process.exit(1);
});
