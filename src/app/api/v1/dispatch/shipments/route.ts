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
  shipmentItems,
  shipmentReturnItems,
  shipmentReturns,
  shipmentSchedules,
  shipments,
} from "@/modules/07-dispatch/schema";
import { postPieceLedgerEntries } from "@/modules/06-production-cmt/pieceLedgerService";
import { countries, parties, ports, processes } from "@/modules/02-masters/schema";
import { orders } from "@/modules/03-merchandising/schema";

const buyerParties = alias(parties, "buyer_parties");
const transporterParties = alias(parties, "transporter_parties");
const orderBuyerParties = alias(parties, "ship_order_buyer_parties");

export async function GET() {
  try {
    await requirePermission("07-dispatch", "shipments", "view");
    const [shipRows, shipItemRows, retRows, retItemRows] = await Promise.all([
      db
        .select({
          id: shipments.id,
          dispatchNo: shipments.dispatchNo,
          dispatchDate: shipments.dispatchDate,
          orderNo: orders.orderNo,
          styleNo: orders.styleNo,
          buyerCode: orderBuyerParties.code,
          buyerName: buyerParties.name,
          transporterName: transporterParties.name,
          countryName: countries.name,
          portName: ports.name,
          vehicleNo: shipments.vehicleNo,
          lrNo: shipments.lrNo,
          containerNo: shipments.containerNo,
          totalCartons: shipments.totalCartons,
          totalPcs: shipments.totalPcs,
          grossWeightKgs: shipments.grossWeightKgs,
          netWeightKgs: shipments.netWeightKgs,
          status: shipments.status,
        })
        .from(shipments)
        .leftJoin(orders, eq(shipments.orderId, orders.id))
        .leftJoin(orderBuyerParties, eq(orders.buyerId, orderBuyerParties.id))
        .leftJoin(buyerParties, eq(shipments.buyerId, buyerParties.id))
        .leftJoin(transporterParties, eq(shipments.transporterId, transporterParties.id))
        .leftJoin(countries, eq(shipments.countryId, countries.id))
        .leftJoin(ports, eq(shipments.portId, ports.id))
        .orderBy(desc(shipments.createdAt)),
      db.select().from(shipmentItems),
      db
        .select({
          id: shipmentReturns.id,
          returnNo: shipmentReturns.returnNo,
          returnDate: shipmentReturns.returnDate,
          orderNo: orders.orderNo,
          styleNo: orders.styleNo,
          buyerCode: orderBuyerParties.code,
          buyerName: orderBuyerParties.name,
          dispatchNo: shipments.dispatchNo,
          partyDcNo: shipmentReturns.partyDcNo,
          reason: shipmentReturns.reason,
        })
        .from(shipmentReturns)
        .leftJoin(orders, eq(shipmentReturns.orderId, orders.id))
        .leftJoin(orderBuyerParties, eq(orders.buyerId, orderBuyerParties.id))
        .leftJoin(shipments, eq(shipmentReturns.shipmentId, shipments.id))
        .orderBy(desc(shipmentReturns.createdAt)),
      db.select().from(shipmentReturnItems),
    ]);

    return NextResponse.json({
      shipments: shipRows.map((s) => ({
        ...s,
        items: shipItemRows.filter((i) => i.shipmentId === s.id),
      })),
      returns: retRows.map((r) => ({
        ...r,
        items: retItemRows.filter((i) => i.returnId === r.id),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const shipmentPostSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("DISPATCH"),
    dispatchDate: z.string(),
    scheduleId: z.number().int().optional().nullable(),
    orderId: z.number().int(),
    buyerId: z.number().int(),
    transporterId: z.number().int().optional().nullable(),
    countryId: z.number().int().optional().nullable(),
    portId: z.number().int().optional().nullable(),
    vehicleNo: z.string().optional().nullable(),
    lrNo: z.string().optional().nullable(),
    containerNo: z.string().optional().nullable(),
    grossWeightKgs: z.union([z.string(), z.number()]).default("0"),
    netWeightKgs: z.union([z.string(), z.number()]).default("0"),
    remarks: z.string().optional().nullable(),
    items: z
      .array(
        z.object({
          colorComboId: z.number().int().optional().nullable(),
          sizeId: z.number().int().optional().nullable(),
          cartons: z.number().int().min(0).default(0),
          pcs: z.number().int().min(1),
        })
      )
      .min(1),
  }),
  z.object({
    kind: z.literal("RETURN"),
    returnDate: z.string(),
    shipmentId: z.number().int().optional().nullable(),
    orderId: z.number().int(),
    transporterId: z.number().int().optional().nullable(),
    partyDcNo: z.string().optional().nullable(),
    reason: z.string().optional().nullable(),
    items: z
      .array(
        z.object({
          colorComboId: z.number().int().optional().nullable(),
          sizeId: z.number().int().optional().nullable(),
          pcs: z.number().int().min(1),
        })
      )
      .min(1),
  }),
]);

export async function POST(req: Request) {
  try {
    const user = await requirePermission("07-dispatch", "shipments", "create");
    const body = shipmentPostSchema.parse(await req.json());

    if (body.kind === "DISPATCH") {
      const created = await db.transaction(async (tx) => {
        const fy = await getActiveFinancialYear(tx);
        const dispatchNo = await generateDocumentNumber(tx, {
          unitId: user.unitId,
          financialYearId: fy.id,
          docType: "SHIPMENT",
        });

        const totalCartons = body.items.reduce((s, i) => s + i.cartons, 0);
        const totalPcs = body.items.reduce((s, i) => s + i.pcs, 0);

        const [ship] = await tx
          .insert(shipments)
          .values({
            unitId: user.unitId,
            financialYearId: fy.id,
            dispatchNo,
            dispatchDate: body.dispatchDate,
            orderId: body.orderId,
            buyerId: body.buyerId,
            transporterId: body.transporterId || null,
            countryId: body.countryId || null,
            portId: body.portId || null,
            vehicleNo: body.vehicleNo || null,
            lrNo: body.lrNo || null,
            containerNo: body.containerNo || null,
            totalCartons,
            totalPcs,
            grossWeightKgs: String(body.grossWeightKgs),
            netWeightKgs: String(body.netWeightKgs),
            remarks: body.remarks || null,
            createdBy: user.id,
          })
          .returning();

        const [packingProc] = await tx
          .select()
          .from(processes)
          .where(eq(processes.name, "Packing"))
          .limit(1);

        const ledgerEntries = [];
        for (const item of body.items) {
          await tx.insert(shipmentItems).values({
            shipmentId: ship.id,
            colorComboId: item.colorComboId || null,
            sizeId: item.sizeId || null,
            cartons: item.cartons,
            pcs: item.pcs,
          });
          ledgerEntries.push({
            unitId: user.unitId,
            financialYearId: fy.id,
            txnDate: body.dispatchDate,
            txnType: "SHIPMENT_DISPATCH" as const,
            orderId: body.orderId,
            processId: packingProc?.id ?? null,
            colorComboId: item.colorComboId || null,
            sizeId: item.sizeId || null,
            qtyDelta: -Math.abs(item.pcs),
            refDocType: "SHIPMENT",
            refDocId: ship.id,
            refDocNo: ship.dispatchNo,
            createdBy: user.id,
          });
        }

        await postPieceLedgerEntries(tx, ledgerEntries);

        if (body.scheduleId) {
          await tx
            .update(shipmentSchedules)
            .set({ status: "SHIPPED" })
            .where(eq(shipmentSchedules.id, body.scheduleId));
        }

        await recordAuditLog(
          {
            userId: user.id,
            username: user.username,
            action: "CREATE",
            moduleCode: "07-dispatch",
            entityType: "shipments",
            entityId: ship.id,
            documentNo: ship.dispatchNo,
            afterJson: ship,
            summary: `Dispatched shipment ${ship.dispatchNo} (${totalPcs} pcs / ${totalCartons} ctns)`,
          },
          tx
        );
        return ship;
      });

      return NextResponse.json({ shipment: created }, { status: 201 });
    }

    const created = await db.transaction(async (tx) => {
      const fy = await getActiveFinancialYear(tx);
      const returnNo = await generateDocumentNumber(tx, {
        unitId: user.unitId,
        financialYearId: fy.id,
        docType: "SHIP_RETURN",
      });

      const [ret] = await tx
        .insert(shipmentReturns)
        .values({
          unitId: user.unitId,
          financialYearId: fy.id,
          returnNo,
          returnDate: body.returnDate,
          shipmentId: body.shipmentId || null,
          orderId: body.orderId,
          transporterId: body.transporterId || null,
          partyDcNo: body.partyDcNo || null,
          reason: body.reason || null,
          createdBy: user.id,
        })
        .returning();

      const [packingProc] = await tx
        .select()
        .from(processes)
        .where(eq(processes.name, "Packing"))
        .limit(1);

      const ledgerEntries = [];
      for (const item of body.items) {
        await tx.insert(shipmentReturnItems).values({
          returnId: ret.id,
          colorComboId: item.colorComboId || null,
          sizeId: item.sizeId || null,
          pcs: item.pcs,
        });
        ledgerEntries.push({
          unitId: user.unitId,
          financialYearId: fy.id,
          txnDate: body.returnDate,
          txnType: "SHIPMENT_RETURN" as const,
          orderId: body.orderId,
          processId: packingProc?.id ?? null,
          colorComboId: item.colorComboId || null,
          sizeId: item.sizeId || null,
          qtyDelta: Math.abs(item.pcs),
          refDocType: "SHIP_RETURN",
          refDocId: ret.id,
          refDocNo: ret.returnNo,
          createdBy: user.id,
        });
      }

      await postPieceLedgerEntries(tx, ledgerEntries);

      await recordAuditLog(
        {
          userId: user.id,
          username: user.username,
          action: "CREATE",
          moduleCode: "07-dispatch",
          entityType: "shipment_returns",
          entityId: ret.id,
          documentNo: ret.returnNo,
          afterJson: ret,
          summary: `Recorded shipment return ${ret.returnNo}`,
        },
        tx
      );
      return ret;
    });

    return NextResponse.json({ shipmentReturn: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
