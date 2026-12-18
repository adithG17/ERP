import Link from "next/link";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { companyProfile } from "@/modules/01-admin/schema";
import {
  accessories,
  fabrics,
  parties,
  uoms,
  yarnCounts,
} from "@/modules/02-masters/schema";
import { orders } from "@/modules/03-merchandising/schema";
import {
  purchaseOrderItems,
  purchaseOrders,
} from "@/modules/05-procurement-stores/schema";
import { formatDate, formatNumber } from "@/lib/utils";
import { PrintButton } from "@/components/PrintButton";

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
      paymentTerms: purchaseOrders.paymentTerms,
      grossAmount: purchaseOrders.grossAmount,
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
      fabric: fabrics.name,
      accessory: accessories.name,
      itemDescription: purchaseOrderItems.itemDescription,
      uomCode: uoms.code,
      poQty: purchaseOrderItems.poQty,
      rate: purchaseOrderItems.rate,
      amount: purchaseOrderItems.amount,
    })
    .from(purchaseOrderItems)
    .leftJoin(yarnCounts, eq(purchaseOrderItems.yarnCountId, yarnCounts.id))
    .leftJoin(fabrics, eq(purchaseOrderItems.fabricId, fabrics.id))
    .leftJoin(accessories, eq(purchaseOrderItems.accessoryId, accessories.id))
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
    summary: `Opened A4 PO print view for ${po.poNo}`,
  });

  return (
    <div className="space-y-4">
      <div className="no-print flex items-center justify-between">
        <Link href="/procurement/pos" className="text-sm font-medium text-blue-700 hover:underline">
          ← Back to Purchase Orders
        </Link>
        <PrintButton />
      </div>

      <div className="bg-white border border-slate-300 p-8 rounded-lg text-slate-900 print:border-0 print:p-0">
        <div className="border-b-2 border-slate-900 pb-3 mb-4 flex justify-between items-start">
          <div>
            <h1 className="text-xl font-bold uppercase">{company?.name ?? "Garment ERP"}</h1>
            <p className="text-xs text-slate-600">
              {[company?.addressLine1, company?.city, company?.state, company?.pincode].filter(Boolean).join(", ")}
            </p>
            <p className="text-xs text-slate-600">GSTIN: {company?.gstin ?? "—"} | Phone: {company?.phone ?? "—"}</p>
          </div>
          <div className="text-right">
            <div className="text-sm font-bold uppercase">Purchase Order</div>
            <div className="text-base font-bold">{po.poNo}</div>
            <div className="text-xs text-slate-600">Date: {formatDate(po.poDate)}</div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 text-xs border border-slate-300 p-3 mb-4">
          <div>
            <div className="text-slate-500">Supplier:</div>
            <div className="font-bold text-sm">{po.supplierName}</div>
            <div>{[po.supplierAddress, po.supplierCity].filter(Boolean).join(", ")}</div>
            <div>GSTIN: {po.supplierGstin ?? "—"}</div>
          </div>
          <div className="space-y-1">
            <div><strong>Order Ref:</strong> {po.orderNo ?? "General"}</div>
            <div><strong>Delivery Date:</strong> {formatDate(po.deliveryDate)}</div>
            <div><strong>Payment Terms:</strong> {po.paymentTerms ?? "—"}</div>
            <div><strong>Status:</strong> {po.status}</div>
          </div>
        </div>

        <table className="w-full text-xs border-collapse border border-slate-300 mb-5">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-slate-300 px-2 py-1.5 text-left">Sl</th>
              <th className="border border-slate-300 px-2 py-1.5 text-left">Item Description</th>
              <th className="border border-slate-300 px-2 py-1.5 text-left">UOM</th>
              <th className="border border-slate-300 px-2 py-1.5 text-right">Qty</th>
              <th className="border border-slate-300 px-2 py-1.5 text-right">Rate (₹)</th>
              <th className="border border-slate-300 px-2 py-1.5 text-right">Amount (₹)</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, idx) => (
              <tr key={idx}>
                <td className="border border-slate-300 px-2 py-1">{idx + 1}</td>
                <td className="border border-slate-300 px-2 py-1">
                  {[item.yarnCount, item.fabric, item.accessory, item.itemDescription].filter(Boolean).join(" - ") || "Item"}
                </td>
                <td className="border border-slate-300 px-2 py-1">{item.uomCode ?? "—"}</td>
                <td className="border border-slate-300 px-2 py-1 text-right">{formatNumber(item.poQty, 3)}</td>
                <td className="border border-slate-300 px-2 py-1 text-right">{formatNumber(item.rate, 2)}</td>
                <td className="border border-slate-300 px-2 py-1 text-right">{formatNumber(item.amount, 2)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="flex justify-end mb-8">
          <div className="w-64 text-xs space-y-1 border border-slate-300 p-3">
            <div className="flex justify-between"><span>Gross Amount:</span><span>₹{formatNumber(po.grossAmount)}</span></div>
            <div className="flex justify-between"><span>Freight:</span><span>₹{formatNumber(po.freightAmount)}</span></div>
            <div className="flex justify-between"><span>GST ({po.taxPct}%):</span><span>₹{formatNumber(po.taxAmount)}</span></div>
            <div className="flex justify-between font-bold text-sm border-t border-slate-300 pt-1">
              <span>Net Total:</span><span>₹{formatNumber(po.netAmount)}</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-6 pt-8 text-xs text-center">
          <div className="border-t border-slate-400 pt-1">Prepared By</div>
          <div className="border-t border-slate-400 pt-1">Checked By</div>
          <div className="border-t border-slate-400 pt-1">Authorized Signatory</div>
        </div>
      </div>
    </div>
  );
}
