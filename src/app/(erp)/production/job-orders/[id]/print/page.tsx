import { eq } from "drizzle-orm";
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
  productionJobOrderItems,
  productionJobOrders,
} from "@/modules/06-production-cmt/schema";
import { formatDate, formatNumber } from "@/lib/utils";
import { LegacyPrintShell } from "@/components/printing/LegacyPrintShell";
import { numberToIndianWords } from "@/core/printing/amountInWords";

export const dynamic = "force-dynamic";

export default async function PrintProductionJobOrderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("06-production-cmt", "job_orders", "print_export");
  const { id } = await params;
  const jobId = Number(id);

  const [company] = await db.select().from(companyProfile).limit(1);
  const [job] = await db
    .select({
      id: productionJobOrders.id,
      jobNo: productionJobOrders.jobNo,
      jobDate: productionJobOrders.jobDate,
      agreedDeliveryDate: productionJobOrders.agreedDeliveryDate,
      jobType: productionJobOrders.jobType,
      isInside: productionJobOrders.isInside,
      paymentTerms: productionJobOrders.paymentTerms,
      deliveryTerms: productionJobOrders.deliveryTerms,
      remarks: productionJobOrders.remarks,
      partyName: parties.name,
      partyAddress: parties.addressLine1,
      partyCity: parties.city,
      partyGstin: parties.gstin,
      lineName: productionLines.name,
      orderNo: orders.orderNo,
      styleNo: orders.styleNo,
      garmentName: garmentTypes.name,
      processName: processes.name,
    })
    .from(productionJobOrders)
    .leftJoin(parties, eq(productionJobOrders.partyId, parties.id))
    .leftJoin(productionLines, eq(productionJobOrders.productionLineId, productionLines.id))
    .leftJoin(orders, eq(productionJobOrders.orderId, orders.id))
    .leftJoin(garmentTypes, eq(productionJobOrders.garmentTypeId, garmentTypes.id))
    .leftJoin(processes, eq(productionJobOrders.processId, processes.id))
    .where(eq(productionJobOrders.id, jobId))
    .limit(1);

  if (!job) notFound();

  const items = await db
    .select({
      combo: colorCombos.name,
      portion: portions.name,
      size: sizes.name,
      qtyPcs: productionJobOrderItems.qtyPcs,
      ratePerPc: productionJobOrderItems.ratePerPc,
    })
    .from(productionJobOrderItems)
    .leftJoin(colorCombos, eq(productionJobOrderItems.colorComboId, colorCombos.id))
    .leftJoin(portions, eq(productionJobOrderItems.portionId, portions.id))
    .leftJoin(sizes, eq(productionJobOrderItems.sizeId, sizes.id))
    .where(eq(productionJobOrderItems.jobOrderId, jobId));

  await recordAuditLog({
    userId: user.id,
    username: user.username,
    action: "PRINT",
    moduleCode: "06-production-cmt",
    entityType: "production_job_orders",
    entityId: job.id,
    documentNo: job.jobNo,
    summary: `Opened Legacy A4 Production Work Order print view for ${job.jobNo}`,
  });

  const totalQty = items.reduce((s, i) => s + i.qtyPcs, 0);
  const totalAmount = items.reduce(
    (s, i) => s + i.qtyPcs * Number(i.ratePerPc || 0),
    0
  );

  return (
    <LegacyPrintShell
      backHref="/production/job-orders"
      backLabel="Back to Work Orders"
      title={`PRODUCTION WORK ORDER - ${job.processName?.toUpperCase() ?? job.jobType}`}
    >
      <div className="grid grid-cols-2 border border-black mb-2">
        <div className="p-2 border-r border-black">
          <div className="font-bold text-xs uppercase">{company?.name ?? "Garment ERP"}</div>
          <div>{[company?.addressLine1, company?.city, company?.pincode].filter(Boolean).join(", ")}</div>
          <div>Phone: {company?.phone ?? "—"} | GSTIN: {company?.gstin ?? "—"}</div>
        </div>
        <div className="p-2">
          <div>
            <strong>
              To : {job.isInside ? `IN-HOUSE (${job.lineName ?? "Production Floor"})` : job.partyName ?? "Contractor"}
            </strong>
          </div>
          <div>{!job.isInside ? [job.partyAddress, job.partyCity].filter(Boolean).join(", ") : "Internal Work Ticket"}</div>
          <div>{!job.isInside ? `GSTIN NO: ${job.partyGstin ?? "—"}` : `Process: ${job.processName ?? job.jobType}`}</div>
        </div>
      </div>

      <div className="border border-black p-2 mb-2 text-[10px]">
        <strong>Job No :</strong> {job.jobNo} &nbsp;|&nbsp;
        <strong>Date :</strong> {formatDate(job.jobDate)} &nbsp;|&nbsp;
        <strong>Order No :</strong> {job.orderNo ?? "—"} ({job.styleNo ?? "—"}) &nbsp;|&nbsp;
        <strong>Garment :</strong> {job.garmentName ?? "—"} &nbsp;|&nbsp;
        <strong>Agreed Del :</strong> {job.agreedDeliveryDate ? formatDate(job.agreedDeliveryDate) : "—"}
      </div>

      <table className="w-full border-collapse border border-black mb-3 text-[10px]">
        <thead>
          <tr className="bg-slate-100">
            <th className="border border-black px-2 py-1 text-left">Sl</th>
            <th className="border border-black px-2 py-1 text-left">Color / Combo</th>
            <th className="border border-black px-2 py-1 text-left">Portion</th>
            <th className="border border-black px-2 py-1 text-left">Size</th>
            <th className="border border-black px-2 py-1 text-right">Qty (Pcs)</th>
            <th className="border border-black px-2 py-1 text-right">Rate / Pc</th>
            <th className="border border-black px-2 py-1 text-right">Amount (₹)</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, idx) => {
            const amt = item.qtyPcs * Number(item.ratePerPc || 0);
            return (
              <tr key={idx}>
                <td className="border border-black px-2 py-1">{idx + 1}</td>
                <td className="border border-black px-2 py-1">{item.combo ?? "Assorted"}</td>
                <td className="border border-black px-2 py-1">{item.portion ?? "Full Garment"}</td>
                <td className="border border-black px-2 py-1">{item.size ?? "All"}</td>
                <td className="border border-black px-2 py-1 text-right">{item.qtyPcs}</td>
                <td className="border border-black px-2 py-1 text-right">{formatNumber(item.ratePerPc, 2)}</td>
                <td className="border border-black px-2 py-1 text-right">{formatNumber(amt, 2)}</td>
              </tr>
            );
          })}
          <tr className="font-bold">
            <td colSpan={4} className="border border-black px-2 py-1 text-right">TOTAL</td>
            <td className="border border-black px-2 py-1 text-right">{totalQty} Pcs</td>
            <td className="border border-black px-2 py-1"></td>
            <td className="border border-black px-2 py-1 text-right">{formatNumber(totalAmount, 2)}</td>
          </tr>
        </tbody>
      </table>

      <div className="border border-black p-2 mb-3 text-[10px] space-y-1">
        <div><strong>Amount in Words :</strong> {numberToIndianWords(totalAmount)}</div>
        <div><strong>Payment Terms :</strong> {job.paymentTerms ?? "—"} &nbsp;|&nbsp; <strong>Delivery Terms :</strong> {job.deliveryTerms ?? "—"}</div>
        {job.remarks && <div><strong>Remarks :</strong> {job.remarks}</div>}
      </div>

      <div className="grid grid-cols-3 text-center pt-8 text-[10px]">
        <div>Prepared By</div>
        <div>Production Manager</div>
        <div>For {company?.shortName ?? company?.name ?? "Authorized Signatory"}</div>
      </div>
    </LegacyPrintShell>
  );
}
