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
  jobWorkDcItems,
  jobWorkDcPrograms,
  jobWorkDcs,
  yarnFabricPrograms,
} from "@/modules/04-yarn-fabric/schema";
import { postStockLedgerEntries } from "@/modules/05-procurement-stores/stockLedgerService";
import { parties, processes } from "@/modules/02-masters/schema";
import { orders } from "@/modules/03-merchandising/schema";

const orderBuyerAlias = alias(parties, "yfdc_order_buyer");
const fromPartyAlias = alias(parties, "yfdc_from_party");
const fromProcessAlias = alias(processes, "yfdc_from_process");

export async function GET() {
  try {
    await requirePermission("04-yarn-fabric", "dcs", "view");
    const rows = await db
      .select({
        id: jobWorkDcs.id,
        dcNo: jobWorkDcs.dcNo,
        dcDate: jobWorkDcs.dcDate,
        direction: jobWorkDcs.direction,
        partyDcNo: jobWorkDcs.partyDcNo,
        fromProcessId: jobWorkDcs.fromProcessId,
        fromProcessName: fromProcessAlias.name,
        fromPartyId: jobWorkDcs.fromPartyId,
        fromPartyName: fromPartyAlias.name,
        processId: jobWorkDcs.processId,
        processName: processes.name,
        partyId: jobWorkDcs.partyId,
        partyName: parties.name,
        programId: jobWorkDcs.programId,
        toProgramId: jobWorkDcs.toProgramId,
        orderId: jobWorkDcs.orderId,
        orderNo: orders.orderNo,
        styleNo: orders.styleNo,
        buyerCode: orderBuyerAlias.code,
        buyerName: orderBuyerAlias.name,
        stockDomain: jobWorkDcs.stockDomain,
        vehicleNo: jobWorkDcs.vehicleNo,
        status: jobWorkDcs.status,
      })
      .from(jobWorkDcs)
      .leftJoin(fromProcessAlias, eq(jobWorkDcs.fromProcessId, fromProcessAlias.id))
      .leftJoin(fromPartyAlias, eq(jobWorkDcs.fromPartyId, fromPartyAlias.id))
      .leftJoin(processes, eq(jobWorkDcs.processId, processes.id))
      .leftJoin(parties, eq(jobWorkDcs.partyId, parties.id))
      .leftJoin(orders, eq(jobWorkDcs.orderId, orders.id))
      .leftJoin(orderBuyerAlias, eq(orders.buyerId, orderBuyerAlias.id))
      .orderBy(desc(jobWorkDcs.createdAt));

    const items = await db.select().from(jobWorkDcItems);
    const progs = await db.select().from(jobWorkDcPrograms);

    return NextResponse.json({
      dcs: rows.map((d) => ({
        ...d,
        items: items.filter((i) => i.dcId === d.id),
        programs: progs.filter((p) => p.dcId === d.id),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const createDcSchema = z.object({
  dcDate: z.string(),
  direction: z.enum(["OUTWARD", "INWARD", "INTER_PROCESS"]).default("OUTWARD"),
  fromProcessId: z.number().int().optional().nullable(),
  fromPartyId: z.number().int().optional().nullable(),
  processId: z.number().int(),
  partyId: z.number().int(),
  programId: z.number().int().optional().nullable(),
  toProgramId: z.number().int().optional().nullable(),
  orderId: z.number().int().optional().nullable(),
  locationId: z.number().int().optional().nullable(),
  toLocationId: z.number().int().optional().nullable(),
  stockDomain: z.enum(["YARN", "GREY_FABRIC", "DYED_FABRIC"]).default("YARN"),
  partyDcNo: z.string().optional().nullable(),
  vehicleNo: z.string().optional().nullable(),
  deliveredBy: z.string().optional().nullable(),
  headLotNo: z.string().optional().nullable(),
  goodsValue: z.union([z.string(), z.number()]).default("0"),
  remarks: z.string().optional().nullable(),
  items: z
    .array(
      z.object({
        yarnCountId: z.number().int().optional().nullable(),
        yarnMillId: z.number().int().optional().nullable(),
        fabricId: z.number().int().optional().nullable(),
        colorId: z.number().int().optional().nullable(),
        diaId: z.number().int().optional().nullable(),
        lotNo: z.string().optional().nullable(),
        gsm: z.number().int().optional().nullable(),
        bagsOrRolls: z.number().int().default(0),
        cones: z.number().int().default(0),
        netWeightKgs: z.union([z.string(), z.number()]).default("0"),
        grossWeightKgs: z.union([z.string(), z.number()]).default("0"),
      })
    )
    .min(1),
  programs: z
    .array(
      z.object({
        fabricId: z.number().int().optional().nullable(),
        colorId: z.number().int().optional().nullable(),
        diaId: z.number().int().optional().nullable(),
        finishDiaId: z.number().int().optional().nullable(),
        greyGsm: z.number().int().optional().nullable(),
        finishGsm: z.number().int().optional().nullable(),
        gg: z.string().optional().nullable(),
        ll: z.string().optional().nullable(),
        progKgs: z.union([z.string(), z.number()]).default("0"),
        progPcs: z.number().int().default(0),
      })
    )
    .default([]),
});

export async function POST(req: Request) {
  try {
    const user = await requirePermission("04-yarn-fabric", "dcs", "create");
    const body = createDcSchema.parse(await req.json());

    const created = await db.transaction(async (tx) => {
      const fy = await getActiveFinancialYear(tx);
      const dcNo = await generateDocumentNumber(tx, {
        unitId: user.unitId,
        financialYearId: fy.id,
        docType: "DC",
      });

      const isInward = body.direction === "INWARD";
      const isInterProcess = body.direction === "INTER_PROCESS";
      if (isInterProcess && (!body.fromPartyId || !body.fromProcessId)) {
        throw new Error("From Process and From Job Worker are required for inter-process transfers.");
      }

      const [dc] = await tx
        .insert(jobWorkDcs)
        .values({
          unitId: user.unitId,
          financialYearId: fy.id,
          dcNo,
          dcDate: body.dcDate,
          direction: body.direction,
          fromProcessId: isInterProcess ? body.fromProcessId || null : null,
          fromPartyId: isInterProcess ? body.fromPartyId || null : null,
          processId: body.processId,
          partyId: body.partyId,
          programId: body.programId || null,
          toProgramId: isInterProcess ? body.toProgramId || null : null,
          orderId: body.orderId || null,
          locationId: isInterProcess ? null : body.locationId || null,
          toLocationId: isInterProcess ? null : body.toLocationId || null,
          stockDomain: body.stockDomain,
          partyDcNo: body.partyDcNo || null,
          vehicleNo: body.vehicleNo || null,
          deliveredBy: body.deliveredBy || null,
          headLotNo: body.headLotNo || null,
          goodsValue: String(body.goodsValue ?? "0"),
          status: isInward ? "RECEIVED" : isInterProcess ? "TRANSFERRED" : "ISSUED",
          remarks: body.remarks || null,
          createdBy: user.id,
          updatedBy: user.id,
        })
        .returning();

      const ledgerEntries = [];
      for (const item of body.items) {
        await tx.insert(jobWorkDcItems).values({
          dcId: dc.id,
          orderId: body.orderId || null,
          yarnCountId: item.yarnCountId || null,
          yarnMillId: item.yarnMillId || null,
          fabricId: item.fabricId || null,
          colorId: item.colorId || null,
          diaId: item.diaId || null,
          lotNo: item.lotNo || body.headLotNo || null,
          gsm: item.gsm ?? null,
          bagsOrRolls: item.bagsOrRolls,
          cones: item.cones,
          netWeightKgs: String(item.netWeightKgs),
          grossWeightKgs: String(item.grossWeightKgs),
        });

        const qty = Number(item.netWeightKgs || 0);
        if (qty > 0) {
          if (isInterProcess) {
            // Offsetting contractor-to-contractor transfer entries keep factory warehouse stock unchanged
            ledgerEntries.push(
              {
                unitId: user.unitId,
                financialYearId: fy.id,
                txnDate: body.dcDate,
                stockDomain: body.stockDomain,
                txnType: "INTER_PROCESS_OUT" as const,
                orderId: body.orderId || null,
                locationId: null,
                partyId: body.fromPartyId || null,
                processId: body.fromProcessId || null,
                yarnCountId: item.yarnCountId || null,
                yarnMillId: item.yarnMillId || null,
                fabricId: item.fabricId || null,
                colorId: item.colorId || null,
                diaId: item.diaId || null,
                lotNo: item.lotNo || body.headLotNo || null,
                gsm: item.gsm ?? null,
                qtyDelta: -Math.abs(qty),
                bagsRollsDelta: -Math.abs(item.bagsOrRolls),
                refDocType: "DC",
                refDocId: dc.id,
                refDocNo: dc.dcNo,
                remarks: `Inter-process transfer out via ${dc.dcNo}`,
                createdBy: user.id,
              },
              {
                unitId: user.unitId,
                financialYearId: fy.id,
                txnDate: body.dcDate,
                stockDomain: body.stockDomain,
                txnType: "INTER_PROCESS_IN" as const,
                orderId: body.orderId || null,
                locationId: null,
                partyId: body.partyId,
                processId: body.processId,
                yarnCountId: item.yarnCountId || null,
                yarnMillId: item.yarnMillId || null,
                fabricId: item.fabricId || null,
                colorId: item.colorId || null,
                diaId: item.diaId || null,
                lotNo: item.lotNo || body.headLotNo || null,
                gsm: item.gsm ?? null,
                qtyDelta: Math.abs(qty),
                bagsRollsDelta: Math.abs(item.bagsOrRolls),
                refDocType: "DC",
                refDocId: dc.id,
                refDocNo: dc.dcNo,
                remarks: `Inter-process transfer in via ${dc.dcNo}`,
                createdBy: user.id,
              }
            );
          } else {
            ledgerEntries.push({
              unitId: user.unitId,
              financialYearId: fy.id,
              txnDate: body.dcDate,
              stockDomain: body.stockDomain,
              txnType: (isInward ? "JOB_RECEIPT_GRN" : "JOB_ISSUE_DC") as
                | "JOB_RECEIPT_GRN"
                | "JOB_ISSUE_DC",
              orderId: body.orderId || null,
              locationId: (isInward ? body.toLocationId || body.locationId : body.locationId) || null,
              partyId: body.partyId,
              processId: body.processId,
              yarnCountId: item.yarnCountId || null,
              yarnMillId: item.yarnMillId || null,
              fabricId: item.fabricId || null,
              colorId: item.colorId || null,
              diaId: item.diaId || null,
              lotNo: item.lotNo || body.headLotNo || null,
              gsm: item.gsm ?? null,
              qtyDelta: isInward ? Math.abs(qty) : -Math.abs(qty),
              bagsRollsDelta: isInward
                ? Math.abs(item.bagsOrRolls)
                : -Math.abs(item.bagsOrRolls),
              refDocType: "DC",
              refDocId: dc.id,
              refDocNo: dc.dcNo,
              remarks: isInward
                ? `Received from job work via ${dc.dcNo}`
                : `Issued for job work via ${dc.dcNo}`,
              createdBy: user.id,
            });
          }
        }
      }

      for (const p of body.programs) {
        await tx.insert(jobWorkDcPrograms).values({
          dcId: dc.id,
          fabricId: p.fabricId || null,
          colorId: p.colorId || null,
          diaId: p.diaId || null,
          finishDiaId: p.finishDiaId || null,
          greyGsm: p.greyGsm ?? null,
          finishGsm: p.finishGsm ?? null,
          gg: p.gg || null,
          ll: p.ll || null,
          progKgs: String(p.progKgs),
          progPcs: p.progPcs,
        });
      }

      await postStockLedgerEntries(tx, ledgerEntries);

      if (body.programId) {
        await tx
          .update(yarnFabricPrograms)
          .set({
            status: isInward || isInterProcess ? "PARTIAL" : "ISSUED",
            updatedAt: new Date(),
            updatedBy: user.id,
          })
          .where(eq(yarnFabricPrograms.id, body.programId));
      }

      if (isInterProcess && body.toProgramId) {
        await tx
          .update(yarnFabricPrograms)
          .set({
            status: "ISSUED",
            updatedAt: new Date(),
            updatedBy: user.id,
          })
          .where(eq(yarnFabricPrograms.id, body.toProgramId));
      }

      await recordAuditLog(
        {
          userId: user.id,
          username: user.username,
          action: "CREATE",
          moduleCode: "04-yarn-fabric",
          entityType: "job_work_dcs",
          entityId: dc.id,
          documentNo: dc.dcNo,
          afterJson: dc,
          summary: `${isInterProcess ? "Inter-Process Transfer" : isInward ? "Received Inward" : "Issued Outward"} Job-Work DC ${dc.dcNo} and posted ${ledgerEntries.length} stock ledger entries`,
        },
        tx
      );
      return dc;
    });

    return NextResponse.json({ dc: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
