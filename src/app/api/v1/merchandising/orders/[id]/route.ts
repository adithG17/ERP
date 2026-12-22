import { NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/core/db";
import { hasPermission, requireAuth, requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { assertUpdatedRow } from "@/core/db/concurrency";
import { resolveOrCreateMasterByName } from "@/core/db/resolveMaster";
import { handleApiError } from "@/core/http/apiResponse";
import { appSettings } from "@/modules/01-admin/schema";
import { colorCombos } from "@/modules/02-masters/schema";
import {
  orderAccessoryRequirements,
  orderAttachments,
  orderBudgets,
  orderCmtBudgetLines,
  orderCommercialBudgetLines,
  orderCountries,
  orderFabricBudgetLines,
  orderFabricConsumption,
  orderGarmentProcessSequence,
  orderGarments,
  orderQtyMatrix,
  orders,
  orderSizes,
  orderTaTasks,
  orderYarnFabricPrograms,
} from "@/modules/03-merchandising/schema";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission("03-merchandising", "orders", "view");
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

    const [
      attachments,
      garments,
      sizes,
      countries,
      qtyMatrix,
      consumptions,
      programs,
      cmtSequence,
      accessories,
      taTasks,
      budgetRows,
    ] = await Promise.all([
      db.select().from(orderAttachments).where(eq(orderAttachments.orderId, orderId)),
      db.select().from(orderGarments).where(eq(orderGarments.orderId, orderId)).orderBy(asc(orderGarments.sortOrder)),
      db.select().from(orderSizes).where(eq(orderSizes.orderId, orderId)).orderBy(asc(orderSizes.sortOrder)),
      db.select().from(orderCountries).where(eq(orderCountries.orderId, orderId)),
      db.select().from(orderQtyMatrix).where(eq(orderQtyMatrix.orderId, orderId)).orderBy(asc(orderQtyMatrix.id)),
      db.select().from(orderFabricConsumption).where(eq(orderFabricConsumption.orderId, orderId)).orderBy(asc(orderFabricConsumption.id)),
      db.select().from(orderYarnFabricPrograms).where(eq(orderYarnFabricPrograms.orderId, orderId)).orderBy(asc(orderYarnFabricPrograms.id)),
      db.select().from(orderGarmentProcessSequence).where(eq(orderGarmentProcessSequence.orderId, orderId)).orderBy(asc(orderGarmentProcessSequence.seqNo)),
      db.select().from(orderAccessoryRequirements).where(eq(orderAccessoryRequirements.orderId, orderId)).orderBy(asc(orderAccessoryRequirements.id)),
      db.select().from(orderTaTasks).where(eq(orderTaTasks.orderId, orderId)).orderBy(asc(orderTaTasks.seqNo)),
      db.select().from(orderBudgets).where(eq(orderBudgets.orderId, orderId)).limit(1),
    ]);

    const budget = budgetRows[0] ?? null;
    let fabricBudgetLines: (typeof orderFabricBudgetLines.$inferSelect)[] = [];
    let cmtBudgetLines: (typeof orderCmtBudgetLines.$inferSelect)[] = [];
    let commercialBudgetLines: (typeof orderCommercialBudgetLines.$inferSelect)[] = [];

    if (budget) {
      [fabricBudgetLines, cmtBudgetLines, commercialBudgetLines] = await Promise.all([
        db.select().from(orderFabricBudgetLines).where(eq(orderFabricBudgetLines.budgetId, budget.id)).orderBy(asc(orderFabricBudgetLines.seqNo)),
        db.select().from(orderCmtBudgetLines).where(eq(orderCmtBudgetLines.budgetId, budget.id)),
        db.select().from(orderCommercialBudgetLines).where(eq(orderCommercialBudgetLines.budgetId, budget.id)),
      ]);
    }

    return NextResponse.json({
      order,
      attachments,
      garments,
      sizes,
      countries,
      qtyMatrix,
      consumptions,
      programs,
      cmtSequence,
      accessories,
      taTasks,
      budget: budget
        ? {
            ...budget,
            fabricLines: fabricBudgetLines,
            cmtLines: cmtBudgetLines,
            commercialLines: commercialBudgetLines,
          }
        : null,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const putOrderSchema = z.discriminatedUnion("section", [
  z.object({
    section: z.literal("header"),
    version: z.number().int(),
    buyerRefNo: z.string().optional().nullable(),
    styleNo: z.string().min(1),
    orderDate: z.string(),
    deliveryDate: z.string(),
    buyerId: z.number().int(),
    merchandiserId: z.number().int().optional().nullable(),
    styleId: z.number().int().optional().nullable(),
    orderType: z.enum(["CONFIRMED", "PROJECTION", "REPEAT"]),
    classification: z.enum(["EXPORT", "DOMESTIC"]),
    deliveryTerms: z.string().optional().nullable(),
    prodExcessPct: z.union([z.string(), z.number()]),
    cuffCollarExcessPct: z.union([z.string(), z.number()]),
    cmtLossPct: z.union([z.string(), z.number()]),
    saleRate: z.union([z.string(), z.number()]),
    currencyId: z.number().int().optional().nullable(),
    conversionRate: z.union([z.string(), z.number()]),
    status: z.enum(["DRAFT", "CONFIRMED", "IN_PRODUCTION", "CLOSED", "CANCELLED", "ARCHIVED"]),
    remarks: z.string().optional().nullable(),
  }),
  z.object({
    section: z.literal("qty_matrix"),
    version: z.number().int(),
    sizeIds: z.array(z.number().int()).optional(),
    garmentTypeIds: z.array(z.number().int()).optional(),
    rows: z.array(
      z.object({
        countryId: z.number().int().optional().nullable(),
        colorComboId: z.number().int().optional().default(0),
        colorComboName: z.string().trim().optional().nullable(),
        sizeId: z.number().int(),
        orderQty: z.number().int().min(0),
        prodQty: z.number().int().min(0),
        packQty: z.number().int().min(0).default(0),
        saleRate: z.union([z.string(), z.number()]).default("0"),
      })
    ),
  }),
  z.object({
    section: z.literal("consumption"),
    version: z.number().int(),
    rows: z.array(
      z.object({
        garmentTypeId: z.number().int().optional().nullable(),
        portionId: z.number().int().optional().nullable(),
        fabricId: z.number().int(),
        sizeId: z.number().int().optional().nullable(),
        knitDiaId: z.number().int().optional().nullable(),
        finishDiaId: z.number().int().optional().nullable(),
        greyGsm: z.number().int().optional().nullable(),
        finishGsm: z.number().int().optional().nullable(),
        pieceWeightGm: z.union([z.string(), z.number()]).default("0"),
        collarPieceWeightGm: z.union([z.string(), z.number()]).default("0"),
        gg: z.string().optional().nullable(),
        ll: z.string().optional().nullable(),
      })
    ),
  }),
  z.object({
    section: z.literal("programs_and_cmt"),
    version: z.number().int(),
    programs: z.array(
      z.object({
        processId: z.number().int(),
        portionId: z.number().int().optional().nullable(),
        fabricId: z.number().int().optional().nullable(),
        yarnCountId: z.number().int().optional().nullable(),
        colorId: z.number().int().optional().nullable(),
        knitDiaId: z.number().int().optional().nullable(),
        finishDiaId: z.number().int().optional().nullable(),
        greyGsm: z.number().int().optional().nullable(),
        finishGsm: z.number().int().optional().nullable(),
        reqKgs: z.union([z.string(), z.number()]).default("0"),
        lossPct: z.union([z.string(), z.number()]).default("0"),
      })
    ),
    cmtSequence: z.array(
      z.object({
        garmentTypeId: z.number().int().optional().nullable(),
        seqNo: z.number().int(),
        processId: z.number().int(),
        excessPct: z.union([z.string(), z.number()]).default("0"),
        ratePerPcs: z.union([z.string(), z.number()]).default("0"),
        rateType: z.string().default("PCS"),
      })
    ),
  }),
  z.object({
    section: z.literal("accessories"),
    version: z.number().int(),
    rows: z.array(
      z.object({
        garmentTypeId: z.number().int().optional().nullable(),
        accessoryGroupId: z.number().int().optional().nullable(),
        accessoryId: z.number().int(),
        isSizeWise: z.boolean().default(false),
        isColorWise: z.boolean().default(false),
        consumption: z.union([z.string(), z.number()]).default("1"),
        perPcs: z.number().int().default(1),
        excessPct: z.union([z.string(), z.number()]).default("0"),
        budgetRate: z.union([z.string(), z.number()]).default("0"),
      })
    ),
  }),
  z.object({
    section: z.literal("ta"),
    version: z.number().int(),
    rows: z.array(
      z.object({
        category: z.enum(["YARN_TO_FABRIC", "ACCESSORIES", "PRODUCTION"]),
        seqNo: z.number().int(),
        processId: z.number().int().optional().nullable(),
        description: z.string().min(1),
        requiredQty: z.union([z.string(), z.number()]).default("0"),
        uomId: z.number().int().optional().nullable(),
        plannedStart: z.string().optional().nullable(),
        plannedEnd: z.string().optional().nullable(),
        actualStart: z.string().optional().nullable(),
        actualEnd: z.string().optional().nullable(),
        status: z.enum(["PENDING", "IN_PROGRESS", "COMPLETED", "DELAYED"]).default("PENDING"),
        remarks: z.string().optional().nullable(),
      })
    ),
  }),
]);

export async function PUT(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requirePermission("03-merchandising", "orders", "edit");
    const { id } = await context.params;
    const orderId = Number(id);
    const body = putOrderSchema.parse(await req.json());

    const savedOrder = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(orders)
        .where(eq(orders.id, orderId))
        .limit(1);
      if (!existing) throw new Error("Order not found");

      const [settings] = await tx.select().from(appSettings).limit(1);
      if (
        settings?.lockOrdersOnBudget &&
        existing.budgetStatus === "APPROVED" &&
        body.section !== "ta"
      ) {
        throw new Error(
          "Order is locked because its Budget has been Approved. Reopen or adjust settings first."
        );
      }

      if (body.section === "header") {
        const updated = assertUpdatedRow(
          await tx
            .update(orders)
            .set({
              buyerRefNo: body.buyerRefNo || null,
              styleNo: body.styleNo,
              orderDate: body.orderDate,
              deliveryDate: body.deliveryDate,
              buyerId: body.buyerId,
              merchandiserId: body.merchandiserId || null,
              styleId: body.styleId || null,
              orderType: body.orderType,
              classification: body.classification,
              isExporter: body.classification === "EXPORT",
              deliveryTerms: body.deliveryTerms || null,
              prodExcessPct: String(body.prodExcessPct),
              cuffCollarExcessPct: String(body.cuffCollarExcessPct),
              cmtLossPct: String(body.cmtLossPct),
              saleRate: String(body.saleRate),
              currencyId: body.currencyId || null,
              conversionRate: String(body.conversionRate),
              status: body.status,
              remarks: body.remarks || null,
              version: existing.version + 1,
              updatedAt: new Date(),
              updatedBy: user.id,
            })
            .where(and(eq(orders.id, orderId), eq(orders.version, body.version)))
            .returning()
        );

        await recordAuditLog(
          {
            userId: user.id,
            username: user.username,
            action: "UPDATE",
            moduleCode: "03-merchandising",
            entityType: "orders",
            entityId: orderId,
            documentNo: updated.orderNo,
            beforeJson: existing,
            afterJson: updated,
            summary: `Updated order header ${updated.orderNo}`,
          },
          tx
        );
        return updated;
      }

      // Increment order version cleanly with optimistic lock check on child section saves
      let totalOrderQty = existing.totalOrderQty;
      let totalProdQty = existing.totalProdQty;
      if (body.section === "qty_matrix") {
        totalOrderQty = body.rows.reduce((s, r) => s + r.orderQty, 0);
        totalProdQty = body.rows.reduce((s, r) => s + r.prodQty, 0);
      }

      const bumped = assertUpdatedRow(
        await tx
          .update(orders)
          .set({
            totalOrderQty,
            totalProdQty,
            version: existing.version + 1,
            updatedAt: new Date(),
            updatedBy: user.id,
          })
          .where(and(eq(orders.id, orderId), eq(orders.version, body.version)))
          .returning()
      );

      if (body.section === "qty_matrix") {
        if (body.sizeIds) {
          await tx.delete(orderSizes).where(eq(orderSizes.orderId, orderId));
          for (let i = 0; i < body.sizeIds.length; i++) {
            await tx.insert(orderSizes).values({
              orderId,
              sortOrder: i + 1,
              sizeId: body.sizeIds[i],
            });
          }
        }
        if (body.garmentTypeIds) {
          await tx.delete(orderGarments).where(eq(orderGarments.orderId, orderId));
          for (let i = 0; i < body.garmentTypeIds.length; i++) {
            await tx.insert(orderGarments).values({
              orderId,
              sortOrder: i + 1,
              garmentTypeId: body.garmentTypeIds[i],
            });
          }
        }
        await tx.delete(orderQtyMatrix).where(eq(orderQtyMatrix.orderId, orderId));
        for (const r of body.rows) {
          const resolvedColorComboId = await resolveOrCreateMasterByName(
            tx,
            colorCombos,
            r.colorComboId,
            r.colorComboName
          );
          if (!resolvedColorComboId) {
            throw new Error("Color Combo is required for every matrix row");
          }
          await tx.insert(orderQtyMatrix).values({
            orderId,
            countryId: r.countryId || null,
            colorComboId: resolvedColorComboId,
            sizeId: r.sizeId,
            orderQty: r.orderQty,
            prodQty: r.prodQty,
            packQty: r.packQty,
            saleRate: String(r.saleRate),
            currencyId: existing.currencyId,
          });
        }
      } else if (body.section === "consumption") {
        await tx.delete(orderFabricConsumption).where(eq(orderFabricConsumption.orderId, orderId));
        for (const r of body.rows) {
          await tx.insert(orderFabricConsumption).values({
            orderId,
            garmentTypeId: r.garmentTypeId || null,
            portionId: r.portionId || null,
            fabricId: r.fabricId,
            sizeId: r.sizeId || null,
            knitDiaId: r.knitDiaId || null,
            finishDiaId: r.finishDiaId || null,
            greyGsm: r.greyGsm ?? null,
            finishGsm: r.finishGsm ?? null,
            pieceWeightGm: String(r.pieceWeightGm),
            collarPieceWeightGm: String(r.collarPieceWeightGm),
            gg: r.gg || null,
            ll: r.ll || null,
          });
        }
      } else if (body.section === "programs_and_cmt") {
        await tx.delete(orderYarnFabricPrograms).where(eq(orderYarnFabricPrograms.orderId, orderId));
        for (const p of body.programs) {
          await tx.insert(orderYarnFabricPrograms).values({
            orderId,
            processId: p.processId,
            portionId: p.portionId || null,
            fabricId: p.fabricId || null,
            yarnCountId: p.yarnCountId || null,
            colorId: p.colorId || null,
            knitDiaId: p.knitDiaId || null,
            finishDiaId: p.finishDiaId || null,
            greyGsm: p.greyGsm ?? null,
            finishGsm: p.finishGsm ?? null,
            reqKgs: String(p.reqKgs),
            lossPct: String(p.lossPct),
          });
        }
        await tx.delete(orderGarmentProcessSequence).where(eq(orderGarmentProcessSequence.orderId, orderId));
        for (const c of body.cmtSequence) {
          await tx.insert(orderGarmentProcessSequence).values({
            orderId,
            garmentTypeId: c.garmentTypeId || null,
            seqNo: c.seqNo,
            processId: c.processId,
            excessPct: String(c.excessPct),
            ratePerPcs: String(c.ratePerPcs),
            rateType: c.rateType,
          });
        }
      } else if (body.section === "accessories") {
        await tx.delete(orderAccessoryRequirements).where(eq(orderAccessoryRequirements.orderId, orderId));
        for (const a of body.rows) {
          await tx.insert(orderAccessoryRequirements).values({
            orderId,
            garmentTypeId: a.garmentTypeId || null,
            accessoryGroupId: a.accessoryGroupId || null,
            accessoryId: a.accessoryId,
            isSizeWise: a.isSizeWise,
            isColorWise: a.isColorWise,
            consumption: String(a.consumption),
            perPcs: a.perPcs,
            excessPct: String(a.excessPct),
            budgetRate: String(a.budgetRate),
          });
        }
      } else if (body.section === "ta") {
        await tx.delete(orderTaTasks).where(eq(orderTaTasks.orderId, orderId));
        for (const t of body.rows) {
          await tx.insert(orderTaTasks).values({
            orderId,
            category: t.category,
            seqNo: t.seqNo,
            processId: t.processId || null,
            description: t.description,
            requiredQty: String(t.requiredQty),
            uomId: t.uomId || null,
            plannedStart: t.plannedStart || null,
            plannedEnd: t.plannedEnd || null,
            actualStart: t.actualStart || null,
            actualEnd: t.actualEnd || null,
            status: t.status,
            remarks: t.remarks || null,
          });
        }
      }

      await recordAuditLog(
        {
          userId: user.id,
          username: user.username,
          action: "UPDATE",
          moduleCode: "03-merchandising",
          entityType: `orders:${body.section}`,
          entityId: orderId,
          documentNo: bumped.orderNo,
          afterJson: body,
          summary: `Updated ${body.section} on order ${bumped.orderNo}`,
        },
        tx
      );
      return bumped;
    });

    return NextResponse.json({ order: savedOrder });
  } catch (err) {
    return handleApiError(err);
  }
}

const archiveActionSchema = z.object({
  action: z.enum(["ARCHIVE", "RESTORE"]),
  version: z.number().int().optional(),
});

async function setOrderArchiveState(
  orderId: number,
  action: "ARCHIVE" | "RESTORE",
  version?: number
) {
  const user = await requireAuth();
  if (
    !hasPermission(user, "03-merchandising", "orders", "delete") &&
    !hasPermission(user, "03-merchandising", "orders", "edit")
  ) {
    throw new Error("FORBIDDEN");
  }

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);
    if (!existing) {
      throw new Error("Order not found");
    }

    const nextStatus =
      action === "ARCHIVE"
        ? "ARCHIVED"
        : existing.budgetStatus === "APPROVED"
          ? "CONFIRMED"
          : "DRAFT";

    const whereClause =
      version !== undefined
        ? and(eq(orders.id, orderId), eq(orders.version, version))
        : eq(orders.id, orderId);

    const updated = assertUpdatedRow(
      await tx
        .update(orders)
        .set({
          status: nextStatus,
          version: existing.version + 1,
          updatedAt: new Date(),
          updatedBy: user.id,
        })
        .where(whereClause)
        .returning()
    );

    await recordAuditLog(
      {
        userId: user.id,
        username: user.username,
        action: action === "ARCHIVE" ? "DELETE" : "REOPEN",
        moduleCode: "03-merchandising",
        entityType: "orders",
        entityId: orderId,
        documentNo: updated.orderNo,
        beforeJson: { status: existing.status, version: existing.version },
        afterJson: { status: updated.status, version: updated.version },
        summary:
          action === "ARCHIVE"
            ? `Archived order ${updated.orderNo}`
            : `Restored archived order ${updated.orderNo} (${updated.status})`,
      },
      tx
    );

    return updated;
  });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const orderId = Number(id);
    const body = archiveActionSchema.parse(await req.json());
    const updated = await setOrderArchiveState(orderId, body.action, body.version);
    return NextResponse.json({ order: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const orderId = Number(id);
    const { searchParams } = new URL(req.url);
    const versionParam = searchParams.get("version");
    let version = versionParam ? Number(versionParam) : undefined;
    if (version === undefined) {
      try {
        const raw = await req.json();
        if (raw && typeof raw.version === "number") version = raw.version;
      } catch {
        // Optional body
      }
    }
    const updated = await setOrderArchiveState(orderId, "ARCHIVE", version);
    return NextResponse.json({ order: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
