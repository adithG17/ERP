import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  numeric,
  date,
  timestamp,
  bigint,
} from "drizzle-orm/pg-core";
import { financialYears, units } from "../01-admin/schema";
import { parties } from "../02-masters/schema";
import { orders } from "../03-merchandising/schema";
import { bills } from "../08-billing/schema";

// ==========================================
// 1. Bank & Cash Accounts
// ==========================================
export const bankAccounts = pgTable("bank_accounts", {
  id: serial("id").primaryKey(),
  unitId: integer("unit_id")
    .notNull()
    .references(() => units.id),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  accountNo: text("account_no"),
  ifscCode: text("ifsc_code"),
  branch: text("branch"),
  isCashAccount: boolean("is_cash_account").default(false).notNull(),
  openingBalance: numeric("opening_balance", { precision: 14, scale: 2 })
    .default("0")
    .notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ==========================================
// 2. Payment, Receipt & Journal Vouchers
// ==========================================
export const vouchers = pgTable("vouchers", {
  id: serial("id").primaryKey(),
  unitId: integer("unit_id")
    .notNull()
    .references(() => units.id),
  financialYearId: integer("financial_year_id")
    .notNull()
    .references(() => financialYears.id),
  voucherNo: text("voucher_no").notNull().unique(),
  voucherDate: date("voucher_date").notNull(),
  voucherType: text("voucher_type").notNull(), // BANK_PAYMENT | BANK_RECEIPT | CASH_PAYMENT | CASH_RECEIPT | JOURNAL
  bankAccountId: integer("bank_account_id").references(() => bankAccounts.id),
  partyId: integer("party_id")
    .notNull()
    .references(() => parties.id),
  orderId: integer("order_id").references(() => orders.id),
  chequeOrUtrNo: text("cheque_or_utr_no"),
  amount: numeric("amount", { precision: 14, scale: 2 }).default("0").notNull(),
  tdsAmount: numeric("tds_amount", { precision: 14, scale: 2 })
    .default("0")
    .notNull(),
  debitNoteAmount: numeric("debit_note_amount", { precision: 14, scale: 2 })
    .default("0")
    .notNull(),
  narration: text("narration"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  createdBy: integer("created_by"),
});

export const voucherBillAdjustments = pgTable("voucher_bill_adjustments", {
  id: serial("id").primaryKey(),
  voucherId: integer("voucher_id")
    .notNull()
    .references(() => vouchers.id, { onDelete: "cascade" }),
  billId: integer("bill_id")
    .notNull()
    .references(() => bills.id),
  adjustedAmount: numeric("adjusted_amount", { precision: 14, scale: 2 })
    .default("0")
    .notNull(),
  tdsDeducted: numeric("tds_deducted", { precision: 14, scale: 2 })
    .default("0")
    .notNull(),
  debitAdjusted: numeric("debit_adjusted", { precision: 14, scale: 2 })
    .default("0")
    .notNull(),
});

// ==========================================
// 3. Append-Only Financial Party Ledger
// ==========================================
export const partyLedger = pgTable("party_ledger", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  unitId: integer("unit_id")
    .notNull()
    .references(() => units.id),
  financialYearId: integer("financial_year_id")
    .notNull()
    .references(() => financialYears.id),
  txnDate: date("txn_date").notNull(),
  txnType: text("txn_type").notNull(), // BILL_PAYABLE | BILL_RECEIVABLE | DEBIT_NOTE | PAYMENT | RECEIPT | OPENING
  partyId: integer("party_id")
    .notNull()
    .references(() => parties.id),
  orderId: integer("order_id").references(() => orders.id),
  debitAmount: numeric("debit_amount", { precision: 14, scale: 2 })
    .default("0")
    .notNull(),
  creditAmount: numeric("credit_amount", { precision: 14, scale: 2 })
    .default("0")
    .notNull(),
  refDocType: text("ref_doc_type").notNull(),
  refDocId: integer("ref_doc_id").notNull(),
  refDocNo: text("ref_doc_no").notNull(),
  remarks: text("remarks"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  createdBy: integer("created_by"),
});
