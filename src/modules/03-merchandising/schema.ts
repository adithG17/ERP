import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  numeric,
  date,
  timestamp,
  primaryKey,
} from "drizzle-orm/pg-core";
import { financialYears, units, users } from "../01-admin/schema";
import {
  accessories,
  accessoryGroups,
  colorCombos,
  colors,
  commercialHeads,
  countries,
  currencies,
  diameters,
  fabricDesigns,
  fabrics,
  garmentTypes,
  merchandisers,
  parties,
  portions,
  processes,
  sizes,
  styles,
  uoms,
  yarnCounts,
} from "../02-masters/schema";

// ==========================================
// 1. Sampling (frmsamord)
// ==========================================
export const sampleOrders = pgTable("sample_orders", {
  id: serial("id").primaryKey(),
  unitId: integer("unit_id")
    .notNull()
    .references(() => units.id),
  financialYearId: integer("financial_year_id")
    .notNull()
    .references(() => financialYears.id),
  sampleNo: text("sample_no").notNull().unique(),
  sampleDate: date("sample_date").notNull(),
  buyerId: integer("buyer_id")
    .notNull()
    .references(() => parties.id),
  merchandiserId: integer("merchandiser_id").references(() => merchandisers.id),
  styleId: integer("style_id").references(() => styles.id),
  styleNo: text("style_no"),
  targetDate: date("target_date"),
  status: text("status").default("OPEN").notNull(), // OPEN | IN_PROGRESS | APPROVED | CANCELLED
  remarks: text("remarks"),
  version: integer("version").default(1).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  createdBy: integer("created_by"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  updatedBy: integer("updated_by"),
});

export const sampleFabricRequirements = pgTable("sample_fabric_requirements", {
  id: serial("id").primaryKey(),
  sampleOrderId: integer("sample_order_id")
    .notNull()
    .references(() => sampleOrders.id, { onDelete: "cascade" }),
  seqNo: integer("seq_no").default(1).notNull(),
  fabricId: integer("fabric_id").references(() => fabrics.id),
  content: text("content"),
  knitDiaId: integer("knit_dia_id").references(() => diameters.id),
  finishDiaId: integer("finish_dia_id").references(() => diameters.id),
  colorId: integer("color_id").references(() => colors.id),
  reqKgs: numeric("req_kgs", { precision: 12, scale: 3 }).default("0").notNull(),
  reqDate: date("req_date"),
  knitGsm: integer("knit_gsm"),
  finishGsm: integer("finish_gsm"),
  gg: text("gg"),
  ll: text("ll"),
  isDyed: boolean("is_dyed").default(false).notNull(),
});

export const sampleYarnCounts = pgTable("sample_yarn_counts", {
  id: serial("id").primaryKey(),
  sampleOrderId: integer("sample_order_id")
    .notNull()
    .references(() => sampleOrders.id, { onDelete: "cascade" }),
  seqNo: integer("seq_no").default(1).notNull(),
  yarnCountId: integer("yarn_count_id")
    .notNull()
    .references(() => yarnCounts.id),
  colorId: integer("color_id").references(() => colors.id),
  blendPct: numeric("blend_pct", { precision: 6, scale: 2 }).default("100").notNull(),
});

export const sampleProcessSequences = pgTable("sample_process_sequences", {
  id: serial("id").primaryKey(),
  sampleOrderId: integer("sample_order_id")
    .notNull()
    .references(() => sampleOrders.id, { onDelete: "cascade" }),
  seqNo: integer("seq_no").notNull(),
  processId: integer("process_id")
    .notNull()
    .references(() => processes.id),
  lossPct: numeric("loss_pct", { precision: 6, scale: 2 }).default("0").notNull(),
});

// ==========================================
// 2. Buyer Orders & Quantity Matrix
// ==========================================
export const orders = pgTable("orders", {
  id: serial("id").primaryKey(),
  unitId: integer("unit_id")
    .notNull()
    .references(() => units.id),
  financialYearId: integer("financial_year_id")
    .notNull()
    .references(() => financialYears.id),
  orderNo: text("order_no").notNull().unique(),
  buyerRefNo: text("buyer_ref_no"),
  styleNo: text("style_no").notNull(),
  orderDate: date("order_date").notNull(),
  deliveryDate: date("delivery_date").notNull(),
  buyerId: integer("buyer_id")
    .notNull()
    .references(() => parties.id),
  merchandiserId: integer("merchandiser_id").references(() => merchandisers.id),
  styleId: integer("style_id").references(() => styles.id),
  orderType: text("order_type").default("CONFIRMED").notNull(), // CONFIRMED | PROJECTION | REPEAT
  classification: text("classification").default("EXPORT").notNull(), // EXPORT | DOMESTIC
  isGrouped: boolean("is_grouped").default(false).notNull(),
  isExporter: boolean("is_exporter").default(true).notNull(),
  deliveryTerms: text("delivery_terms"), // FOB, CIF, EXW
  totalOrderQty: integer("total_order_qty").default(0).notNull(),
  totalProdQty: integer("total_prod_qty").default(0).notNull(),
  prodExcessPct: numeric("prod_excess_pct", { precision: 6, scale: 2 }).default("0").notNull(),
  cuffCollarExcessPct: numeric("cuff_collar_excess_pct", { precision: 6, scale: 2 })
    .default("0")
    .notNull(),
  cmtLossPct: numeric("cmt_loss_pct", { precision: 6, scale: 2 }).default("0").notNull(),
  saleRate: numeric("sale_rate", { precision: 12, scale: 4 }).default("0").notNull(),
  currencyId: integer("currency_id").references(() => currencies.id),
  conversionRate: numeric("conversion_rate", { precision: 12, scale: 4 })
    .default("1")
    .notNull(),
  drawbackPct: numeric("drawback_pct", { precision: 6, scale: 2 }).default("0").notNull(),
  buyerCommissionPct: numeric("buyer_commission_pct", { precision: 6, scale: 2 })
    .default("0")
    .notNull(),
  bankInterestPct: numeric("bank_interest_pct", { precision: 6, scale: 2 })
    .default("0")
    .notNull(),
  overheadsPct: numeric("overheads_pct", { precision: 6, scale: 2 }).default("0").notNull(),
  status: text("status").default("DRAFT").notNull(), // DRAFT | CONFIRMED | IN_PRODUCTION | CLOSED | CANCELLED | ARCHIVED
  budgetStatus: text("budget_status").default("NOT_STARTED").notNull(), // NOT_STARTED | DRAFT | SUBMITTED | APPROVED
  remarks: text("remarks"),
  version: integer("version").default(1).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  createdBy: integer("created_by"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  updatedBy: integer("updated_by"),
});

export const orderAttachments = pgTable("order_attachments", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  fileName: text("file_name").notNull(),
  filePath: text("file_path").notNull(),
  mimeType: text("mime_type").notNull(),
  fileSizeBytes: integer("file_size_bytes").notNull(),
  isPrimaryImage: boolean("is_primary_image").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  createdBy: integer("created_by"),
});

export const orderGroups = pgTable("order_groups", {
  id: serial("id").primaryKey(),
  groupCode: text("group_code").notNull().unique(),
  name: text("name").notNull(),
  buyerId: integer("buyer_id").references(() => parties.id),
  remarks: text("remarks"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  createdBy: integer("created_by"),
});

export const orderGroupItems = pgTable(
  "order_group_items",
  {
    groupId: integer("group_id")
      .notNull()
      .references(() => orderGroups.id, { onDelete: "cascade" }),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.groupId, t.orderId] })]
);

export const orderGarments = pgTable("order_garments", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  sortOrder: integer("sort_order").default(1).notNull(),
  garmentTypeId: integer("garment_type_id")
    .notNull()
    .references(() => garmentTypes.id),
});

export const orderSizes = pgTable("order_sizes", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  sortOrder: integer("sort_order").default(1).notNull(),
  sizeId: integer("size_id")
    .notNull()
    .references(() => sizes.id),
});

export const orderCountries = pgTable("order_countries", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  countryId: integer("country_id")
    .notNull()
    .references(() => countries.id),
});

export const orderColorCombos = pgTable("order_color_combos", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  countryId: integer("country_id").references(() => countries.id),
  colorComboId: integer("color_combo_id")
    .notNull()
    .references(() => colorCombos.id),
  garmentTypeId: integer("garment_type_id").references(() => garmentTypes.id),
  colorId: integer("color_id").references(() => colors.id),
});

export const orderQtyMatrix = pgTable("order_qty_matrix", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  countryId: integer("country_id").references(() => countries.id),
  colorComboId: integer("color_combo_id")
    .notNull()
    .references(() => colorCombos.id),
  sizeId: integer("size_id")
    .notNull()
    .references(() => sizes.id),
  orderQty: integer("order_qty").default(0).notNull(),
  prodQty: integer("prod_qty").default(0).notNull(),
  packQty: integer("pack_qty").default(0).notNull(),
  saleRate: numeric("sale_rate", { precision: 12, scale: 4 }).default("0").notNull(),
  currencyId: integer("currency_id").references(() => currencies.id),
});

export const orderRemarks = pgTable("order_remarks", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  sortOrder: integer("sort_order").default(1).notNull(),
  remarkText: text("remark_text").notNull(),
});

// ==========================================
// 3. Fabric Consumption, Process Sequence & Accessory BOM
// ==========================================
export const orderFabricConsumption = pgTable("order_fabric_consumption", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  garmentTypeId: integer("garment_type_id").references(() => garmentTypes.id),
  portionId: integer("portion_id").references(() => portions.id),
  fabricId: integer("fabric_id")
    .notNull()
    .references(() => fabrics.id),
  sizeId: integer("size_id").references(() => sizes.id),
  knitDiaId: integer("knit_dia_id").references(() => diameters.id),
  finishDiaId: integer("finish_dia_id").references(() => diameters.id),
  actualDia: text("actual_dia"),
  greyGsm: integer("grey_gsm"),
  finishGsm: integer("finish_gsm"),
  pieceWeightGm: numeric("piece_weight_gm", { precision: 10, scale: 3 })
    .default("0")
    .notNull(),
  collarPieceWeightGm: numeric("collar_piece_weight_gm", {
    precision: 10,
    scale: 3,
  })
    .default("0")
    .notNull(),
  lengthVal: numeric("length_val", { precision: 8, scale: 2 }),
  widthVal: numeric("width_val", { precision: 8, scale: 2 }),
  sleeveVal: numeric("sleeve_val", { precision: 8, scale: 2 }),
  gg: text("gg"),
  ll: text("ll"),
});

export const orderFabricYarnMix = pgTable("order_fabric_yarn_mix", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  consumptionId: integer("consumption_id").references(
    () => orderFabricConsumption.id,
    { onDelete: "cascade" }
  ),
  yarnCountId: integer("yarn_count_id")
    .notNull()
    .references(() => yarnCounts.id),
  yarnColorId: integer("yarn_color_id").references(() => colors.id),
  blendPct: numeric("blend_pct", { precision: 6, scale: 2 }).default("100").notNull(),
  calculatedWeightKg: numeric("calculated_weight_kg", {
    precision: 12,
    scale: 3,
  })
    .default("0")
    .notNull(),
  isTwisted: boolean("is_twisted").default(false).notNull(),
  twistCountId: integer("twist_count_id").references(() => yarnCounts.id),
  twistColorId: integer("twist_color_id").references(() => colors.id),
});

export const orderYarnFabricPrograms = pgTable("order_yarn_fabric_programs", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  processId: integer("process_id")
    .notNull()
    .references(() => processes.id),
  portionId: integer("portion_id").references(() => portions.id),
  fabricId: integer("fabric_id").references(() => fabrics.id),
  yarnCountId: integer("yarn_count_id").references(() => yarnCounts.id),
  colorId: integer("color_id").references(() => colors.id),
  designId: integer("design_id").references(() => fabricDesigns.id),
  knitDiaId: integer("knit_dia_id").references(() => diameters.id),
  finishDiaId: integer("finish_dia_id").references(() => diameters.id),
  greyGsm: integer("grey_gsm"),
  finishGsm: integer("finish_gsm"),
  gg: text("gg"),
  ll: text("ll"),
  reqKgs: numeric("req_kgs", { precision: 12, scale: 3 }).default("0").notNull(),
  reqMtr: numeric("req_mtr", { precision: 12, scale: 3 }).default("0").notNull(),
  reqPcs: integer("req_pcs").default(0).notNull(),
  lossPct: numeric("loss_pct", { precision: 6, scale: 2 }).default("0").notNull(),
});

export const orderGarmentProcessSequence = pgTable(
  "order_garment_process_sequence",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    garmentTypeId: integer("garment_type_id").references(() => garmentTypes.id),
    seqNo: integer("seq_no").notNull(),
    processId: integer("process_id")
      .notNull()
      .references(() => processes.id),
    excessPct: numeric("excess_pct", { precision: 6, scale: 2 }).default("0").notNull(),
    isBitPcs: boolean("is_bit_pcs").default(false).notNull(),
    ratePerPcs: numeric("rate_per_pcs", { precision: 12, scale: 4 })
      .default("0")
      .notNull(),
    rateType: text("rate_type").default("PCS").notNull(),
    colorComboId: integer("color_combo_id").references(() => colorCombos.id),
  }
);

export const orderSetPackConfig = pgTable("order_set_pack_config", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  isSetPack: boolean("is_set_pack").default(false).notNull(),
  finalGarmentId: integer("final_garment_id").references(() => garmentTypes.id),
  setInputProcessId: integer("set_input_process_id").references(() => processes.id),
  shipFinalProcessId: integer("ship_final_process_id").references(() => processes.id),
});

export const orderAccessoryRequirements = pgTable(
  "order_accessory_requirements",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    garmentTypeId: integer("garment_type_id").references(() => garmentTypes.id),
    accessoryGroupId: integer("accessory_group_id").references(
      () => accessoryGroups.id
    ),
    accessoryId: integer("accessory_id")
      .notNull()
      .references(() => accessories.id),
    isSizeWise: boolean("is_size_wise").default(false).notNull(),
    isColorWise: boolean("is_color_wise").default(false).notNull(),
    consumption: numeric("consumption", { precision: 12, scale: 4 })
      .default("1")
      .notNull(),
    perPcs: integer("per_pcs").default(1).notNull(),
    excessPct: numeric("excess_pct", { precision: 6, scale: 2 }).default("0").notNull(),
    budgetRate: numeric("budget_rate", { precision: 12, scale: 4 })
      .default("0")
      .notNull(),
  }
);

export const orderAccessoryBreakdowns = pgTable("order_accessory_breakdowns", {
  id: serial("id").primaryKey(),
  reqId: integer("req_id")
    .notNull()
    .references(() => orderAccessoryRequirements.id, { onDelete: "cascade" }),
  countryId: integer("country_id").references(() => countries.id),
  colorComboId: integer("color_combo_id").references(() => colorCombos.id),
  orderSizeId: integer("order_size_id").references(() => sizes.id),
  reqColorId: integer("req_color_id").references(() => colors.id),
  reqSizeId: integer("req_size_id").references(() => sizes.id),
  reqQty: numeric("req_qty", { precision: 14, scale: 3 }).default("0").notNull(),
});

// ==========================================
// 4. Costing, Budgets & Time-and-Action (T&A)
// ==========================================
export const orderBudgets = pgTable("order_budgets", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" })
    .unique(),
  unitId: integer("unit_id")
    .notNull()
    .references(() => units.id),
  status: text("status").default("DRAFT").notNull(), // DRAFT | SUBMITTED | APPROVED | REJECTED
  approvedBy: integer("approved_by").references(() => users.id),
  approvedAt: timestamp("approved_at"),
  rejectionReason: text("rejection_reason"),
  totalSalesValue: numeric("total_sales_value", { precision: 14, scale: 2 })
    .default("0")
    .notNull(),
  totalBudgetCost: numeric("total_budget_cost", { precision: 14, scale: 2 })
    .default("0")
    .notNull(),
  estimatedProfit: numeric("estimated_profit", { precision: 14, scale: 2 })
    .default("0")
    .notNull(),
  version: integer("version").default(1).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  createdBy: integer("created_by"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  updatedBy: integer("updated_by"),
});

export const orderFabricBudgetLines = pgTable("order_fabric_budget_lines", {
  id: serial("id").primaryKey(),
  budgetId: integer("budget_id")
    .notNull()
    .references(() => orderBudgets.id, { onDelete: "cascade" }),
  seqNo: integer("seq_no").default(1).notNull(),
  processId: integer("process_id").references(() => processes.id),
  yarnCountId: integer("yarn_count_id").references(() => yarnCounts.id),
  colorId: integer("color_id").references(() => colors.id),
  fabricId: integer("fabric_id").references(() => fabrics.id),
  designId: integer("design_id").references(() => fabricDesigns.id),
  diaId: integer("dia_id").references(() => diameters.id),
  uomId: integer("uom_id").references(() => uoms.id),
  budgetQty: numeric("budget_qty", { precision: 12, scale: 3 }).default("0").notNull(),
  rate: numeric("rate", { precision: 12, scale: 4 }).default("0").notNull(),
  perUnit: integer("per_unit").default(1).notNull(),
  amount: numeric("amount", { precision: 14, scale: 2 }).default("0").notNull(),
});

export const orderCmtBudgetLines = pgTable("order_cmt_budget_lines", {
  id: serial("id").primaryKey(),
  budgetId: integer("budget_id")
    .notNull()
    .references(() => orderBudgets.id, { onDelete: "cascade" }),
  garmentTypeId: integer("garment_type_id").references(() => garmentTypes.id),
  processId: integer("process_id")
    .notNull()
    .references(() => processes.id),
  colorComboId: integer("color_combo_id").references(() => colorCombos.id),
  qty: integer("qty").default(0).notNull(),
  rate: numeric("rate", { precision: 12, scale: 4 }).default("0").notNull(),
  amount: numeric("amount", { precision: 14, scale: 2 }).default("0").notNull(),
});

export const orderCommercialBudgetLines = pgTable(
  "order_commercial_budget_lines",
  {
    id: serial("id").primaryKey(),
    budgetId: integer("budget_id")
      .notNull()
      .references(() => orderBudgets.id, { onDelete: "cascade" }),
    commercialHeadId: integer("commercial_head_id")
      .notNull()
      .references(() => commercialHeads.id),
    ratePerPcs: numeric("rate_per_pcs", { precision: 12, scale: 4 })
      .default("0")
      .notNull(),
    amount: numeric("amount", { precision: 14, scale: 2 }).default("0").notNull(),
  }
);

export const orderTaTasks = pgTable("order_ta_tasks", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  category: text("category").notNull(), // YARN_TO_FABRIC | ACCESSORIES | PRODUCTION
  seqNo: integer("seq_no").default(1).notNull(),
  processId: integer("process_id").references(() => processes.id),
  description: text("description").notNull(),
  fabricId: integer("fabric_id").references(() => fabrics.id),
  yarnCountId: integer("yarn_count_id").references(() => yarnCounts.id),
  colorId: integer("color_id").references(() => colors.id),
  accessoryId: integer("accessory_id").references(() => accessories.id),
  requiredQty: numeric("required_qty", { precision: 12, scale: 3 })
    .default("0")
    .notNull(),
  uomId: integer("uom_id").references(() => uoms.id),
  plannedStart: date("planned_start"),
  plannedEnd: date("planned_end"),
  actualStart: date("actual_start"),
  actualEnd: date("actual_end"),
  status: text("status").default("PENDING").notNull(), // PENDING | IN_PROGRESS | COMPLETED | DELAYED
  remarks: text("remarks"),
});
