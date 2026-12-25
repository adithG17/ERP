import { eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { notFound } from "next/navigation";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { companyProfile } from "@/modules/01-admin/schema";
import {
  colorCombos,
  garmentTypes,
  parties,
  portions,
  processes,
  productionLines,
  sizes,
} from "@/modules/02-masters/schema";
import { orders } from "@/modules/03-merchandising/schema";
import {
  pieceMovementItems,
  pieceMovements,
} from "@/modules/06-production-cmt/schema";
import { formatDate, formatNumber } from "@/lib/utils";
import { LegacyPrintShell } from "@/components/printing/LegacyPrintShell";

export const dynamic = "force-dynamic";

export default async function PrintPieceMovementPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("06-production-cmt", "pieces", "print_export");
  const { id } = await params;
  const docId = Number(id);

  const fromPartyAlias = alias(parties, "print_pcs_from_party");
  const fromProcessAlias = alias(processes, "print_pcs_from_process");

  const [company] = await db.select().from(companyProfile).limit(1);
  const [doc] = await db
    .select({
      id: pieceMovements.id,
      docNo: pieceMovements.docNo,
      docDate: pieceMovements.docDate,
      movementType: pieceMovements.movementType,
      isInside: pieceMovements.isInside,
      bundles: pieceMovements.bundles,
      weightKgs: pieceMovements.weightKgs,
      partyDcNo: pieceMovements.partyDcNo,
      vehicleNo: pieceMovements.vehicleNo,
      bundleCode: pieceMovements.bundleCode,
      remarks: pieceMovements.remarks,
      fromPartyName: fromPartyAlias.name,
      fromPartyCity: fromPartyAlias.city,
      fromPartyGstin: fromPartyAlias.gstin,
      partyName: parties.name,
      partyAddress: parties.addressLine1,
      partyCity: parties.city,
      partyGstin: parties.gstin,
      lineName: productionLines.name,
      orderNo: orders.orderNo,
      styleNo: orders.styleNo,
      garmentName: garmentTypes.name,
      fromProcessName: fromProcessAlias.name,
      toProcessName: processes.name,
    })
    .from(pieceMovements)
    .leftJoin(fromPartyAlias, eq(pieceMovements.fromPartyId, fromPartyAlias.id))
    .leftJoin(parties, eq(pieceMovements.partyId, parties.id))
    .leftJoin(productionLines, eq(pieceMovements.productionLineId, productionLines.id))
    .leftJoin(orders, eq(pieceMovements.orderId, orders.id))
    .leftJoin(garmentTypes, eq(pieceMovements.garmentTypeId, garmentTypes.id))
    .leftJoin(fromProcessAlias, eq(pieceMovements.fromProcessId, fromProcessAlias.id))
    .leftJoin(processes, eq(pieceMovements.toProcessId, processes.id))
    .where(eq(pieceMovements.id, docId))
    .limit(1);

  if (!doc) notFound();

  const items = await db
    .select({
      combo: colorCombos.name,
      portion: portions.name,
      size: sizes.name,
      goodQty: pieceMovementItems.goodQty,
      mistakeQty: pieceMovementItems.mistakeQty,
    })
    .from(pieceMovementItems)
    .leftJoin(colorCombos, eq(pieceMovementItems.colorComboId, colorCombos.id))
    .leftJoin(portions, eq(pieceMovementItems.portionId, portions.id))
    .leftJoin(sizes, eq(pieceMovementItems.sizeId, sizes.id))
    .where(eq(pieceMovementItems.movementId, docId));

  await recordAuditLog({
    userId: user.id,
    username: user.username,
    action: "PRINT",
    moduleCode: "06-production-cmt",
    entityType: "piece_movements",
    entityId: doc.id,
    documentNo: doc.docNo,
    summary: `Opened Legacy A4 Piece Challan print view for ${doc.docNo}`,
  });

  const totalGood = items.reduce((s, i) => s + i.goodQty, 0);
  const totalMistake = items.reduce((s, i) => s + i.mistakeQty, 0);

  const isInterProcess = doc.movementType === "INTER_PROCESS_TRANSFER";

  return (
    <LegacyPrintShell
      backHref="/production/pieces"
      backLabel="Back to Piece Movements"
      title={
        isInterProcess
          ? `INTER-PROCESS TRANSFER - ${doc.fromProcessName?.toUpperCase() ?? "STAGE 1"} TO ${doc.toProcessName?.toUpperCase() ?? "STAGE 2"}`
          : `${doc.movementType.replace("_", " ")} - ${doc.toProcessName?.toUpperCase() ?? ""}`
      }
    >
      <div className="grid grid-cols-2 border border-black mb-2">
        <div className="p-2 border-r border-black">
          {isInterProcess ? (
            <>
              <div className="font-bold text-xs uppercase">
                From : {doc.fromPartyName ?? "—"} ({doc.fromProcessName ?? "Stage 1"})
              </div>
              <div>City: {doc.fromPartyCity ?? "—"} | GSTIN: {doc.fromPartyGstin ?? "—"}</div>
              <div>Principal: {company?.name ?? "Garment ERP"} (GSTIN: {company?.gstin ?? "—"})</div>
            </>
          ) : (
            <>
              <div className="font-bold text-xs uppercase">{company?.name ?? "Garment ERP"}</div>
              <div>{[company?.addressLine1, company?.city, company?.pincode].filter(Boolean).join(", ")}</div>
              <div>Phone: {company?.phone ?? "—"} | GSTIN: {company?.gstin ?? "—"}</div>
            </>
          )}
        </div>
        <div className="p-2">
          <div>
            <strong>
              {doc.isInside ? `Line / Dept : ${doc.lineName ?? "In-House Floor"}` : `To Party : ${doc.partyName ?? "—"}`}
            </strong>
          </div>
          <div>{!doc.isInside ? [doc.partyAddress, doc.partyCity].filter(Boolean).join(", ") : "Internal Piece Transfer"}</div>
          <div>GSTIN NO: {!doc.isInside ? doc.partyGstin ?? "—" : company?.gstin ?? "—"}</div>
        </div>
      </div>

      <div className="border border-black p-2 mb-2 text-[10px]">
        <strong>Doc No :</strong> {doc.docNo} &nbsp;|&nbsp;
        <strong>Date :</strong> {formatDate(doc.docDate)} &nbsp;|&nbsp;
        <strong>Order No :</strong> {doc.orderNo ?? "—"} ({doc.styleNo ?? "—"}) &nbsp;|&nbsp;
        <strong>Bundles :</strong> {doc.bundles} &nbsp;|&nbsp;
        <strong>Weight :</strong> {formatNumber(doc.weightKgs, 3)} Kg
        {doc.bundleCode && <> &nbsp;|&nbsp; <strong>Bundle Tag :</strong> {doc.bundleCode}</>}
      </div>

      <table className="w-full border-collapse border border-black mb-3 text-[10px]">
        <thead>
          <tr className="bg-slate-100">
            <th className="border border-black px-2 py-1 text-left">Sl</th>
            <th className="border border-black px-2 py-1 text-left">Color / Combo</th>
            <th className="border border-black px-2 py-1 text-left">Portion</th>
            <th className="border border-black px-2 py-1 text-left">Size</th>
            <th className="border border-black px-2 py-1 text-right">Good Pcs</th>
            <th className="border border-black px-2 py-1 text-right">Mistake Pcs</th>
            <th className="border border-black px-2 py-1 text-right">Total Pcs</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, idx) => (
            <tr key={idx}>
              <td className="border border-black px-2 py-1">{idx + 1}</td>
              <td className="border border-black px-2 py-1">{item.combo ?? "Assorted"}</td>
              <td className="border border-black px-2 py-1">{item.portion ?? "Full Garment"}</td>
              <td className="border border-black px-2 py-1">{item.size ?? "All"}</td>
              <td className="border border-black px-2 py-1 text-right">{item.goodQty}</td>
              <td className="border border-black px-2 py-1 text-right">{item.mistakeQty}</td>
              <td className="border border-black px-2 py-1 text-right">{item.goodQty + item.mistakeQty}</td>
            </tr>
          ))}
          <tr className="font-bold">
            <td colSpan={4} className="border border-black px-2 py-1 text-right">TOTAL</td>
            <td className="border border-black px-2 py-1 text-right">{totalGood}</td>
            <td className="border border-black px-2 py-1 text-right">{totalMistake}</td>
            <td className="border border-black px-2 py-1 text-right">{totalGood + totalMistake} Pcs</td>
          </tr>
        </tbody>
      </table>

      <div className="border border-black p-2 mb-3 text-[10px]">
        <strong>Vehicle No :</strong> {doc.vehicleNo ?? "—"} &nbsp;|&nbsp;
        <strong>Party DC Ref :</strong> {doc.partyDcNo ?? "—"}
        {doc.remarks && <> &nbsp;|&nbsp; <strong>Remarks :</strong> {doc.remarks}</>}
      </div>

      <div className="grid grid-cols-3 text-center pt-8 text-[10px]">
        <div>Receiver&apos;s Signature</div>
        <div>Checked By</div>
        <div>For {company?.shortName ?? company?.name ?? "Authorized Signatory"}</div>
      </div>
    </LegacyPrintShell>
  );
}
