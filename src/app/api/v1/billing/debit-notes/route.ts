import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { generateDocumentNumber, getActiveFinancialYear } from "@/core/numbering";
import { handleApiError } from "@/core/http/apiResponse";
import { bills, debitNoteItems, debitNotes } from "@/modules/08-billing/schema";
import { postPartyLedgerEntries } from "@/modules/09-accounting/partyLedgerService";
import { debitReasons, parties, processes } from "@/modules/02-masters/schema";
import { orders } from "@/modules/03-merchandising/schema";

const orderBuyerAlias = alias(parties, "dn_order_buyer");

export async function GET() {
  try {
    await requirePermission("08-billing", "debit_notes", "view");
    const [rows, items] = await Promise.all([
      db
        .select({
          id: debitNotes.id,
          debitNo: debitNotes.debitNo,
          debitDate: debitNotes.debitDate,
          partyName: parties.name,
          orderNo: orders.orderNo,
          styleNo: orders.styleNo,
          buyerCode: orderBuyerAlias.code,
          buyerName: orderBuyerAlias.name,
          billNo: bills.billNo,
          reasonName: debitReasons.name,
          processName: processes.name,
          totalAmount: debitNotes.totalAmount,
          remarks: debitNotes.remarks,
        })
        .from(debitNotes)
        .leftJoin(parties, eq(debitNotes.partyId, parties.id))
        .leftJoin(orders, eq(debitNotes.orderId, orders.id))
        .leftJoin(orderBuyerAlias, eq(orders.buyerId, orderBuyerAlias.id))
        .leftJoin(bills, eq(debitNotes.billId, bills.id))
        .leftJoin(debitReasons, eq(debitNotes.debitReasonId, debitReasons.id))
        .leftJoin(processes, eq(debitNotes.processId, processes.id))
        .orderBy(desc(debitNotes.createdAt)),
      db.select().from(debitNoteItems),
    ]);

    return NextResponse.json({
      debitNotes: rows.map((d) => ({
        ...d,
        items: items.filter((i) => i.debitNoteId === d.id),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const createDebitNoteSchema = z.object({
  debitDate: z.string(),
  partyId: z.number().int(),
  orderId: z.number().int().optional().nullable(),
  billId: z.number().int().optional().nullable(),
  debitReasonId: z.number().int().optional().nullable(),
  processId: z.number().int().optional().nullable(),
  remarks: z.string().optional().nullable(),
  items: z
    .array(
      z.object({
        description: z.string().min(1),
        qty: z.union([z.string(), z.number()]),
        uomId: z.number().int().optional().nullable(),
        rate: z.union([z.string(), z.number()]),
      })
    )
    .min(1),
});

export async function POST(req: Request) {
  try {
    const user = await requirePermission("08-billing", "debit_notes", "create");
    const body = createDebitNoteSchema.parse(await req.json());

    const created = await db.transaction(async (tx) => {
      const fy = await getActiveFinancialYear(tx);
      const debitNo = await generateDocumentNumber(tx, {
        unitId: user.unitId,
        financialYearId: fy.id,
        docType: "DEBIT_NOTE",
      });

      const totalAmount = body.items.reduce(
        (s, i) => s + Number(i.qty) * Number(i.rate),
        0
      );

      const [dn] = await tx
        .insert(debitNotes)
        .values({
          unitId: user.unitId,
          financialYearId: fy.id,
          debitNo,
          debitDate: body.debitDate,
          partyId: body.partyId,
          orderId: body.orderId || null,
          billId: body.billId || null,
          debitReasonId: body.debitReasonId || null,
          processId: body.processId || null,
          totalAmount: totalAmount.toFixed(2),
          remarks: body.remarks || null,
          createdBy: user.id,
        })
        .returning();

      for (const item of body.items) {
        const amt = Number(item.qty) * Number(item.rate);
        await tx.insert(debitNoteItems).values({
          debitNoteId: dn.id,
          description: item.description,
          qty: String(item.qty),
          uomId: item.uomId || null,
          rate: String(item.rate),
          amount: amt.toFixed(2),
        });
      }

      await postPartyLedgerEntries(tx, [
        {
          unitId: user.unitId,
          financialYearId: fy.id,
          txnDate: body.debitDate,
          txnType: "DEBIT_NOTE",
          partyId: body.partyId,
          orderId: body.orderId || null,
          debitAmount: totalAmount.toFixed(2),
          creditAmount: "0",
          refDocType: "DEBIT_NOTE",
          refDocId: dn.id,
          refDocNo: dn.debitNo,
          remarks: body.remarks || "Debit Note Raised",
          createdBy: user.id,
        },
      ]);

      await recordAuditLog(
        {
          userId: user.id,
          username: user.username,
          action: "CREATE",
          moduleCode: "08-billing",
          entityType: "debit_notes",
          entityId: dn.id,
          documentNo: dn.debitNo,
          afterJson: dn,
          summary: `Raised Debit Note ${dn.debitNo} (₹${dn.totalAmount})`,
        },
        tx
      );
      return dn;
    });

    return NextResponse.json({ debitNote: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
