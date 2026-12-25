import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  numeric,
  date,
  timestamp,
} from "drizzle-orm/pg-core";
import { financialYears, units } from "../01-admin/schema";
import {
  accessories,
  colors,
  diameters,
  fabricDesigns,
  fabrics,
  locations,
  parties,
  processes,
  sizes,
  uoms,
  yarnCounts,
  yarnMills,
} from "../02-masters/schema";
import { orders } from "../03-merchandising/schema";

// ==========================================
// 1. Rate Quotations (ratequot1..3, qot1..2, aqot1..2)
// ==========================================
export const rateQuotations = pgTable("rate_quotations", {
  id: serial("id").primaryKey(),
  unitId: integer("unit_id")
    .notNull()
    .references(() => units.id),
  financialYearId: integer("financial_year_id")
    .notNull()
    .references(() => financialYears.id),
  quoteNo: text("quote_no").notNull().unique(),
  quoteDate: date("quote_date").notNull(),
  partyId: integer("party_id")
    .notNull()
    .references(() => parties.id),
  processId: integer("process_id").references(() => processes.id),
  orderId: integer("order_id").references(() => orders.id),
  partyQuoteRef: text("party_quote_ref"),
  quoteDomain: text("quote_domain").default("YARN_FABRIC").notNull(), // YARN_FABRIC | ACCESSORY
  status: text("status").default("ACTIVE").notNull(), // ACTIVE | APPROVED | EXPIRED
  remarks: text("remarks"),
  version: integer("version").default(1).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  createdBy: integer("created_by"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  updatedBy: integer("updated_by"),
});

export const rateQuotationItems = pgTable("rate_quotation_items", {
  id: serial("id").primaryKey(),
  quotationId: integer("quotation_id")
    .notNull()
    .references(() => rateQuotations.id, { onDelete: "cascade" }),
  fabricId: integer("fabric_id").references(() => fabrics.id),
  yarnCountId: integer("yarn_count_id").references(() => yarnCounts.id),
  yarnMillId: integer("yarn_mill_id").references(() => yarnMills.id),
  colorId: integer("color_id").references(() => colors.id),
  diaId: integer("dia_id").references(() => diameters.id),
  accessoryId: integer("accessory_id").references(() => accessories.id),
  sizeId: integer("size_id").references(() => sizes.id),
  gsm: integer("gsm"),
  gg: text("gg"),
  ll: text("ll"),
  rate: numeric("rate", { precision: 12, scale: 4 }).default("0").notNull(),
  provRate: numeric("prov_rate", { precision: 12, scale: 4 }).default("0").notNull(),
  perUnit: integer("per_unit").default(1).notNull(),
  uomId: integer("uom_id").references(() => uoms.id),
});

// ==========================================
// 2. Yarn & Fabric Processing Programs (yfprog, yfaprog, yfspl1..2)
// ==========================================
export const yarnFabricPrograms = pgTable("yarn_fabric_programs", {
  id: serial("id").primaryKey(),
  unitId: integer("unit_id")
    .notNull()
    .references(() => units.id),
  financialYearId: integer("financial_year_id")
    .notNull()
    .references(() => financialYears.id),
  programNo: text("program_no").notNull().unique(),
  programDate: date("program_date").notNull(),
  orderId: integer("order_id").references(() => orders.id),
  processId: integer("process_id")
    .notNull()
    .references(() => processes.id),
  partyId: integer("party_id").references(() => parties.id), // Intended Knitting/Dyeing job worker
  isSpecialReq: boolean("is_special_req").default(false).notNull(),
  reason: text("reason"),
  status: text("status").default("OPEN").notNull(), // OPEN | ISSUED | PARTIAL | CLOSED | CANCELLED
  remarks: text("remarks"),
  version: integer("version").default(1).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  createdBy: integer("created_by"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  updatedBy: integer("updated_by"),
});

export const yarnFabricProgramItems = pgTable("yarn_fabric_program_items", {
  id: serial("id").primaryKey(),
  programId: integer("program_id")
    .notNull()
    .references(() => yarnFabricPrograms.id, { onDelete: "cascade" }),
  orderId: integer("order_id").references(() => orders.id),
  fabricId: integer("fabric_id").references(() => fabrics.id),
  yarnCountId: integer("yarn_count_id").references(() => yarnCounts.id),
  colorId: integer("color_id").references(() => colors.id),
  designId: integer("design_id").references(() => fabricDesigns.id),
  diaId: integer("dia_id").references(() => diameters.id),
  gsm: integer("gsm"),
  gg: text("gg"),
  ll: text("ll"),
  progKgs: numeric("prog_kgs", { precision: 12, scale: 3 }).default("0").notNull(),
  progMtr: numeric("prog_mtr", { precision: 12, scale: 3 }).default("0").notNull(),
  progPcs: integer("prog_pcs").default(0).notNull(),
  rate: numeric("rate", { precision: 12, scale: 4 }).default("0").notNull(),
  provRate: numeric("prov_rate", { precision: 12, scale: 4 }).default("0").notNull(),
});

// ==========================================
// 3. Job-Work Delivery Challans (yfdel1..4, trslotdef)
// ==========================================
export const jobWorkDcs = pgTable("job_work_dcs", {
  id: serial("id").primaryKey(),
  unitId: integer("unit_id")
    .notNull()
    .references(() => units.id),
  financialYearId: integer("financial_year_id")
    .notNull()
    .references(() => financialYears.id),
  dcNo: text("dc_no").notNull().unique(),
  dcDate: date("dc_date").notNull(),
  direction: text("direction").default("OUTWARD").notNull(), // OUTWARD | INWARD | INTER_PROCESS
  fromProcessId: integer("from_process_id").references(() => processes.id),
  fromPartyId: integer("from_party_id").references(() => parties.id),
  processId: integer("process_id")
    .notNull()
    .references(() => processes.id),
  partyId: integer("party_id")
    .notNull()
    .references(() => parties.id),
  programId: integer("program_id").references(() => yarnFabricPrograms.id),
  toProgramId: integer("to_program_id").references(() => yarnFabricPrograms.id),
  orderId: integer("order_id").references(() => orders.id),
  locationId: integer("location_id").references(() => locations.id),
  toLocationId: integer("to_location_id").references(() => locations.id),
  stockDomain: text("stock_domain").default("YARN").notNull(), // YARN | GREY_FABRIC | DYED_FABRIC
  partyDcNo: text("party_dc_no"),
  vehicleNo: text("vehicle_no"),
  deliveredBy: text("delivered_by"),
  headLotNo: text("head_lot_no"),
  goodsValue: numeric("goods_value", { precision: 14, scale: 2 }).default("0").notNull(),
  status: text("status").default("ISSUED").notNull(), // ISSUED | PARTIAL_REC | CLOSED
  remarks: text("remarks"),
  version: integer("version").default(1).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  createdBy: integer("created_by"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  updatedBy: integer("updated_by"),
});

export const jobWorkDcItems = pgTable("job_work_dc_items", {
  id: serial("id").primaryKey(),
  dcId: integer("dc_id")
    .notNull()
    .references(() => jobWorkDcs.id, { onDelete: "cascade" }),
  orderId: integer("order_id").references(() => orders.id),
  yarnCountId: integer("yarn_count_id").references(() => yarnCounts.id),
  yarnMillId: integer("yarn_mill_id").references(() => yarnMills.id),
  fabricId: integer("fabric_id").references(() => fabrics.id),
  colorId: integer("color_id").references(() => colors.id),
  designId: integer("design_id").references(() => fabricDesigns.id),
  diaId: integer("dia_id").references(() => diameters.id),
  lotNo: text("lot_no"),
  gsm: integer("gsm"),
  gg: text("gg"),
  ll: text("ll"),
  bagsOrRolls: integer("bags_or_rolls").default(0).notNull(),
  cones: integer("cones").default(0).notNull(),
  netWeightKgs: numeric("net_weight_kgs", { precision: 12, scale: 3 })
    .default("0")
    .notNull(),
  grossWeightKgs: numeric("gross_weight_kgs", { precision: 12, scale: 3 })
    .default("0")
    .notNull(),
  delMtr: numeric("del_mtr", { precision: 12, scale: 3 }).default("0").notNull(),
  delPcs: integer("del_pcs").default(0).notNull(),
});

export const jobWorkDcPrograms = pgTable("job_work_dc_programs", {
  id: serial("id").primaryKey(),
  dcId: integer("dc_id")
    .notNull()
    .references(() => jobWorkDcs.id, { onDelete: "cascade" }),
  fabricId: integer("fabric_id").references(() => fabrics.id),
  colorId: integer("color_id").references(() => colors.id),
  diaId: integer("dia_id").references(() => diameters.id),
  finishDiaId: integer("finish_dia_id").references(() => diameters.id),
  greyGsm: integer("grey_gsm"),
  finishGsm: integer("finish_gsm"),
  gg: text("gg"),
  ll: text("ll"),
  progKgs: numeric("prog_kgs", { precision: 12, scale: 3 }).default("0").notNull(),
  progPcs: integer("prog_pcs").default(0).notNull(),
});

// ==========================================
// 4. Job-Work Closures (jbcls1..2)
// ==========================================
export const jobWorkClosures = pgTable("job_work_closures", {
  id: serial("id").primaryKey(),
  unitId: integer("unit_id")
    .notNull()
    .references(() => units.id),
  financialYearId: integer("financial_year_id")
    .notNull()
    .references(() => financialYears.id),
  closureNo: text("closure_no").notNull().unique(),
  closureDate: date("closure_date").notNull(),
  partyId: integer("party_id")
    .notNull()
    .references(() => parties.id),
  processId: integer("process_id")
    .notNull()
    .references(() => processes.id),
  programId: integer("program_id").references(() => yarnFabricPrograms.id),
  dcId: integer("dc_id").references(() => jobWorkDcs.id),
  orderId: integer("order_id").references(() => orders.id),
  sentKgs: numeric("sent_kgs", { precision: 12, scale: 3 }).default("0").notNull(),
  receivedKgs: numeric("received_kgs", { precision: 12, scale: 3 }).default("0").notNull(),
  returnedKgs: numeric("returned_kgs", { precision: 12, scale: 3 }).default("0").notNull(),
  processLossKgs: numeric("process_loss_kgs", { precision: 12, scale: 3 })
    .default("0")
    .notNull(),
  lossPct: numeric("loss_pct", { precision: 6, scale: 2 }).default("0").notNull(),
  remarks: text("remarks"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  createdBy: integer("created_by"),
});
