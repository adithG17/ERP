import Link from "next/link";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { companyProfile } from "@/modules/01-admin/schema";
import {
  colorCombos,
  fabrics,
  parties,
  portions,
  sizes,
} from "@/modules/02-masters/schema";
import {
  orderBudgets,
  orderFabricConsumption,
  orderQtyMatrix,
  orders,
} from "@/modules/03-merchandising/schema";
import { formatDate, formatNumber } from "@/lib/utils";
import { PrintButton } from "@/components/PrintButton";

export const dynamic = "force-dynamic";

export default async function PrintOrderSheetPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("03-merchandising", "orders", "print_export");
  const { id } = await params;
  const orderId = Number(id);

  const [company] = await db.select().from(companyProfile).limit(1);
  const [order] = await db
    .select({
      id: orders.id,
      orderNo: orders.orderNo,
      styleNo: orders.styleNo,
      orderDate: orders.orderDate,
      deliveryDate: orders.deliveryDate,
      totalOrderQty: orders.totalOrderQty,
      totalProdQty: orders.totalProdQty,
      saleRate: orders.saleRate,
      status: orders.status,
      remarks: orders.remarks,
      buyerName: parties.name,
      buyerCity: parties.city,
    })
    .from(orders)
    .leftJoin(parties, eq(orders.buyerId, parties.id))
    .where(eq(orders.id, orderId))
    .limit(1);

  if (!order) notFound();

  const matrix = await db
    .select({
      comboName: colorCombos.name,
      sizeName: sizes.name,
      orderQty: orderQtyMatrix.orderQty,
      prodQty: orderQtyMatrix.prodQty,
    })
    .from(orderQtyMatrix)
    .leftJoin(colorCombos, eq(orderQtyMatrix.colorComboId, colorCombos.id))
    .leftJoin(sizes, eq(orderQtyMatrix.sizeId, sizes.id))
    .where(eq(orderQtyMatrix.orderId, orderId));

  const consumption = await db
    .select({
      portionName: portions.name,
      fabricName: fabrics.name,
      greyGsm: orderFabricConsumption.greyGsm,
      finishGsm: orderFabricConsumption.finishGsm,
      pieceWeightGm: orderFabricConsumption.pieceWeightGm,
    })
    .from(orderFabricConsumption)
    .leftJoin(portions, eq(orderFabricConsumption.portionId, portions.id))
    .leftJoin(fabrics, eq(orderFabricConsumption.fabricId, fabrics.id))
    .where(eq(orderFabricConsumption.orderId, orderId));

  const [budget] = await db
    .select()
    .from(orderBudgets)
    .where(eq(orderBudgets.orderId, orderId))
    .limit(1);

  await recordAuditLog({
    userId: user.id,
    username: user.username,
    action: "PRINT",
    moduleCode: "03-merchandising",
    entityType: "orders",
    entityId: order.id,
    documentNo: order.orderNo,
    summary: `Opened A4 print view for order ${order.orderNo}`,
  });

  return (
    <div className="space-y-4">
      <div className="no-print flex items-center justify-between">
        <Link
          href={`/merchandising/orders/${order.id}`}
          className="text-sm font-medium text-blue-700 hover:underline"
        >
          ← Back to Order Workspace
        </Link>
        <PrintButton />
      </div>

      <div className="bg-white border border-slate-300 p-8 rounded-lg text-slate-900 print:border-0 print:p-0">
        {/* A4 Company Header */}
        <div className="border-b-2 border-slate-900 pb-4 mb-4 flex justify-between items-start">
          <div>
            <h1 className="text-xl font-bold uppercase tracking-wide">
              {company?.name ?? "Garment ERP"}
            </h1>
            <p className="text-xs text-slate-600">
              {[company?.addressLine1, company?.city, company?.state, company?.pincode]
                .filter(Boolean)
                .join(", ")}
            </p>
            <p className="text-xs text-slate-600">
              GSTIN: {company?.gstin ?? "—"} • Phone: {company?.phone ?? "—"}
            </p>
          </div>
          <div className="text-right">
            <div className="text-sm font-bold uppercase">Order Specification Sheet</div>
            <div className="text-base font-bold text-slate-900">{order.orderNo}</div>
            <div className="text-xs text-slate-600">Order Date: {formatDate(order.orderDate)}</div>
          </div>
        </div>

        {/* Order Meta */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs border border-slate-300 p-3 mb-5">
          <div>
            <span className="text-slate-500 block">Buyer</span>
            <span className="font-semibold">{order.buyerName ?? "—"}</span>
          </div>
          <div>
            <span className="text-slate-500 block">Style No</span>
            <span className="font-semibold">{order.styleNo}</span>
          </div>
          <div>
            <span className="text-slate-500 block">Delivery Date</span>
            <span className="font-semibold">{formatDate(order.deliveryDate)}</span>
          </div>
          <div>
            <span className="text-slate-500 block">Ord / Prod Qty</span>
            <span className="font-semibold">
              {formatNumber(order.totalOrderQty, 0)} / {formatNumber(order.totalProdQty, 0)} pcs
            </span>
          </div>
        </div>

        {/* Quantity Breakdown */}
        <h2 className="text-xs font-bold uppercase text-slate-700 mb-2">
          1. Color &amp; Size Breakdown
        </h2>
        <table className="w-full text-xs border-collapse border border-slate-300 mb-5">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-slate-300 px-2 py-1.5 text-left">Color Combo</th>
              <th className="border border-slate-300 px-2 py-1.5 text-left">Size</th>
              <th className="border border-slate-300 px-2 py-1.5 text-right">Order Qty</th>
              <th className="border border-slate-300 px-2 py-1.5 text-right">Prod Qty</th>
            </tr>
          </thead>
          <tbody>
            {matrix.map((m, idx) => (
              <tr key={idx}>
                <td className="border border-slate-300 px-2 py-1">{m.comboName ?? "—"}</td>
                <td className="border border-slate-300 px-2 py-1">{m.sizeName ?? "—"}</td>
                <td className="border border-slate-300 px-2 py-1 text-right">{m.orderQty}</td>
                <td className="border border-slate-300 px-2 py-1 text-right">{m.prodQty}</td>
              </tr>
            ))}
            {matrix.length === 0 && (
              <tr>
                <td colSpan={4} className="border border-slate-300 px-2 py-2 text-center text-slate-500">
                  No quantity breakdown rows entered.
                </td>
              </tr>
            )}
          </tbody>
        </table>

        {/* Fabric Consumption */}
        <h2 className="text-xs font-bold uppercase text-slate-700 mb-2">
          2. Fabric Consumption &amp; GSM
        </h2>
        <table className="w-full text-xs border-collapse border border-slate-300 mb-5">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-slate-300 px-2 py-1.5 text-left">Portion</th>
              <th className="border border-slate-300 px-2 py-1.5 text-left">Fabric</th>
              <th className="border border-slate-300 px-2 py-1.5 text-right">Grey GSM</th>
              <th className="border border-slate-300 px-2 py-1.5 text-right">Final GSM</th>
              <th className="border border-slate-300 px-2 py-1.5 text-right">Pcs Wgt (gm)</th>
            </tr>
          </thead>
          <tbody>
            {consumption.map((c, idx) => (
              <tr key={idx}>
                <td className="border border-slate-300 px-2 py-1">{c.portionName ?? "All"}</td>
                <td className="border border-slate-300 px-2 py-1">{c.fabricName ?? "—"}</td>
                <td className="border border-slate-300 px-2 py-1 text-right">{c.greyGsm ?? "—"}</td>
                <td className="border border-slate-300 px-2 py-1 text-right">{c.finishGsm ?? "—"}</td>
                <td className="border border-slate-300 px-2 py-1 text-right">{c.pieceWeightGm}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Budget Summary if exists */}
        {budget && (
          <div className="border border-slate-300 p-3 mb-6 text-xs flex justify-between">
            <div>
              <strong>Budget Status:</strong> {budget.status}
            </div>
            <div>
              <strong>Sales:</strong> ₹{formatNumber(budget.totalSalesValue)} |{" "}
              <strong>Cost:</strong> ₹{formatNumber(budget.totalBudgetCost)} |{" "}
              <strong>Est. Profit:</strong> ₹{formatNumber(budget.estimatedProfit)}
            </div>
          </div>
        )}

        {/* Signatory Block */}
        <div className="grid grid-cols-3 gap-6 pt-10 text-xs text-center">
          <div className="border-t border-slate-400 pt-1">Prepared By</div>
          <div className="border-t border-slate-400 pt-1">Merchandiser</div>
          <div className="border-t border-slate-400 pt-1">Authorized Signatory</div>
        </div>
      </div>
    </div>
  );
}
