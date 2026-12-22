import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { generateDocumentNumber, getActiveFinancialYear } from "@/core/numbering";
import { handleApiError } from "@/core/http/apiResponse";
import {
  cuttingEntries,
  cuttingEntryFabrics,
  cuttingEntryPcs,
  cuttingPlanItems,
  cuttingPlans,
} from "@/modules/06-production-cmt/schema";
import { postPieceLedgerEntries } from "@/modules/06-production-cmt/pieceLedgerService";
import { postStockLedgerEntries } from "@/modules/05-procurement-stores/stockLedgerService";
import { garmentTypes, parties, processes } from "@/modules/02-masters/schema";
import { orders } from "@/modules/03-merchandising/schema";

export async function GET() {
  try {
    await requirePermission("06-production-cmt", "cutting", "view");
    const [plans, planItems, entries, entryFabrics, entryPcs] = await Promise.all([
      db
        .select({
          id: cuttingPlans.id,
          planNo: cuttingPlans.planNo,
          planDate: cuttingPlans.planDate,
          orderId: cuttingPlans.orderId,
          orderNo: orders.orderNo,
          styleNo: orders.styleNo,
          buyerCode: parties.code,
          buyerName: parties.name,
          garmentName: garmentTypes.name,
          status: cuttingPlans.status,
          remarks: cuttingPlans.remarks,
        })
        .from(cuttingPlans)
        .leftJoin(orders, eq(cuttingPlans.orderId, orders.id))
        .leftJoin(parties, eq(orders.buyerId, parties.id))
        .leftJoin(garmentTypes, eq(cuttingPlans.garmentTypeId, garmentTypes.id))
        .orderBy(desc(cuttingPlans.createdAt)),
      db.select().from(cuttingPlanItems),
      db
        .select({
          id: cuttingEntries.id,
          cutNo: cuttingEntries.cutNo,
          cutDate: cuttingEntries.cutDate,
          orderId: cuttingEntries.orderId,
          orderNo: orders.orderNo,
          styleNo: orders.styleNo,
          buyerCode: parties.code,
          buyerName: parties.name,
          garmentName: garmentTypes.name,
          isInside: cuttingEntries.isInside,
          remarks: cuttingEntries.remarks,
        })
        .from(cuttingEntries)
        .leftJoin(orders, eq(cuttingEntries.orderId, orders.id))
        .leftJoin(parties, eq(orders.buyerId, parties.id))
        .leftJoin(garmentTypes, eq(cuttingEntries.garmentTypeId, garmentTypes.id))
        .orderBy(desc(cuttingEntries.createdAt)),
      db.select().from(cuttingEntryFabrics),
      db.select().from(cuttingEntryPcs),
    ]);

    return NextResponse.json({
      plans: plans.map((p) => ({
        ...p,
        items: planItems.filter((i) => i.planId === p.id),
      })),
      entries: entries.map((e) => ({
        ...e,
        fabrics: entryFabrics.filter((f) => f.cuttingEntryId === e.id),
        pcs: entryPcs.filter((p) => p.cuttingEntryId === e.id),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const postCuttingSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("PLAN"),
    planDate: z.string(),
    orderId: z.number().int(),
    garmentTypeId: z.number().int().optional().nullable(),
    remarks: z.string().optional().nullable(),
    items: z
      .array(
        z.object({
          colorComboId: z.number().int().optional().nullable(),
          portionId: z.number().int().optional().nullable(),
          sizeId: z.number().int().optional().nullable(),
          actualPcsWeightGm: z.union([z.string(), z.number()]).default("0"),
          plannedPcs: z.number().int().min(1),
        })
      )
      .min(1),
  }),
  z.object({
    kind: z.literal("PRODUCTION"),
    cutDate: z.string(),
    orderId: z.number().int(),
    garmentTypeId: z.number().int().optional().nullable(),
    isInside: z.boolean().default(true),
    partyId: z.number().int().optional().nullable(),
    productionLineId: z.number().int().optional().nullable(),
    shiftId: z.number().int().optional().nullable(),
    locationId: z.number().int().optional().nullable(),
    remarks: z.string().optional().nullable(),
    fabrics: z
      .array(
        z.object({
          fabricId: z.number().int().optional().nullable(),
          yarnCountId: z.number().int().optional().nullable(),
          colorId: z.number().int().optional().nullable(),
          diaId: z.number().int().optional().nullable(),
          lotNo: z.string().optional().nullable(),
          usedRolls: z.number().int().default(0),
          usedKgs: z.union([z.string(), z.number()]).default("0"),
        })
      )
      .default([]),
    pcs: z
      .array(
        z.object({
          colorComboId: z.number().int().optional().nullable(),
          sizeId: z.number().int().optional().nullable(),
          cutQty: z.number().int().min(1),
        })
      )
      .min(1),
  }),
]);

export async function POST(req: Request) {
  try {
    const user = await requirePermission("06-production-cmt", "cutting", "create");
    const body = postCuttingSchema.parse(await req.json());

    if (body.kind === "PLAN") {
      const created = await db.transaction(async (tx) => {
        const fy = await getActiveFinancialYear(tx);
        const planNo = await generateDocumentNumber(tx, {
          unitId: user.unitId,
          financialYearId: fy.id,
          docType: "CUT_PLAN",
        });

        const [plan] = await tx
          .insert(cuttingPlans)
          .values({
            unitId: user.unitId,
            financialYearId: fy.id,
            planNo,
            planDate: body.planDate,
            orderId: body.orderId,
            garmentTypeId: body.garmentTypeId || null,
            remarks: body.remarks || null,
            createdBy: user.id,
          })
          .returning();

        for (const item of body.items) {
          await tx.insert(cuttingPlanItems).values({
            planId: plan.id,
            colorComboId: item.colorComboId || null,
            portionId: item.portionId || null,
            sizeId: item.sizeId || null,
            actualPcsWeightGm: String(item.actualPcsWeightGm),
            plannedPcs: item.plannedPcs,
          });
        }

        await recordAuditLog(
          {
            userId: user.id,
            username: user.username,
            action: "CREATE",
            moduleCode: "06-production-cmt",
            entityType: "cutting_plans",
            entityId: plan.id,
            documentNo: plan.planNo,
            afterJson: plan,
            summary: `Created cutting plan ${plan.planNo}`,
          },
          tx
        );
        return plan;
      });
      return NextResponse.json({ plan: created }, { status: 201 });
    }

    const createdEntry = await db.transaction(async (tx) => {
      const fy = await getActiveFinancialYear(tx);
      const cutNo = await generateDocumentNumber(tx, {
        unitId: user.unitId,
        financialYearId: fy.id,
        docType: "CUT_ENTRY",
      });

      const [entry] = await tx
        .insert(cuttingEntries)
        .values({
          unitId: user.unitId,
          financialYearId: fy.id,
          cutNo,
          cutDate: body.cutDate,
          orderId: body.orderId,
          garmentTypeId: body.garmentTypeId || null,
          isInside: body.isInside,
          partyId: body.partyId || null,
          productionLineId: body.productionLineId || null,
          shiftId: body.shiftId || null,
          locationId: body.locationId || null,
          remarks: body.remarks || null,
          createdBy: user.id,
        })
        .returning();

      const stockDeductions = [];
      for (const f of body.fabrics) {
        const kgs = Number(f.usedKgs || 0);
        await tx.insert(cuttingEntryFabrics).values({
          cuttingEntryId: entry.id,
          fabricId: f.fabricId || null,
          yarnCountId: f.yarnCountId || null,
          colorId: f.colorId || null,
          diaId: f.diaId || null,
          lotNo: f.lotNo || null,
          usedRolls: f.usedRolls,
          usedKgs: kgs.toFixed(3),
        });
        if (kgs > 0) {
          stockDeductions.push({
            unitId: user.unitId,
            financialYearId: fy.id,
            txnDate: body.cutDate,
            stockDomain: "DYED_FABRIC" as const,
            txnType: "STORE_ISSUE" as const,
            orderId: body.orderId,
            locationId: body.locationId || null,
            fabricId: f.fabricId || null,
            yarnCountId: f.yarnCountId || null,
            colorId: f.colorId || null,
            diaId: f.diaId || null,
            lotNo: f.lotNo || null,
            qtyDelta: -Math.abs(kgs),
            bagsRollsDelta: -Math.abs(f.usedRolls),
            refDocType: "CUT_ENTRY",
            refDocId: entry.id,
            refDocNo: entry.cutNo,
            remarks: `Fabric issued to Cutting ${entry.cutNo}`,
            createdBy: user.id,
          });
        }
      }
      await postStockLedgerEntries(tx, stockDeductions);

      const [cuttingProc] = await tx
        .select()
        .from(processes)
        .where(eq(processes.name, "Cutting"))
        .limit(1);

      const pieceCredits = [];
      for (const p of body.pcs) {
        await tx.insert(cuttingEntryPcs).values({
          cuttingEntryId: entry.id,
          colorComboId: p.colorComboId || null,
          sizeId: p.sizeId || null,
          cutQty: p.cutQty,
        });
        pieceCredits.push({
          unitId: user.unitId,
          financialYearId: fy.id,
          txnDate: body.cutDate,
          txnType: "CUTTING_PROD" as const,
          orderId: body.orderId,
          garmentTypeId: body.garmentTypeId || null,
          processId: cuttingProc?.id ?? null,
          colorComboId: p.colorComboId || null,
          sizeId: p.sizeId || null,
          qtyDelta: p.cutQty,
          refDocType: "CUT_ENTRY",
          refDocId: entry.id,
          refDocNo: entry.cutNo,
          createdBy: user.id,
        });
      }
      await postPieceLedgerEntries(tx, pieceCredits);

      await recordAuditLog(
        {
          userId: user.id,
          username: user.username,
          action: "CREATE",
          moduleCode: "06-production-cmt",
          entityType: "cutting_entries",
          entityId: entry.id,
          documentNo: entry.cutNo,
          afterJson: entry,
          summary: `Posted cutting production ${entry.cutNo} (+${pieceCredits.reduce((s, c) => s + c.qtyDelta, 0)} pcs)`,
        },
        tx
      );
      return entry;
    });

    return NextResponse.json({ entry: createdEntry }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
