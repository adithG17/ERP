import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { generateDocumentNumber, getActiveFinancialYear } from "@/core/numbering";
import { handleApiError } from "@/core/http/apiResponse";
import {
  jobWorkClosures,
  jobWorkDcs,
  yarnFabricPrograms,
} from "@/modules/04-yarn-fabric/schema";
import { parties, processes } from "@/modules/02-masters/schema";
import { orders } from "@/modules/03-merchandising/schema";

const orderBuyerAlias = alias(parties, "cls_order_buyer");

export async function GET() {
  try {
    await requirePermission("04-yarn-fabric", "closures", "view");
    const rows = await db
      .select({
        id: jobWorkClosures.id,
        closureNo: jobWorkClosures.closureNo,
        closureDate: jobWorkClosures.closureDate,
        partyName: parties.name,
        processName: processes.name,
        orderNo: orders.orderNo,
        styleNo: orders.styleNo,
        buyerCode: orderBuyerAlias.code,
        buyerName: orderBuyerAlias.name,
        sentKgs: jobWorkClosures.sentKgs,
        receivedKgs: jobWorkClosures.receivedKgs,
        returnedKgs: jobWorkClosures.returnedKgs,
        processLossKgs: jobWorkClosures.processLossKgs,
        lossPct: jobWorkClosures.lossPct,
        remarks: jobWorkClosures.remarks,
      })
      .from(jobWorkClosures)
      .leftJoin(parties, eq(jobWorkClosures.partyId, parties.id))
      .leftJoin(processes, eq(jobWorkClosures.processId, processes.id))
      .leftJoin(orders, eq(jobWorkClosures.orderId, orders.id))
      .leftJoin(orderBuyerAlias, eq(orders.buyerId, orderBuyerAlias.id))
      .orderBy(desc(jobWorkClosures.createdAt));

    return NextResponse.json({ closures: rows });
  } catch (err) {
    return handleApiError(err);
  }
}

const createClosureSchema = z.object({
  closureDate: z.string(),
  partyId: z.number().int(),
  processId: z.number().int(),
  programId: z.number().int().optional().nullable(),
  dcId: z.number().int().optional().nullable(),
  orderId: z.number().int().optional().nullable(),
  sentKgs: z.union([z.string(), z.number()]),
  receivedKgs: z.union([z.string(), z.number()]),
  returnedKgs: z.union([z.string(), z.number()]).default("0"),
  remarks: z.string().optional().nullable(),
});

export async function POST(req: Request) {
  try {
    const user = await requirePermission("04-yarn-fabric", "closures", "create");
    const body = createClosureSchema.parse(await req.json());

    const sent = Number(body.sentKgs || 0);
    const recd = Number(body.receivedKgs || 0);
    const ret = Number(body.returnedKgs || 0);
    const loss = sent - recd - ret;
    const lossPct = sent > 0 ? (loss / sent) * 100 : 0;

    const created = await db.transaction(async (tx) => {
      const fy = await getActiveFinancialYear(tx);
      const closureNo = await generateDocumentNumber(tx, {
        unitId: user.unitId,
        financialYearId: fy.id,
        docType: "CLOSURE",
      });

      const [c] = await tx
        .insert(jobWorkClosures)
        .values({
          unitId: user.unitId,
          financialYearId: fy.id,
          closureNo,
          closureDate: body.closureDate,
          partyId: body.partyId,
          processId: body.processId,
          programId: body.programId || null,
          dcId: body.dcId || null,
          orderId: body.orderId || null,
          sentKgs: sent.toFixed(3),
          receivedKgs: recd.toFixed(3),
          returnedKgs: ret.toFixed(3),
          processLossKgs: loss.toFixed(3),
          lossPct: lossPct.toFixed(2),
          remarks: body.remarks || null,
          createdBy: user.id,
        })
        .returning();

      if (body.programId) {
        await tx
          .update(yarnFabricPrograms)
          .set({ status: "CLOSED", updatedAt: new Date(), updatedBy: user.id })
          .where(eq(yarnFabricPrograms.id, body.programId));
        await tx
          .update(jobWorkDcs)
          .set({ status: "CLOSED", updatedAt: new Date(), updatedBy: user.id })
          .where(eq(jobWorkDcs.programId, body.programId));
      }
      if (body.dcId) {
        await tx
          .update(jobWorkDcs)
          .set({ status: "CLOSED", updatedAt: new Date(), updatedBy: user.id })
          .where(eq(jobWorkDcs.id, body.dcId));
      }

      await recordAuditLog(
        {
          userId: user.id,
          username: user.username,
          action: "CLOSE",
          moduleCode: "04-yarn-fabric",
          entityType: "job_work_closures",
          entityId: c.id,
          documentNo: c.closureNo,
          afterJson: c,
          summary: `Closed job work ${c.closureNo} (loss ${loss.toFixed(2)} kg / ${lossPct.toFixed(2)}%)`,
        },
        tx
      );
      return c;
    });

    return NextResponse.json({ closure: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
