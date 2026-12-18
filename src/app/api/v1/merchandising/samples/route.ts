import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { assertUpdatedRow } from "@/core/db/concurrency";
import { generateDocumentNumber, getActiveFinancialYear } from "@/core/numbering";
import { handleApiError } from "@/core/http/apiResponse";
import {
  sampleFabricRequirements,
  sampleOrders,
  sampleProcessSequences,
  sampleYarnCounts,
} from "@/modules/03-merchandising/schema";
import { parties, styles } from "@/modules/02-masters/schema";

export async function GET() {
  try {
    await requirePermission("03-merchandising", "samples", "view");
    const rows = await db
      .select({
        id: sampleOrders.id,
        sampleNo: sampleOrders.sampleNo,
        sampleDate: sampleOrders.sampleDate,
        targetDate: sampleOrders.targetDate,
        buyerId: sampleOrders.buyerId,
        buyerName: parties.name,
        merchandiserId: sampleOrders.merchandiserId,
        styleId: sampleOrders.styleId,
        styleName: styles.name,
        styleNo: sampleOrders.styleNo,
        status: sampleOrders.status,
        remarks: sampleOrders.remarks,
        version: sampleOrders.version,
        createdAt: sampleOrders.createdAt,
      })
      .from(sampleOrders)
      .leftJoin(parties, eq(sampleOrders.buyerId, parties.id))
      .leftJoin(styles, eq(sampleOrders.styleId, styles.id))
      .orderBy(desc(sampleOrders.createdAt));

    const fabReqs = await db.select().from(sampleFabricRequirements);
    const yarnMix = await db.select().from(sampleYarnCounts);
    const seqs = await db.select().from(sampleProcessSequences);

    const enriched = rows.map((r) => ({
      ...r,
      fabricRequirements: fabReqs.filter((f) => f.sampleOrderId === r.id),
      yarnCounts: yarnMix.filter((y) => y.sampleOrderId === r.id),
      processSequences: seqs.filter((s) => s.sampleOrderId === r.id),
    }));

    return NextResponse.json({ samples: enriched });
  } catch (err) {
    return handleApiError(err);
  }
}

const samplePayloadSchema = z.object({
  id: z.number().int().optional(),
  version: z.number().int().optional(),
  sampleDate: z.string(),
  buyerId: z.number().int(),
  merchandiserId: z.number().int().optional().nullable(),
  styleId: z.number().int().optional().nullable(),
  styleNo: z.string().trim().optional().nullable(),
  targetDate: z.string().optional().nullable(),
  status: z.enum(["OPEN", "IN_PROGRESS", "APPROVED", "CANCELLED"]).default("OPEN"),
  remarks: z.string().optional().nullable(),
  fabricRequirements: z
    .array(
      z.object({
        fabricId: z.number().int().optional().nullable(),
        content: z.string().optional().nullable(),
        knitDiaId: z.number().int().optional().nullable(),
        finishDiaId: z.number().int().optional().nullable(),
        colorId: z.number().int().optional().nullable(),
        reqKgs: z.union([z.string(), z.number()]).default("0"),
        knitGsm: z.number().int().optional().nullable(),
        finishGsm: z.number().int().optional().nullable(),
        isDyed: z.boolean().default(false),
      })
    )
    .default([]),
  yarnCounts: z
    .array(
      z.object({
        yarnCountId: z.number().int(),
        colorId: z.number().int().optional().nullable(),
        blendPct: z.union([z.string(), z.number()]).default("100"),
      })
    )
    .default([]),
  processSequences: z
    .array(
      z.object({
        processId: z.number().int(),
        lossPct: z.union([z.string(), z.number()]).default("0"),
      })
    )
    .default([]),
});

export async function POST(req: Request) {
  try {
    const user = await requirePermission("03-merchandising", "samples", "create");
    const body = samplePayloadSchema.parse(await req.json());

    const created = await db.transaction(async (tx) => {
      const fy = await getActiveFinancialYear(tx);
      const sampleNo = await generateDocumentNumber(tx, {
        unitId: user.unitId,
        financialYearId: fy.id,
        docType: "SAMPLE",
      });

      const [sample] = await tx
        .insert(sampleOrders)
        .values({
          unitId: user.unitId,
          financialYearId: fy.id,
          sampleNo,
          sampleDate: body.sampleDate,
          buyerId: body.buyerId,
          merchandiserId: body.merchandiserId || null,
          styleId: body.styleId || null,
          styleNo: body.styleNo || null,
          targetDate: body.targetDate || null,
          status: body.status,
          remarks: body.remarks || null,
          createdBy: user.id,
          updatedBy: user.id,
        })
        .returning();

      for (let i = 0; i < body.fabricRequirements.length; i++) {
        const f = body.fabricRequirements[i];
        await tx.insert(sampleFabricRequirements).values({
          sampleOrderId: sample.id,
          seqNo: i + 1,
          fabricId: f.fabricId || null,
          content: f.content || null,
          knitDiaId: f.knitDiaId || null,
          finishDiaId: f.finishDiaId || null,
          colorId: f.colorId || null,
          reqKgs: String(f.reqKgs ?? 0),
          knitGsm: f.knitGsm ?? null,
          finishGsm: f.finishGsm ?? null,
          isDyed: f.isDyed,
        });
      }

      for (let i = 0; i < body.yarnCounts.length; i++) {
        const y = body.yarnCounts[i];
        await tx.insert(sampleYarnCounts).values({
          sampleOrderId: sample.id,
          seqNo: i + 1,
          yarnCountId: y.yarnCountId,
          colorId: y.colorId || null,
          blendPct: String(y.blendPct ?? 100),
        });
      }

      for (let i = 0; i < body.processSequences.length; i++) {
        const p = body.processSequences[i];
        await tx.insert(sampleProcessSequences).values({
          sampleOrderId: sample.id,
          seqNo: i + 1,
          processId: p.processId,
          lossPct: String(p.lossPct ?? 0),
        });
      }

      await recordAuditLog(
        {
          userId: user.id,
          username: user.username,
          action: "CREATE",
          moduleCode: "03-merchandising",
          entityType: "sample_orders",
          entityId: sample.id,
          documentNo: sample.sampleNo,
          afterJson: sample,
          summary: `Created sample order ${sample.sampleNo}`,
        },
        tx
      );
      return sample;
    });

    return NextResponse.json({ sample: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: Request) {
  try {
    const user = await requirePermission("03-merchandising", "samples", "edit");
    const body = samplePayloadSchema
      .extend({ id: z.number().int(), version: z.number().int() })
      .parse(await req.json());

    const updated = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(sampleOrders)
        .where(eq(sampleOrders.id, body.id))
        .limit(1);
      if (!existing) throw new Error("Sample order not found");

      const rows = await tx
        .update(sampleOrders)
        .set({
          sampleDate: body.sampleDate,
          buyerId: body.buyerId,
          merchandiserId: body.merchandiserId || null,
          styleId: body.styleId || null,
          styleNo: body.styleNo || null,
          targetDate: body.targetDate || null,
          status: body.status,
          remarks: body.remarks || null,
          version: existing.version + 1,
          updatedAt: new Date(),
          updatedBy: user.id,
        })
        .where(
          and(
            eq(sampleOrders.id, body.id),
            eq(sampleOrders.version, body.version)
          )
        )
        .returning();

      const saved = assertUpdatedRow(rows);

      await tx
        .delete(sampleFabricRequirements)
        .where(eq(sampleFabricRequirements.sampleOrderId, saved.id));
      for (let i = 0; i < body.fabricRequirements.length; i++) {
        const f = body.fabricRequirements[i];
        await tx.insert(sampleFabricRequirements).values({
          sampleOrderId: saved.id,
          seqNo: i + 1,
          fabricId: f.fabricId || null,
          content: f.content || null,
          knitDiaId: f.knitDiaId || null,
          finishDiaId: f.finishDiaId || null,
          colorId: f.colorId || null,
          reqKgs: String(f.reqKgs ?? 0),
          knitGsm: f.knitGsm ?? null,
          finishGsm: f.finishGsm ?? null,
          isDyed: f.isDyed,
        });
      }

      await recordAuditLog(
        {
          userId: user.id,
          username: user.username,
          action: "UPDATE",
          moduleCode: "03-merchandising",
          entityType: "sample_orders",
          entityId: saved.id,
          documentNo: saved.sampleNo,
          beforeJson: existing,
          afterJson: saved,
          summary: `Updated sample order ${saved.sampleNo}`,
        },
        tx
      );
      return saved;
    });

    return NextResponse.json({ sample: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
