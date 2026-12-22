import { NextResponse } from "next/server";
import { and, desc, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { assertUpdatedRow } from "@/core/db/concurrency";
import { handleApiError } from "@/core/http/apiResponse";
import {
  orderBudgets,
  orderCmtBudgetLines,
  orderCommercialBudgetLines,
  orderFabricBudgetLines,
  orders,
} from "@/modules/03-merchandising/schema";
import { parties } from "@/modules/02-masters/schema";

export async function GET() {
  try {
    await requirePermission("03-merchandising", "budgets", "view");
    const rows = await db
      .select({
        id: orderBudgets.id,
        orderId: orders.id,
        orderNo: orders.orderNo,
        styleNo: orders.styleNo,
        buyerCode: parties.code,
        buyerName: parties.name,
        totalOrderQty: orders.totalOrderQty,
        status: orderBudgets.status,
        totalSalesValue: orderBudgets.totalSalesValue,
        totalBudgetCost: orderBudgets.totalBudgetCost,
        estimatedProfit: orderBudgets.estimatedProfit,
        approvedAt: orderBudgets.approvedAt,
        version: orderBudgets.version,
        updatedAt: orderBudgets.updatedAt,
      })
      .from(orderBudgets)
      .innerJoin(orders, eq(orderBudgets.orderId, orders.id))
      .leftJoin(parties, eq(orders.buyerId, parties.id))
      .where(ne(orders.status, "ARCHIVED"))
      .orderBy(desc(orderBudgets.updatedAt));

    return NextResponse.json({ budgets: rows });
  } catch (err) {
    return handleApiError(err);
  }
}

const saveBudgetSchema = z.object({
  orderId: z.number().int(),
  version: z.number().int().optional(),
  fabricLines: z
    .array(
      z.object({
        processId: z.number().int().optional().nullable(),
        yarnCountId: z.number().int().optional().nullable(),
        colorId: z.number().int().optional().nullable(),
        fabricId: z.number().int().optional().nullable(),
        diaId: z.number().int().optional().nullable(),
        uomId: z.number().int().optional().nullable(),
        budgetQty: z.union([z.string(), z.number()]).default("0"),
        rate: z.union([z.string(), z.number()]).default("0"),
        perUnit: z.number().int().default(1),
      })
    )
    .default([]),
  cmtLines: z
    .array(
      z.object({
        garmentTypeId: z.number().int().optional().nullable(),
        processId: z.number().int(),
        colorComboId: z.number().int().optional().nullable(),
        qty: z.number().int().default(0),
        rate: z.union([z.string(), z.number()]).default("0"),
      })
    )
    .default([]),
  commercialLines: z
    .array(
      z.object({
        commercialHeadId: z.number().int(),
        ratePerPcs: z.union([z.string(), z.number()]).default("0"),
        amount: z.union([z.string(), z.number()]).default("0"),
      })
    )
    .default([]),
});

export async function PUT(req: Request) {
  try {
    const user = await requirePermission("03-merchandising", "budgets", "edit");
    const body = saveBudgetSchema.parse(await req.json());

    const result = await db.transaction(async (tx) => {
      const [order] = await tx
        .select()
        .from(orders)
        .where(eq(orders.id, body.orderId))
        .limit(1);
      if (!order) throw new Error("Order not found");

      const salesVal =
        Number(order.totalOrderQty) *
        Number(order.saleRate) *
        Number(order.conversionRate || 1);

      let totalCost = 0;
      const fabLinesComputed = body.fabricLines.map((l, idx) => {
        const amt = (Number(l.budgetQty) * Number(l.rate)) / (l.perUnit || 1);
        totalCost += amt;
        return { ...l, seqNo: idx + 1, amount: amt.toFixed(2) };
      });
      const cmtLinesComputed = body.cmtLines.map((l) => {
        const amt = Number(l.qty) * Number(l.rate);
        totalCost += amt;
        return { ...l, amount: amt.toFixed(2) };
      });
      const comLinesComputed = body.commercialLines.map((l) => {
        const amt =
          Number(l.amount) > 0
            ? Number(l.amount)
            : Number(order.totalOrderQty) * Number(l.ratePerPcs);
        totalCost += amt;
        return { ...l, amount: amt.toFixed(2) };
      });

      const profit = salesVal - totalCost;

      let [existing] = await tx
        .select()
        .from(orderBudgets)
        .where(eq(orderBudgets.orderId, order.id))
        .limit(1);

      if (!existing) {
        [existing] = await tx
          .insert(orderBudgets)
          .values({
            orderId: order.id,
            unitId: user.unitId,
            status: "DRAFT",
            totalSalesValue: salesVal.toFixed(2),
            totalBudgetCost: totalCost.toFixed(2),
            estimatedProfit: profit.toFixed(2),
            createdBy: user.id,
            updatedBy: user.id,
          })
          .returning();
      } else {
        if (existing.status === "APPROVED") {
          throw new Error("Approved budget cannot be edited directly.");
        }
        const expectedVersion = body.version ?? existing.version;
        const rows = await tx
          .update(orderBudgets)
          .set({
            totalSalesValue: salesVal.toFixed(2),
            totalBudgetCost: totalCost.toFixed(2),
            estimatedProfit: profit.toFixed(2),
            version: existing.version + 1,
            updatedAt: new Date(),
            updatedBy: user.id,
          })
          .where(
            and(
              eq(orderBudgets.id, existing.id),
              eq(orderBudgets.version, expectedVersion)
            )
          )
          .returning();
        existing = assertUpdatedRow(rows);
      }

      await tx.delete(orderFabricBudgetLines).where(eq(orderFabricBudgetLines.budgetId, existing.id));
      for (const l of fabLinesComputed) {
        await tx.insert(orderFabricBudgetLines).values({
          budgetId: existing.id,
          seqNo: l.seqNo,
          processId: l.processId || null,
          yarnCountId: l.yarnCountId || null,
          colorId: l.colorId || null,
          fabricId: l.fabricId || null,
          diaId: l.diaId || null,
          uomId: l.uomId || null,
          budgetQty: String(l.budgetQty),
          rate: String(l.rate),
          perUnit: l.perUnit,
          amount: l.amount,
        });
      }

      await tx.delete(orderCmtBudgetLines).where(eq(orderCmtBudgetLines.budgetId, existing.id));
      for (const l of cmtLinesComputed) {
        await tx.insert(orderCmtBudgetLines).values({
          budgetId: existing.id,
          garmentTypeId: l.garmentTypeId || null,
          processId: l.processId,
          colorComboId: l.colorComboId || null,
          qty: l.qty,
          rate: String(l.rate),
          amount: l.amount,
        });
      }

      await tx.delete(orderCommercialBudgetLines).where(eq(orderCommercialBudgetLines.budgetId, existing.id));
      for (const l of comLinesComputed) {
        await tx.insert(orderCommercialBudgetLines).values({
          budgetId: existing.id,
          commercialHeadId: l.commercialHeadId,
          ratePerPcs: String(l.ratePerPcs),
          amount: l.amount,
        });
      }

      await tx
        .update(orders)
        .set({ budgetStatus: existing.status })
        .where(eq(orders.id, order.id));

      await recordAuditLog(
        {
          userId: user.id,
          username: user.username,
          action: "UPDATE",
          moduleCode: "03-merchandising",
          entityType: "order_budgets",
          entityId: existing.id,
          documentNo: order.orderNo,
          afterJson: existing,
          summary: `Saved costing budget for ${order.orderNo}`,
        },
        tx
      );

      return existing;
    });

    return NextResponse.json({ budget: result });
  } catch (err) {
    return handleApiError(err);
  }
}

const workflowSchema = z.object({
  orderId: z.number().int(),
  action: z.enum(["SUBMIT", "APPROVE", "REJECT", "REOPEN"]),
  reason: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const body = workflowSchema.parse(await req.json());
    const permAction =
      body.action === "APPROVE" || body.action === "REJECT" || body.action === "REOPEN"
        ? "approve"
        : "edit";
    const user = await requirePermission("03-merchandising", "budgets", permAction);

    const updated = await db.transaction(async (tx) => {
      const [order] = await tx
        .select()
        .from(orders)
        .where(eq(orders.id, body.orderId))
        .limit(1);
      if (!order) throw new Error("Order not found");

      const [budget] = await tx
        .select()
        .from(orderBudgets)
        .where(eq(orderBudgets.orderId, body.orderId))
        .limit(1);
      if (!budget) throw new Error("Save budget lines before submitting.");

      const nextStatus =
        body.action === "SUBMIT"
          ? "SUBMITTED"
          : body.action === "APPROVE"
          ? "APPROVED"
          : body.action === "REJECT"
          ? "REJECTED"
          : "DRAFT";

      const [saved] = await tx
        .update(orderBudgets)
        .set({
          status: nextStatus,
          approvedBy: body.action === "APPROVE" ? user.id : null,
          approvedAt: body.action === "APPROVE" ? new Date() : null,
          rejectionReason: body.action === "REJECT" ? body.reason ?? "Rejected" : null,
          version: budget.version + 1,
          updatedAt: new Date(),
          updatedBy: user.id,
        })
        .where(eq(orderBudgets.id, budget.id))
        .returning();

      await tx
        .update(orders)
        .set({ budgetStatus: nextStatus })
        .where(eq(orders.id, order.id));

      await recordAuditLog(
        {
          userId: user.id,
          username: user.username,
          action:
            body.action === "APPROVE"
              ? "APPROVE"
              : body.action === "REJECT"
              ? "REJECT"
              : body.action === "REOPEN"
              ? "REOPEN"
              : "UPDATE",
          moduleCode: "03-merchandising",
          entityType: "order_budgets",
          entityId: saved.id,
          documentNo: order.orderNo,
          beforeJson: budget,
          afterJson: saved,
          summary: `Budget ${nextStatus} for ${order.orderNo}`,
        },
        tx
      );

      return saved;
    });

    return NextResponse.json({ budget: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
