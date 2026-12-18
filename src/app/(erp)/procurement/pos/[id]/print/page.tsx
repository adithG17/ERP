import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { companyProfile } from "@/modules/01-admin/schema";
import {
  accessories,
  colors,
  diameters,
  fabrics,
  parties,
  uoms,
  yarnCounts,
  yarnMills,
} from "@/modules/02-masters/schema";
import { orders } from "@/modules/03-merchandising/schema";
import {
  purchaseOrderItems,
  purchaseOrders,
} from "@/modules/05-procurement-stores/schema";
import { formatDate, formatNumber } from "@/lib/utils";
import { numberToIndianWords } from "@/core/printing/amountInWords";
import { LegacyPrintShell } from "@/components/printing/LegacyPrintShell";

export const dynamic = "force-dynamic";

export default async function PrintPoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("05-procurement-stores", "pos", "print_export");
  const { id } = await params;
  const poId = Number(id);

  const [company] = await db.select().from(companyProfile).limit(1);
  const [po] = await db
    .select({
      id: purchaseOrders.id,
      poNo: purchaseOrders.poNo,
      poDate: purchaseOrders.poDate,
      poDomain: purchaseOrders.poDomain,
      deliveryDate: purchaseOrders.deliveryDate,
      deliveryAt: purchaseOrders.deliveryAt,
      paymentTerms: purchaseOrders.paymentTerms,
      grossAmount: purchaseOrders.grossAmount,
      discountAmount: purchaseOrders.discountAmount,
      freightAmount: purchaseOrders.freightAmount,
      taxPct: purchaseOrders.taxPct,
      taxAmount: purchaseOrders.taxAmount,
      netAmount: purchaseOrders.netAmount,
      status: purchaseOrders.status,
      remarks: purchaseOrders.remarks,
      supplierName: parties.name,
      supplierAddress: parties.addressLine1,
      supplierCity: parties.city,
      supplierGstin: parties.gstin,
      orderNo: orders.orderNo,
    })
    .from(purchaseOrders)
    .leftJoin(parties, eq(purchaseOrders.supplierId, parties.id))
    .leftJoin(orders, eq(purchaseOrders.orderId, orders.id))
    .where(eq(purchaseOrders.id, poId))
    .limit(1);

  if (!po) notFound();

  const items = await db
    .select({
      yarnCount: yarnCounts.name,
      yarnMill: yarnMills.name,
      fabric: fabrics.name,
      accessory: accessories.name,
      color: colors.name,
      dia: diameters.name,
      gsm: purchaseOrderItems.gsm,
      itemDescription: purchaseOrderItems.itemDescription,
      uomCode: uoms.code,
      poQty: purchaseOrderItems.poQty,
      rate: purchaseOrderItems.rate,
      perUnit: purchaseOrderItems.perUnit,
      amount: purchaseOrderItems.amount,
    })
    .from(purchaseOrderItems)
    .leftJoin(yarnCounts, eq(purchaseOrderItems.yarnCountId, yarnCounts.id))
    .leftJoin(yarnMills, eq(purchaseOrderItems.yarnMillId, yarnMills.id))
    .leftJoin(fabrics, eq(purchaseOrderItems.fabricId, fabrics.id))
    .leftJoin(accessories, eq(purchaseOrderItems.accessoryId, accessories.id))
    .leftJoin(colors, eq(purchaseOrderItems.colorId, colors.id))
    .leftJoin(diameters, eq(purchaseOrderItems.diaId, diameters.id))
    .leftJoin(uoms, eq(purchaseOrderItems.uomId, uoms.id))
    .where(eq(purchaseOrderItems.poId, poId));

  await recordAuditLog({
    userId: user.id,
    username: user.username,
    action: "PRINT",
    moduleCode: "05-procurement-stores",
    entityType: "purchase_orders",
    entityId: po.id,
    documentNo: po.poNo,
    summary: `Opened Legacy A4 PO print view for ${po.poNo}`,
  });

  const halfTax = Number(po.taxAmount || 0) / 2;
  const halfPct = Number(po.taxPct || 0) / 2;

  return (
    <LegacyPrintShell
      backHref="/procurement/pos"
      backLabel="Back to Purchase Orders"
      title={`PURCHASE ORDER - ${po.poDomain.replace("_", " & ")}`}
    >
      <div className="grid grid-cols-2 border border-black mb-2">
        <div className="p-2 border-r border-black">
          <div className="font-bold text-xs uppercase">{company?.name ?? "Garment ERP"}</div>
          <div>{[company?.addressLine1, company?.addressLine2, company?.city, company?.pincode].filter(Boolean).join(", ")}</div>
          <div>Phone: {company?.phone ?? "—"}</div>
          <div>GSTIN NO: {company?.gstin ?? "—"} &nbsp;|&nbsp; State: {company?.state ?? "TN"}</div>
        </div>
        <div className="p-2">
          <div><strong>To : M/s. {po.supplierName}</strong></div>
          <div>{[po.supplierAddress, po.supplierCity].filter(Boolean).join(", ")}</div>
          <div>GSTIN NO: {po.supplierGstin ?? "—"}</div>
        </div>
      </div>

      <div className="grid grid-cols-2 border border-black mb-2 text-[10px]">
        <div className="p-2 border-r border-black">
          <div><strong>PO.No :</strong> {po.poNo}</div>
          <div><strong>Date :</strong> {formatDate(po.poDate)}</div>
          <div><strong>Status :</strong> {po.status}</div>
        </div>
        <div className="p-2">
          <div><strong>Ord.No :</strong> {po.orderNo ?? "GENERAL"}</div>
          <div><strong>Del.Date :</strong> {formatDate(po.deliveryDate)}</div>
          <div><strong>Payment Terms :</strong> {po.paymentTerms ?? "—"}</div>
        </div>
      </div>

      <div className="mb-1.5 text-[10px]">
        We would like to place an order for the following items as per our terms and conditions:
      </div>

      <table className="w-full border-collapse border border-black mb-2 text-[10px]">
        <thead>
          <tr className="bg-slate-100">
            <th className="border border-black px-2 py-1 text-left">Sl</th>
            <th className="border border-black px-2 py-1 text-left">Item Description</th>
            <th className="border border-black px-2 py-1 text-left">Colour / Dia</th>
            <th className="border border-black px-2 py-1 text-center">Uom</th>
            <th className="border border-black px-2 py-1 text-right">Quantity</th>
            <th className="border border-black px-2 py-1 text-right">Price</th>
            <th className="border border-black px-2 py-1 text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, idx) => (
            <tr key={idx}>
              <td className="border border-black px-2 py-1">{idx + 1}</td>
              <td className="border border-black px-2 py-1">
                {[item.yarnCount, item.yarnMill, item.fabric, item.accessory, item.itemDescription]
                  .filter(Boolean)
                  .join(" / ") || "Item"}
                {item.gsm ? ` (GSM: ${item.gsm})` : ""}
              </td>
              <td className="border border-black px-2 py-1">
                {[item.color, item.dia].filter(Boolean).join(" / ") || "—"}
              </td>
              <td className="border border-black px-2 py-1 text-center">{item.uomCode ?? "—"}</td>
              <td className="border border-black px-2 py-1 text-right">{formatNumber(item.poQty, 3)}</td>
              <td className="border border-black px-2 py-1 text-right">
                {formatNumber(item.rate, 2)}/{item.perUnit}
              </td>
              <td className="border border-black px-2 py-1 text-right">{formatNumber(item.amount, 2)}</td>
            </tr>
          ))}
          <tr className="font-bold">
            <td colSpan={6} className="border border-black px-2 py-1 text-right">TOTAL :</td>
            <td className="border border-black px-2 py-1 text-right">{formatNumber(po.grossAmount, 2)}</td>
          </tr>
          {Number(po.freightAmount) > 0 && (
            <tr>
              <td colSpan={6} className="border border-black px-2 py-1 text-right">Freight / Packing :</td>
              <td className="border border-black px-2 py-1 text-right">{formatNumber(po.freightAmount, 2)}</td>
            </tr>
          )}
          {Number(po.taxAmount) > 0 && (
            <>
              <tr>
                <td colSpan={6} className="border border-black px-2 py-1 text-right">CGST % {halfPct.toFixed(2)}</td>
                <td className="border border-black px-2 py-1 text-right">{formatNumber(halfTax, 2)}</td>
              </tr>
              <tr>
                <td colSpan={6} className="border border-black px-2 py-1 text-right">SGST % {halfPct.toFixed(2)}</td>
                <td className="border border-black px-2 py-1 text-right">{formatNumber(halfTax, 2)}</td>
              </tr>
            </>
          )}
          <tr className="font-bold bg-slate-50">
            <td colSpan={6} className="border border-black px-2 py-1 text-right">Net Amount :</td>
            <td className="border border-black px-2 py-1 text-right">₹ {formatNumber(po.netAmount, 2)}</td>
          </tr>
        </tbody>
      </table>

      <div className="border border-black p-2 mb-3 text-[10px] space-y-1">
        <div><strong>Rupees :</strong> {numberToIndianWords(po.netAmount)}</div>
        <div><strong>1. Delivery Date :</strong> {formatDate(po.deliveryDate)} &nbsp;|&nbsp; <strong>2. Delivery At :</strong> {po.deliveryAt ?? "Main Store"}</div>
        {po.remarks && <div><strong>Remarks :</strong> {po.remarks}</div>}
        <div className="pt-1 border-t border-slate-300">
          <strong>Despatch Instructions :</strong> 1) Please mention the above PO.No and Order Ref in all your Correspondence, Challans &amp; Bills. 2) Any items more or less than the ordered qty will not be accepted. 3) Prior to bulk supply, samples should be approved by us.
        </div>
      </div>

      <div className="grid grid-cols-4 gap-4 pt-12 text-center border-t border-dashed border-black mt-6 text-[10px]">
        <div>Prepared By</div>
        <div>Accepted By</div>
        <div>Verified By</div>
        <div className="font-bold">For {company?.name ?? "Garment ERP"}</div>
      </div>
    </LegacyPrintShell>
  );
}
