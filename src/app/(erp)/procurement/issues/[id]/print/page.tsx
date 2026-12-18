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
  locations,
  parties,
  uoms,
  yarnCounts,
} from "@/modules/02-masters/schema";
import { orders } from "@/modules/03-merchandising/schema";
import {
  storeIssueItems,
  storeIssues,
} from "@/modules/05-procurement-stores/schema";
import { formatDate, formatNumber } from "@/lib/utils";
import { LegacyPrintShell } from "@/components/printing/LegacyPrintShell";

export const dynamic = "force-dynamic";

export default async function PrintStoreIssueDcPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("05-procurement-stores", "issues", "print_export");
  const { id } = await params;
  const issueId = Number(id);

  const [company] = await db.select().from(companyProfile).limit(1);
  const [iss] = await db
    .select({
      id: storeIssues.id,
      issueNo: storeIssues.issueNo,
      issueDate: storeIssues.issueDate,
      issueType: storeIssues.issueType,
      stockDomain: storeIssues.stockDomain,
      vehicleNo: storeIssues.vehicleNo,
      deliveredBy: storeIssues.deliveredBy,
      remarks: storeIssues.remarks,
      partyName: parties.name,
      partyAddress: parties.addressLine1,
      partyCity: parties.city,
      partyGstin: parties.gstin,
      orderNo: orders.orderNo,
      locationName: locations.name,
    })
    .from(storeIssues)
    .leftJoin(parties, eq(storeIssues.partyId, parties.id))
    .leftJoin(orders, eq(storeIssues.orderId, orders.id))
    .leftJoin(locations, eq(storeIssues.locationId, locations.id))
    .where(eq(storeIssues.id, issueId))
    .limit(1);

  if (!iss) notFound();

  const items = await db
    .select({
      yarnCount: yarnCounts.name,
      fabric: fabrics.name,
      accessory: accessories.name,
      color: colors.name,
      lotNo: storeIssueItems.lotNo,
      itemDescription: storeIssueItems.itemDescription,
      uomCode: uoms.code,
      qty: storeIssueItems.qty,
    })
    .from(storeIssueItems)
    .leftJoin(yarnCounts, eq(storeIssueItems.yarnCountId, yarnCounts.id))
    .leftJoin(fabrics, eq(storeIssueItems.fabricId, fabrics.id))
    .leftJoin(accessories, eq(storeIssueItems.accessoryId, accessories.id))
    .leftJoin(colors, eq(storeIssueItems.colorId, colors.id))
    .leftJoin(uoms, eq(storeIssueItems.uomId, uoms.id))
    .where(eq(storeIssueItems.issueId, issueId));

  await recordAuditLog({
    userId: user.id,
    username: user.username,
    action: "PRINT",
    moduleCode: "05-procurement-stores",
    entityType: "store_issues",
    entityId: iss.id,
    documentNo: iss.issueNo,
    summary: `Opened Legacy A4 Stores/Accessory DC print view for ${iss.issueNo}`,
  });

  const totalQty = items.reduce((s, i) => s + Number(i.qty || 0), 0);

  return (
    <LegacyPrintShell
      backHref="/dcs"
      backLabel="Back to Delivery Challans"
      title={`${iss.stockDomain} ${iss.issueType.replace("_", " ")} CHALLAN`}
    >
      <div className="grid grid-cols-2 border border-black mb-2">
        <div className="p-2 border-r border-black">
          <div className="font-bold text-xs uppercase">{company?.name ?? "Garment ERP"}</div>
          <div>{[company?.addressLine1, company?.city, company?.pincode].filter(Boolean).join(", ")}</div>
          <div>Phone: {company?.phone ?? "—"} | GSTIN: {company?.gstin ?? "—"}</div>
        </div>
        <div className="p-2">
          <div><strong>To : {iss.partyName ?? "Internal Production Floor"}</strong></div>
          <div>{iss.partyName ? [iss.partyAddress, iss.partyCity].filter(Boolean).join(", ") : `Issued From: ${iss.locationName ?? "Main Store"}`}</div>
          <div>GSTIN NO: {iss.partyGstin ?? company?.gstin ?? "—"}</div>
        </div>
      </div>

      <div className="border border-black p-2 mb-2 text-[10px]">
        <strong>DC / Issue No :</strong> {iss.issueNo} &nbsp;|&nbsp;
        <strong>Date :</strong> {formatDate(iss.issueDate)} &nbsp;|&nbsp;
        <strong>Domain :</strong> {iss.stockDomain} &nbsp;|&nbsp;
        <strong>Order Ref :</strong> {iss.orderNo ?? "GENERAL"}
      </div>

      <table className="w-full border-collapse border border-black mb-3 text-[10px]">
        <thead>
          <tr className="bg-slate-100">
            <th className="border border-black px-2 py-1 text-left">Sl</th>
            <th className="border border-black px-2 py-1 text-left">Material / Accessory Description</th>
            <th className="border border-black px-2 py-1 text-left">Colour</th>
            <th className="border border-black px-2 py-1 text-left">Lot No</th>
            <th className="border border-black px-2 py-1 text-center">UOM</th>
            <th className="border border-black px-2 py-1 text-right">Qty</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, idx) => (
            <tr key={idx}>
              <td className="border border-black px-2 py-1">{idx + 1}</td>
              <td className="border border-black px-2 py-1">
                {[item.accessory, item.yarnCount, item.fabric, item.itemDescription].filter(Boolean).join(" - ") || "Store Material"}
              </td>
              <td className="border border-black px-2 py-1">{item.color ?? "—"}</td>
              <td className="border border-black px-2 py-1">{item.lotNo ?? "—"}</td>
              <td className="border border-black px-2 py-1 text-center">{item.uomCode ?? "NOS"}</td>
              <td className="border border-black px-2 py-1 text-right">{formatNumber(item.qty, 3)}</td>
            </tr>
          ))}
          <tr className="font-bold">
            <td colSpan={5} className="border border-black px-2 py-1 text-right">TOTAL :</td>
            <td className="border border-black px-2 py-1 text-right">{formatNumber(totalQty, 3)}</td>
          </tr>
        </tbody>
      </table>

      <div className="border border-black p-2 mb-3 text-[10px]">
        <strong>Vehicle No :</strong> {iss.vehicleNo ?? "—"} &nbsp;|&nbsp;
        <strong>Delivered By :</strong> {iss.deliveredBy ?? "—"}
        {iss.remarks && <> &nbsp;|&nbsp; <strong>Remarks :</strong> {iss.remarks}</>}
      </div>

      <div className="grid grid-cols-3 text-center pt-8 text-[10px]">
        <div>Receiver&apos;s Signature</div>
        <div>Storekeeper</div>
        <div>For {company?.shortName ?? company?.name ?? "Authorized Signatory"}</div>
      </div>
    </LegacyPrintShell>
  );
}
