import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { db, schema } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { handleApiError } from "@/core/http/apiResponse";
import { backupHistory } from "@/modules/01-admin/schema";

export async function GET() {
  try {
    await requirePermission("01-admin", "backups", "view");
    const history = await db
      .select()
      .from(backupHistory)
      .orderBy(desc(backupHistory.createdAt))
      .limit(50);
    return NextResponse.json({ history });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST() {
  try {
    const user = await requirePermission("01-admin", "backups", "create");

    // Export full Phase 1 database snapshot as JSON (works identically on host & Docker)
    const snapshot = {
      exportedAt: new Date().toISOString(),
      exportedBy: user.username,
      tables: {
        companyProfile: await db.select().from(schema.companyProfile),
        units: await db.select().from(schema.units),
        financialYears: await db.select().from(schema.financialYears),
        documentSequences: await db.select().from(schema.documentSequences),
        appSettings: await db.select().from(schema.appSettings),
        roles: await db.select().from(schema.roles),
        rolePermissions: await db.select().from(schema.rolePermissions),
        uoms: await db.select().from(schema.uoms),
        parties: await db.select().from(schema.parties),
        merchandisers: await db.select().from(schema.merchandisers),
        countries: await db.select().from(schema.countries),
        ports: await db.select().from(schema.ports),
        colors: await db.select().from(schema.colors),
        colorCombos: await db.select().from(schema.colorCombos),
        sizes: await db.select().from(schema.sizes),
        garmentTypes: await db.select().from(schema.garmentTypes),
        styles: await db.select().from(schema.styles),
        portions: await db.select().from(schema.portions),
        fabrics: await db.select().from(schema.fabrics),
        yarnCounts: await db.select().from(schema.yarnCounts),
        yarnMills: await db.select().from(schema.yarnMills),
        fabricDesigns: await db.select().from(schema.fabricDesigns),
        diameters: await db.select().from(schema.diameters),
        accessoryGroups: await db.select().from(schema.accessoryGroups),
        accessories: await db.select().from(schema.accessories),
        processGroups: await db.select().from(schema.processGroups),
        processes: await db.select().from(schema.processes),
        processSequenceTemplates: await db.select().from(schema.processSequenceTemplates),
        processSequenceTemplateItems: await db.select().from(schema.processSequenceTemplateItems),
        commercialHeads: await db.select().from(schema.commercialHeads),
        currencies: await db.select().from(schema.currencies),
        taxTypes: await db.select().from(schema.taxTypes),
        locations: await db.select().from(schema.locations),
        productionLines: await db.select().from(schema.productionLines),
        shifts: await db.select().from(schema.shifts),
        sampleOrders: await db.select().from(schema.sampleOrders),
        orders: await db.select().from(schema.orders),
        orderQtyMatrix: await db.select().from(schema.orderQtyMatrix),
        orderFabricConsumption: await db.select().from(schema.orderFabricConsumption),
        orderYarnFabricPrograms: await db.select().from(schema.orderYarnFabricPrograms),
        orderGarmentProcessSequence: await db.select().from(schema.orderGarmentProcessSequence),
        orderAccessoryRequirements: await db.select().from(schema.orderAccessoryRequirements),
        orderBudgets: await db.select().from(schema.orderBudgets),
        orderFabricBudgetLines: await db.select().from(schema.orderFabricBudgetLines),
        orderCmtBudgetLines: await db.select().from(schema.orderCmtBudgetLines),
        orderCommercialBudgetLines: await db.select().from(schema.orderCommercialBudgetLines),
        orderTaTasks: await db.select().from(schema.orderTaTasks),
        rateQuotations: await db.select().from(schema.rateQuotations),
        rateQuotationItems: await db.select().from(schema.rateQuotationItems),
        yarnFabricPrograms: await db.select().from(schema.yarnFabricPrograms),
        yarnFabricProgramItems: await db.select().from(schema.yarnFabricProgramItems),
        jobWorkDcs: await db.select().from(schema.jobWorkDcs),
        jobWorkDcItems: await db.select().from(schema.jobWorkDcItems),
        jobWorkClosures: await db.select().from(schema.jobWorkClosures),
        materialRequisitions: await db.select().from(schema.materialRequisitions),
        purchaseOrders: await db.select().from(schema.purchaseOrders),
        purchaseOrderItems: await db.select().from(schema.purchaseOrderItems),
        goodsReceipts: await db.select().from(schema.goodsReceipts),
        goodsReceiptItems: await db.select().from(schema.goodsReceiptItems),
        storeIssues: await db.select().from(schema.storeIssues),
        storeIssueItems: await db.select().from(schema.storeIssueItems),
        stockLedger: await db.select().from(schema.stockLedger),
        cuttingPlans: await db.select().from(schema.cuttingPlans),
        cuttingPlanItems: await db.select().from(schema.cuttingPlanItems),
        cuttingEntries: await db.select().from(schema.cuttingEntries),
        cuttingEntryFabrics: await db.select().from(schema.cuttingEntryFabrics),
        cuttingEntryPcs: await db.select().from(schema.cuttingEntryPcs),
        productionJobOrders: await db.select().from(schema.productionJobOrders),
        productionJobOrderItems: await db.select().from(schema.productionJobOrderItems),
        pieceMovements: await db.select().from(schema.pieceMovements),
        pieceMovementItems: await db.select().from(schema.pieceMovementItems),
        pieceLedger: await db.select().from(schema.pieceLedger),
        qualityInspections: await db.select().from(schema.qualityInspections),
        hourlyProductionLogs: await db.select().from(schema.hourlyProductionLogs),
        shipmentSchedules: await db.select().from(schema.shipmentSchedules),
        shipments: await db.select().from(schema.shipments),
        shipmentItems: await db.select().from(schema.shipmentItems),
        shipmentReturns: await db.select().from(schema.shipmentReturns),
        shipmentReturnItems: await db.select().from(schema.shipmentReturnItems),
        bills: await db.select().from(schema.bills),
        billItems: await db.select().from(schema.billItems),
        debitNotes: await db.select().from(schema.debitNotes),
        debitNoteItems: await db.select().from(schema.debitNoteItems),
        bankAccounts: await db.select().from(schema.bankAccounts),
        vouchers: await db.select().from(schema.vouchers),
        voucherBillAdjustments: await db.select().from(schema.voucherBillAdjustments),
        partyLedger: await db.select().from(schema.partyLedger),
        employees: await db.select().from(schema.employees),
        attendanceLogs: await db.select().from(schema.attendanceLogs),
        payrollRuns: await db.select().from(schema.payrollRuns),
        payrollLines: await db.select().from(schema.payrollLines),
      },
    };

    const jsonText = JSON.stringify(snapshot, null, 2);
    const buffer = Buffer.from(jsonText, "utf-8");
    const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    const fileName = `erp_snapshot_${stamp}.json`;

    const backupDir = path.resolve(
      /*turbopackIgnore: true*/
      process.cwd(),
      process.env.BACKUP_DIR ?? "./data/backups"
    );
    await mkdir(backupDir, { recursive: true });
    await writeFile(path.join(backupDir, fileName), buffer);

    await db.insert(backupHistory).values({
      backupType: "MANUAL",
      fileName,
      fileSizeBytes: buffer.byteLength,
      status: "SUCCESS",
      notes: "Browser-triggered JSON snapshot",
      triggeredBy: user.id,
    });

    await recordAuditLog({
      userId: user.id,
      username: user.username,
      action: "BACKUP",
      moduleCode: "01-admin",
      entityType: "backup_history",
      documentNo: fileName,
      summary: `Triggered manual backup (${buffer.byteLength} bytes)`,
    });

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="${fileName}"`,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
