import { NextResponse } from "next/server";
import { desc, eq, ne, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { generateDocumentNumber, getActiveFinancialYear } from "@/core/numbering";
import { handleApiError } from "@/core/http/apiResponse";
import {
  bankAccounts,
  partyLedger,
  voucherBillAdjustments,
  vouchers,
} from "@/modules/09-accounting/schema";
import { postPartyLedgerEntries } from "@/modules/09-accounting/partyLedgerService";
import { bills } from "@/modules/08-billing/schema";
import { parties } from "@/modules/02-masters/schema";
import { orders } from "@/modules/03-merchandising/schema";

const orderBuyerAlias = alias(parties, "vch_order_buyer");

export async function GET() {
  try {
    await requirePermission("09-accounting", "vouchers", "view");
    const [voucherRows, adjustments, ledgerRows, partyBalances, openBills] =
      await Promise.all([
        db
          .select({
            id: vouchers.id,
            voucherNo: vouchers.voucherNo,
            voucherDate: vouchers.voucherDate,
            voucherType: vouchers.voucherType,
            bankName: bankAccounts.name,
            partyName: parties.name,
            orderNo: orders.orderNo,
            styleNo: orders.styleNo,
            buyerCode: orderBuyerAlias.code,
            buyerName: orderBuyerAlias.name,
            chequeOrUtrNo: vouchers.chequeOrUtrNo,
            amount: vouchers.amount,
            tdsAmount: vouchers.tdsAmount,
            debitNoteAmount: vouchers.debitNoteAmount,
            narration: vouchers.narration,
          })
          .from(vouchers)
          .leftJoin(bankAccounts, eq(vouchers.bankAccountId, bankAccounts.id))
          .leftJoin(parties, eq(vouchers.partyId, parties.id))
          .leftJoin(orders, eq(vouchers.orderId, orders.id))
          .leftJoin(orderBuyerAlias, eq(orders.buyerId, orderBuyerAlias.id))
          .orderBy(desc(vouchers.createdAt)),
        db.select().from(voucherBillAdjustments),
        db
          .select({
            id: partyLedger.id,
            txnDate: partyLedger.txnDate,
            txnType: partyLedger.txnType,
            partyId: partyLedger.partyId,
            partyName: parties.name,
            orderNo: orders.orderNo,
            styleNo: orders.styleNo,
            buyerCode: orderBuyerAlias.code,
            buyerName: orderBuyerAlias.name,
            debitAmount: partyLedger.debitAmount,
            creditAmount: partyLedger.creditAmount,
            refDocNo: partyLedger.refDocNo,
            remarks: partyLedger.remarks,
          })
          .from(partyLedger)
          .leftJoin(parties, eq(partyLedger.partyId, parties.id))
          .leftJoin(orders, eq(partyLedger.orderId, orders.id))
          .leftJoin(orderBuyerAlias, eq(orders.buyerId, orderBuyerAlias.id))
          .orderBy(desc(partyLedger.id))
          .limit(200),
        db
          .select({
            partyId: partyLedger.partyId,
            partyName: parties.name,
            partyType: sql<string>`case when ${parties.isBuyer} then 'BUYER' when ${parties.isJobWorker} then 'JOB_WORKER' else 'SUPPLIER' end`,
            totalDebit: sql<string>`coalesce(sum(${partyLedger.debitAmount}), 0)::text`,
            totalCredit: sql<string>`coalesce(sum(${partyLedger.creditAmount}), 0)::text`,
          })
          .from(partyLedger)
          .leftJoin(parties, eq(partyLedger.partyId, parties.id))
          .groupBy(partyLedger.partyId, parties.name, parties.isBuyer, parties.isJobWorker),
        db
          .select({
            id: bills.id,
            billNo: bills.billNo,
            billDate: bills.billDate,
            billType: bills.billType,
            partyName: parties.name,
            netAmount: bills.netAmount,
            paidAmount: bills.paidAmount,
            cgstAmount: bills.cgstAmount,
            sgstAmount: bills.sgstAmount,
            igstAmount: bills.igstAmount,
            tdsAmount: bills.tdsAmount,
            status: bills.status,
          })
          .from(bills)
          .leftJoin(parties, eq(bills.partyId, parties.id))
          .where(ne(bills.status, "DRAFT"))
          .orderBy(desc(bills.billDate)),
      ]);

    const today = new Date();
    const ageing = openBills
      .map((b) => {
        const balance = Math.max(0, Number(b.netAmount) - Number(b.paidAmount));
        const ageDays = Math.max(
          0,
          Math.floor((today.getTime() - new Date(b.billDate).getTime()) / 86400000)
        );
        return {
          ...b,
          balanceAmount: balance.toFixed(2),
          ageDays,
          bucket:
            ageDays <= 30
              ? "0-30 Days"
              : ageDays <= 60
                ? "31-60 Days"
                : ageDays <= 90
                  ? "61-90 Days"
                  : "90+ Days",
        };
      })
      .filter((b) => Number(b.balanceAmount) > 0);

    return NextResponse.json({
      vouchers: voucherRows.map((v) => ({
        ...v,
        adjustments: adjustments.filter((a) => a.voucherId === v.id),
      })),
      ledgerEntries: ledgerRows,
      partyBalances,
      ageing,
      taxRegister: openBills,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const createVoucherSchema = z.object({
  voucherDate: z.string(),
  voucherType: z.enum([
    "BANK_PAYMENT",
    "BANK_RECEIPT",
    "CASH_PAYMENT",
    "CASH_RECEIPT",
    "JOURNAL",
  ]),
  bankAccountId: z.number().int().optional().nullable(),
  partyId: z.number().int(),
  orderId: z.number().int().optional().nullable(),
  chequeOrUtrNo: z.string().optional().nullable(),
  amount: z.union([z.string(), z.number()]),
  tdsAmount: z.union([z.string(), z.number()]).default("0"),
  debitNoteAmount: z.union([z.string(), z.number()]).default("0"),
  narration: z.string().optional().nullable(),
  adjustments: z
    .array(
      z.object({
        billId: z.number().int(),
        adjustedAmount: z.union([z.string(), z.number()]),
        tdsDeducted: z.union([z.string(), z.number()]).default("0"),
        debitAdjusted: z.union([z.string(), z.number()]).default("0"),
      })
    )
    .default([]),
});

export async function POST(req: Request) {
  try {
    const user = await requirePermission("09-accounting", "vouchers", "create");
    const body = createVoucherSchema.parse(await req.json());

    const created = await db.transaction(async (tx) => {
      const fy = await getActiveFinancialYear(tx);
      const voucherNo = await generateDocumentNumber(tx, {
        unitId: user.unitId,
        financialYearId: fy.id,
        docType: "VOUCHER",
      });

      const [vch] = await tx
        .insert(vouchers)
        .values({
          unitId: user.unitId,
          financialYearId: fy.id,
          voucherNo,
          voucherDate: body.voucherDate,
          voucherType: body.voucherType,
          bankAccountId: body.bankAccountId || null,
          partyId: body.partyId,
          orderId: body.orderId || null,
          chequeOrUtrNo: body.chequeOrUtrNo || null,
          amount: String(body.amount),
          tdsAmount: String(body.tdsAmount),
          debitNoteAmount: String(body.debitNoteAmount),
          narration: body.narration || null,
          createdBy: user.id,
        })
        .returning();

      for (const adj of body.adjustments) {
        const adjAmt = Number(adj.adjustedAmount || 0);
        if (adjAmt <= 0) continue;

        await tx.insert(voucherBillAdjustments).values({
          voucherId: vch.id,
          billId: adj.billId,
          adjustedAmount: adjAmt.toFixed(2),
          tdsDeducted: String(adj.tdsDeducted || 0),
          debitAdjusted: String(adj.debitAdjusted || 0),
        });

        const [bill] = await tx
          .select()
          .from(bills)
          .where(eq(bills.id, adj.billId))
          .limit(1);
        if (bill) {
          const newPaid =
            Number(bill.paidAmount) +
            adjAmt +
            Number(adj.tdsDeducted || 0) +
            Number(adj.debitAdjusted || 0);
          const newStatus =
            newPaid >= Number(bill.netAmount) - 0.01 ? "PAID" : "PARTIAL";
          await tx
            .update(bills)
            .set({
              paidAmount: newPaid.toFixed(2),
              status: newStatus,
              version: bill.version + 1,
              updatedAt: new Date(),
              updatedBy: user.id,
            })
            .where(eq(bills.id, bill.id));
        }
      }

      const isReceipt = body.voucherType.endsWith("_RECEIPT");
      const totalSettled = Number(body.amount) + Number(body.tdsAmount || 0);
      await postPartyLedgerEntries(tx, [
        {
          unitId: user.unitId,
          financialYearId: fy.id,
          txnDate: body.voucherDate,
          txnType: isReceipt ? "RECEIPT" : "PAYMENT",
          partyId: body.partyId,
          orderId: body.orderId || null,
          debitAmount: isReceipt ? "0" : totalSettled.toFixed(2),
          creditAmount: isReceipt ? totalSettled.toFixed(2) : "0",
          refDocType: "VOUCHER",
          refDocId: vch.id,
          refDocNo: vch.voucherNo,
          remarks: body.narration || body.voucherType,
          createdBy: user.id,
        },
      ]);

      await recordAuditLog(
        {
          userId: user.id,
          username: user.username,
          action: "CREATE",
          moduleCode: "09-accounting",
          entityType: "vouchers",
          entityId: vch.id,
          documentNo: vch.voucherNo,
          afterJson: vch,
          summary: `Posted ${vch.voucherType} ${vch.voucherNo} (₹${vch.amount})`,
        },
        tx
      );
      return vch;
    });

    return NextResponse.json({ voucher: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
