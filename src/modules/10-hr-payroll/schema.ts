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
import { productionLines, shifts } from "../02-masters/schema";

// ==========================================
// 1. Employees & Factory Workers (empmas, sempmas)
// ==========================================
export const employees = pgTable("employees", {
  id: serial("id").primaryKey(),
  unitId: integer("unit_id")
    .notNull()
    .references(() => units.id),
  empCode: text("emp_code").notNull().unique(),
  tokenNo: text("token_no"),
  fullName: text("full_name").notNull(),
  empCategory: text("emp_category").default("WORKER").notNull(), // WORKER | STAFF
  department: text("department").default("PRODUCTION").notNull(), // CUTTING | STITCHING | CHECKING | PACKING | ADMIN | ACCOUNTS
  designation: text("designation").notNull(),
  shiftId: integer("shift_id").references(() => shifts.id),
  productionLineId: integer("production_line_id").references(() => productionLines.id),
  wageType: text("wage_type").default("SHIFT_DAILY").notNull(), // SHIFT_DAILY | PIECE_RATE | MONTHLY
  basicRate: numeric("basic_rate", { precision: 12, scale: 2 })
    .default("0")
    .notNull(),
  hraAmount: numeric("hra_amount", { precision: 12, scale: 2 })
    .default("0")
    .notNull(),
  pfNumber: text("pf_number"),
  esiNumber: text("esi_number"),
  bankAccountNo: text("bank_account_no"),
  joinDate: date("join_date"),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ==========================================
// 2. Daily Attendance & Piece-Work Logs (empatt, sempatt)
// ==========================================
export const attendanceLogs = pgTable("attendance_logs", {
  id: serial("id").primaryKey(),
  unitId: integer("unit_id")
    .notNull()
    .references(() => units.id),
  attDate: date("att_date").notNull(),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => employees.id),
  shiftId: integer("shift_id").references(() => shifts.id),
  status: text("status").default("PRESENT").notNull(), // PRESENT | HALF_DAY | ABSENT | LEAVE
  shiftsWorked: numeric("shifts_worked", { precision: 5, scale: 2 })
    .default("1")
    .notNull(),
  otHours: numeric("ot_hours", { precision: 6, scale: 2 })
    .default("0")
    .notNull(),
  piecesDone: integer("pieces_done").default(0).notNull(),
  remarks: text("remarks"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  createdBy: integer("created_by"),
});

// ==========================================
// 3. Weekly Wages, Staff Payroll & Bonus Runs
// ==========================================
export const payrollRuns = pgTable("payroll_runs", {
  id: serial("id").primaryKey(),
  unitId: integer("unit_id")
    .notNull()
    .references(() => units.id),
  financialYearId: integer("financial_year_id")
    .notNull()
    .references(() => financialYears.id),
  runNo: text("run_no").notNull().unique(),
  runType: text("run_type").default("WEEKLY_WAGES").notNull(), // WEEKLY_WAGES | MONTHLY_SALARY | BONUS
  department: text("department").default("ALL").notNull(),
  periodStart: date("period_start").notNull(),
  periodEnd: date("period_end").notNull(),
  monthLabel: text("month_label"),
  totalGross: numeric("total_gross", { precision: 14, scale: 2 })
    .default("0")
    .notNull(),
  totalDeductions: numeric("total_deductions", { precision: 14, scale: 2 })
    .default("0")
    .notNull(),
  totalNet: numeric("total_net", { precision: 14, scale: 2 })
    .default("0")
    .notNull(),
  status: text("status").default("DRAFT").notNull(), // DRAFT | APPROVED | PAID
  version: integer("version").default(1).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  createdBy: integer("created_by"),
});

export const payrollLines = pgTable("payroll_lines", {
  id: serial("id").primaryKey(),
  payrollRunId: integer("payroll_run_id")
    .notNull()
    .references(() => payrollRuns.id, { onDelete: "cascade" }),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => employees.id),
  daysOrShifts: numeric("days_or_shifts", { precision: 6, scale: 2 })
    .default("0")
    .notNull(),
  otHours: numeric("ot_hours", { precision: 6, scale: 2 })
    .default("0")
    .notNull(),
  pieceQty: integer("piece_qty").default(0).notNull(),
  basicEarned: numeric("basic_earned", { precision: 12, scale: 2 })
    .default("0")
    .notNull(),
  hraOrOtEarned: numeric("hra_or_ot_earned", { precision: 12, scale: 2 })
    .default("0")
    .notNull(),
  grossEarned: numeric("gross_earned", { precision: 12, scale: 2 })
    .default("0")
    .notNull(),
  pfDeduction: numeric("pf_deduction", { precision: 12, scale: 2 })
    .default("0")
    .notNull(),
  esiDeduction: numeric("esi_deduction", { precision: 12, scale: 2 })
    .default("0")
    .notNull(),
  advanceDeduction: numeric("advance_deduction", { precision: 12, scale: 2 })
    .default("0")
    .notNull(),
  netPayable: numeric("net_payable", { precision: 12, scale: 2 })
    .default("0")
    .notNull(),
});
