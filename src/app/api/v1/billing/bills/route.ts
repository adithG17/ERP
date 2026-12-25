import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { assertUpdatedRow } from "@/core/db/concurrency";
import { generateDocumentNumber, getActiveFinancialYear } from "@/core/numbering";
import { handleApiError } from "@/core/http/apiResponse";
import { billItems, bills } from "@/modules/08-billing/schema";
import { postPartyLedgerEntries } from "@/modules/09-accounting/partyLedgerService";
import { parties, processes, taxTypes } from "@/modules/02-masters/schema";
import { orders } from "@/modules/03-merchandising/schema";

const orderBuyerAlias = alias(parties, "bill_order_buyer");

export async function GET() {
  try {
    await requirePermission("08-billing", "bills", "view");
    const [rows, items] = await Promise.all([
      db
        .select({
          id: bills.id,
          billNo: bills.billNo,
          billDate: bills.billDate,
          dueDate: bills.dueDate,
          billType: bills.billType,
          partyId: bills.partyId,
          partyName: parties.name,
          orderNo: orders.orderNo,
          styleNo: orders.styleNo,
          buyerCode: orderBuyerAlias.code,
          buyerName: orderBuyerAlias.name,
          processName: processes.name,
          partyBillNo: bills.partyBillNo,
          grossAmount: bills.grossAmount,
          deductionAmount: bills.deductionAmount,
          cgstAmount: bills.cgstAmount,
          sgstAmount: bills.sgstAmount,
          igstAmount: bills.igstAmount,
          tdsAmount: bills.tdsAmount,
          netAmount: bills.netAmount,
          paidAmount: bills.paidAmount,
          status: bills.status,
          version: bills.version,
        })
        .from(bills)
        .leftJoin(parties, eq(bills.partyId, parties.id))
        .leftJoin(orders, eq(bills.orderId, orders.id))
        .leftJoin(orderBuyerAlias, eq(orders.buyerId, orderBuyerAlias.id))
        .leftJoin(processes, eq(bills.processId, processes.id))
        .orderBy(desc(bills.createdAt)),
      db.select().from(billItems),
    ]);

    return NextResponse.json({
      bills: rows.map((b) => ({
        ...b,
        items: items.filter((i) => i.billId === b.id),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const createBillSchema = z.object({
  billDate: z.string(),
  dueDate: z.string().optional().nullable(),
  billType: z
    .enum(["JOB_WORK_BILL", "PURCHASE_BILL", "CMT_BILL", "SALES_INVOICE", "EXPENSE_BILL"])
    .default("JOB_WORK_BILL"),
  partyId: z.number().int(),
  orderId: z.number().int().optional().nullable(),
  processId: z.number().int().optional().nullable(),
  taxTypeId: z.number().int().optional().nullable(),
  isInterstate: z.boolean().default(false),
  partyBillNo: z.string().optional().nullable(),
  partyBillDate: z.string().optional().nullable(),
  deductionAmount: z.union([z.string(), z.number()]).default("0"),
  tdsPct: z.union([z.string(), z.number()]).default("0"),
  passImmediately: z.boolean().default(true),
  remarks: z.string().optional().nullable(),
  items: z
    .array(
      z.object({
        orderId: z.number().int().optional().nullable(),
        jobOrderId: z.number().int().optional().nullable(),
        description: z.string().min(1),
        hsnSacCode: z.string().optional().nullable(),
        refDcNo: z.string().optional().nullable(),
        qty: z.union([z.string(), z.number()]),
        uomId: z.number().int().optional().nullable(),
        rate: z.union([z.string(), z.number()]),
      })
    )
    .min(1),
});

export async function POST(req: Request) {
  try {
    const user = await requirePermission("08-billing", "bills", "create");
    const body = createBillSchema.parse(await req.json());

    const created = await db.transaction(async (tx) => {
      const fy = await getActiveFinancialYear(tx);
      const billNo = await generateDocumentNumber(tx, {
        unitId: user.unitId,
        financialYearId: fy.id,
        docType: "BILL",
      });

      const grossAmount = body.items.reduce(
        (sum, item) => sum + Number(item.qty) * Number(item.rate),
        0
      );
      const deductionAmount = Number(body.deductionAmount || 0);
      const taxableAmount = Math.max(0, grossAmount - deductionAmount);

      let cgstAmount = 0;
      let sgstAmount = 0;
      let igstAmount = 0;
      if (body.taxTypeId) {
        const [tax] = await tx
          .select()
          .from(taxTypes)
          .where(eq(taxTypes.id, body.taxTypeId))
          .limit(1);
        if (tax) {
          if (body.isInterstate) {
            igstAmount = (taxableAmount * Number(tax.igstPct)) / 100;
          } else {
            cgstAmount = (taxableAmount * Number(tax.cgstPct)) / 100;
            sgstAmount = (taxableAmount * Number(tax.sgstPct)) / 100;
          }
        }
      }

      const tdsPct = Number(body.tdsPct || 0);
      const tdsAmount = (taxableAmount * tdsPct) / 100;
      const netAmount = taxableAmount + cgstAmount + sgstAmount + igstAmount - tdsAmount;
      const status = body.passImmediately ? "PASSED" : "DRAFT";

      const [bill] = await tx
        .insert(bills)
        .values({
          unitId: user.unitId,
          financialYearId: fy.id,
          billNo,
          billDate: body.billDate,
          dueDate: body.dueDate || null,
          billType: body.billType,
          partyId: body.partyId,
          orderId: body.orderId || null,
          processId: body.processId || null,
          taxTypeId: body.taxTypeId || null,
          partyBillNo: body.partyBillNo || null,
          partyBillDate: body.partyBillDate || null,
          grossAmount: grossAmount.toFixed(2),
          deductionAmount: deductionAmount.toFixed(2),
          cgstAmount: cgstAmount.toFixed(2),
          sgstAmount: sgstAmount.toFixed(2),
          igstAmount: igstAmount.toFixed(2),
          tdsPct: tdsPct.toFixed(2),
          tdsAmount: tdsAmount.toFixed(2),
          netAmount: netAmount.toFixed(2),
          paidAmount: "0",
          status,
          remarks: body.remarks || null,
          createdBy: user.id,
          updatedBy: user.id,
        })
        .returning();

      for (const item of body.items) {
        const lineAmt = Number(item.qty) * Number(item.rate);
        await tx.insert(billItems).values({
          billId: bill.id,
          orderId: item.orderId || body.orderId || null,
          jobOrderId: item.jobOrderId || null,
          description: item.description,
          hsnSacCode: item.hsnSacCode || null,
          refDcNo: item.refDcNo || null,
          qty: String(item.qty),
          uomId: item.uomId || null,
          rate: String(item.rate),
          amount: lineAmt.toFixed(2),
        });
      }

      if (status === "PASSED" && netAmount > 0) {
        const isReceivable = body.billType === "SALES_INVOICE";
        await postPartyLedgerEntries(tx, [
          {
            unitId: user.unitId,
            financialYearId: fy.id,
            txnDate: body.billDate,
            txnType: isReceivable ? "BILL_RECEIVABLE" : "BILL_PAYABLE",
            partyId: body.partyId,
            orderId: body.orderId || null,
            debitAmount: isReceivable ? netAmount.toFixed(2) : "0",
            creditAmount: isReceivable ? "0" : netAmount.toFixed(2),
            refDocType: "BILL",
            refDocId: bill.id,
            refDocNo: bill.billNo,
            remarks: body.partyBillNo ? `Party Bill: ${body.partyBillNo}` : body.billType,
            createdBy: user.id,
          },
        ]);
      }

      await recordAuditLog(
        {
          userId: user.id,
          username: user.username,
          action: "CREATE",
          moduleCode: "08-billing",
          entityType: "bills",
          entityId: bill.id,
          documentNo: bill.billNo,
          afterJson: bill,
          summary: `Created ${bill.billType} ${bill.billNo} (${bill.status}, Net ₹${bill.netAmount})`,
        },
        tx
      );
      return bill;
    });

    return NextResponse.json({ bill: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requirePermission("08-billing", "bills", "approve");
    const body = z
      .object({
        id: z.number().int(),
        version: z.number().int(),
        action: z.literal("PASS"),
      })
      .parse(await req.json());

    const updated = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(bills)
        .where(eq(bills.id, body.id))
        .limit(1);
      if (!existing) throw new Error("Bill not found");
      if (existing.status !== "DRAFT") {
        throw new Error("Only DRAFT bills can be passed");
      }

      const nextRow = assertUpdatedRow(
        await tx
          .update(bills)
          .set({
            status: "PASSED",
            version: existing.version + 1,
            updatedAt: new Date(),
            updatedBy: user.id,
          })
          .where(and(eq(bills.id, body.id), eq(bills.version, body.version)))
          .returning()
      );

      const isReceivable = nextRow.billType === "SALES_INVOICE";
      await postPartyLedgerEntries(tx, [
        {
          unitId: nextRow.unitId,
          financialYearId: nextRow.financialYearId,
          txnDate: nextRow.billDate,
          txnType: isReceivable ? "BILL_RECEIVABLE" : "BILL_PAYABLE",
          partyId: nextRow.partyId,
          orderId: nextRow.orderId,
          debitAmount: isReceivable ? nextRow.netAmount : "0",
          creditAmount: isReceivable ? "0" : nextRow.netAmount,
          refDocType: "BILL",
          refDocId: nextRow.id,
          refDocNo: nextRow.billNo,
          remarks: nextRow.partyBillNo ? `Party Bill: ${nextRow.partyBillNo}` : nextRow.billType,
          createdBy: user.id,
        },
      ]);

      await recordAuditLog(
        {
          userId: user.id,
          username: user.username,
          action: "APPROVE",
          moduleCode: "08-billing",
          entityType: "bills",
          entityId: nextRow.id,
          documentNo: nextRow.billNo,
          beforeJson: existing,
          afterJson: nextRow,
          summary: `Passed Bill ${nextRow.billNo} and posted to party ledger`,
        },
        tx
      );
      return nextRow;
    });

    return NextResponse.json({ bill: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
