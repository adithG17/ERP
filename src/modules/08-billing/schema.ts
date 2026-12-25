import {
  pgTable,
  serial,
  text,
  integer,
  numeric,
  date,
  timestamp,
} from "drizzle-orm/pg-core";
import { financialYears, units } from "../01-admin/schema";
import {
  debitReasons,
  parties,
  processes,
  taxTypes,
  uoms,
} from "../02-masters/schema";
import { orders } from "../03-merchandising/schema";
import { productionJobOrders } from "../06-production-cmt/schema";

// ==========================================
// 1. Purchase, Job-Work & Sales Bills
// ==========================================
export const bills = pgTable("bills", {
  id: serial("id").primaryKey(),
  unitId: integer("unit_id")
    .notNull()
    .references(() => units.id),
  financialYearId: integer("financial_year_id")
    .notNull()
    .references(() => financialYears.id),
  billNo: text("bill_no").notNull().unique(),
  billDate: date("bill_date").notNull(),
  dueDate: date("due_date"),
  billType: text("bill_type").notNull(), // JOB_WORK_BILL | PURCHASE_BILL | CMT_BILL | SALES_INVOICE | EXPENSE_BILL
  partyId: integer("party_id")
    .notNull()
    .references(() => parties.id),
  orderId: integer("order_id").references(() => orders.id),
  processId: integer("process_id").references(() => processes.id),
  taxTypeId: integer("tax_type_id").references(() => taxTypes.id),
  partyBillNo: text("party_bill_no"),
  partyBillDate: date("party_bill_date"),
  grossAmount: numeric("gross_amount", { precision: 14, scale: 2 })
    .default("0")
    .notNull(),
  deductionAmount: numeric("deduction_amount", { precision: 14, scale: 2 })
    .default("0")
    .notNull(),
  cgstAmount: numeric("cgst_amount", { precision: 14, scale: 2 })
    .default("0")
    .notNull(),
  sgstAmount: numeric("sgst_amount", { precision: 14, scale: 2 })
    .default("0")
    .notNull(),
  igstAmount: numeric("igst_amount", { precision: 14, scale: 2 })
    .default("0")
    .notNull(),
  tdsPct: numeric("tds_pct", { precision: 6, scale: 2 }).default("0").notNull(),
  tdsAmount: numeric("tds_amount", { precision: 14, scale: 2 })
    .default("0")
    .notNull(),
  netAmount: numeric("net_amount", { precision: 14, scale: 2 })
    .default("0")
    .notNull(),
  paidAmount: numeric("paid_amount", { precision: 14, scale: 2 })
    .default("0")
    .notNull(),
  status: text("status").default("DRAFT").notNull(), // DRAFT | PASSED | PARTIAL | PAID
  remarks: text("remarks"),
  version: integer("version").default(1).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  createdBy: integer("created_by"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  updatedBy: integer("updated_by"),
});

export const billItems = pgTable("bill_items", {
  id: serial("id").primaryKey(),
  billId: integer("bill_id")
    .notNull()
    .references(() => bills.id, { onDelete: "cascade" }),
  orderId: integer("order_id").references(() => orders.id),
  jobOrderId: integer("job_order_id").references(() => productionJobOrders.id),
  description: text("description").notNull(),
  hsnSacCode: text("hsn_sac_code"),
  refDcNo: text("ref_dc_no"),
  qty: numeric("qty", { precision: 12, scale: 3 }).default("0").notNull(),
  uomId: integer("uom_id").references(() => uoms.id),
  rate: numeric("rate", { precision: 12, scale: 4 }).default("0").notNull(),
  amount: numeric("amount", { precision: 14, scale: 2 }).default("0").notNull(),
});

// ==========================================
// 2. Debit Notes (Cross-Module Adjustments)
// ==========================================
export const debitNotes = pgTable("debit_notes", {
  id: serial("id").primaryKey(),
  unitId: integer("unit_id")
    .notNull()
    .references(() => units.id),
  financialYearId: integer("financial_year_id")
    .notNull()
    .references(() => financialYears.id),
  debitNo: text("debit_no").notNull().unique(),
  debitDate: date("debit_date").notNull(),
  partyId: integer("party_id")
    .notNull()
    .references(() => parties.id),
  orderId: integer("order_id").references(() => orders.id),
  billId: integer("bill_id").references(() => bills.id),
  debitReasonId: integer("debit_reason_id").references(() => debitReasons.id),
  processId: integer("process_id").references(() => processes.id),
  totalAmount: numeric("total_amount", { precision: 14, scale: 2 })
    .default("0")
    .notNull(),
  remarks: text("remarks"),
  version: integer("version").default(1).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  createdBy: integer("created_by"),
});

export const debitNoteItems = pgTable("debit_note_items", {
  id: serial("id").primaryKey(),
  debitNoteId: integer("debit_note_id")
    .notNull()
    .references(() => debitNotes.id, { onDelete: "cascade" }),
  description: text("description").notNull(),
  qty: numeric("qty", { precision: 12, scale: 3 }).default("0").notNull(),
  uomId: integer("uom_id").references(() => uoms.id),
  rate: numeric("rate", { precision: 12, scale: 4 }).default("0").notNull(),
  amount: numeric("amount", { precision: 14, scale: 2 }).default("0").notNull(),
});
