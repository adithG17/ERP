import { eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { notFound } from "next/navigation";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { companyProfile } from "@/modules/01-admin/schema";
import {
  colorCombos,
  countries,
  parties,
  ports,
  sizes,
} from "@/modules/02-masters/schema";
import { orders } from "@/modules/03-merchandising/schema";
import { shipmentItems, shipments } from "@/modules/07-dispatch/schema";
import { formatDate, formatNumber } from "@/lib/utils";
import { LegacyPrintShell } from "@/components/printing/LegacyPrintShell";

export const dynamic = "force-dynamic";

const buyerParties = alias(parties, "print_buyer_parties");
const transporterParties = alias(parties, "print_transporter_parties");

export default async function PrintShipmentDcPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("07-dispatch", "shipments", "print_export");
  const { id } = await params;
  const shipId = Number(id);

  const [company] = await db.select().from(companyProfile).limit(1);
  const [ship] = await db
    .select({
      id: shipments.id,
      dispatchNo: shipments.dispatchNo,
      dispatchDate: shipments.dispatchDate,
      vehicleNo: shipments.vehicleNo,
      lrNo: shipments.lrNo,
      containerNo: shipments.containerNo,
      totalCartons: shipments.totalCartons,
      totalPcs: shipments.totalPcs,
      grossWeightKgs: shipments.grossWeightKgs,
      netWeightKgs: shipments.netWeightKgs,
      remarks: shipments.remarks,
      orderNo: orders.orderNo,
      styleNo: orders.styleNo,
      buyerName: buyerParties.name,
      buyerAddress: buyerParties.addressLine1,
      buyerCity: buyerParties.city,
      buyerGstin: buyerParties.gstin,
      transporterName: transporterParties.name,
      countryName: countries.name,
      portName: ports.name,
    })
    .from(shipments)
    .leftJoin(orders, eq(shipments.orderId, orders.id))
    .leftJoin(buyerParties, eq(shipments.buyerId, buyerParties.id))
    .leftJoin(transporterParties, eq(shipments.transporterId, transporterParties.id))
    .leftJoin(countries, eq(shipments.countryId, countries.id))
    .leftJoin(ports, eq(shipments.portId, ports.id))
    .where(eq(shipments.id, shipId))
    .limit(1);

  if (!ship) notFound();

  const items = await db
    .select({
      combo: colorCombos.name,
      size: sizes.name,
      cartons: shipmentItems.cartons,
      pcs: shipmentItems.pcs,
    })
    .from(shipmentItems)
    .leftJoin(colorCombos, eq(shipmentItems.colorComboId, colorCombos.id))
    .leftJoin(sizes, eq(shipmentItems.sizeId, sizes.id))
    .where(eq(shipmentItems.shipmentId, shipId));

  await recordAuditLog({
    userId: user.id,
    username: user.username,
    action: "PRINT",
    moduleCode: "07-dispatch",
    entityType: "shipments",
    entityId: ship.id,
    documentNo: ship.dispatchNo,
    summary: `Opened Legacy A4 Shipment Delivery Challan for ${ship.dispatchNo}`,
  });

  return (
    <LegacyPrintShell
      backHref="/dispatch/shipments"
      backLabel="Back to Shipments"
      title="SHIPMENT DELIVERY CHALLAN"
    >
      <div className="grid grid-cols-2 border border-black mb-2">
        <div className="p-2 border-r border-black">
          <div className="font-bold text-xs uppercase">{company?.name ?? "Garment ERP"}</div>
          <div>{[company?.addressLine1, company?.city, company?.pincode].filter(Boolean).join(", ")}</div>
          <div>Phone: {company?.phone ?? "—"} | GSTIN: {company?.gstin ?? "—"}</div>
        </div>
        <div className="p-2">
          <div><strong>Consignee / Buyer : {ship.buyerName}</strong></div>
          <div>{[ship.buyerAddress, ship.buyerCity].filter(Boolean).join(", ")}</div>
          <div>GSTIN / Tax ID: {ship.buyerGstin ?? "EXPORT"}</div>
        </div>
      </div>

      <div className="border border-black p-2 mb-2 text-[10px]">
        <strong>Dispatch No :</strong> {ship.dispatchNo} &nbsp;|&nbsp;
        <strong>Date :</strong> {formatDate(ship.dispatchDate)} &nbsp;|&nbsp;
        <strong>Order No :</strong> {ship.orderNo ?? "—"} ({ship.styleNo ?? "—"}) &nbsp;|&nbsp;
        <strong>Destination :</strong> {[ship.portName, ship.countryName].filter(Boolean).join(", ") || "—"}
      </div>

      <table className="w-full border-collapse border border-black mb-3 text-[10px]">
        <thead>
          <tr className="bg-slate-100">
            <th className="border border-black px-2 py-1 text-left">Sl</th>
            <th className="border border-black px-2 py-1 text-left">Color / Combo</th>
            <th className="border border-black px-2 py-1 text-left">Size</th>
            <th className="border border-black px-2 py-1 text-right">No. of Cartons</th>
            <th className="border border-black px-2 py-1 text-right">Qty (Pcs)</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, idx) => (
            <tr key={idx}>
              <td className="border border-black px-2 py-1">{idx + 1}</td>
              <td className="border border-black px-2 py-1">{item.combo ?? "Assorted"}</td>
              <td className="border border-black px-2 py-1">{item.size ?? "All"}</td>
              <td className="border border-black px-2 py-1 text-right">{item.cartons}</td>
              <td className="border border-black px-2 py-1 text-right">{item.pcs}</td>
            </tr>
          ))}
          <tr className="font-bold">
            <td colSpan={3} className="border border-black px-2 py-1 text-right">TOTAL DISPATCHED</td>
            <td className="border border-black px-2 py-1 text-right">{ship.totalCartons} Ctns</td>
            <td className="border border-black px-2 py-1 text-right">{ship.totalPcs} Pcs</td>
          </tr>
        </tbody>
      </table>

      <div className="border border-black p-2 mb-3 text-[10px] space-y-1">
        <div>
          <strong>Transporter :</strong> {ship.transporterName ?? "—"} &nbsp;|&nbsp;
          <strong>Vehicle No :</strong> {ship.vehicleNo ?? "—"} &nbsp;|&nbsp;
          <strong>Container / LR :</strong> {ship.containerNo ?? ship.lrNo ?? "—"}
        </div>
        <div>
          <strong>Net Weight :</strong> {formatNumber(ship.netWeightKgs, 3)} Kg &nbsp;|&nbsp;
          <strong>Gross Weight :</strong> {formatNumber(ship.grossWeightKgs, 3)} Kg
        </div>
        {ship.remarks && <div><strong>Remarks :</strong> {ship.remarks}</div>}
      </div>

      <div className="grid grid-cols-3 text-center pt-8 text-[10px]">
        <div>Driver / Carrier</div>
        <div>Packing In-Charge</div>
        <div>For {company?.shortName ?? company?.name ?? "Authorized Signatory"}</div>
      </div>
    </LegacyPrintShell>
  );
}
