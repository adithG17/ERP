import "dotenv/config";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "./index";
import {
  appSettings,
  companyProfile,
  documentSequences,
  financialYears,
  rolePermissions,
  roles,
  units,
  userRoles,
  users,
} from "@/modules/01-admin/schema";
import {
  accessoryGroups,
  colorCombos,
  colors,
  commercialHeads,
  countries,
  currencies,
  debitReasons,
  diameters,
  fabrics,
  garmentTypes,
  locations,
  partyRoles,
  portions,
  processGroups,
  processes,
  productionLines,
  purposes,
  shifts,
  sizes,
  taxTypes,
  uoms,
  yarnCounts,
} from "@/modules/02-masters/schema";
import { bankAccounts } from "@/modules/09-accounting/schema";

async function main() {
  console.log("Seeding Garment ERP Phase 1 baseline data...");

  // 1. Company Profile
  let [company] = await db.select().from(companyProfile).limit(1);
  if (!company) {
    [company] = await db
      .insert(companyProfile)
      .values({
        name: "Garment ERP Manufacturing Co.",
        shortName: "Garment ERP",
        addressLine1: "Industrial Estate, Apparel Park",
        city: "Tirupur",
        state: "Tamil Nadu",
        pincode: "641604",
        phone: "+91-421-0000000",
        email: "admin@garmenterp.local",
        gstin: "33AAAAA0000A1Z5",
      })
      .returning();
  }

  // 2. Default Unit (Single-Unit active, multi-unit hook ready)
  let [unit] = await db
    .select()
    .from(units)
    .where(eq(units.code, "UNIT-1"))
    .limit(1);
  if (!unit) {
    [unit] = await db
      .insert(units)
      .values({
        companyId: company.id,
        code: "UNIT-1",
        name: "Main Unit",
        address: company.addressLine1,
        isDefault: true,
        isActive: true,
      })
      .returning();
  }

  // 3. Financial Year 2026-27
  let [fy] = await db
    .select()
    .from(financialYears)
    .where(eq(financialYears.code, "2026-27"))
    .limit(1);
  if (!fy) {
    [fy] = await db
      .insert(financialYears)
      .values({
        code: "2026-27",
        shortCode: "26-27",
        label: "FY 2026-2027",
        startDate: "2026-04-01",
        endDate: "2027-03-31",
        isActive: true,
        isLocked: false,
      })
      .returning();
  }

  // 4. Document Sequences for FY 2026-27
  const docTypes = [
    { docType: "SAMPLE", prefix: `SMP/${fy.shortCode}/`, padding: 4 },
    { docType: "ORDER", prefix: `ORD/${fy.shortCode}/`, padding: 4 },
    { docType: "QUOTATION", prefix: `QTN/${fy.shortCode}/`, padding: 4 },
    { docType: "PROGRAM", prefix: `PRG/${fy.shortCode}/`, padding: 4 },
    { docType: "CLOSURE", prefix: `JBC/${fy.shortCode}/`, padding: 4 },
    { docType: "REQ", prefix: `REQ/${fy.shortCode}/`, padding: 4 },
    { docType: "PO", prefix: `PO/${fy.shortCode}/`, padding: 4 },
    { docType: "GRN", prefix: `GRN/${fy.shortCode}/`, padding: 4 },
    { docType: "DC", prefix: `DC/${fy.shortCode}/`, padding: 4 },
    { docType: "ISSUE", prefix: `ISS/${fy.shortCode}/`, padding: 4 },
    { docType: "CUT_PLAN", prefix: `CPL/${fy.shortCode}/`, padding: 4 },
    { docType: "CUT_ENTRY", prefix: `CUT/${fy.shortCode}/`, padding: 4 },
    { docType: "JOB_ORDER", prefix: `JOB/${fy.shortCode}/`, padding: 4 },
    { docType: "PCS_DOC", prefix: `PCS/${fy.shortCode}/`, padding: 4 },
    { docType: "QC", prefix: `QC/${fy.shortCode}/`, padding: 4 },
    { docType: "SHIP_SCHED", prefix: `SCH/${fy.shortCode}/`, padding: 4 },
    { docType: "SHIPMENT", prefix: `SHP/${fy.shortCode}/`, padding: 4 },
    { docType: "SHIP_RETURN", prefix: `SRET/${fy.shortCode}/`, padding: 4 },
    { docType: "BILL", prefix: `INV/${fy.shortCode}/`, padding: 4 },
    { docType: "DEBIT_NOTE", prefix: `DN/${fy.shortCode}/`, padding: 4 },
    { docType: "VOUCHER", prefix: `VCH/${fy.shortCode}/`, padding: 4 },
    { docType: "PAYROLL", prefix: `PAY/${fy.shortCode}/`, padding: 4 },
  ];
  for (const seq of docTypes) {
    await db
      .insert(documentSequences)
      .values({
        unitId: unit.id,
        financialYearId: fy.id,
        docType: seq.docType,
        prefix: seq.prefix,
        nextNumber: 1,
        padding: seq.padding,
      })
      .onConflictDoNothing();
  }

  // 5. App Settings
  await db
    .insert(appSettings)
    .values({
      unitId: unit.id,
      requireBudgetApproval: true,
      lockOrdersOnBudget: false,
      allowRateEdit: true,
    })
    .onConflictDoNothing();

  // 6. Roles & Granular Permissions
  const roleSeeds = [
    { code: "ADMIN", name: "Administrator", description: "Full system access", isSystem: true },
    { code: "MERCHANDISER", name: "Merchandiser", description: "Samples, Orders, BOMs & T&A", isSystem: true },
    { code: "MANAGEMENT", name: "Management / Approver", description: "Budget & PO approvals, executive status", isSystem: true },
    { code: "STOREKEEPER", name: "Storekeeper", description: "Masters view, stores & inventory", isSystem: true },
    { code: "VIEWER", name: "Read-Only Viewer", description: "View & print reports only", isSystem: true },
  ];

  const roleMap = new Map<string, number>();
  for (const r of roleSeeds) {
    await db.insert(roles).values(r).onConflictDoNothing();
    const [row] = await db.select().from(roles).where(eq(roles.code, r.code)).limit(1);
    if (row) roleMap.set(r.code, row.id);
  }

  const merchId = roleMap.get("MERCHANDISER");
  if (merchId) {
    const merchPerms = [
      { moduleCode: "02-masters", resourceCode: "*", canView: true, canCreate: true, canEdit: true, canDelete: false, canApprove: false, canPrintExport: true },
      { moduleCode: "03-merchandising", resourceCode: "samples", canView: true, canCreate: true, canEdit: true, canDelete: true, canApprove: false, canPrintExport: true },
      { moduleCode: "03-merchandising", resourceCode: "orders", canView: true, canCreate: true, canEdit: true, canDelete: false, canApprove: false, canPrintExport: true },
      { moduleCode: "03-merchandising", resourceCode: "budgets", canView: true, canCreate: true, canEdit: true, canDelete: false, canApprove: false, canPrintExport: true },
      { moduleCode: "03-merchandising", resourceCode: "ta", canView: true, canCreate: true, canEdit: true, canDelete: false, canApprove: false, canPrintExport: true },
    ];
    for (const p of merchPerms) {
      await db.insert(rolePermissions).values({ roleId: merchId, ...p }).onConflictDoNothing();
    }
  }

  const mgmtId = roleMap.get("MANAGEMENT");
  if (mgmtId) {
    const mgmtPerms = [
      { moduleCode: "01-admin", resourceCode: "audit", canView: true, canCreate: false, canEdit: false, canDelete: false, canApprove: false, canPrintExport: true },
      { moduleCode: "02-masters", resourceCode: "*", canView: true, canCreate: false, canEdit: false, canDelete: false, canApprove: false, canPrintExport: true },
      { moduleCode: "03-merchandising", resourceCode: "*", canView: true, canCreate: false, canEdit: false, canDelete: false, canApprove: true, canPrintExport: true },
      { moduleCode: "04-yarn-fabric", resourceCode: "*", canView: true, canCreate: false, canEdit: false, canDelete: false, canApprove: true, canPrintExport: true },
      { moduleCode: "05-procurement-stores", resourceCode: "*", canView: true, canCreate: false, canEdit: false, canDelete: false, canApprove: true, canPrintExport: true },
    ];
    for (const p of mgmtPerms) {
      await db.insert(rolePermissions).values({ roleId: mgmtId, ...p }).onConflictDoNothing();
    }
  }

  const storeId = roleMap.get("STOREKEEPER");
  if (storeId) {
    const storePerms = [
      { moduleCode: "02-masters", resourceCode: "*", canView: true, canCreate: false, canEdit: false, canDelete: false, canApprove: false, canPrintExport: true },
      { moduleCode: "04-yarn-fabric", resourceCode: "*", canView: true, canCreate: true, canEdit: true, canDelete: false, canApprove: false, canPrintExport: true },
      { moduleCode: "05-procurement-stores", resourceCode: "*", canView: true, canCreate: true, canEdit: true, canDelete: false, canApprove: false, canPrintExport: true },
    ];
    for (const p of storePerms) {
      await db.insert(rolePermissions).values({ roleId: storeId, ...p }).onConflictDoNothing();
    }
  }

  // 7. Default Admin User (admin / admin123)
  let [adminUser] = await db
    .select()
    .from(users)
    .where(eq(users.username, "admin"))
    .limit(1);
  if (!adminUser) {
    const passwordHash = await bcrypt.hash("admin123", 10);
    [adminUser] = await db
      .insert(users)
      .values({
        username: "admin",
        fullName: "System Administrator",
        email: "admin@garmenterp.local",
        passwordHash,
        isSuperAdmin: true,
        defaultUnitId: unit.id,
        isActive: true,
      })
      .returning();
    const adminRoleId = roleMap.get("ADMIN");
    if (adminRoleId) {
      await db
        .insert(userRoles)
        .values({ userId: adminUser.id, roleId: adminRoleId })
        .onConflictDoNothing();
    }
  }

  // 8. Standard UOMs
  const uomSeeds = [
    { code: "PCS", name: "Pieces", decimalPlaces: 0 },
    { code: "KGS", name: "Kilograms", decimalPlaces: 3 },
    { code: "MTR", name: "Meters", decimalPlaces: 2 },
    { code: "NOS", name: "Numbers", decimalPlaces: 0 },
    { code: "GROSS", name: "Gross (144)", decimalPlaces: 2 },
    { code: "DOZ", name: "Dozens", decimalPlaces: 2 },
    { code: "SET", name: "Sets", decimalPlaces: 0 },
    { code: "CONES", name: "Cones", decimalPlaces: 0 },
    { code: "ROLLS", name: "Rolls", decimalPlaces: 0 },
  ];
  for (const u of uomSeeds) {
    await db.insert(uoms).values(u).onConflictDoNothing();
  }

  const allUoms = await db.select().from(uoms);
  const kgsUom = allUoms.find((u) => u.code === "KGS")?.id;
  const pcsUom = allUoms.find((u) => u.code === "PCS")?.id;

  // 9. Currencies & Tax Types
  for (const cur of [
    { code: "INR", name: "Indian Rupee", symbol: "₹", exchangeRate: "1.0000", isBase: true },
    { code: "USD", name: "US Dollar", symbol: "$", exchangeRate: "85.5000", isBase: false },
    { code: "EUR", name: "Euro", symbol: "€", exchangeRate: "92.0000", isBase: false },
    { code: "GBP", name: "British Pound", symbol: "£", exchangeRate: "108.0000", isBase: false },
  ]) {
    await db.insert(currencies).values(cur).onConflictDoNothing();
  }

  for (const tax of [
    { name: "GST 5%", taxPct: "5", cgstPct: "2.5", sgstPct: "2.5", igstPct: "5" },
    { name: "GST 12%", taxPct: "12", cgstPct: "6", sgstPct: "6", igstPct: "12" },
    { name: "GST 18%", taxPct: "18", cgstPct: "9", sgstPct: "9", igstPct: "18" },
    { name: "Zero Rated / Export", taxPct: "0", cgstPct: "0", sgstPct: "0", igstPct: "0" },
  ]) {
    await db.insert(taxTypes).values(tax).onConflictDoNothing();
  }

  // 10. Core Textile & Garment Masters
  for (const name of ["XS", "S", "M", "L", "XL", "XXL", "0-3M", "3-6M", "6-9M", "9-12M"]) {
    await db.insert(sizes).values({ name }).onConflictDoNothing();
  }
  for (const name of ["Body & Sleeve", "Neck Rib", "Collar", "Cuff", "Panel 1", "Pocket"]) {
    await db.insert(portions).values({ name }).onConflictDoNothing();
  }
  for (const name of ["Single Jersey", "Interlock", "French Terry", "1x1 Lycra Rib", "Pique", "Fleece"]) {
    await db.insert(fabrics).values({ name, uomId: kgsUom }).onConflictDoNothing();
  }
  for (const name of ["24s Semi Combed", "30s Combed", "34s Combed", "40s Combed", "20s Carded"]) {
    await db.insert(yarnCounts).values({ name }).onConflictDoNothing();
  }
  for (const name of ['24"', '26"', '28"', '30"', '32"', '34"', '66"', '68"', '72"']) {
    await db.insert(diameters).values({ name }).onConflictDoNothing();
  }
  for (const name of ["T-Shirt", "Polo Shirt", "Romper", "Track Pant", "Hoodie", "Shorts"]) {
    await db.insert(garmentTypes).values({ name }).onConflictDoNothing();
  }
  for (const c of [
    { name: "White", hexCode: "#FFFFFF" },
    { name: "Black", hexCode: "#111827" },
    { name: "Navy Blue", hexCode: "#1E3A8A" },
    { name: "Melange Grey", hexCode: "#9CA3AF" },
    { name: "Tomato Red", hexCode: "#DC2626" },
  ]) {
    await db.insert(colors).values(c).onConflictDoNothing();
  }
  for (const name of ["White / Navy", "Black / Grey", "Tomato Red / White"]) {
    await db.insert(colorCombos).values({ name }).onConflictDoNothing();
  }
  for (const name of ["USA", "UK", "Germany", "UAE", "India"]) {
    await db.insert(countries).values({ name }).onConflictDoNothing();
  }

  // 11. Process Groups & Standard Processes
  for (const pg of [
    { name: "Yarn & Spinning", category: "YARN_FABRIC" },
    { name: "Knitting & Fabric", category: "YARN_FABRIC" },
    { name: "Dyeing & Finishing", category: "YARN_FABRIC" },
    { name: "Garment CMT", category: "GARMENT_CMT" },
  ]) {
    await db.insert(processGroups).values(pg).onConflictDoNothing();
  }

  for (const p of [
    { name: "Yarn Dyeing", category: "YARN_FABRIC", inputUomId: kgsUom, outputUomId: kgsUom, billingUomId: kgsUom, isColorWise: true, defaultLossPct: "4" },
    { name: "Knitting", category: "YARN_FABRIC", inputUomId: kgsUom, outputUomId: kgsUom, billingUomId: kgsUom, defaultLossPct: "2" },
    { name: "Fabric Dyeing", category: "YARN_FABRIC", inputUomId: kgsUom, outputUomId: kgsUom, billingUomId: kgsUom, isColorWise: true, defaultLossPct: "8" },
    { name: "Compacting", category: "YARN_FABRIC", inputUomId: kgsUom, outputUomId: kgsUom, billingUomId: kgsUom, defaultLossPct: "1" },
    { name: "Cutting", category: "GARMENT_CMT", inputUomId: kgsUom, outputUomId: pcsUom, billingUomId: pcsUom, defaultLossPct: "3" },
    { name: "Printing / Embroidery", category: "GARMENT_CMT", inputUomId: pcsUom, outputUomId: pcsUom, billingUomId: pcsUom, defaultLossPct: "1" },
    { name: "Stitching", category: "GARMENT_CMT", inputUomId: pcsUom, outputUomId: pcsUom, billingUomId: pcsUom, defaultLossPct: "1" },
    { name: "Checking & Ironing", category: "GARMENT_CMT", inputUomId: pcsUom, outputUomId: pcsUom, billingUomId: pcsUom, defaultLossPct: "0" },
    { name: "Packing", category: "GARMENT_CMT", inputUomId: pcsUom, outputUomId: pcsUom, billingUomId: pcsUom, defaultLossPct: "0" },
  ]) {
    await db.insert(processes).values(p).onConflictDoNothing();
  }

  for (const name of ["Freight & Forwarding", "Testing & Inspection", "Courier & Documentation", "Bank Charges"]) {
    await db.insert(commercialHeads).values({ name, headType: "EXPENSE" }).onConflictDoNothing();
  }
  for (const line of [
    { unitId: unit.id, code: "LINE-01", name: "Stitching Line 1" },
    { unitId: unit.id, code: "LINE-02", name: "Stitching Line 2" },
  ]) {
    await db.insert(productionLines).values(line).onConflictDoNothing();
  }
  for (const s of [
    { unitId: unit.id, code: "DAY", name: "Day Shift (08:30 - 17:30)", startTime: "08:30", endTime: "17:30" },
  ]) {
    await db.insert(shifts).values(s).onConflictDoNothing();
  }
  for (const name of ["Shortage", "Shade Variation", "Fabric Hole / Damage", "Rate Difference"]) {
    await db.insert(debitReasons).values({ name }).onConflictDoNothing();
  }
  for (const name of ["Export Order", "Sample Development", "General Maintenance"]) {
    await db.insert(purposes).values({ name }).onConflictDoNothing();
  }
  for (const loc of [
    { name: "Main Yarn & Fabric Store", locationType: "STORE" },
    { name: "Accessory Store", locationType: "STORE" },
    { name: "General / Consumables Store", locationType: "STORE" },
  ]) {
    await db.insert(locations).values(loc).onConflictDoNothing();
  }
  const nosUom = allUoms.find((u) => u.code === "NOS")?.id;
  for (const name of ["Labels & Tags", "Buttons & Zippers", "Sewing Thread", "Packing Material"]) {
    await db.insert(accessoryGroups).values({ name, defaultUomId: nosUom }).onConflictDoNothing();
  }

  for (const bank of [
    { unitId: unit.id, code: "CASH", name: "Cash-in-Hand (Petty & Wage Cash)", isCashAccount: true, openingBalance: "50000" },
    { unitId: unit.id, code: "SBI-CA", name: "State Bank of India - Current A/C", accountNo: "30001234567", ifscCode: "SBIN0000931", branch: "Tirupur Main", isCashAccount: false, openingBalance: "500000" },
  ]) {
    await db.insert(bankAccounts).values(bank).onConflictDoNothing();
  }

  for (const pr of [
    { code: "BUYER", name: "Buyer", description: "Customer / garment export or domestic buyer", isSystem: true },
    { code: "YARN_FAB_SUPPLIER", name: "Yarn / Fabric Supplier", description: "Mill, yarn dealer, or fabric supplier", isSystem: true },
    { code: "ACC_SUPPLIER", name: "Accessory Supplier", description: "Trims, labels, packing, and store item supplier", isSystem: true },
    { code: "JOB_WORKER", name: "Job Worker", description: "Knitting, dyeing, compacting, printing, embroidery, or CMT contractor", isSystem: true },
    { code: "TRANSPORTER", name: "Transporter", description: "Roadways, carrier, or logistics provider", isSystem: true },
  ]) {
    await db.insert(partyRoles).values(pr).onConflictDoNothing();
  }

  console.log("Seed completed successfully! Default login: admin / admin123");
  process.exit(0);
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
