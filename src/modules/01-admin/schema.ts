import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  date,
  jsonb,
  bigint,
  primaryKey,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const companyProfile = pgTable("company_profile", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  shortName: text("short_name"),
  addressLine1: text("address_line1"),
  addressLine2: text("address_line2"),
  addressLine3: text("address_line3"),
  city: text("city"),
  state: text("state"),
  pincode: text("pincode"),
  phone: text("phone"),
  email: text("email"),
  gstin: text("gstin"),
  pan: text("pan"),
  cstNo: text("cst_no"),
  logoPath: text("logo_path"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  updatedBy: integer("updated_by"),
});

export const units = pgTable("units", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id")
    .notNull()
    .references(() => companyProfile.id, { onDelete: "cascade" }),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  address: text("address"),
  isDefault: boolean("is_default").default(false).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const financialYears = pgTable("financial_years", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(), // e.g., "2026-27"
  shortCode: text("short_code").notNull(), // e.g., "26-27"
  label: text("label").notNull(), // e.g., "FY 2026-2027"
  startDate: date("start_date").notNull(),
  endDate: date("end_date").notNull(),
  isActive: boolean("is_active").default(false).notNull(),
  isLocked: boolean("is_locked").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  createdBy: integer("created_by"),
});

export const documentSequences = pgTable(
  "document_sequences",
  {
    id: serial("id").primaryKey(),
    unitId: integer("unit_id")
      .notNull()
      .references(() => units.id, { onDelete: "cascade" }),
    financialYearId: integer("financial_year_id")
      .notNull()
      .references(() => financialYears.id, { onDelete: "cascade" }),
    docType: text("doc_type").notNull(), // ORDER, SAMPLE, PO, GRN, DC, BILL
    prefix: text("prefix").notNull(), // e.g., "ORD/26-27/"
    nextNumber: integer("next_number").default(1).notNull(),
    padding: integer("padding").default(4).notNull(),
  },
  (t) => [
    uniqueIndex("doc_seq_unit_fy_type_idx").on(
      t.unitId,
      t.financialYearId,
      t.docType
    ),
  ]
);

export const appSettings = pgTable("app_settings", {
  id: serial("id").primaryKey(),
  unitId: integer("unit_id")
    .notNull()
    .references(() => units.id, { onDelete: "cascade" })
    .unique(),
  requireBudgetApproval: boolean("require_budget_approval").default(true).notNull(),
  lockOrdersOnBudget: boolean("lock_orders_on_budget").default(false).notNull(),
  allowRateEdit: boolean("allow_rate_edit").default(true).notNull(),
  backdateLockDate: date("backdate_lock_date"),
  settingsJson: jsonb("settings_json").$type<Record<string, unknown>>().default({}).notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  updatedBy: integer("updated_by"),
});

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  fullName: text("full_name").notNull(),
  email: text("email"),
  phone: text("phone"),
  passwordHash: text("password_hash").notNull(),
  isSuperAdmin: boolean("is_super_admin").default(false).notNull(),
  defaultUnitId: integer("default_unit_id").references(() => units.id),
  isActive: boolean("is_active").default(true).notNull(),
  lastLoginAt: timestamp("last_login_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  createdBy: integer("created_by"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  updatedBy: integer("updated_by"),
});

export const roles = pgTable("roles", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  isSystem: boolean("is_system").default(false).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const userRoles = pgTable(
  "user_roles",
  {
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    roleId: integer("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.userId, t.roleId] })]
);

export const rolePermissions = pgTable(
  "role_permissions",
  {
    id: serial("id").primaryKey(),
    roleId: integer("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    moduleCode: text("module_code").notNull(), // e.g., "01-admin", "02-masters", "03-merchandising"
    resourceCode: text("resource_code").notNull(), // e.g., "orders", "budgets", "parties", "users"
    canView: boolean("can_view").default(false).notNull(),
    canCreate: boolean("can_create").default(false).notNull(),
    canEdit: boolean("can_edit").default(false).notNull(),
    canDelete: boolean("can_delete").default(false).notNull(),
    canApprove: boolean("can_approve").default(false).notNull(),
    canPrintExport: boolean("can_print_export").default(false).notNull(),
  },
  (t) => [
    uniqueIndex("role_perm_unique_idx").on(
      t.roleId,
      t.moduleCode,
      t.resourceCode
    ),
  ]
);

export const auditLogs = pgTable("audit_logs", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
  username: text("username").notNull(),
  action: text("action").notNull(), // CREATE, UPDATE, DELETE, APPROVE, REJECT, CLOSE, REOPEN, PRINT, EXPORT, BACKUP, LOGIN, LOGOUT, LOGIN_FAILED, YEAR_ROLLOVER
  moduleCode: text("module_code").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id"),
  documentNo: text("document_no"),
  summary: text("summary"),
  beforeJson: jsonb("before_json"),
  afterJson: jsonb("after_json"),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const backupHistory = pgTable("backup_history", {
  id: serial("id").primaryKey(),
  backupType: text("backup_type").notNull(), // AUTO | MANUAL
  fileName: text("file_name").notNull(),
  fileSizeBytes: bigint("file_size_bytes", { mode: "number" }),
  status: text("status").notNull(), // SUCCESS | FAILED
  notes: text("notes"),
  triggeredBy: integer("triggered_by").references(() => users.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
