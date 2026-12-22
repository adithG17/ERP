import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { assertUpdatedRow } from "@/core/db/concurrency";
import { generateDocumentNumber, getActiveFinancialYear } from "@/core/numbering";
import { handleApiError } from "@/core/http/apiResponse";
import { shipmentSchedules } from "@/modules/07-dispatch/schema";
import { countries, parties, ports, shipmentWeeks } from "@/modules/02-masters/schema";
import { orders } from "@/modules/03-merchandising/schema";

export async function GET() {
  try {
    await requirePermission("07-dispatch", "schedules", "view");
    const schedules = await db
      .select({
        id: shipmentSchedules.id,
        scheduleNo: shipmentSchedules.scheduleNo,
        orderId: shipmentSchedules.orderId,
        orderNo: orders.orderNo,
        styleNo: orders.styleNo,
        buyerCode: parties.code,
        buyerName: parties.name,
        plannedShipDate: shipmentSchedules.plannedShipDate,
        weekNo: shipmentWeeks.weekNo,
        countryName: countries.name,
        portName: ports.name,
        mode: shipmentSchedules.mode,
        plannedQty: shipmentSchedules.plannedQty,
        status: shipmentSchedules.status,
        remarks: shipmentSchedules.remarks,
        version: shipmentSchedules.version,
      })
      .from(shipmentSchedules)
      .leftJoin(orders, eq(shipmentSchedules.orderId, orders.id))
      .leftJoin(parties, eq(orders.buyerId, parties.id))
      .leftJoin(shipmentWeeks, eq(shipmentSchedules.shipmentWeekId, shipmentWeeks.id))
      .leftJoin(countries, eq(shipmentSchedules.countryId, countries.id))
      .leftJoin(ports, eq(shipmentSchedules.portId, ports.id))
      .orderBy(desc(shipmentSchedules.createdAt));

    return NextResponse.json({ schedules });
  } catch (err) {
    return handleApiError(err);
  }
}

const createScheduleSchema = z.object({
  orderId: z.number().int(),
  shipmentWeekId: z.number().int().optional().nullable(),
  plannedShipDate: z.string(),
  countryId: z.number().int().optional().nullable(),
  portId: z.number().int().optional().nullable(),
  mode: z.enum(["SEA", "AIR", "ROAD"]).default("SEA"),
  plannedQty: z.number().int().min(1),
  remarks: z.string().optional().nullable(),
});

export async function POST(req: Request) {
  try {
    const user = await requirePermission("07-dispatch", "schedules", "create");
    const body = createScheduleSchema.parse(await req.json());

    const created = await db.transaction(async (tx) => {
      const fy = await getActiveFinancialYear(tx);
      const scheduleNo = await generateDocumentNumber(tx, {
        unitId: user.unitId,
        financialYearId: fy.id,
        docType: "SHIP_SCHED",
      });

      const [sched] = await tx
        .insert(shipmentSchedules)
        .values({
          unitId: user.unitId,
          financialYearId: fy.id,
          scheduleNo,
          orderId: body.orderId,
          shipmentWeekId: body.shipmentWeekId || null,
          plannedShipDate: body.plannedShipDate,
          countryId: body.countryId || null,
          portId: body.portId || null,
          mode: body.mode,
          plannedQty: body.plannedQty,
          remarks: body.remarks || null,
          createdBy: user.id,
        })
        .returning();

      await recordAuditLog(
        {
          userId: user.id,
          username: user.username,
          action: "CREATE",
          moduleCode: "07-dispatch",
          entityType: "shipment_schedules",
          entityId: sched.id,
          documentNo: sched.scheduleNo,
          afterJson: sched,
          summary: `Created shipment schedule ${sched.scheduleNo} (${sched.plannedQty} pcs)`,
        },
        tx
      );
      return sched;
    });

    return NextResponse.json({ schedule: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requirePermission("07-dispatch", "schedules", "edit");
    const body = z
      .object({
        id: z.number().int(),
        version: z.number().int(),
        status: z.enum(["PLANNED", "READY", "SHIPPED", "DELAYED"]),
      })
      .parse(await req.json());

    const [existing] = await db
      .select()
      .from(shipmentSchedules)
      .where(eq(shipmentSchedules.id, body.id))
      .limit(1);
    if (!existing) throw new Error("Shipment schedule not found");

    const updated = assertUpdatedRow(
      await db
        .update(shipmentSchedules)
        .set({
          status: body.status,
          version: existing.version + 1,
        })
        .where(
          and(
            eq(shipmentSchedules.id, body.id),
            eq(shipmentSchedules.version, body.version)
          )
        )
        .returning()
    );

    await recordAuditLog({
      userId: user.id,
      username: user.username,
      action: "UPDATE",
      moduleCode: "07-dispatch",
      entityType: "shipment_schedules",
      entityId: updated.id,
      documentNo: updated.scheduleNo,
      beforeJson: existing,
      afterJson: updated,
      summary: `Shipment schedule ${updated.scheduleNo} -> ${body.status}`,
    });

    return NextResponse.json({ schedule: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
