import { NextResponse } from "next/server";
import { desc, eq, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { generateDocumentNumber, getActiveFinancialYear } from "@/core/numbering";
import { handleApiError } from "@/core/http/apiResponse";
import {
  pieceLedger,
  pieceMovementItems,
  pieceMovements,
} from "@/modules/06-production-cmt/schema";
import { postPieceLedgerEntries } from "@/modules/06-production-cmt/pieceLedgerService";
import {
  colorCombos,
  parties,
  processes,
  productionLines,
  sizes,
} from "@/modules/02-masters/schema";
import { orders } from "@/modules/03-merchandising/schema";

const orderBuyerAlias = alias(parties, "pcs_order_buyer");
const fromPartyAlias = alias(parties, "pcs_from_party");
const fromProcessAlias = alias(processes, "pcs_from_process");

export async function GET() {
  try {
    await requirePermission("06-production-cmt", "pieces", "view");
    const [docs, items, wipBalances] = await Promise.all([
      db
        .select({
          id: pieceMovements.id,
          docNo: pieceMovements.docNo,
          docDate: pieceMovements.docDate,
          movementType: pieceMovements.movementType,
          isInside: pieceMovements.isInside,
          fromPartyName: fromPartyAlias.name,
          partyName: parties.name,
          lineName: productionLines.name,
          orderNo: orders.orderNo,
          styleNo: orders.styleNo,
          buyerCode: orderBuyerAlias.code,
          buyerName: orderBuyerAlias.name,
          fromProcessName: fromProcessAlias.name,
          toProcessName: processes.name,
          bundles: pieceMovements.bundles,
          weightKgs: pieceMovements.weightKgs,
          bundleCode: pieceMovements.bundleCode,
        })
        .from(pieceMovements)
        .leftJoin(fromPartyAlias, eq(pieceMovements.fromPartyId, fromPartyAlias.id))
        .leftJoin(parties, eq(pieceMovements.partyId, parties.id))
        .leftJoin(productionLines, eq(pieceMovements.productionLineId, productionLines.id))
        .leftJoin(orders, eq(pieceMovements.orderId, orders.id))
        .leftJoin(orderBuyerAlias, eq(orders.buyerId, orderBuyerAlias.id))
        .leftJoin(fromProcessAlias, eq(pieceMovements.fromProcessId, fromProcessAlias.id))
        .leftJoin(processes, eq(pieceMovements.toProcessId, processes.id))
        .orderBy(desc(pieceMovements.createdAt)),
      db.select().from(pieceMovementItems),
      db
        .select({
          orderNo: orders.orderNo,
          styleNo: orders.styleNo,
          buyerCode: orderBuyerAlias.code,
          buyerName: orderBuyerAlias.name,
          processName: processes.name,
          colorComboName: colorCombos.name,
          sizeName: sizes.name,
          isBitPcs: pieceLedger.isBitPcs,
          isRejected: pieceLedger.isRejected,
          balancePcs: sql<number>`coalesce(sum(${pieceLedger.qtyDelta}), 0)::int`,
        })
        .from(pieceLedger)
        .leftJoin(orders, eq(pieceLedger.orderId, orders.id))
        .leftJoin(orderBuyerAlias, eq(orders.buyerId, orderBuyerAlias.id))
        .leftJoin(processes, eq(pieceLedger.processId, processes.id))
        .leftJoin(colorCombos, eq(pieceLedger.colorComboId, colorCombos.id))
        .leftJoin(sizes, eq(pieceLedger.sizeId, sizes.id))
        .groupBy(
          orders.orderNo,
          orders.styleNo,
          orderBuyerAlias.code,
          orderBuyerAlias.name,
          processes.name,
          colorCombos.name,
          sizes.name,
          pieceLedger.isBitPcs,
          pieceLedger.isRejected
        )
        .having(sql`sum(${pieceLedger.qtyDelta}) <> 0`),
    ]);

    return NextResponse.json({
      movements: docs.map((d) => ({
        ...d,
        items: items.filter((i) => i.movementId === d.id),
      })),
      wipBalances,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const createMovementSchema = z.object({
  docDate: z.string(),
  movementType: z.enum([
    "PIECE_DELIVERY",
    "PIECE_RECEIPT",
    "BIT_DELIVERY",
    "BIT_RECEIPT",
    "INTER_PROCESS_TRANSFER",
  ]),
  isInside: z.boolean().default(true),
  fromPartyId: z.number().int().optional().nullable(),
  partyId: z.number().int().optional().nullable(),
  productionLineId: z.number().int().optional().nullable(),
  shiftId: z.number().int().optional().nullable(),
  orderId: z.number().int(),
  garmentTypeId: z.number().int().optional().nullable(),
  fromProcessId: z.number().int().optional().nullable(),
  toProcessId: z.number().int(),
  bundles: z.number().int().default(0),
  weightKgs: z.union([z.string(), z.number()]).default("0"),
  partyDcNo: z.string().optional().nullable(),
  vehicleNo: z.string().optional().nullable(),
  bundleCode: z.string().optional().nullable(),
  remarks: z.string().optional().nullable(),
  items: z
    .array(
      z.object({
        colorComboId: z.number().int().optional().nullable(),
        portionId: z.number().int().optional().nullable(),
        sizeId: z.number().int().optional().nullable(),
        goodQty: z.number().int().min(0),
        mistakeQty: z.number().int().min(0).default(0),
        ratePerPc: z.union([z.string(), z.number()]).default("0"),
      })
    )
    .min(1),
});

export async function POST(req: Request) {
  try {
    const user = await requirePermission("06-production-cmt", "pieces", "create");
    const body = createMovementSchema.parse(await req.json());

    const isBit = body.movementType.startsWith("BIT_");
    const isReceipt = body.movementType.endsWith("_RECEIPT");
    const isInterProcess = body.movementType === "INTER_PROCESS_TRANSFER";

    const created = await db.transaction(async (tx) => {
      const fy = await getActiveFinancialYear(tx);
      const docNo = await generateDocumentNumber(tx, {
        unitId: user.unitId,
        financialYearId: fy.id,
        docType: "PCS_DOC",
      });

      const [mov] = await tx
        .insert(pieceMovements)
        .values({
          unitId: user.unitId,
          financialYearId: fy.id,
          docNo,
          docDate: body.docDate,
          movementType: body.movementType,
          isInside: isInterProcess ? false : body.isInside,
          fromPartyId: isInterProcess ? body.fromPartyId || null : null,
          partyId: body.partyId || null,
          productionLineId: body.productionLineId || null,
          shiftId: body.shiftId || null,
          orderId: body.orderId,
          garmentTypeId: body.garmentTypeId || null,
          fromProcessId: body.fromProcessId || null,
          toProcessId: body.toProcessId,
          isBitPcs: isBit,
          bundles: body.bundles,
          weightKgs: String(body.weightKgs),
          partyDcNo: body.partyDcNo || null,
          vehicleNo: body.vehicleNo || null,
          bundleCode: body.bundleCode || null,
          remarks: body.remarks || null,
          createdBy: user.id,
        })
        .returning();

      const ledgerEntries = [];
      for (const item of body.items) {
        await tx.insert(pieceMovementItems).values({
          movementId: mov.id,
          colorComboId: item.colorComboId || null,
          portionId: item.portionId || null,
          sizeId: item.sizeId || null,
          goodQty: item.goodQty,
          mistakeQty: item.mistakeQty,
          ratePerPc: String(item.ratePerPc),
        });

        if (item.goodQty > 0) {
          if (isInterProcess) {
            if (body.fromProcessId) {
              ledgerEntries.push({
                unitId: user.unitId,
                financialYearId: fy.id,
                txnDate: body.docDate,
                txnType: "INTER_PROCESS_OUT" as const,
                orderId: body.orderId,
                garmentTypeId: body.garmentTypeId || null,
                processId: body.fromProcessId,
                partyId: body.fromPartyId || null,
                colorComboId: item.colorComboId || null,
                portionId: item.portionId || null,
                sizeId: item.sizeId || null,
                isBitPcs: isBit,
                isRejected: false,
                qtyDelta: -Math.abs(item.goodQty),
                refDocType: "PCS_DOC",
                refDocId: mov.id,
                refDocNo: mov.docNo,
                createdBy: user.id,
              });
            }
            ledgerEntries.push({
              unitId: user.unitId,
              financialYearId: fy.id,
              txnDate: body.docDate,
              txnType: "INTER_PROCESS_IN" as const,
              orderId: body.orderId,
              garmentTypeId: body.garmentTypeId || null,
              processId: body.toProcessId,
              partyId: body.partyId || null,
              colorComboId: item.colorComboId || null,
              portionId: item.portionId || null,
              sizeId: item.sizeId || null,
              isBitPcs: isBit,
              isRejected: false,
              qtyDelta: Math.abs(item.goodQty),
              refDocType: "PCS_DOC",
              refDocId: mov.id,
              refDocNo: mov.docNo,
              createdBy: user.id,
            });
          } else if (isReceipt) {
            ledgerEntries.push({
              unitId: user.unitId,
              financialYearId: fy.id,
              txnDate: body.docDate,
              txnType: "PIECE_RECEIPT" as const,
              orderId: body.orderId,
              garmentTypeId: body.garmentTypeId || null,
              processId: body.toProcessId,
              partyId: body.partyId || null,
              colorComboId: item.colorComboId || null,
              portionId: item.portionId || null,
              sizeId: item.sizeId || null,
              isBitPcs: isBit,
              isRejected: false,
              qtyDelta: item.goodQty,
              refDocType: "PCS_DOC",
              refDocId: mov.id,
              refDocNo: mov.docNo,
              createdBy: user.id,
            });
          } else {
            // Delivery deducts from fromProcessId (if provided) and moves out
            if (body.fromProcessId) {
              ledgerEntries.push({
                unitId: user.unitId,
                financialYearId: fy.id,
                txnDate: body.docDate,
                txnType: "PIECE_DELIVERY" as const,
                orderId: body.orderId,
                garmentTypeId: body.garmentTypeId || null,
                processId: body.fromProcessId,
                partyId: body.partyId || null,
                colorComboId: item.colorComboId || null,
                portionId: item.portionId || null,
                sizeId: item.sizeId || null,
                isBitPcs: isBit,
                isRejected: false,
                qtyDelta: -Math.abs(item.goodQty),
                refDocType: "PCS_DOC",
                refDocId: mov.id,
                refDocNo: mov.docNo,
                createdBy: user.id,
              });
            }
          }
        }

        if (item.mistakeQty > 0 && isReceipt) {
          ledgerEntries.push({
            unitId: user.unitId,
            financialYearId: fy.id,
            txnDate: body.docDate,
            txnType: "PIECE_RECEIPT" as const,
            orderId: body.orderId,
            garmentTypeId: body.garmentTypeId || null,
            processId: body.toProcessId,
            partyId: body.partyId || null,
            colorComboId: item.colorComboId || null,
            portionId: item.portionId || null,
            sizeId: item.sizeId || null,
            isBitPcs: isBit,
            isRejected: true,
            qtyDelta: item.mistakeQty,
            refDocType: "PCS_DOC",
            refDocId: mov.id,
            refDocNo: mov.docNo,
            createdBy: user.id,
          });
        }
      }

      await postPieceLedgerEntries(tx, ledgerEntries);

      await recordAuditLog(
        {
          userId: user.id,
          username: user.username,
          action: "CREATE",
          moduleCode: "06-production-cmt",
          entityType: "piece_movements",
          entityId: mov.id,
          documentNo: mov.docNo,
          afterJson: mov,
          summary: `Posted ${mov.movementType} ${mov.docNo}`,
        },
        tx
      );
      return mov;
    });

    return NextResponse.json({ movement: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
