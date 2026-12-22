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
  yarnFabricProgramItems,
  yarnFabricPrograms,
} from "@/modules/04-yarn-fabric/schema";
import { parties, processes } from "@/modules/02-masters/schema";
import { orders } from "@/modules/03-merchandising/schema";

const orderBuyerAlias = alias(parties, "prg_order_buyer");

export async function GET() {
  try {
    await requirePermission("04-yarn-fabric", "programs", "view");
    const rows = await db
      .select({
        id: yarnFabricPrograms.id,
        programNo: yarnFabricPrograms.programNo,
        programDate: yarnFabricPrograms.programDate,
        orderId: yarnFabricPrograms.orderId,
        orderNo: orders.orderNo,
        styleNo: orders.styleNo,
        buyerCode: orderBuyerAlias.code,
        buyerName: orderBuyerAlias.name,
        processId: yarnFabricPrograms.processId,
        processName: processes.name,
        partyId: yarnFabricPrograms.partyId,
        partyName: parties.name,
        isSpecialReq: yarnFabricPrograms.isSpecialReq,
        status: yarnFabricPrograms.status,
        remarks: yarnFabricPrograms.remarks,
        version: yarnFabricPrograms.version,
      })
      .from(yarnFabricPrograms)
      .leftJoin(orders, eq(yarnFabricPrograms.orderId, orders.id))
      .leftJoin(orderBuyerAlias, eq(orders.buyerId, orderBuyerAlias.id))
      .leftJoin(processes, eq(yarnFabricPrograms.processId, processes.id))
      .leftJoin(parties, eq(yarnFabricPrograms.partyId, parties.id))
      .orderBy(desc(yarnFabricPrograms.createdAt));

    const items = await db.select().from(yarnFabricProgramItems);
    return NextResponse.json({
      programs: rows.map((p) => ({
        ...p,
        items: items.filter((i) => i.programId === p.id),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const createProgramSchema = z.object({
  programDate: z.string(),
  orderId: z.number().int().optional().nullable(),
  processId: z.number().int(),
  partyId: z.number().int().optional().nullable(),
  isSpecialReq: z.boolean().default(false),
  reason: z.string().optional().nullable(),
  remarks: z.string().optional().nullable(),
  items: z
    .array(
      z.object({
        fabricId: z.number().int().optional().nullable(),
        yarnCountId: z.number().int().optional().nullable(),
        colorId: z.number().int().optional().nullable(),
        diaId: z.number().int().optional().nullable(),
        gsm: z.number().int().optional().nullable(),
        gg: z.string().optional().nullable(),
        ll: z.string().optional().nullable(),
        progKgs: z.union([z.string(), z.number()]).default("0"),
        progPcs: z.number().int().default(0),
        rate: z.union([z.string(), z.number()]).default("0"),
      })
    )
    .min(1),
});

export async function POST(req: Request) {
  try {
    const user = await requirePermission("04-yarn-fabric", "programs", "create");
    const body = createProgramSchema.parse(await req.json());

    const created = await db.transaction(async (tx) => {
      const fy = await getActiveFinancialYear(tx);
      const programNo = await generateDocumentNumber(tx, {
        unitId: user.unitId,
        financialYearId: fy.id,
        docType: "PROGRAM",
      });

      const [prog] = await tx
        .insert(yarnFabricPrograms)
        .values({
          unitId: user.unitId,
          financialYearId: fy.id,
          programNo,
          programDate: body.programDate,
          orderId: body.orderId || null,
          processId: body.processId,
          partyId: body.partyId || null,
          isSpecialReq: body.isSpecialReq,
          reason: body.reason || null,
          status: "OPEN",
          remarks: body.remarks || null,
          createdBy: user.id,
          updatedBy: user.id,
        })
        .returning();

      for (const item of body.items) {
        await tx.insert(yarnFabricProgramItems).values({
          programId: prog.id,
          orderId: body.orderId || null,
          fabricId: item.fabricId || null,
          yarnCountId: item.yarnCountId || null,
          colorId: item.colorId || null,
          diaId: item.diaId || null,
          gsm: item.gsm ?? null,
          gg: item.gg || null,
          ll: item.ll || null,
          progKgs: String(item.progKgs),
          progPcs: item.progPcs,
          rate: String(item.rate),
        });
      }

      await recordAuditLog(
        {
          userId: user.id,
          username: user.username,
          action: "CREATE",
          moduleCode: "04-yarn-fabric",
          entityType: "yarn_fabric_programs",
          entityId: prog.id,
          documentNo: prog.programNo,
          afterJson: prog,
          summary: `Created processing program ${prog.programNo}`,
        },
        tx
      );
      return prog;
    });

    return NextResponse.json({ program: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
