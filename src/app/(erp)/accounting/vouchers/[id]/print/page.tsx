import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { companyProfile } from "@/modules/01-admin/schema";
import { parties } from "@/modules/02-masters/schema";
import {
  bankAccounts,
  voucherBillAdjustments,
  vouchers,
} from "@/modules/09-accounting/schema";
import { bills } from "@/modules/08-billing/schema";
import { formatDate, formatNumber } from "@/lib/utils";
import { LegacyPrintShell } from "@/components/printing/LegacyPrintShell";
import { numberToIndianWords } from "@/core/printing/amountInWords";

export const dynamic = "force-dynamic";

export default async function PrintVoucherPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("09-accounting", "vouchers", "print_export");
  const { id } = await params;
  const vchId = Number(id);

  const [company] = await db.select().from(companyProfile).limit(1);
  const [vch] = await db
    .select({
      id: vouchers.id,
      voucherNo: vouchers.voucherNo,
      voucherDate: vouchers.voucherDate,
      voucherType: vouchers.voucherType,
      chequeOrUtrNo: vouchers.chequeOrUtrNo,
      amount: vouchers.amount,
      tdsAmount: vouchers.tdsAmount,
      debitNoteAmount: vouchers.debitNoteAmount,
      narration: vouchers.narration,
      bankName: bankAccounts.name,
      partyName: parties.name,
      partyAddress: parties.addressLine1,
      partyCity: parties.city,
    })
    .from(vouchers)
    .leftJoin(bankAccounts, eq(vouchers.bankAccountId, bankAccounts.id))
    .leftJoin(parties, eq(vouchers.partyId, parties.id))
    .where(eq(vouchers.id, vchId))
    .limit(1);

  if (!vch) notFound();

  const adjs = await db
    .select({
      billNo: bills.billNo,
      billDate: bills.billDate,
      netAmount: bills.netAmount,
      adjustedAmount: voucherBillAdjustments.adjustedAmount,
      tdsDeducted: voucherBillAdjustments.tdsDeducted,
      debitAdjusted: voucherBillAdjustments.debitAdjusted,
    })
    .from(voucherBillAdjustments)
    .leftJoin(bills, eq(voucherBillAdjustments.billId, bills.id))
    .where(eq(voucherBillAdjustments.voucherId, vchId));

  await recordAuditLog({
    userId: user.id,
    username: user.username,
    action: "PRINT",
    moduleCode: "09-accounting",
    entityType: "vouchers",
    entityId: vch.id,
    documentNo: vch.voucherNo,
    summary: `Opened Legacy A4 Voucher print view for ${vch.voucherNo}`,
  });

  const isReceipt = vch.voucherType.endsWith("_RECEIPT");

  return (
    <LegacyPrintShell
      backHref="/accounting/vouchers"
      backLabel="Back to Vouchers"
      title={isReceipt ? "RECEIPT VOUCHER" : "PAYMENT VOUCHER"}
    >
      <div className="grid grid-cols-2 border border-black mb-2">
        <div className="p-2 border-r border-black">
          <div className="font-bold text-xs uppercase">{company?.name ?? "Garment ERP"}</div>
          <div>{[company?.addressLine1, company?.city, company?.pincode].filter(Boolean).join(", ")}</div>
          <div>Phone: {company?.phone ?? "—"} | GSTIN: {company?.gstin ?? "—"}</div>
        </div>
        <div className="p-2">
          <div><strong>{isReceipt ? "Received From :" : "To :"} {vch.partyName}</strong></div>
          <div>{[vch.partyAddress, vch.partyCity].filter(Boolean).join(", ")}</div>
          <div><strong>Voucher No :</strong> {vch.voucherNo} | <strong>Date :</strong> {formatDate(vch.voucherDate)}</div>
          <div><strong>Account :</strong> {vch.bankName ?? "—"} | <strong>Chq/UTR :</strong> {vch.chequeOrUtrNo ?? "—"}</div>
        </div>
      </div>

      <div className="mb-2 text-[10px]">
        {isReceipt
          ? `Received with thanks Rs. ${formatNumber(vch.amount, 2)} against the following bills:`
          : `Dear Sirs, We herewith enclose payment of Rs. ${formatNumber(vch.amount, 2)} for the following bills:`}
      </div>

      <table className="w-full border-collapse border border-black mb-3 text-[10px]">
        <thead>
          <tr className="bg-slate-100">
            <th className="border border-black px-2 py-1 text-left">Bill No</th>
            <th className="border border-black px-2 py-1 text-left">Date</th>
            <th className="border border-black px-2 py-1 text-right">Bill Amount (₹)</th>
            <th className="border border-black px-2 py-1 text-right">Debit Note Adj</th>
            <th className="border border-black px-2 py-1 text-right">T.D.S Amount</th>
            <th className="border border-black px-2 py-1 text-right">Balance Paid (₹)</th>
          </tr>
        </thead>
        <tbody>
          {adjs.length > 0 ? (
            adjs.map((a, idx) => (
              <tr key={idx}>
                <td className="border border-black px-2 py-1">{a.billNo}</td>
                <td className="border border-black px-2 py-1">{a.billDate ? formatDate(a.billDate) : "—"}</td>
                <td className="border border-black px-2 py-1 text-right">{formatNumber(a.netAmount ?? 0, 2)}</td>
                <td className="border border-black px-2 py-1 text-right">{formatNumber(a.debitAdjusted, 2)}</td>
                <td className="border border-black px-2 py-1 text-right">{formatNumber(a.tdsDeducted, 2)}</td>
                <td className="border border-black px-2 py-1 text-right">{formatNumber(a.adjustedAmount, 2)}</td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={2} className="border border-black px-2 py-1">On-Account / Advance Payment</td>
              <td className="border border-black px-2 py-1 text-right">—</td>
              <td className="border border-black px-2 py-1 text-right">{formatNumber(vch.debitNoteAmount, 2)}</td>
              <td className="border border-black px-2 py-1 text-right">{formatNumber(vch.tdsAmount, 2)}</td>
              <td className="border border-black px-2 py-1 text-right">{formatNumber(vch.amount, 2)}</td>
            </tr>
          )}
          <tr className="font-bold">
            <td colSpan={5} className="border border-black px-2 py-1 text-right">TOTAL SETTLED :</td>
            <td className="border border-black px-2 py-1 text-right">{formatNumber(vch.amount, 2)}</td>
          </tr>
        </tbody>
      </table>

      <div className="border border-black p-2 mb-3 text-[10px]">
        <div><strong>Amount in Words :</strong> {numberToIndianWords(Number(vch.amount))}</div>
        {vch.narration && <div><strong>Narration :</strong> {vch.narration}</div>}
      </div>

      <div className="grid grid-cols-4 text-center pt-8 text-[10px]">
        <div>Prepared By</div>
        <div>Checked By</div>
        <div>Receiver&apos;s Signature</div>
        <div>Authorised Signatory</div>
      </div>
    </LegacyPrintShell>
  );
}
