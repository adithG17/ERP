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
  colorCombos,
  countries,
  parties,
  ports,
  shipmentWeeks,
  sizes,
} from "../02-masters/schema";
import { orders } from "../03-merchandising/schema";

// ==========================================
// 1. Shipment Schedules (shipschd1..3)
// ==========================================
export const shipmentSchedules = pgTable("shipment_schedules", {
  id: serial("id").primaryKey(),
  unitId: integer("unit_id")
    .notNull()
    .references(() => units.id),
  financialYearId: integer("financial_year_id")
    .notNull()
    .references(() => financialYears.id),
  scheduleNo: text("schedule_no").notNull().unique(),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id),
  shipmentWeekId: integer("shipment_week_id").references(() => shipmentWeeks.id),
  plannedShipDate: date("planned_ship_date").notNull(),
  countryId: integer("country_id").references(() => countries.id),
  portId: integer("port_id").references(() => ports.id),
  mode: text("mode").default("SEA").notNull(), // SEA | AIR | ROAD
  plannedQty: integer("planned_qty").default(0).notNull(),
  status: text("status").default("PLANNED").notNull(), // PLANNED | READY | SHIPPED | DELAYED
  remarks: text("remarks"),
  version: integer("version").default(1).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  createdBy: integer("created_by"),
});

// ==========================================
// 2. Shipment Dispatches (shipdel1..3)
// ==========================================
export const shipments = pgTable("shipments", {
  id: serial("id").primaryKey(),
  unitId: integer("unit_id")
    .notNull()
    .references(() => units.id),
  financialYearId: integer("financial_year_id")
    .notNull()
    .references(() => financialYears.id),
  dispatchNo: text("dispatch_no").notNull().unique(),
  dispatchDate: date("dispatch_date").notNull(),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id),
  buyerId: integer("buyer_id")
    .notNull()
    .references(() => parties.id),
  transporterId: integer("transporter_id").references(() => parties.id),
  countryId: integer("country_id").references(() => countries.id),
  portId: integer("port_id").references(() => ports.id),
  vehicleNo: text("vehicle_no"),
  lrNo: text("lr_no"),
  containerNo: text("container_no"),
  totalCartons: integer("total_cartons").default(0).notNull(),
  totalPcs: integer("total_pcs").default(0).notNull(),
  grossWeightKgs: numeric("gross_weight_kgs", { precision: 12, scale: 3 })
    .default("0")
    .notNull(),
  netWeightKgs: numeric("net_weight_kgs", { precision: 12, scale: 3 })
    .default("0")
    .notNull(),
  status: text("status").default("DISPATCHED").notNull(), // DISPATCHED | DELIVERED | CANCELLED
  remarks: text("remarks"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  createdBy: integer("created_by"),
});

export const shipmentItems = pgTable("shipment_items", {
  id: serial("id").primaryKey(),
  shipmentId: integer("shipment_id")
    .notNull()
    .references(() => shipments.id, { onDelete: "cascade" }),
  colorComboId: integer("color_combo_id").references(() => colorCombos.id),
  sizeId: integer("size_id").references(() => sizes.id),
  cartons: integer("cartons").default(0).notNull(),
  pcs: integer("pcs").default(0).notNull(),
});

// ==========================================
// 3. Shipment Returns (shipret, shipret3)
// ==========================================
export const shipmentReturns = pgTable("shipment_returns", {
  id: serial("id").primaryKey(),
  unitId: integer("unit_id")
    .notNull()
    .references(() => units.id),
  financialYearId: integer("financial_year_id")
    .notNull()
    .references(() => financialYears.id),
  returnNo: text("return_no").notNull().unique(),
  returnDate: date("return_date").notNull(),
  shipmentId: integer("shipment_id").references(() => shipments.id),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id),
  transporterId: integer("transporter_id").references(() => parties.id),
  partyDcNo: text("party_dc_no"),
  reason: text("reason"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  createdBy: integer("created_by"),
});

export const shipmentReturnItems = pgTable("shipment_return_items", {
  id: serial("id").primaryKey(),
  returnId: integer("return_id")
    .notNull()
    .references(() => shipmentReturns.id, { onDelete: "cascade" }),
  colorComboId: integer("color_combo_id").references(() => colorCombos.id),
  sizeId: integer("size_id").references(() => sizes.id),
  pcs: integer("pcs").default(0).notNull(),
});
