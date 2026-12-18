import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { deleteUploadedFile, saveUploadedFile } from "@/core/storage";
import { handleApiError } from "@/core/http/apiResponse";
import { orderAttachments, orders } from "@/modules/03-merchandising/schema";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requirePermission("03-merchandising", "orders", "edit");
    const { id } = await context.params;
    const orderId = Number(id);

    const [order] = await db
      .select()
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const formData = await req.formData();
    const file = formData.get("file");
    const isPrimary = formData.get("isPrimaryImage") === "true";

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "File is required" }, { status: 400 });
    }

    const saved = await saveUploadedFile(file, `orders/${orderId}`);

    const created = await db.transaction(async (tx) => {
      if (isPrimary) {
        await tx
          .update(orderAttachments)
          .set({ isPrimaryImage: false })
          .where(eq(orderAttachments.orderId, orderId));
      }

      const [row] = await tx
        .insert(orderAttachments)
        .values({
          orderId,
          fileName: saved.fileName,
          filePath: saved.relativePath,
          mimeType: saved.mimeType,
          fileSizeBytes: saved.fileSizeBytes,
          isPrimaryImage: isPrimary,
          createdBy: user.id,
        })
        .returning();

      await recordAuditLog(
        {
          userId: user.id,
          username: user.username,
          action: "CREATE",
          moduleCode: "03-merchandising",
          entityType: "order_attachments",
          entityId: row.id,
          documentNo: order.orderNo,
          afterJson: row,
          summary: `Uploaded attachment ${row.fileName} on ${order.orderNo}`,
        },
        tx
      );
      return row;
    });

    return NextResponse.json({ attachment: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requirePermission("03-merchandising", "orders", "edit");
    const { id } = await context.params;
    const orderId = Number(id);
    const { searchParams } = new URL(req.url);
    const attachmentId = Number(searchParams.get("attachmentId"));

    const [existing] = await db
      .select()
      .from(orderAttachments)
      .where(
        and(
          eq(orderAttachments.id, attachmentId),
          eq(orderAttachments.orderId, orderId)
        )
      )
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "Attachment not found" }, { status: 404 });
    }

    await db
      .delete(orderAttachments)
      .where(eq(orderAttachments.id, existing.id));
    await deleteUploadedFile(existing.filePath);

    await recordAuditLog({
      userId: user.id,
      username: user.username,
      action: "DELETE",
      moduleCode: "03-merchandising",
      entityType: "order_attachments",
      entityId: existing.id,
      beforeJson: existing,
      summary: `Deleted attachment ${existing.fileName}`,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
