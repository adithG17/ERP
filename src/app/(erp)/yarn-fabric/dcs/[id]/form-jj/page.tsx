import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { companyProfile } from "@/modules/01-admin/schema";
import { parties, processes } from "@/modules/02-masters/schema";
import { jobWorkDcItems, jobWorkDcs } from "@/modules/04-yarn-fabric/schema";
import { formatDate, formatNumber } from "@/lib/utils";
import { LegacyPrintShell } from "@/components/printing/LegacyPrintShell";

export const dynamic = "force-dynamic";

export default async function FormJjPrintPage({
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
      stockDomain: jobWorkDcs.stockDomain,
      vehicleNo: jobWorkDcs.vehicleNo,
      goodsValue: jobWorkDcs.goodsValue,
      processName: processes.name,
      partyName: parties.name,
      partyAddress: parties.addressLine1,
      partyCity: parties.city,
      partyGstin: parties.gstin,
    })
    .from(jobWorkDcs)
    .leftJoin(processes, eq(jobWorkDcs.processId, processes.id))
    .leftJoin(parties, eq(jobWorkDcs.partyId, parties.id))
    .where(eq(jobWorkDcs.id, dcId))
    .limit(1);

  if (!dc) notFound();

  const items = await db
    .select({
      bagsOrRolls: jobWorkDcItems.bagsOrRolls,
      netWeightKgs: jobWorkDcItems.netWeightKgs,
    })
    .from(jobWorkDcItems)
    .where(eq(jobWorkDcItems.dcId, dcId));

  await recordAuditLog({
    userId: user.id,
    username: user.username,
    action: "PRINT",
    moduleCode: "04-yarn-fabric",
    entityType: "form_jj",
    entityId: dc.id,
    documentNo: dc.dcNo,
    summary: `Printed Form JJ for DC ${dc.dcNo}`,
  });

  const totalKgs = items.reduce((s, i) => s + Number(i.netWeightKgs || 0), 0);
  const totalBags = items.reduce((s, i) => s + i.bagsOrRolls, 0);

  return (
    <LegacyPrintShell
      backHref="/yarn-fabric/dcs"
      backLabel="Back to Delivery Challans"
      title="FORM JJ — DELIVERY NOTE"
    >
      <div className="text-center text-[10px] mb-2">
        [See rule 15(3), 15(18), 15(19), 15(20), 15(21)] — For Sales / Stock transfer / Works Contract / Labour
      </div>
      <div className="flex justify-between border border-black p-2 mb-2 text-[10px]">
        <span><strong>NO :</strong> {dc.dcNo}</span>
        <span><strong>Date :</strong> {formatDate(dc.dcDate)}</span>
        <span><strong>GSTIN :</strong> {company?.gstin ?? "—"}</span>
      </div>

      <table className="w-full border-collapse border border-black mb-3 text-[10px]">
        <tbody>
          <tr>
            <td className="border border-black p-2 font-bold w-2/5">1. Name &amp; Address of Consignor</td>
            <td className="border border-black p-2">
              <div className="font-bold">{company?.name}</div>
              <div>{[company?.addressLine1, company?.city, company?.pincode].filter(Boolean).join(", ")}</div>
              <div>GSTIN: {company?.gstin ?? "—"}</div>
            </td>
          </tr>
          <tr>
            <td className="border border-black p-2 font-bold">2. Name &amp; Address of Consignee</td>
            <td className="border border-black p-2">
              <div className="font-bold">{dc.partyName}</div>
              <div>{[dc.partyAddress, dc.partyCity].filter(Boolean).join(", ")}</div>
              <div>GSTIN: {dc.partyGstin ?? "—"}</div>
            </td>
          </tr>
          <tr>
            <td className="border border-black p-2 font-bold">3. Description of Goods Consigned</td>
            <td className="border border-black p-2">
              <div>(a) Name of Goods : {dc.stockDomain.replace("_", " ")}</div>
              <div>(b) Quantity / Weight : {formatNumber(totalKgs, 3)} Kgs ({totalBags} Bags/Rolls)</div>
              <div>(c) Value of Goods : ₹ {formatNumber(dc.goodsValue, 2)}</div>
            </td>
          </tr>
          <tr>
            <td className="border border-black p-2 font-bold">4. Purpose of Transport</td>
            <td className="border border-black p-2">
              (e) For Labour Work / Processing : <strong>{dc.processName}</strong>
            </td>
          </tr>
          <tr>
            <td className="border border-black p-2 font-bold">5. Vehicle No. / Transport</td>
            <td className="border border-black p-2">{dc.vehicleNo ?? "—"}</td>
          </tr>
          <tr>
            <td className="border border-black p-2 font-bold">6. Remarks</td>
            <td className="border border-black p-2">
              Goods Sent for Process. No Sale or Purchase is Involved.
            </td>
          </tr>
        </tbody>
      </table>

      <div className="text-[10px] mb-10">
        I/We certify that to the best of my/our knowledge the particulars are true, correct and complete.
      </div>
      <div className="grid grid-cols-2 gap-8 pt-8 text-center border-t border-dashed border-black text-[10px]">
        <div>Name &amp; Signature of the Transporter</div>
        <div className="font-bold">Authorised Signatory — For {company?.name ?? "Garment ERP"}</div>
      </div>
    </LegacyPrintShell>
  );
}
