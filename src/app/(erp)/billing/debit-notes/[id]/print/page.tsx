import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { companyProfile } from "@/modules/01-admin/schema";
import { debitReasons, parties, uoms } from "@/modules/02-masters/schema";
import { orders } from "@/modules/03-merchandising/schema";
import { bills, debitNoteItems, debitNotes } from "@/modules/08-billing/schema";
import { formatDate, formatNumber } from "@/lib/utils";
import { LegacyPrintShell } from "@/components/printing/LegacyPrintShell";
import { numberToIndianWords } from "@/core/printing/amountInWords";

export const dynamic = "force-dynamic";

export default async function PrintDebitNotePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("08-billing", "debit_notes", "print_export");
  const { id } = await params;
  const dnId = Number(id);

  const [company] = await db.select().from(companyProfile).limit(1);
  const [dn] = await db
    .select({
      id: debitNotes.id,
      debitNo: debitNotes.debitNo,
      debitDate: debitNotes.debitDate,
      totalAmount: debitNotes.totalAmount,
      remarks: debitNotes.remarks,
      partyName: parties.name,
      partyAddress: parties.addressLine1,
      partyCity: parties.city,
      partyGstin: parties.gstin,
      orderNo: orders.orderNo,
      billNo: bills.billNo,
      reasonName: debitReasons.name,
    })
    .from(debitNotes)
    .leftJoin(parties, eq(debitNotes.partyId, parties.id))
    .leftJoin(orders, eq(debitNotes.orderId, orders.id))
    .leftJoin(bills, eq(debitNotes.billId, bills.id))
    .leftJoin(debitReasons, eq(debitNotes.debitReasonId, debitReasons.id))
    .where(eq(debitNotes.id, dnId))
    .limit(1);

  if (!dn) notFound();

  const items = await db
    .select({
      description: debitNoteItems.description,
      qty: debitNoteItems.qty,
      uomCode: uoms.code,
      rate: debitNoteItems.rate,
      amount: debitNoteItems.amount,
    })
    .from(debitNoteItems)
    .leftJoin(uoms, eq(debitNoteItems.uomId, uoms.id))
    .where(eq(debitNoteItems.debitNoteId, dnId));

  await recordAuditLog({
    userId: user.id,
    username: user.username,
    action: "PRINT",
    moduleCode: "08-billing",
    entityType: "debit_notes",
    entityId: dn.id,
    documentNo: dn.debitNo,
    summary: `Opened Legacy A4 Debit Note print view for ${dn.debitNo}`,
  });

  return (
    <LegacyPrintShell
      backHref="/billing/debit-notes"
      backLabel="Back to Debit Notes"
      title="DEBIT NOTE"
    >
      <div className="grid grid-cols-2 border border-black mb-2">
        <div className="p-2 border-r border-black">
          <div className="font-bold text-xs uppercase">{company?.name ?? "Garment ERP"}</div>
          <div>{[company?.addressLine1, company?.city, company?.pincode].filter(Boolean).join(", ")}</div>
          <div>Phone: {company?.phone ?? "—"} | GSTIN: {company?.gstin ?? "—"}</div>
        </div>
        <div className="p-2">
          <div><strong>To : {dn.partyName}</strong></div>
          <div>{[dn.partyAddress, dn.partyCity].filter(Boolean).join(", ")}</div>
          <div>GSTIN: {dn.partyGstin ?? "—"}</div>
        </div>
      </div>

      <div className="border border-black p-2 mb-2 text-[10px]">
        <strong>Debit Note No :</strong> {dn.debitNo} &nbsp;|&nbsp;
        <strong>Date :</strong> {formatDate(dn.debitDate)} &nbsp;|&nbsp;
        <strong>Reason :</strong> {dn.reasonName ?? "—"} &nbsp;|&nbsp;
        <strong>Ord.Ref :</strong> {dn.orderNo ?? "—"} &nbsp;|&nbsp;
        <strong>Bill :</strong> {dn.billNo ?? "—"}
      </div>

      <table className="w-full border-collapse border border-black mb-3 text-[10px]">
        <thead>
          <tr className="bg-slate-100">
            <th className="border border-black px-2 py-1 text-left">Sl</th>
            <th className="border border-black px-2 py-1 text-left">Item Description</th>
            <th className="border border-black px-2 py-1 text-right">Debit Qty</th>
            <th className="border border-black px-2 py-1 text-center">UOM</th>
            <th className="border border-black px-2 py-1 text-right">Rate</th>
            <th className="border border-black px-2 py-1 text-right">Amount (₹)</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, idx) => (
            <tr key={idx}>
              <td className="border border-black px-2 py-1">{idx + 1}</td>
              <td className="border border-black px-2 py-1">{item.description}</td>
              <td className="border border-black px-2 py-1 text-right">{formatNumber(item.qty, 3)}</td>
              <td className="border border-black px-2 py-1 text-center">{item.uomCode ?? "KGS"}</td>
              <td className="border border-black px-2 py-1 text-right">{formatNumber(item.rate, 2)}</td>
              <td className="border border-black px-2 py-1 text-right">{formatNumber(item.amount, 2)}</td>
            </tr>
          ))}
          <tr className="font-bold">
            <td colSpan={5} className="border border-black px-2 py-1 text-right">TOTAL :</td>
            <td className="border border-black px-2 py-1 text-right">{formatNumber(dn.totalAmount, 2)}</td>
          </tr>
        </tbody>
      </table>

      <div className="border border-black p-2 mb-3 text-[10px]">
        <div><strong>Amount in Words :</strong> {numberToIndianWords(Number(dn.totalAmount))}</div>
        {dn.remarks && <div><strong>Remarks :</strong> {dn.remarks}</div>}
      </div>

      <div className="grid grid-cols-4 text-center pt-8 text-[10px]">
        <div>Prepared By</div>
        <div>Checked By</div>
        <div>Accepted By</div>
        <div>For {company?.shortName ?? company?.name ?? "Authorized Signatory"}</div>
      </div>
    </LegacyPrintShell>
  );
}
