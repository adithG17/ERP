import Link from "next/link";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { companyProfile } from "@/modules/01-admin/schema";
import {
  colors,
  fabrics,
  parties,
  processes,
  yarnCounts,
} from "@/modules/02-masters/schema";
import { orders } from "@/modules/03-merchandising/schema";
import { jobWorkDcItems, jobWorkDcs } from "@/modules/04-yarn-fabric/schema";
import { formatDate, formatNumber } from "@/lib/utils";
import { PrintButton } from "@/components/PrintButton";

export const dynamic = "force-dynamic";

export default async function PrintJobWorkDcPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("04-yarn-fabric", "dcs", "print_export");
  const { id } = await params;
  const dcId = Number(id);

  const [company] = await db.select().from(companyProfile).limit(1);
  const [dc] = await db
    .select({
      id: jobWorkDcs.id,
      dcNo: jobWorkDcs.dcNo,
      dcDate: jobWorkDcs.dcDate,
      vehicleNo: jobWorkDcs.vehicleNo,
      deliveredBy: jobWorkDcs.deliveredBy,
      goodsValue: jobWorkDcs.goodsValue,
      remarks: jobWorkDcs.remarks,
      processName: processes.name,
      partyName: parties.name,
      partyAddress: parties.addressLine1,
      partyCity: parties.city,
      partyGstin: parties.gstin,
      orderNo: orders.orderNo,
    })
    .from(jobWorkDcs)
    .leftJoin(processes, eq(jobWorkDcs.processId, processes.id))
    .leftJoin(parties, eq(jobWorkDcs.partyId, parties.id))
    .leftJoin(orders, eq(jobWorkDcs.orderId, orders.id))
    .where(eq(jobWorkDcs.id, dcId))
    .limit(1);

  if (!dc) notFound();

  const items = await db
    .select({
      yarnCount: yarnCounts.name,
      fabric: fabrics.name,
      color: colors.name,
      lotNo: jobWorkDcItems.lotNo,
      bagsOrRolls: jobWorkDcItems.bagsOrRolls,
      netWeightKgs: jobWorkDcItems.netWeightKgs,
    })
    .from(jobWorkDcItems)
    .leftJoin(yarnCounts, eq(jobWorkDcItems.yarnCountId, yarnCounts.id))
    .leftJoin(fabrics, eq(jobWorkDcItems.fabricId, fabrics.id))
    .leftJoin(colors, eq(jobWorkDcItems.colorId, colors.id))
    .where(eq(jobWorkDcItems.dcId, dcId));

  await recordAuditLog({
    userId: user.id,
    username: user.username,
    action: "PRINT",
    moduleCode: "04-yarn-fabric",
    entityType: "job_work_dcs",
    entityId: dc.id,
    documentNo: dc.dcNo,
    summary: `Opened A4 Job-Work DC print view for ${dc.dcNo}`,
  });

  const totalBags = items.reduce((s, i) => s + i.bagsOrRolls, 0);
  const totalKgs = items.reduce((s, i) => s + Number(i.netWeightKgs || 0), 0);

  return (
    <div className="space-y-4">
      <div className="no-print flex items-center justify-between">
        <Link href="/yarn-fabric/dcs" className="text-sm font-medium text-blue-700 hover:underline">
          ← Back to Delivery Challans
        </Link>
        <PrintButton />
      </div>

      <div className="bg-white border border-slate-300 p-8 rounded-lg text-slate-900 print:border-0 print:p-0">
        <div className="text-center border-b-2 border-slate-900 pb-2 mb-4">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-600">
            Job-Work Delivery Challan ({dc.processName})
          </div>
          <h1 className="text-xl font-bold uppercase">{company?.name ?? "Garment ERP"}</h1>
          <p className="text-xs text-slate-600">
            {[company?.addressLine1, company?.city, company?.state, company?.pincode].filter(Boolean).join(", ")} | GSTIN: {company?.gstin ?? "—"}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4 text-xs border border-slate-300 p-3 mb-4">
          <div>
            <div className="text-slate-500">To Job Worker:</div>
            <div className="font-bold text-sm">{dc.partyName}</div>
            <div>{[dc.partyAddress, dc.partyCity].filter(Boolean).join(", ")}</div>
            <div>GSTIN: {dc.partyGstin ?? "—"}</div>
          </div>
          <div className="space-y-1">
            <div><strong>DC No:</strong> {dc.dcNo}</div>
            <div><strong>Date:</strong> {formatDate(dc.dcDate)}</div>
            <div><strong>Order Ref:</strong> {dc.orderNo ?? "General"}</div>
            <div><strong>Vehicle No:</strong> {dc.vehicleNo ?? "—"}</div>
          </div>
        </div>

        <table className="w-full text-xs border-collapse border border-slate-300 mb-5">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-slate-300 px-2 py-1.5 text-left">Sl</th>
              <th className="border border-slate-300 px-2 py-1.5 text-left">Material Description</th>
              <th className="border border-slate-300 px-2 py-1.5 text-left">Color</th>
              <th className="border border-slate-300 px-2 py-1.5 text-left">Lot No</th>
              <th className="border border-slate-300 px-2 py-1.5 text-right">Bags / Rolls</th>
              <th className="border border-slate-300 px-2 py-1.5 text-right">Net Wgt (Kg)</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, idx) => (
              <tr key={idx}>
                <td className="border border-slate-300 px-2 py-1">{idx + 1}</td>
                <td className="border border-slate-300 px-2 py-1">
                  {[item.yarnCount, item.fabric].filter(Boolean).join(" / ") || "Material"}
                </td>
                <td className="border border-slate-300 px-2 py-1">{item.color ?? "Grey"}</td>
                <td className="border border-slate-300 px-2 py-1">{item.lotNo ?? "—"}</td>
                <td className="border border-slate-300 px-2 py-1 text-right">{item.bagsOrRolls}</td>
                <td className="border border-slate-300 px-2 py-1 text-right">{formatNumber(item.netWeightKgs, 3)}</td>
              </tr>
            ))}
            <tr className="font-bold bg-slate-50">
              <td colSpan={4} className="border border-slate-300 px-2 py-1.5 text-right">TOTAL</td>
              <td className="border border-slate-300 px-2 py-1.5 text-right">{totalBags}</td>
              <td className="border border-slate-300 px-2 py-1.5 text-right">{formatNumber(totalKgs, 3)}</td>
            </tr>
          </tbody>
        </table>

        <p className="text-[11px] italic text-slate-600 mb-8">
          Goods sent for process on Job-Work basis only. Not for sale. Returnable after processing.
        </p>

        <div className="grid grid-cols-3 gap-6 pt-8 text-xs text-center">
          <div className="border-t border-slate-400 pt-1">Receiver&apos;s Signature</div>
          <div className="border-t border-slate-400 pt-1">Delivered By: {dc.deliveredBy || "—"}</div>
          <div className="border-t border-slate-400 pt-1">For {company?.name ?? "Garment ERP"}</div>
        </div>
      </div>
    </div>
  );
}
