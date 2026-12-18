import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { companyProfile } from "@/modules/01-admin/schema";
import {
  colorCombos,
  diameters,
  fabrics,
  merchandisers,
  parties,
  portions,
  processes,
  sizes,
} from "@/modules/02-masters/schema";
import {
  orderBudgets,
  orderFabricConsumption,
  orderGarmentProcessSequence,
  orderQtyMatrix,
  orders,
} from "@/modules/03-merchandising/schema";
import { formatDate, formatNumber } from "@/lib/utils";
import { LegacyPrintShell } from "@/components/printing/LegacyPrintShell";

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
      prodExcessPct: orders.prodExcessPct,
      saleRate: orders.saleRate,
      status: orders.status,
      remarks: orders.remarks,
      buyerName: parties.name,
      merchName: merchandisers.name,
    })
    .from(orders)
    .leftJoin(parties, eq(orders.buyerId, parties.id))
    .leftJoin(merchandisers, eq(orders.merchandiserId, merchandisers.id))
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
      knitDia: diameters.name,
      greyGsm: orderFabricConsumption.greyGsm,
      finishGsm: orderFabricConsumption.finishGsm,
      pieceWeightGm: orderFabricConsumption.pieceWeightGm,
    })
    .from(orderFabricConsumption)
    .leftJoin(portions, eq(orderFabricConsumption.portionId, portions.id))
    .leftJoin(fabrics, eq(orderFabricConsumption.fabricId, fabrics.id))
    .leftJoin(diameters, eq(orderFabricConsumption.knitDiaId, diameters.id))
    .where(eq(orderFabricConsumption.orderId, orderId));

  const cmtSeq = await db
    .select({
      seqNo: orderGarmentProcessSequence.seqNo,
      processName: processes.name,
      excessPct: orderGarmentProcessSequence.excessPct,
      ratePerPcs: orderGarmentProcessSequence.ratePerPcs,
    })
    .from(orderGarmentProcessSequence)
    .leftJoin(processes, eq(orderGarmentProcessSequence.processId, processes.id))
    .where(eq(orderGarmentProcessSequence.orderId, orderId));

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
    summary: `Opened Legacy A4 print view for order ${order.orderNo}`,
  });

  // Group size columns cleanly for legacy matrix layout
  const sizeCols = Array.from(new Set(matrix.map((m) => m.sizeName || "Std")));
  const comboNames = Array.from(new Set(matrix.map((m) => m.comboName || "Combo")));

  return (
    <LegacyPrintShell
      backHref={`/merchandising/orders/${order.id}`}
      backLabel="Back to Order Workspace"
      title="ORDER DETAILS"
    >
      <div className="grid grid-cols-2 border border-black mb-3">
        <div className="p-2 border-r border-black">
          <div className="font-bold text-xs uppercase">{company?.name ?? "Garment ERP"}</div>
          <div>{[company?.addressLine1, company?.city, company?.pincode].filter(Boolean).join(", ")}</div>
          <div>Phone: {company?.phone ?? "—"} | GSTIN: {company?.gstin ?? "—"}</div>
        </div>
        <div className="p-2 space-y-0.5">
          <div><strong>Order No :</strong> {order.orderNo}</div>
          <div><strong>Style No :</strong> {order.styleNo}</div>
          <div><strong>Buyer :</strong> {order.buyerName ?? "—"} &nbsp;|&nbsp; <strong>Merch :</strong> {order.merchName ?? "—"}</div>
          <div><strong>Ord.Qty :</strong> {formatNumber(order.totalOrderQty, 0)} &nbsp;|&nbsp; <strong>Prod.Qty :</strong> {formatNumber(order.totalProdQty, 0)} (+{order.prodExcessPct}%)</div>
          <div><strong>Ord.Dt :</strong> {formatDate(order.orderDate)} &nbsp;|&nbsp; <strong>Del.Dt :</strong> {formatDate(order.deliveryDate)}</div>
        </div>
      </div>

      <div className="font-bold mb-1">1. Order &amp; Production Qty Breakdown</div>
      <table className="w-full border-collapse border border-black mb-3 text-[10px]">
        <thead>
          <tr className="bg-slate-100">
            <th className="border border-black px-2 py-1 text-left">Sl</th>
            <th className="border border-black px-2 py-1 text-left">Colour / Combo</th>
            {sizeCols.map((sz) => (
              <th key={sz} className="border border-black px-2 py-1 text-right">{sz} (Ord/Prod)</th>
            ))}
            <th className="border border-black px-2 py-1 text-right">Total Ord</th>
            <th className="border border-black px-2 py-1 text-right">Total Prod</th>
          </tr>
        </thead>
        <tbody>
          {comboNames.map((combo, idx) => {
            const rows = matrix.filter((m) => (m.comboName || "Combo") === combo);
            const tOrd = rows.reduce((s, r) => s + r.orderQty, 0);
            const tProd = rows.reduce((s, r) => s + r.prodQty, 0);
            return (
              <tr key={combo}>
                <td className="border border-black px-2 py-1">{idx + 1}</td>
                <td className="border border-black px-2 py-1">{combo}</td>
                {sizeCols.map((sz) => {
                  const cell = rows.find((r) => (r.sizeName || "Std") === sz);
                  return (
                    <td key={sz} className="border border-black px-2 py-1 text-right">
                      {cell ? `${cell.orderQty} / ${cell.prodQty}` : "—"}
                    </td>
                  );
                })}
                <td className="border border-black px-2 py-1 text-right font-bold">{tOrd}</td>
                <td className="border border-black px-2 py-1 text-right font-bold">{tProd}</td>
              </tr>
            );
          })}
          {comboNames.length === 0 && (
            <tr>
              <td colSpan={sizeCols.length + 4} className="border border-black px-2 py-2 text-center">
                No quantity matrix rows entered.
              </td>
            </tr>
          )}
        </tbody>
      </table>

      <div className="font-bold mb-1">2. Fabric Grammage &amp; Dia Details</div>
      <table className="w-full border-collapse border border-black mb-3 text-[10px]">
        <thead>
          <tr className="bg-slate-100">
            <th className="border border-black px-2 py-1 text-left">Portion</th>
            <th className="border border-black px-2 py-1 text-left">Fabric Descr</th>
            <th className="border border-black px-2 py-1 text-center">Knit Dia</th>
            <th className="border border-black px-2 py-1 text-right">Grey GSM</th>
            <th className="border border-black px-2 py-1 text-right">Final GSM</th>
            <th className="border border-black px-2 py-1 text-right">Pcs Wgt (gm)</th>
          </tr>
        </thead>
        <tbody>
          {consumption.map((c, idx) => (
            <tr key={idx}>
              <td className="border border-black px-2 py-1">{c.portionName ?? "All"}</td>
              <td className="border border-black px-2 py-1">{c.fabricName ?? "—"}</td>
              <td className="border border-black px-2 py-1 text-center">{c.knitDia ?? "—"}</td>
              <td className="border border-black px-2 py-1 text-right">{c.greyGsm ?? "—"}</td>
              <td className="border border-black px-2 py-1 text-right">{c.finishGsm ?? "—"}</td>
              <td className="border border-black px-2 py-1 text-right">{c.pieceWeightGm}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {cmtSeq.length > 0 && (
        <>
          <div className="font-bold mb-1">3. Garment Process Sequence &amp; Excess %</div>
          <table className="w-full border-collapse border border-black mb-3 text-[10px]">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-black px-2 py-1 text-left">Seq</th>
                <th className="border border-black px-2 py-1 text-left">Process</th>
                <th className="border border-black px-2 py-1 text-right">Excess %</th>
                <th className="border border-black px-2 py-1 text-right">Rate / Pc</th>
              </tr>
            </thead>
            <tbody>
              {cmtSeq.map((s) => (
                <tr key={s.seqNo}>
                  <td className="border border-black px-2 py-1">{s.seqNo}</td>
                  <td className="border border-black px-2 py-1">{s.processName}</td>
                  <td className="border border-black px-2 py-1 text-right">{s.excessPct}%</td>
                  <td className="border border-black px-2 py-1 text-right">₹{s.ratePerPcs}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {budget && (
        <div className="border border-black p-2 mb-4 flex justify-between text-[10px]">
          <span><strong>Budget Status:</strong> {budget.status}</span>
          <span>
            <strong>Sales:</strong> ₹{formatNumber(budget.totalSalesValue)} &nbsp;|&nbsp;
            <strong>Cost:</strong> ₹{formatNumber(budget.totalBudgetCost)} &nbsp;|&nbsp;
            <strong>Profit:</strong> ₹{formatNumber(budget.estimatedProfit)}
          </span>
        </div>
      )}

      <div className="grid grid-cols-3 gap-6 pt-12 text-center border-t border-dashed border-black mt-8 text-[10px]">
        <div>Prepared By</div>
        <div>Merchandiser</div>
        <div>For {company?.name ?? "Garment ERP"}</div>
      </div>
    </LegacyPrintShell>
  );
}
