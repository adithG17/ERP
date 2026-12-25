import { eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { notFound } from "next/navigation";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { companyProfile } from "@/modules/01-admin/schema";
import {
  colors,
  diameters,
  fabrics,
  parties,
  processes,
  yarnCounts,
  yarnMills,
} from "@/modules/02-masters/schema";
import { orders } from "@/modules/03-merchandising/schema";
import {
  jobWorkDcItems,
  jobWorkDcPrograms,
  jobWorkDcs,
  yarnFabricPrograms,
} from "@/modules/04-yarn-fabric/schema";
import { formatDate, formatNumber } from "@/lib/utils";
import { LegacyPrintShell } from "@/components/printing/LegacyPrintShell";

export const dynamic = "force-dynamic";

export default async function PrintJobWorkDcPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("04-yarn-fabric", "dcs", "print_export");
  const { id } = await params;
  const dcId = Number(id);

  const fromPartyAlias = alias(parties, "print_dc_from_party");
  const fromProcessAlias = alias(processes, "print_dc_from_process");

  const [company] = await db.select().from(companyProfile).limit(1);
  const [dc] = await db
    .select({
      id: jobWorkDcs.id,
      dcNo: jobWorkDcs.dcNo,
      dcDate: jobWorkDcs.dcDate,
      direction: jobWorkDcs.direction,
      vehicleNo: jobWorkDcs.vehicleNo,
      deliveredBy: jobWorkDcs.deliveredBy,
      goodsValue: jobWorkDcs.goodsValue,
      remarks: jobWorkDcs.remarks,
      fromProcessName: fromProcessAlias.name,
      fromPartyName: fromPartyAlias.name,
      fromPartyCity: fromPartyAlias.city,
      fromPartyGstin: fromPartyAlias.gstin,
      processName: processes.name,
      programNo: yarnFabricPrograms.programNo,
      partyName: parties.name,
      partyAddress: parties.addressLine1,
      partyCity: parties.city,
      partyGstin: parties.gstin,
      orderNo: orders.orderNo,
    })
    .from(jobWorkDcs)
    .leftJoin(fromProcessAlias, eq(jobWorkDcs.fromProcessId, fromProcessAlias.id))
    .leftJoin(fromPartyAlias, eq(jobWorkDcs.fromPartyId, fromPartyAlias.id))
    .leftJoin(processes, eq(jobWorkDcs.processId, processes.id))
    .leftJoin(yarnFabricPrograms, eq(jobWorkDcs.programId, yarnFabricPrograms.id))
    .leftJoin(parties, eq(jobWorkDcs.partyId, parties.id))
    .leftJoin(orders, eq(jobWorkDcs.orderId, orders.id))
    .where(eq(jobWorkDcs.id, dcId))
    .limit(1);

  if (!dc) notFound();

  const items = await db
    .select({
      yarnCount: yarnCounts.name,
      yarnMill: yarnMills.name,
      fabric: fabrics.name,
      color: colors.name,
      lotNo: jobWorkDcItems.lotNo,
      bagsOrRolls: jobWorkDcItems.bagsOrRolls,
      cones: jobWorkDcItems.cones,
      netWeightKgs: jobWorkDcItems.netWeightKgs,
      grossWeightKgs: jobWorkDcItems.grossWeightKgs,
    })
    .from(jobWorkDcItems)
    .leftJoin(yarnCounts, eq(jobWorkDcItems.yarnCountId, yarnCounts.id))
    .leftJoin(yarnMills, eq(jobWorkDcItems.yarnMillId, yarnMills.id))
    .leftJoin(fabrics, eq(jobWorkDcItems.fabricId, fabrics.id))
    .leftJoin(colors, eq(jobWorkDcItems.colorId, colors.id))
    .where(eq(jobWorkDcItems.dcId, dcId));

  const progs = await db
    .select({
      dia: diameters.name,
      fabric: fabrics.name,
      color: colors.name,
      greyGsm: jobWorkDcPrograms.greyGsm,
      gg: jobWorkDcPrograms.gg,
      ll: jobWorkDcPrograms.ll,
      progKgs: jobWorkDcPrograms.progKgs,
      progPcs: jobWorkDcPrograms.progPcs,
    })
    .from(jobWorkDcPrograms)
    .leftJoin(diameters, eq(jobWorkDcPrograms.diaId, diameters.id))
    .leftJoin(fabrics, eq(jobWorkDcPrograms.fabricId, fabrics.id))
    .leftJoin(colors, eq(jobWorkDcPrograms.colorId, colors.id))
    .where(eq(jobWorkDcPrograms.dcId, dcId));

  await recordAuditLog({
    userId: user.id,
    username: user.username,
    action: "PRINT",
    moduleCode: "04-yarn-fabric",
    entityType: "job_work_dcs",
    entityId: dc.id,
    documentNo: dc.dcNo,
    summary: `Opened Legacy A4 Job-Work DC print view for ${dc.dcNo}`,
  });

  const totalBags = items.reduce((s, i) => s + i.bagsOrRolls, 0);
  const totalNet = items.reduce((s, i) => s + Number(i.netWeightKgs || 0), 0);
  const totalGross = items.reduce((s, i) => s + Number(i.grossWeightKgs || 0), 0);

  const isInterProcess = dc.direction === "INTER_PROCESS";

  return (
    <LegacyPrintShell
      backHref="/dcs"
      backLabel="Back to Delivery Challans"
      title={
        isInterProcess
          ? `INTER-PROCESS TRANSFER - ${dc.fromProcessName?.toUpperCase() ?? "STAGE 1"} TO ${dc.processName?.toUpperCase() ?? "STAGE 2"}`
          : `MATERIAL DELIVERY - ${dc.processName?.toUpperCase() ?? "JOB WORK"}`
      }
    >
      <div className="grid grid-cols-2 border border-black mb-2">
        <div className="p-2 border-r border-black">
          {isInterProcess ? (
            <>
              <div className="font-bold text-xs uppercase">
                From : {dc.fromPartyName ?? "—"} ({dc.fromProcessName ?? "Stage 1"})
              </div>
              <div>City: {dc.fromPartyCity ?? "—"} | GSTIN: {dc.fromPartyGstin ?? "—"}</div>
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
          <div><strong>To : {dc.partyName}</strong></div>
          <div>{[dc.partyAddress, dc.partyCity].filter(Boolean).join(", ")}</div>
          <div>GSTIN NO: {dc.partyGstin ?? "—"}</div>
        </div>
      </div>

      <div className="border border-black p-2 mb-2 text-[10px]">
        <strong>D.C No :</strong> {dc.dcNo} &nbsp;|&nbsp;
        <strong>Date :</strong> {formatDate(dc.dcDate)} &nbsp;|&nbsp;
        <strong>Prog.No :</strong> {dc.programNo ?? "—"} &nbsp;|&nbsp;
        <strong>Ord.Ref :</strong> {dc.orderNo ?? "GENERAL"}
      </div>

      <table className="w-full border-collapse border border-black mb-3 text-[10px]">
        <thead>
          <tr className="bg-slate-100">
            <th className="border border-black px-2 py-1 text-left">Sl</th>
            <th className="border border-black px-2 py-1 text-left">Yarn / Fabric Descr.</th>
            <th className="border border-black px-2 py-1 text-left">Colour</th>
            <th className="border border-black px-2 py-1 text-left">LotNo</th>
            <th className="border border-black px-2 py-1 text-right">Bags/Rls</th>
            <th className="border border-black px-2 py-1 text-right">Net Wgt Kg</th>
            <th className="border border-black px-2 py-1 text-right">Grs Wgt Kg</th>
            <th className="border border-black px-2 py-1 text-right">Cone</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, idx) => (
            <tr key={idx}>
              <td className="border border-black px-2 py-1">{idx + 1}</td>
              <td className="border border-black px-2 py-1">
                {[item.yarnCount, item.yarnMill, item.fabric].filter(Boolean).join(" - ") || "Material"}
              </td>
              <td className="border border-black px-2 py-1">{item.color ?? "Grey"}</td>
              <td className="border border-black px-2 py-1">{item.lotNo ?? "—"}</td>
              <td className="border border-black px-2 py-1 text-right">{item.bagsOrRolls}</td>
              <td className="border border-black px-2 py-1 text-right">{formatNumber(item.netWeightKgs, 3)}</td>
              <td className="border border-black px-2 py-1 text-right">{Number(item.grossWeightKgs) > 0 ? formatNumber(item.grossWeightKgs, 3) : "—"}</td>
              <td className="border border-black px-2 py-1 text-right">{item.cones || "—"}</td>
            </tr>
          ))}
          <tr className="font-bold">
            <td colSpan={4} className="border border-black px-2 py-1 text-right">TOTAL :</td>
            <td className="border border-black px-2 py-1 text-right">{totalBags}</td>
            <td className="border border-black px-2 py-1 text-right">{formatNumber(totalNet, 3)}</td>
            <td className="border border-black px-2 py-1 text-right">{totalGross > 0 ? formatNumber(totalGross, 3) : "—"}</td>
            <td className="border border-black px-2 py-1"></td>
          </tr>
        </tbody>
      </table>

      {progs.length > 0 && (
        <>
          <div className="font-bold mb-1">PROGRAMME</div>
          <table className="w-full border-collapse border border-black mb-3 text-[10px]">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-black px-2 py-1 text-left">Dia</th>
                <th className="border border-black px-2 py-1 text-left">Fabric Description</th>
                <th className="border border-black px-2 py-1 text-left">Colour</th>
                <th className="border border-black px-2 py-1 text-right">Gsm</th>
                <th className="border border-black px-2 py-1 text-right">GG</th>
                <th className="border border-black px-2 py-1 text-right">LL</th>
                <th className="border border-black px-2 py-1 text-right">Prog.Kgs</th>
                <th className="border border-black px-2 py-1 text-right">Pcs</th>
              </tr>
            </thead>
            <tbody>
              {progs.map((p, idx) => (
                <tr key={idx}>
                  <td className="border border-black px-2 py-1">{p.dia ?? "—"}</td>
                  <td className="border border-black px-2 py-1">{p.fabric ?? "—"}</td>
                  <td className="border border-black px-2 py-1">{p.color ?? "Grey"}</td>
                  <td className="border border-black px-2 py-1 text-right">{p.greyGsm ?? "—"}</td>
                  <td className="border border-black px-2 py-1 text-right">{p.gg ?? "—"}</td>
                  <td className="border border-black px-2 py-1 text-right">{p.ll ?? "—"}</td>
                  <td className="border border-black px-2 py-1 text-right">{formatNumber(p.progKgs, 3)}</td>
                  <td className="border border-black px-2 py-1 text-right">{p.progPcs || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      <div className="border border-black p-2 mb-3 text-[10px] space-y-0.5">
        <div><strong>Approx Value of Goods :</strong> ₹ {formatNumber(dc.goodsValue, 2)}</div>
        <div><strong>Delivered By :</strong> {dc.deliveredBy ?? "—"} &nbsp;|&nbsp; <strong>Vech.No :</strong> {dc.vehicleNo ?? "—"}</div>
        {dc.remarks && <div><strong>Remarks :</strong> {dc.remarks}</div>}
        <div className="italic pt-1">
          Goods Sent For Process on Jobwork Basis only. No Purchase or Sales Involved.
        </div>
      </div>

      <div className="grid grid-cols-4 gap-4 pt-12 text-center border-t border-dashed border-black mt-6 text-[10px]">
        <div>Prepared By</div>
        <div>Checked By</div>
        <div>Receiver&apos;s Sign</div>
        <div className="font-bold">For {company?.name ?? "Garment ERP"}</div>
      </div>
    </LegacyPrintShell>
  );
}
