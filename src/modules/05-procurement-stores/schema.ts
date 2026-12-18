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
import { financialYears, units, users } from "../01-admin/schema";
import {
  accessories,
  accessoryGroups,
  colors,
  currencies,
  diameters,
  fabricDesigns,
  fabrics,
  locations,
  parties,
  processes,
  purposes,
  sizes,
  taxTypes,
  uoms,
  yarnCounts,
  yarnMills,
} from "../02-masters/schema";
import { orders } from "../03-merchandising/schema";
import { jobWorkDcs } from "../04-yarn-fabric/schema";

// ==========================================
// 1. Material Requisitions (accreq1..2, asspl1..2, ordfabreq)
// ==========================================
export const materialRequisitions = pgTable("material_requisitions", {
  id: serial("id").primaryKey(),
  unitId: integer("unit_id")
    .notNull()
    .references(() => units.id),
  financialYearId: integer("financial_year_id")
    .notNull()
    .references(() => financialYears.id),
  reqNo: text("req_no").notNull().unique(),
  reqDate: date("req_date").notNull(),
  reqDomain: text("req_domain").default("ACCESSORY").notNull(), // YARN_FABRIC | ACCESSORY | GENERAL
  orderId: integer("order_id").references(() => orders.id),
  partyId: integer("party_id").references(() => parties.id),
  isSpecialReq: boolean("is_special_req").default(false).notNull(),
  purposeId: integer("purpose_id").references(() => purposes.id),
  status: text("status").default("OPEN").notNull(), // OPEN | PO_CREATED | CLOSED
  remarks: text("remarks"),
  version: integer("version").default(1).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  createdBy: integer("created_by"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  updatedBy: integer("updated_by"),
});

export const materialRequisitionItems = pgTable("material_requisition_items", {
  id: serial("id").primaryKey(),
  requisitionId: integer("requisition_id")
    .notNull()
    .references(() => materialRequisitions.id, { onDelete: "cascade" }),
  orderId: integer("order_id").references(() => orders.id),
  accessoryGroupId: integer("accessory_group_id").references(() => accessoryGroups.id),
  accessoryId: integer("accessory_id").references(() => accessories.id),
  fabricId: integer("fabric_id").references(() => fabrics.id),
  yarnCountId: integer("yarn_count_id").references(() => yarnCounts.id),
  colorId: integer("color_id").references(() => colors.id),
  sizeId: integer("size_id").references(() => sizes.id),
  diaId: integer("dia_id").references(() => diameters.id),
  itemDescription: text("item_description"),
  uomId: integer("uom_id").references(() => uoms.id),
  reqQty: numeric("req_qty", { precision: 12, scale: 3 }).default("0").notNull(),
});

// ==========================================
// 2. Purchase Orders (yfpo1..2, accpord1..3)
// ==========================================
export const purchaseOrders = pgTable("purchase_orders", {
  id: serial("id").primaryKey(),
  unitId: integer("unit_id")
    .notNull()
    .references(() => units.id),
  financialYearId: integer("financial_year_id")
    .notNull()
    .references(() => financialYears.id),
  poNo: text("po_no").notNull().unique(),
  poDate: date("po_date").notNull(),
  poDomain: text("po_domain").default("YARN_FABRIC").notNull(), // YARN_FABRIC | ACCESSORY | GENERAL
  supplierId: integer("supplier_id")
    .notNull()
    .references(() => parties.id),
  orderId: integer("order_id").references(() => orders.id),
  requisitionId: integer("requisition_id").references(() => materialRequisitions.id),
  processId: integer("process_id").references(() => processes.id),
  deliveryDate: date("delivery_date"),
  deliveryAt: text("delivery_at"),
  paymentTerms: text("payment_terms"),
  currencyId: integer("currency_id").references(() => currencies.id),
  taxTypeId: integer("tax_type_id").references(() => taxTypes.id),
  includeTax: boolean("include_tax").default(false).notNull(),
  grossAmount: numeric("gross_amount", { precision: 14, scale: 2 }).default("0").notNull(),
  discountPct: numeric("discount_pct", { precision: 6, scale: 2 }).default("0").notNull(),
  discountAmount: numeric("discount_amount", { precision: 14, scale: 2 }).default("0").notNull(),
  freightAmount: numeric("freight_amount", { precision: 14, scale: 2 }).default("0").notNull(),
  packingAmount: numeric("packing_amount", { precision: 14, scale: 2 }).default("0").notNull(),
  taxPct: numeric("tax_pct", { precision: 6, scale: 2 }).default("0").notNull(),
  taxAmount: numeric("tax_amount", { precision: 14, scale: 2 }).default("0").notNull(),
  roundingAmount: numeric("rounding_amount", { precision: 10, scale: 2 }).default("0").notNull(),
  netAmount: numeric("net_amount", { precision: 14, scale: 2 }).default("0").notNull(),
  status: text("status").default("DRAFT").notNull(), // DRAFT | SUBMITTED | APPROVED | REJECTED | PARTIAL | CLOSED | CANCELLED
  approvedBy: integer("approved_by").references(() => users.id),
  approvedAt: timestamp("approved_at"),
  rejectionReason: text("rejection_reason"),
  remarks: text("remarks"),
  version: integer("version").default(1).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  createdBy: integer("created_by"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  updatedBy: integer("updated_by"),
});

export const purchaseOrderItems = pgTable("purchase_order_items", {
  id: serial("id").primaryKey(),
  poId: integer("po_id")
    .notNull()
    .references(() => purchaseOrders.id, { onDelete: "cascade" }),
  orderId: integer("order_id").references(() => orders.id),
  yarnCountId: integer("yarn_count_id").references(() => yarnCounts.id),
  yarnMillId: integer("yarn_mill_id").references(() => yarnMills.id),
  fabricId: integer("fabric_id").references(() => fabrics.id),
  designId: integer("design_id").references(() => fabricDesigns.id),
  accessoryGroupId: integer("accessory_group_id").references(() => accessoryGroups.id),
  accessoryId: integer("accessory_id").references(() => accessories.id),
  colorId: integer("color_id").references(() => colors.id),
  sizeId: integer("size_id").references(() => sizes.id),
  diaId: integer("dia_id").references(() => diameters.id),
  gsm: integer("gsm"),
  gg: text("gg"),
  ll: text("ll"),
  bagWeightKgs: numeric("bag_weight_kgs", { precision: 10, scale: 3 }),
  itemDescription: text("item_description"),
  uomId: integer("uom_id").references(() => uoms.id),
  poQty: numeric("po_qty", { precision: 12, scale: 3 }).default("0").notNull(),
  receivedQty: numeric("received_qty", { precision: 12, scale: 3 }).default("0").notNull(),
  cancelledQty: numeric("cancelled_qty", { precision: 12, scale: 3 }).default("0").notNull(),
  rate: numeric("rate", { precision: 12, scale: 4 }).default("0").notNull(),
  perUnit: integer("per_unit").default(1).notNull(),
  amount: numeric("amount", { precision: 14, scale: 2 }).default("0").notNull(),
  remarks: text("remarks"),
});

// ==========================================
// 3. Goods Receipt Notes (GRN: yfgrn1..3, accgrn1..2, genrec1..2)
// ==========================================
export const goodsReceipts = pgTable("goods_receipts", {
  id: serial("id").primaryKey(),
  unitId: integer("unit_id")
    .notNull()
    .references(() => units.id),
  financialYearId: integer("financial_year_id")
    .notNull()
    .references(() => financialYears.id),
  grnNo: text("grn_no").notNull().unique(),
  grnDate: date("grn_date").notNull(),
  grnType: text("grn_type").default("PURCHASE_GRN").notNull(), // PURCHASE_GRN | JOB_RECEIPT_GRN | GENERAL_RECEIPT
  stockDomain: text("stock_domain").default("YARN").notNull(), // YARN | GREY_FABRIC | DYED_FABRIC | ACCESSORY | GENERAL
  partyId: integer("party_id")
    .notNull()
    .references(() => parties.id),
  poId: integer("po_id").references(() => purchaseOrders.id),
  dcId: integer("dc_id").references(() => jobWorkDcs.id),
  processId: integer("process_id").references(() => processes.id),
  orderId: integer("order_id").references(() => orders.id),
  locationId: integer("location_id").references(() => locations.id),
  partyDcNo: text("party_dc_no"),
  vehicleNo: text("vehicle_no"),
  receivedBy: text("received_by"),
  remarks: text("remarks"),
  version: integer("version").default(1).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  createdBy: integer("created_by"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  updatedBy: integer("updated_by"),
});

export const goodsReceiptItems = pgTable("goods_receipt_items", {
  id: serial("id").primaryKey(),
  grnId: integer("grn_id")
    .notNull()
    .references(() => goodsReceipts.id, { onDelete: "cascade" }),
  poItemId: integer("po_item_id").references(() => purchaseOrderItems.id),
  orderId: integer("order_id").references(() => orders.id),
  yarnCountId: integer("yarn_count_id").references(() => yarnCounts.id),
  yarnMillId: integer("yarn_mill_id").references(() => yarnMills.id),
  fabricId: integer("fabric_id").references(() => fabrics.id),
  designId: integer("design_id").references(() => fabricDesigns.id),
  accessoryId: integer("accessory_id").references(() => accessories.id),
  colorId: integer("color_id").references(() => colors.id),
  sizeId: integer("size_id").references(() => sizes.id),
  diaId: integer("dia_id").references(() => diameters.id),
  lotNo: text("lot_no"),
  gsm: integer("gsm"),
  itemDescription: text("item_description"),
  uomId: integer("uom_id").references(() => uoms.id),
  bagsOrRolls: integer("bags_or_rolls").default(0).notNull(),
  docQty: numeric("doc_qty", { precision: 12, scale: 3 }).default("0").notNull(),
  physicalQty: numeric("physical_qty", { precision: 12, scale: 3 }).default("0").notNull(),
  rate: numeric("rate", { precision: 12, scale: 4 }).default("0").notNull(),
  amount: numeric("amount", { precision: 14, scale: 2 }).default("0").notNull(),
});

// ==========================================
// 4. Store Issues & Purchase Returns (accdel1..2, yfdel returns, unitfab, genrec out)
// ==========================================
export const storeIssues = pgTable("store_issues", {
  id: serial("id").primaryKey(),
  unitId: integer("unit_id")
    .notNull()
    .references(() => units.id),
  financialYearId: integer("financial_year_id")
    .notNull()
    .references(() => financialYears.id),
  issueNo: text("issue_no").notNull().unique(),
  issueDate: date("issue_date").notNull(),
  issueType: text("issue_type").default("STORE_ISSUE").notNull(), // STORE_ISSUE | PURCHASE_RETURN | JOB_RETURN | ADJUSTMENT
  stockDomain: text("stock_domain").default("ACCESSORY").notNull(), // YARN | GREY_FABRIC | DYED_FABRIC | ACCESSORY | GENERAL
  partyId: integer("party_id").references(() => parties.id),
  orderId: integer("order_id").references(() => orders.id),
  locationId: integer("location_id").references(() => locations.id),
  processId: integer("process_id").references(() => processes.id),
  vehicleNo: text("vehicle_no"),
  deliveredBy: text("delivered_by"),
  remarks: text("remarks"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  createdBy: integer("created_by"),
});

export const storeIssueItems = pgTable("store_issue_items", {
  id: serial("id").primaryKey(),
  issueId: integer("issue_id")
    .notNull()
    .references(() => storeIssues.id, { onDelete: "cascade" }),
  orderId: integer("order_id").references(() => orders.id),
  yarnCountId: integer("yarn_count_id").references(() => yarnCounts.id),
  yarnMillId: integer("yarn_mill_id").references(() => yarnMills.id),
  fabricId: integer("fabric_id").references(() => fabrics.id),
  accessoryId: integer("accessory_id").references(() => accessories.id),
  colorId: integer("color_id").references(() => colors.id),
  sizeId: integer("size_id").references(() => sizes.id),
  diaId: integer("dia_id").references(() => diameters.id),
  lotNo: text("lot_no"),
  itemDescription: text("item_description"),
  uomId: integer("uom_id").references(() => uoms.id),
  bagsOrRolls: integer("bags_or_rolls").default(0).notNull(),
  qty: numeric("qty", { precision: 12, scale: 3 }).default("0").notNull(),
  rate: numeric("rate", { precision: 12, scale: 4 }).default("0").notNull(),
});

// ==========================================
// 5. Append-Only Stock Ledger (Immutable Inventory Passbook)
// ==========================================
export const stockLedger = pgTable("stock_ledger", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  unitId: integer("unit_id")
    .notNull()
    .references(() => units.id),
  financialYearId: integer("financial_year_id")
    .notNull()
    .references(() => financialYears.id),
  txnDate: date("txn_date").notNull(),
  stockDomain: text("stock_domain").notNull(), // YARN | GREY_FABRIC | DYED_FABRIC | ACCESSORY | GENERAL
  txnType: text("txn_type").notNull(), // OPENING | PURCHASE_GRN | JOB_ISSUE_DC | JOB_RECEIPT_GRN | PURCHASE_RETURN | JOB_RETURN | STORE_ISSUE | ADJUSTMENT
  orderId: integer("order_id").references(() => orders.id),
  locationId: integer("location_id").references(() => locations.id),
  partyId: integer("party_id").references(() => parties.id),
  processId: integer("process_id").references(() => processes.id),
  yarnCountId: integer("yarn_count_id").references(() => yarnCounts.id),
  yarnMillId: integer("yarn_mill_id").references(() => yarnMills.id),
  fabricId: integer("fabric_id").references(() => fabrics.id),
  accessoryId: integer("accessory_id").references(() => accessories.id),
  colorId: integer("color_id").references(() => colors.id),
  sizeId: integer("size_id").references(() => sizes.id),
  diaId: integer("dia_id").references(() => diameters.id),
  lotNo: text("lot_no"),
  gsm: integer("gsm"),
  itemDescription: text("item_description"),
  uomId: integer("uom_id").references(() => uoms.id),
  qtyDelta: numeric("qty_delta", { precision: 14, scale: 3 }).notNull(),
  bagsRollsDelta: integer("bags_rolls_delta").default(0).notNull(),
  rate: numeric("rate", { precision: 12, scale: 4 }).default("0").notNull(),
  amount: numeric("amount", { precision: 14, scale: 2 }).default("0").notNull(),
  refDocType: text("ref_doc_type").notNull(), // GRN | DC | ISSUE | OPENING | ADJ
  refDocId: integer("ref_doc_id").notNull(),
  refDocNo: text("ref_doc_no").notNull(),
  remarks: text("remarks"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  createdBy: integer("created_by"),
});
