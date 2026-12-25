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
import { financialYears, units } from "../01-admin/schema";

export const uoms = pgTable("uoms", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  decimalPlaces: integer("decimal_places").default(2).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const processGroups = pgTable("process_groups", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  category: text("category").notNull(), // YARN_FABRIC | GARMENT_CMT | ACCESSORY
  isActive: boolean("is_active").default(true).notNull(),
});

export const processes = pgTable("processes", {
  id: serial("id").primaryKey(),
  processGroupId: integer("process_group_id").references(() => processGroups.id),
  name: text("name").notNull().unique(),
  category: text("category").notNull(), // YARN_FABRIC | GARMENT_CMT | ACCESSORY
  inputUomId: integer("input_uom_id").references(() => uoms.id),
  outputUomId: integer("output_uom_id").references(() => uoms.id),
  billingUomId: integer("billing_uom_id").references(() => uoms.id),
  isColorWise: boolean("is_color_wise").default(false).notNull(),
  isBrandRequired: boolean("is_brand_required").default(false).notNull(),
  defaultLossPct: numeric("default_loss_pct", { precision: 6, scale: 2 }).default("0").notNull(),
  showInStatus: boolean("show_in_status").default(true).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
});

export const processSequenceTemplates = pgTable("process_sequence_templates", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  category: text("category").default("YARN_FABRIC").notNull(),
  isActive: boolean("is_active").default(true).notNull(),
});

export const processSequenceTemplateItems = pgTable("process_sequence_template_items", {
  id: serial("id").primaryKey(),
  templateId: integer("template_id")
    .notNull()
    .references(() => processSequenceTemplates.id, { onDelete: "cascade" }),
  seqNo: integer("seq_no").notNull(),
  processId: integer("process_id")
    .notNull()
    .references(() => processes.id),
  defaultLossPct: numeric("default_loss_pct", { precision: 6, scale: 2 }).default("0").notNull(),
});

export const parties = pgTable("parties", {
  id: serial("id").primaryKey(),
  code: text("code"),
  name: text("name").notNull().unique(),
  isBuyer: boolean("is_buyer").default(false).notNull(),
  isYarnFabSupplier: boolean("is_yarn_fab_supplier").default(false).notNull(),
  isAccSupplier: boolean("is_acc_supplier").default(false).notNull(),
  isJobWorker: boolean("is_job_worker").default(false).notNull(),
  isTransporter: boolean("is_transporter").default(false).notNull(),
  addressLine1: text("address_line1"),
  addressLine2: text("address_line2"),
  addressLine3: text("address_line3"),
  city: text("city"),
  state: text("state"),
  pincode: text("pincode"),
  phone: text("phone"),
  email: text("email"),
  contactPerson: text("contact_person"),
  gstin: text("gstin"),
  pan: text("pan"),
  firmType: text("firm_type"),
  tdsApplicable: boolean("tds_applicable").default(false).notNull(),
  tdsPct: numeric("tds_pct", { precision: 5, scale: 2 }).default("0").notNull(),
  paymentTerms: text("payment_terms"),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  createdBy: integer("created_by"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  updatedBy: integer("updated_by"),
});

export const partyProcesses = pgTable(
  "party_processes",
  {
    partyId: integer("party_id")
      .notNull()
      .references(() => parties.id, { onDelete: "cascade" }),
    processId: integer("process_id")
      .notNull()
      .references(() => processes.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.partyId, t.processId] })]
);

export const partyRoles = pgTable("party_roles", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull().unique(),
  description: text("description"),
  isSystem: boolean("is_system").default(false).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const partyRoleAssignments = pgTable(
  "party_role_assignments",
  {
    partyId: integer("party_id")
      .notNull()
      .references(() => parties.id, { onDelete: "cascade" }),
    roleId: integer("role_id")
      .notNull()
      .references(() => partyRoles.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.partyId, t.roleId] })]
);

export const merchandisers = pgTable("merchandisers", {
  id: serial("id").primaryKey(),
  code: text("code"),
  name: text("name").notNull().unique(),
  phone: text("phone"),
  email: text("email"),
  isActive: boolean("is_active").default(true).notNull(),
});

export const countries = pgTable("countries", {
  id: serial("id").primaryKey(),
  code: text("code"),
  name: text("name").notNull().unique(),
  countryGroup: text("country_group"),
  isActive: boolean("is_active").default(true).notNull(),
});

export const ports = pgTable("ports", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  countryId: integer("country_id").references(() => countries.id),
  isActive: boolean("is_active").default(true).notNull(),
});

export const colors = pgTable("colors", {
  id: serial("id").primaryKey(),
  code: text("code"),
  name: text("name").notNull().unique(),
  hexCode: text("hex_code"),
  isActive: boolean("is_active").default(true).notNull(),
});

export const colorCombos = pgTable("color_combos", {
  id: serial("id").primaryKey(),
  code: text("code"),
  name: text("name").notNull().unique(),
  isActive: boolean("is_active").default(true).notNull(),
});

export const sizes = pgTable("sizes", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  sortOrder: integer("sort_order").default(0).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
});

export const garmentTypes = pgTable("garment_types", {
  id: serial("id").primaryKey(),
  code: text("code"),
  name: text("name").notNull().unique(),
  isActive: boolean("is_active").default(true).notNull(),
});

export const styles = pgTable("styles", {
  id: serial("id").primaryKey(),
  code: text("code"),
  name: text("name").notNull().unique(),
  garmentTypeId: integer("garment_type_id").references(() => garmentTypes.id),
  description: text("description"),
  isActive: boolean("is_active").default(true).notNull(),
});

export const portions = pgTable("portions", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  isActive: boolean("is_active").default(true).notNull(),
});

export const fabrics = pgTable("fabrics", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  uomId: integer("uom_id").references(() => uoms.id),
  isActive: boolean("is_active").default(true).notNull(),
});

export const yarnCounts = pgTable("yarn_counts", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  isMultiCount: boolean("is_multi_count").default(false).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
});

export const yarnMills = pgTable("yarn_mills", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  isActive: boolean("is_active").default(true).notNull(),
});

export const fabricDesigns = pgTable("fabric_designs", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  isActive: boolean("is_active").default(true).notNull(),
});

export const diameters = pgTable("diameters", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  numericValue: numeric("numeric_value", { precision: 8, scale: 2 }),
  isActive: boolean("is_active").default(true).notNull(),
});

export const accessoryGroups = pgTable("accessory_groups", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  defaultUomId: integer("default_uom_id").references(() => uoms.id),
  isActive: boolean("is_active").default(true).notNull(),
});

export const accessories = pgTable("accessories", {
  id: serial("id").primaryKey(),
  groupId: integer("group_id")
    .notNull()
    .references(() => accessoryGroups.id),
  name: text("name").notNull(),
  uomId: integer("uom_id").references(() => uoms.id),
  decimalPlaces: integer("decimal_places").default(2).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
});

export const commercialHeads = pgTable("commercial_heads", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  headType: text("head_type").default("EXPENSE").notNull(), // INCOME | EXPENSE
  isActive: boolean("is_active").default(true).notNull(),
});

export const currencies = pgTable("currencies", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(), // INR, USD, EUR
  name: text("name").notNull(),
  symbol: text("symbol").notNull(),
  exchangeRate: numeric("exchange_rate", { precision: 12, scale: 4 }).default("1").notNull(),
  isBase: boolean("is_base").default(false).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
});

export const taxTypes = pgTable("tax_types", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  taxPct: numeric("tax_pct", { precision: 6, scale: 2 }).default("0").notNull(),
  cgstPct: numeric("cgst_pct", { precision: 6, scale: 2 }).default("0").notNull(),
  sgstPct: numeric("sgst_pct", { precision: 6, scale: 2 }).default("0").notNull(),
  igstPct: numeric("igst_pct", { precision: 6, scale: 2 }).default("0").notNull(),
  isActive: boolean("is_active").default(true).notNull(),
});

export const locations = pgTable("locations", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  locationType: text("location_type").default("STORE").notNull(),
  isActive: boolean("is_active").default(true).notNull(),
});

export const productionLines = pgTable("production_lines", {
  id: serial("id").primaryKey(),
  unitId: integer("unit_id").references(() => units.id),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  isActive: boolean("is_active").default(true).notNull(),
});

export const shifts = pgTable("shifts", {
  id: serial("id").primaryKey(),
  unitId: integer("unit_id").references(() => units.id),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  startTime: text("start_time"),
  endTime: text("end_time"),
  isActive: boolean("is_active").default(true).notNull(),
});

export const shipmentWeeks = pgTable("shipment_weeks", {
  id: serial("id").primaryKey(),
  financialYearId: integer("financial_year_id").references(() => financialYears.id),
  weekNo: integer("week_no").notNull(),
  startDate: date("start_date").notNull(),
  endDate: date("end_date").notNull(),
  monthLabel: text("month_label"),
});

export const debitReasons = pgTable("debit_reasons", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  isActive: boolean("is_active").default(true).notNull(),
});

export const purposes = pgTable("purposes", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  isActive: boolean("is_active").default(true).notNull(),
});
