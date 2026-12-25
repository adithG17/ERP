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
import {
  colorCombos,
  colors,
  diameters,
  fabrics,
  garmentTypes,
  locations,
  parties,
  portions,
  processes,
  productionLines,
  shifts,
  sizes,
  yarnCounts,
} from "../02-masters/schema";
import { orders } from "../03-merchandising/schema";

// ==========================================
// 1. Cutting Plans (cutplan, pl_cutdet1)
// ==========================================
export const cuttingPlans = pgTable("cutting_plans", {
  id: serial("id").primaryKey(),
  unitId: integer("unit_id")
    .notNull()
    .references(() => units.id),
  financialYearId: integer("financial_year_id")
    .notNull()
    .references(() => financialYears.id),
  planNo: text("plan_no").notNull().unique(),
  planDate: date("plan_date").notNull(),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id),
  garmentTypeId: integer("garment_type_id").references(() => garmentTypes.id),
  status: text("status").default("OPEN").notNull(), // OPEN | CUTTING | COMPLETED
  remarks: text("remarks"),
  version: integer("version").default(1).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  createdBy: integer("created_by"),
});

export const cuttingPlanItems = pgTable("cutting_plan_items", {
  id: serial("id").primaryKey(),
  planId: integer("plan_id")
    .notNull()
    .references(() => cuttingPlans.id, { onDelete: "cascade" }),
  colorComboId: integer("color_combo_id").references(() => colorCombos.id),
  portionId: integer("portion_id").references(() => portions.id),
  sizeId: integer("size_id").references(() => sizes.id),
  actualPcsWeightGm: numeric("actual_pcs_weight_gm", { precision: 10, scale: 3 })
    .default("0")
    .notNull(),
  plannedPcs: integer("planned_pcs").default(0).notNull(),
});

// ==========================================
// 2. Cutting Production Entries (cutdet, cutprod1..4)
// ==========================================
export const cuttingEntries = pgTable("cutting_entries", {
  id: serial("id").primaryKey(),
  unitId: integer("unit_id")
    .notNull()
    .references(() => units.id),
  financialYearId: integer("financial_year_id")
    .notNull()
    .references(() => financialYears.id),
  cutNo: text("cut_no").notNull().unique(),
  cutDate: date("cut_date").notNull(),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id),
  garmentTypeId: integer("garment_type_id").references(() => garmentTypes.id),
  isInside: boolean("is_inside").default(true).notNull(),
  partyId: integer("party_id").references(() => parties.id),
  productionLineId: integer("production_line_id").references(() => productionLines.id),
  shiftId: integer("shift_id").references(() => shifts.id),
  locationId: integer("location_id").references(() => locations.id),
  remarks: text("remarks"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  createdBy: integer("created_by"),
});

export const cuttingEntryFabrics = pgTable("cutting_entry_fabrics", {
  id: serial("id").primaryKey(),
  cuttingEntryId: integer("cutting_entry_id")
    .notNull()
    .references(() => cuttingEntries.id, { onDelete: "cascade" }),
  fabricId: integer("fabric_id").references(() => fabrics.id),
  yarnCountId: integer("yarn_count_id").references(() => yarnCounts.id),
  colorId: integer("color_id").references(() => colors.id),
  diaId: integer("dia_id").references(() => diameters.id),
  lotNo: text("lot_no"),
  usedRolls: integer("used_rolls").default(0).notNull(),
  usedKgs: numeric("used_kgs", { precision: 12, scale: 3 }).default("0").notNull(),
});

export const cuttingEntryPcs = pgTable("cutting_entry_pcs", {
  id: serial("id").primaryKey(),
  cuttingEntryId: integer("cutting_entry_id")
    .notNull()
    .references(() => cuttingEntries.id, { onDelete: "cascade" }),
  colorComboId: integer("color_combo_id").references(() => colorCombos.id),
  sizeId: integer("size_id").references(() => sizes.id),
  cutQty: integer("cut_qty").default(0).notNull(),
});

// ==========================================
// 3. Cutting & CMT Work Orders (cut_jobord1..3, unitjobord1..2)
// ==========================================
export const productionJobOrders = pgTable("production_job_orders", {
  id: serial("id").primaryKey(),
  unitId: integer("unit_id")
    .notNull()
    .references(() => units.id),
  financialYearId: integer("financial_year_id")
    .notNull()
    .references(() => financialYears.id),
  jobNo: text("job_no").notNull().unique(),
  jobDate: date("job_date").notNull(),
  agreedDeliveryDate: date("agreed_delivery_date"),
  jobType: text("job_type").default("STITCHING_CMT").notNull(), // CUTTING | STITCHING_CMT | PRINTING | EMBROIDERY | FINISHING
  isInside: boolean("is_inside").default(true).notNull(),
  partyId: integer("party_id").references(() => parties.id),
  productionLineId: integer("production_line_id").references(() => productionLines.id),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id),
  garmentTypeId: integer("garment_type_id").references(() => garmentTypes.id),
  processId: integer("process_id")
    .notNull()
    .references(() => processes.id),
  ratePerPc: numeric("rate_per_pc", { precision: 12, scale: 4 }).default("0").notNull(),
  taxPct: numeric("tax_pct", { precision: 6, scale: 2 }).default("0").notNull(),
  paymentTerms: text("payment_terms"),
  deliveryTerms: text("delivery_terms"),
  status: text("status").default("OPEN").notNull(), // OPEN | IN_PROGRESS | COMPLETED | CLOSED
  remarks: text("remarks"),
  version: integer("version").default(1).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  createdBy: integer("created_by"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  updatedBy: integer("updated_by"),
});

export const productionJobOrderItems = pgTable("production_job_order_items", {
  id: serial("id").primaryKey(),
  jobOrderId: integer("job_order_id")
    .notNull()
    .references(() => productionJobOrders.id, { onDelete: "cascade" }),
  colorComboId: integer("color_combo_id").references(() => colorCombos.id),
  portionId: integer("portion_id").references(() => portions.id),
  sizeId: integer("size_id").references(() => sizes.id),
  qtyPcs: integer("qty_pcs").default(0).notNull(),
  ratePerPc: numeric("rate_per_pc", { precision: 12, scale: 4 }).default("0").notNull(),
});

// ==========================================
// 4. Piece Deliveries & Receipts (pcsdel1..4, pcsrec1..5) + PMS Hooks
// ==========================================
export const pieceMovements = pgTable("piece_movements", {
  id: serial("id").primaryKey(),
  unitId: integer("unit_id")
    .notNull()
    .references(() => units.id),
  financialYearId: integer("financial_year_id")
    .notNull()
    .references(() => financialYears.id),
  docNo: text("doc_no").notNull().unique(),
  docDate: date("doc_date").notNull(),
  movementType: text("movement_type").notNull(), // PIECE_DELIVERY | PIECE_RECEIPT | BIT_DELIVERY | BIT_RECEIPT | INTER_PROCESS_TRANSFER
  isInside: boolean("is_inside").default(true).notNull(),
  fromPartyId: integer("from_party_id").references(() => parties.id),
  partyId: integer("party_id").references(() => parties.id),
  productionLineId: integer("production_line_id").references(() => productionLines.id),
  shiftId: integer("shift_id").references(() => shifts.id),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id),
  garmentTypeId: integer("garment_type_id").references(() => garmentTypes.id),
  fromProcessId: integer("from_process_id").references(() => processes.id),
  toProcessId: integer("to_process_id")
    .notNull()
    .references(() => processes.id),
  isBitPcs: boolean("is_bit_pcs").default(false).notNull(),
  bundles: integer("bundles").default(0).notNull(),
  weightKgs: numeric("weight_kgs", { precision: 12, scale: 3 }).default("0").notNull(),
  partyDcNo: text("party_dc_no"),
  vehicleNo: text("vehicle_no"),
  bundleCode: text("bundle_code"), // Future PMS QR/Bundle hook
  externalPmsRef: text("external_pms_ref"), // Future PMS external sync hook
  remarks: text("remarks"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  createdBy: integer("created_by"),
});

export const pieceMovementItems = pgTable("piece_movement_items", {
  id: serial("id").primaryKey(),
  movementId: integer("movement_id")
    .notNull()
    .references(() => pieceMovements.id, { onDelete: "cascade" }),
  colorComboId: integer("color_combo_id").references(() => colorCombos.id),
  portionId: integer("portion_id").references(() => portions.id),
  sizeId: integer("size_id").references(() => sizes.id),
  goodQty: integer("good_qty").default(0).notNull(),
  mistakeQty: integer("mistake_qty").default(0).notNull(),
  ratePerPc: numeric("rate_per_pc", { precision: 12, scale: 4 }).default("0").notNull(),
});

// ==========================================
// 5. Append-Only Piece / Garment WIP Ledger
// ==========================================
export const pieceLedger = pgTable("piece_ledger", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  unitId: integer("unit_id")
    .notNull()
    .references(() => units.id),
  financialYearId: integer("financial_year_id")
    .notNull()
    .references(() => financialYears.id),
  txnDate: date("txn_date").notNull(),
  txnType: text("txn_type").notNull(), // CUTTING_PROD | PIECE_DELIVERY | PIECE_RECEIPT | SHIPMENT_DISPATCH | SHIPMENT_RETURN
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id),
  garmentTypeId: integer("garment_type_id").references(() => garmentTypes.id),
  processId: integer("process_id").references(() => processes.id),
  partyId: integer("party_id").references(() => parties.id),
  colorComboId: integer("color_combo_id").references(() => colorCombos.id),
  portionId: integer("portion_id").references(() => portions.id),
  sizeId: integer("size_id").references(() => sizes.id),
  isBitPcs: boolean("is_bit_pcs").default(false).notNull(),
  isRejected: boolean("is_rejected").default(false).notNull(),
  qtyDelta: integer("qty_delta").notNull(),
  refDocType: text("ref_doc_type").notNull(),
  refDocId: integer("ref_doc_id").notNull(),
  refDocNo: text("ref_doc_no").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  createdBy: integer("created_by"),
});

// ==========================================
// 6. Quality Inspections & Lab Testing (lab1..2, mistake)
// ==========================================
export const qualityInspections = pgTable("quality_inspections", {
  id: serial("id").primaryKey(),
  unitId: integer("unit_id")
    .notNull()
    .references(() => units.id),
  financialYearId: integer("financial_year_id")
    .notNull()
    .references(() => financialYears.id),
  inspectionNo: text("inspection_no").notNull().unique(),
  inspectionDate: date("inspection_date").notNull(),
  inspectionType: text("inspection_type").default("INLINE_QC").notNull(), // FABRIC_LAB | INLINE_QC | FINAL_AQL
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id),
  processId: integer("process_id").references(() => processes.id),
  productionLineId: integer("production_line_id").references(() => productionLines.id),
  partyId: integer("party_id").references(() => parties.id),
  checkedQty: integer("checked_qty").default(0).notNull(),
  passedQty: integer("passed_qty").default(0).notNull(),
  reworkQty: integer("rework_qty").default(0).notNull(),
  rejectedQty: integer("rejected_qty").default(0).notNull(),
  defectSummary: text("defect_summary"),
  result: text("result").default("PASS").notNull(), // PASS | HOLD | FAIL
  remarks: text("remarks"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  createdBy: integer("created_by"),
});

// ==========================================
// 7. Hourly Production Logs (PMS Integration Hook)
// ==========================================
export const hourlyProductionLogs = pgTable("hourly_production_logs", {
  id: serial("id").primaryKey(),
  unitId: integer("unit_id")
    .notNull()
    .references(() => units.id),
  logDate: date("log_date").notNull(),
  hourSlot: text("hour_slot").notNull(), // e.g. "09:00-10:00"
  productionLineId: integer("production_line_id")
    .notNull()
    .references(() => productionLines.id),
  shiftId: integer("shift_id").references(() => shifts.id),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id),
  processId: integer("process_id").references(() => processes.id),
  operatorCount: integer("operator_count").default(0).notNull(),
  targetPcs: integer("target_pcs").default(0).notNull(),
  actualPcs: integer("actual_pcs").default(0).notNull(),
  reworkPcs: integer("rework_pcs").default(0).notNull(),
  bundleCode: text("bundle_code"),
  externalPmsRef: text("external_pms_ref"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  createdBy: integer("created_by"),
});
