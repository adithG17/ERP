import { NextResponse } from "next/server";
import { asc, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { handleApiError } from "@/core/http/apiResponse";
import { orders, orderTaTasks } from "@/modules/03-merchandising/schema";
import { parties } from "@/modules/02-masters/schema";

export async function GET() {
  try {
    await requirePermission("03-merchandising", "ta", "view");
    const rows = await db
      .select({
        id: orderTaTasks.id,
        orderId: orders.id,
        orderNo: orders.orderNo,
        styleNo: orders.styleNo,
        buyerCode: parties.code,
        buyerName: parties.name,
        deliveryDate: orders.deliveryDate,
        category: orderTaTasks.category,
        seqNo: orderTaTasks.seqNo,
        description: orderTaTasks.description,
        requiredQty: orderTaTasks.requiredQty,
        plannedStart: orderTaTasks.plannedStart,
        plannedEnd: orderTaTasks.plannedEnd,
        actualStart: orderTaTasks.actualStart,
        actualEnd: orderTaTasks.actualEnd,
        status: orderTaTasks.status,
        remarks: orderTaTasks.remarks,
      })
      .from(orderTaTasks)
      .innerJoin(orders, eq(orderTaTasks.orderId, orders.id))
      .leftJoin(parties, eq(orders.buyerId, parties.id))
      .where(ne(orders.status, "ARCHIVED"))
      .orderBy(asc(orderTaTasks.plannedEnd), asc(orderTaTasks.seqNo));

    return NextResponse.json({ tasks: rows });
  } catch (err) {
    return handleApiError(err);
  }
}

const patchTaskSchema = z.object({
  id: z.number().int(),
  status: z.enum(["PENDING", "IN_PROGRESS", "COMPLETED", "DELAYED"]),
  actualStart: z.string().optional().nullable(),
  actualEnd: z.string().optional().nullable(),
  remarks: z.string().optional().nullable(),
});

export async function PATCH(req: Request) {
  try {
    const user = await requirePermission("03-merchandising", "ta", "edit");
    const body = patchTaskSchema.parse(await req.json());

    const [existing] = await db
      .select()
      .from(orderTaTasks)
      .where(eq(orderTaTasks.id, body.id))
      .limit(1);
    if (!existing) throw new Error("T&A task not found");

    const [updated] = await db
      .update(orderTaTasks)
      .set({
        status: body.status,
        actualStart: body.actualStart || null,
        actualEnd: body.actualEnd || null,
        remarks: body.remarks ?? existing.remarks,
      })
      .where(eq(orderTaTasks.id, body.id))
      .returning();

    await recordAuditLog({
      userId: user.id,
      username: user.username,
      action: "UPDATE",
      moduleCode: "03-merchandising",
      entityType: "order_ta_tasks",
      entityId: updated.id,
      beforeJson: existing,
      afterJson: updated,
      summary: `Updated T&A milestone "${updated.description}" -> ${updated.status}`,
    });

    return NextResponse.json({ task: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
