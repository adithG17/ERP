import { NextResponse } from "next/server";
import { desc, eq, ne, sql } from "drizzle-orm";
import * as XLSX from "xlsx";
import { db } from "@/core/db";
import { requireAuth } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { handleApiError } from "@/core/http/apiResponse";
import { orders } from "@/modules/03-merchandising/schema";
import { parties, processes } from "@/modules/02-masters/schema";
import { stockLedger } from "@/modules/05-procurement-stores/schema";
import { pieceLedger } from "@/modules/06-production-cmt/schema";
import { shipments } from "@/modules/07-dispatch/schema";
import { bills } from "@/modules/08-billing/schema";
import { partyLedger } from "@/modules/09-accounting/schema";
import { payrollRuns } from "@/modules/10-hr-payroll/schema";

export async function GET() {
  try {
    const user = await requireAuth();

    const [orderRows, stockRows, wipRows, shipRows, billRows, partyBalRows, payrollRows] =
      await Promise.all([
        db
          .select({
            orderNo: orders.orderNo,
            styleNo: orders.styleNo,
            buyer: parties.name,
            orderDate: orders.orderDate,
            deliveryDate: orders.deliveryDate,
            totalOrderQty: orders.totalOrderQty,
            status: orders.status,
            budgetStatus: orders.budgetStatus,
          })
          .from(orders)
          .leftJoin(parties, eq(orders.buyerId, parties.id))
          .where(ne(orders.status, "ARCHIVED"))
          .orderBy(desc(orders.createdAt)),
        db
          .select({
            stockDomain: stockLedger.stockDomain,
            itemDescription: stockLedger.itemDescription,
            lotNo: stockLedger.lotNo,
            balanceQty: sql<string>`coalesce(sum(${stockLedger.qtyDelta}), 0)::text`,
          })
          .from(stockLedger)
          .groupBy(stockLedger.stockDomain, stockLedger.itemDescription, stockLedger.lotNo)
          .having(sql`sum(${stockLedger.qtyDelta}) <> 0`),
        db
          .select({
            orderNo: orders.orderNo,
            processName: processes.name,
            balancePcs: sql<number>`coalesce(sum(${pieceLedger.qtyDelta}), 0)::int`,
          })
          .from(pieceLedger)
          .leftJoin(orders, eq(pieceLedger.orderId, orders.id))
          .leftJoin(processes, eq(pieceLedger.processId, processes.id))
          .groupBy(orders.orderNo, processes.name)
          .having(sql`sum(${pieceLedger.qtyDelta}) <> 0`),
        db
          .select({
            dispatchNo: shipments.dispatchNo,
            dispatchDate: shipments.dispatchDate,
            orderNo: orders.orderNo,
            totalCartons: shipments.totalCartons,
            totalPcs: shipments.totalPcs,
            grossWeightKgs: shipments.grossWeightKgs,
          })
          .from(shipments)
          .leftJoin(orders, eq(shipments.orderId, orders.id))
          .orderBy(desc(shipments.dispatchDate)),
        db
          .select({
            billNo: bills.billNo,
            billDate: bills.billDate,
            billType: bills.billType,
            party: parties.name,
            grossAmount: bills.grossAmount,
            tdsAmount: bills.tdsAmount,
            netAmount: bills.netAmount,
            paidAmount: bills.paidAmount,
            status: bills.status,
          })
          .from(bills)
          .leftJoin(parties, eq(bills.partyId, parties.id))
          .orderBy(desc(bills.billDate)),
        db
          .select({
            party: parties.name,
            partyType: sql<string>`case when ${parties.isBuyer} then 'BUYER' when ${parties.isJobWorker} then 'JOB_WORKER' else 'SUPPLIER' end`,
            totalDebit: sql<string>`coalesce(sum(${partyLedger.debitAmount}), 0)::text`,
            totalCredit: sql<string>`coalesce(sum(${partyLedger.creditAmount}), 0)::text`,
          })
          .from(partyLedger)
          .leftJoin(parties, eq(partyLedger.partyId, parties.id))
          .groupBy(parties.name, parties.isBuyer, parties.isJobWorker),
        db
          .select({
            runNo: payrollRuns.runNo,
            runType: payrollRuns.runType,
            department: payrollRuns.department,
            periodStart: payrollRuns.periodStart,
            periodEnd: payrollRuns.periodEnd,
            totalGross: payrollRuns.totalGross,
            totalDeductions: payrollRuns.totalDeductions,
            totalNet: payrollRuns.totalNet,
            status: payrollRuns.status,
          })
          .from(payrollRuns)
          .orderBy(desc(payrollRuns.createdAt)),
      ]);

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(orderRows), "Buyer_Orders");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(stockRows), "Store_Stock");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(wipRows), "Production_WIP");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(shipRows), "Shipments");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(billRows), "Bills_Invoices");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(partyBalRows), "Party_Balances");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(payrollRows), "Payroll_Runs");

    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;

    await recordAuditLog({
      userId: user.id,
      username: user.username,
      action: "EXPORT",
      moduleCode: "01-admin",
      entityType: "executive_workbook",
      summary: "Downloaded full 10-module Executive Excel workbook",
    });

    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="garment_erp_executive_${new Date().toISOString().slice(0, 10)}.xlsx"`,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
