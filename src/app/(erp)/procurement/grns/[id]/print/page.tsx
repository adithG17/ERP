import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { companyProfile } from "@/modules/01-admin/schema";
import {
  accessories,
  colors,
  fabrics,
  parties,
  processes,
  yarnCounts,
  yarnMills,
} from "@/modules/02-masters/schema";
import { orders } from "@/modules/03-merchandising/schema";
import {
  goodsReceiptItems,
  goodsReceipts,
  purchaseOrders,
} from "@/modules/05-procurement-stores/schema";
import { formatDate, formatNumber } from "@/lib/utils";
import { LegacyPrintShell } from "@/components/printing/LegacyPrintShell";

export const dynamic = "force-dynamic";

export default async function PrintGrnPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("05-procurement-stores", "grns", "print_export");
  const { id } = await params;
  const grnId = Number(id);

  const [company] = await db.select().from(companyProfile).limit(1);
  const [grn] = await db
    .select({
      id: goodsReceipts.id,
      grnNo: goodsReceipts.grnNo,
      grnDate: goodsReceipts.grnDate,
      grnType: goodsReceipts.grnType,
      stockDomain: goodsReceipts.stockDomain,
      partyDcNo: goodsReceipts.partyDcNo,
      vehicleNo: goodsReceipts.vehicleNo,
      receivedBy: goodsReceipts.receivedBy,
      remarks: goodsReceipts.remarks,
      partyName: parties.name,
      partyAddress: parties.addressLine1,
      partyCity: parties.city,
      partyGstin: parties.gstin,
      poNo: purchaseOrders.poNo,
      orderNo: orders.orderNo,
      processName: processes.name,
    })
    .from(goodsReceipts)
    .leftJoin(parties, eq(goodsReceipts.partyId, parties.id))
    .leftJoin(purchaseOrders, eq(goodsReceipts.poId, purchaseOrders.id))
    .leftJoin(orders, eq(goodsReceipts.orderId, orders.id))
    .leftJoin(processes, eq(goodsReceipts.processId, processes.id))
    .where(eq(goodsReceipts.id, grnId))
    .limit(1);

  if (!grn) notFound();

  const items = await db
    .select({
      yarnCount: yarnCounts.name,
      yarnMill: yarnMills.name,
      fabric: fabrics.name,
      accessory: accessories.name,
      color: colors.name,
      lotNo: goodsReceiptItems.lotNo,
      itemDescription: goodsReceiptItems.itemDescription,
      bagsOrRolls: goodsReceiptItems.bagsOrRolls,
      docQty: goodsReceiptItems.docQty,
      physicalQty: goodsReceiptItems.physicalQty,
    })
    .from(goodsReceiptItems)
    .leftJoin(yarnCounts, eq(goodsReceiptItems.yarnCountId, yarnCounts.id))
    .leftJoin(yarnMills, eq(goodsReceiptItems.yarnMillId, yarnMills.id))
    .leftJoin(fabrics, eq(goodsReceiptItems.fabricId, fabrics.id))
    .leftJoin(accessories, eq(goodsReceiptItems.accessoryId, accessories.id))
    .leftJoin(colors, eq(goodsReceiptItems.colorId, colors.id))
    .where(eq(goodsReceiptItems.grnId, grnId));

  await recordAuditLog({
    userId: user.id,
    username: user.username,
    action: "PRINT",
    moduleCode: "05-procurement-stores",
    entityType: "goods_receipts",
    entityId: grn.id,
    documentNo: grn.grnNo,
    summary: `Opened Legacy A4 GRN print view for ${grn.grnNo}`,
  });

  const totDoc = items.reduce((s, i) => s + Number(i.docQty || 0), 0);
  const totPhy = items.reduce((s, i) => s + Number(i.physicalQty || 0), 0);
  const totBags = items.reduce((s, i) => s + i.bagsOrRolls, 0);

  return (
    <LegacyPrintShell
      backHref="/procurement/grns"
      backLabel="Back to GRNs"
      title={`${grn.stockDomain.replace("_", " ")} — ${grn.grnType.replace("_", " ")}`}
    >
      <div className="grid grid-cols-2 border border-black mb-2">
        <div className="p-2 border-r border-black">
          <div className="font-bold text-xs uppercase">{company?.name ?? "Garment ERP"}</div>
          <div>{[company?.addressLine1, company?.city, company?.pincode].filter(Boolean).join(", ")}</div>
          <div>GSTIN: {company?.gstin ?? "—"}</div>
          <div className="mt-1"><strong>From : {grn.partyName}</strong></div>
          <div>{[grn.partyAddress, grn.partyCity].filter(Boolean).join(", ")}</div>
          <div>GSTIN: {grn.partyGstin ?? "—"}</div>
        </div>
        <div className="p-2 space-y-0.5">
          <div><strong>GRN.No :</strong> {grn.grnNo}</div>
          <div><strong>Date :</strong> {formatDate(grn.grnDate)}</div>
          <div><strong>P.DCNo :</strong> {grn.partyDcNo ?? "—"}</div>
          <div><strong>PO.Ref :</strong> {grn.poNo ?? "—"}</div>
          <div><strong>OrdRef :</strong> {grn.orderNo ?? "GENERAL"}</div>
          {grn.processName && <div><strong>Process :</strong> {grn.processName}</div>}
        </div>
      </div>

      <table className="w-full border-collapse border border-black mb-3 text-[10px]">
        <thead>
          <tr className="bg-slate-100">
            <th className="border border-black px-2 py-1 text-left">Sl</th>
            <th className="border border-black px-2 py-1 text-left">Item Description</th>
            <th className="border border-black px-2 py-1 text-left">Colour</th>
            <th className="border border-black px-2 py-1 text-left">LotNo</th>
            <th className="border border-black px-2 py-1 text-right">Bags/Rls</th>
            <th className="border border-black px-2 py-1 text-right">As Per DC</th>
            <th className="border border-black px-2 py-1 text-right">Phy. Wgt/Qty</th>
            <th className="border border-black px-2 py-1 text-right">Devi (+/-)</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, idx) => {
            const diff = Number(item.physicalQty || 0) - Number(item.docQty || 0);
            return (
              <tr key={idx}>
                <td className="border border-black px-2 py-1">{idx + 1}</td>
                <td className="border border-black px-2 py-1">
                  {[item.yarnCount, item.yarnMill, item.fabric, item.accessory, item.itemDescription]
                    .filter(Boolean)
                    .join(" / ") || "Item"}
                </td>
                <td className="border border-black px-2 py-1">{item.color ?? "—"}</td>
                <td className="border border-black px-2 py-1">{item.lotNo ?? "—"}</td>
                <td className="border border-black px-2 py-1 text-right">{item.bagsOrRolls}</td>
                <td className="border border-black px-2 py-1 text-right">{formatNumber(item.docQty, 3)}</td>
                <td className="border border-black px-2 py-1 text-right font-bold">{formatNumber(item.physicalQty, 3)}</td>
                <td className="border border-black px-2 py-1 text-right">{formatNumber(diff, 3)}</td>
              </tr>
            );
          })}
          <tr className="font-bold">
            <td colSpan={4} className="border border-black px-2 py-1 text-right">TOTAL :</td>
            <td className="border border-black px-2 py-1 text-right">{totBags}</td>
            <td className="border border-black px-2 py-1 text-right">{formatNumber(totDoc, 3)}</td>
            <td className="border border-black px-2 py-1 text-right">{formatNumber(totPhy, 3)}</td>
            <td className="border border-black px-2 py-1 text-right">{formatNumber(totPhy - totDoc, 3)}</td>
          </tr>
        </tbody>
      </table>

      <div className="border border-black p-2 mb-3 text-[10px]">
        <strong>Recd.By :</strong> {grn.receivedBy ?? "—"} &nbsp;|&nbsp;
        <strong>Vech.No :</strong> {grn.vehicleNo ?? "—"} &nbsp;|&nbsp;
        <strong>Remarks :</strong> {grn.remarks ?? "—"}
      </div>

      <div className="grid grid-cols-3 gap-6 pt-12 text-center border-t border-dashed border-black mt-6 text-[10px]">
        <div>Prepared By</div>
        <div>Checked By</div>
        <div className="font-bold">For {company?.name ?? "Garment ERP"}</div>
      </div>
    </LegacyPrintShell>
  );
}
