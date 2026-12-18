import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { companyProfile } from "@/modules/01-admin/schema";
import { parties, processes, uoms } from "@/modules/02-masters/schema";
import { orders } from "@/modules/03-merchandising/schema";
import { billItems, bills } from "@/modules/08-billing/schema";
import { formatDate, formatNumber } from "@/lib/utils";
import { LegacyPrintShell } from "@/components/printing/LegacyPrintShell";
import { numberToIndianWords } from "@/core/printing/amountInWords";

export const dynamic = "force-dynamic";

export default async function PrintBillPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("08-billing", "bills", "print_export");
  const { id } = await params;
  const billId = Number(id);

  const [company] = await db.select().from(companyProfile).limit(1);
  const [bill] = await db
    .select({
      id: bills.id,
      billNo: bills.billNo,
      billDate: bills.billDate,
      dueDate: bills.dueDate,
      billType: bills.billType,
      partyBillNo: bills.partyBillNo,
      partyBillDate: bills.partyBillDate,
      grossAmount: bills.grossAmount,
      deductionAmount: bills.deductionAmount,
      cgstAmount: bills.cgstAmount,
      sgstAmount: bills.sgstAmount,
      igstAmount: bills.igstAmount,
      tdsPct: bills.tdsPct,
      tdsAmount: bills.tdsAmount,
      netAmount: bills.netAmount,
      remarks: bills.remarks,
      partyName: parties.name,
      partyAddress: parties.addressLine1,
      partyCity: parties.city,
      partyGstin: parties.gstin,
      orderNo: orders.orderNo,
      processName: processes.name,
    })
    .from(bills)
    .leftJoin(parties, eq(bills.partyId, parties.id))
    .leftJoin(orders, eq(bills.orderId, orders.id))
    .leftJoin(processes, eq(bills.processId, processes.id))
    .where(eq(bills.id, billId))
    .limit(1);

  if (!bill) notFound();

  const items = await db
    .select({
      description: billItems.description,
      hsnSacCode: billItems.hsnSacCode,
      refDcNo: billItems.refDcNo,
      qty: billItems.qty,
      uomCode: uoms.code,
      rate: billItems.rate,
      amount: billItems.amount,
    })
    .from(billItems)
    .leftJoin(uoms, eq(billItems.uomId, uoms.id))
    .where(eq(billItems.billId, billId));

  await recordAuditLog({
    userId: user.id,
    username: user.username,
    action: "PRINT",
    moduleCode: "08-billing",
    entityType: "bills",
    entityId: bill.id,
    documentNo: bill.billNo,
    summary: `Opened Legacy A4 Bill Passing / Invoice print view for ${bill.billNo}`,
  });

  const isSales = bill.billType === "SALES_INVOICE";

  return (
    <LegacyPrintShell
      backHref="/billing/bills"
      backLabel="Back to Bills"
      title={isSales ? "TAX / EXPORT SALES INVOICE" : "JOB-WORK / PURCHASE BILL PASSING SLIP"}
    >
      <div className="grid grid-cols-2 border border-black mb-2">
        <div className="p-2 border-r border-black">
          <div className="font-bold text-xs uppercase">{company?.name ?? "Garment ERP"}</div>
          <div>{[company?.addressLine1, company?.city, company?.pincode].filter(Boolean).join(", ")}</div>
          <div>Phone: {company?.phone ?? "—"} | GSTIN: {company?.gstin ?? "—"}</div>
        </div>
        <div className="p-2">
          <div><strong>{isSales ? "Consignee / Buyer :" : "Party :"} {bill.partyName}</strong></div>
          <div>{[bill.partyAddress, bill.partyCity].filter(Boolean).join(", ")}</div>
          <div>GSTIN: {bill.partyGstin ?? "—"}</div>
        </div>
      </div>

      <div className="border border-black p-2 mb-2 text-[10px]">
        <strong>{isSales ? "Invoice No" : "BR.No"} :</strong> {bill.billNo} &nbsp;|&nbsp;
        <strong>Date :</strong> {formatDate(bill.billDate)} &nbsp;|&nbsp;
        <strong>Party Bill No :</strong> {bill.partyBillNo ?? "—"} &nbsp;|&nbsp;
        <strong>Order Ref :</strong> {bill.orderNo ?? "GENERAL"} &nbsp;|&nbsp;
        <strong>Process :</strong> {bill.processName ?? bill.billType}
      </div>

      <table className="w-full border-collapse border border-black mb-3 text-[10px]">
        <thead>
          <tr className="bg-slate-100">
            <th className="border border-black px-2 py-1 text-left">Sl</th>
            <th className="border border-black px-2 py-1 text-left">Description / Item</th>
            <th className="border border-black px-2 py-1 text-center">HSN/SAC</th>
            <th className="border border-black px-2 py-1 text-left">Party DC Ref</th>
            <th className="border border-black px-2 py-1 text-right">Bill Qty</th>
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
              <td className="border border-black px-2 py-1 text-center">{item.hsnSacCode ?? "—"}</td>
              <td className="border border-black px-2 py-1">{item.refDcNo ?? "—"}</td>
              <td className="border border-black px-2 py-1 text-right">{formatNumber(item.qty, 3)}</td>
              <td className="border border-black px-2 py-1 text-center">{item.uomCode ?? "NOS"}</td>
              <td className="border border-black px-2 py-1 text-right">{formatNumber(item.rate, 2)}</td>
              <td className="border border-black px-2 py-1 text-right">{formatNumber(item.amount, 2)}</td>
            </tr>
          ))}
          <tr className="font-bold">
            <td colSpan={7} className="border border-black px-2 py-1 text-right">Gross Amount :</td>
            <td className="border border-black px-2 py-1 text-right">{formatNumber(bill.grossAmount, 2)}</td>
          </tr>
          {Number(bill.deductionAmount) > 0 && (
            <tr>
              <td colSpan={7} className="border border-black px-2 py-1 text-right">Less Wastage / Deduction :</td>
              <td className="border border-black px-2 py-1 text-right">-{formatNumber(bill.deductionAmount, 2)}</td>
            </tr>
          )}
          {(Number(bill.cgstAmount) > 0 || Number(bill.sgstAmount) > 0) && (
            <tr>
              <td colSpan={7} className="border border-black px-2 py-1 text-right">Add CGST + SGST :</td>
              <td className="border border-black px-2 py-1 text-right">
                {formatNumber(Number(bill.cgstAmount) + Number(bill.sgstAmount), 2)}
              </td>
            </tr>
          )}
          {Number(bill.igstAmount) > 0 && (
            <tr>
              <td colSpan={7} className="border border-black px-2 py-1 text-right">Add IGST :</td>
              <td className="border border-black px-2 py-1 text-right">{formatNumber(bill.igstAmount, 2)}</td>
            </tr>
          )}
          {Number(bill.tdsAmount) > 0 && (
            <tr>
              <td colSpan={7} className="border border-black px-2 py-1 text-right">Less TDS ({formatNumber(bill.tdsPct, 2)}%) :</td>
              <td className="border border-black px-2 py-1 text-right">-{formatNumber(bill.tdsAmount, 2)}</td>
            </tr>
          )}
          <tr className="font-bold bg-slate-50">
            <td colSpan={7} className="border border-black px-2 py-1 text-right">Net {isSales ? "Invoice" : "Passed"} Amount :</td>
            <td className="border border-black px-2 py-1 text-right">{formatNumber(bill.netAmount, 2)}</td>
          </tr>
        </tbody>
      </table>

      <div className="border border-black p-2 mb-3 text-[10px]">
        <div><strong>Amount in Words :</strong> {numberToIndianWords(Number(bill.netAmount))}</div>
        {bill.remarks && <div><strong>Remarks :</strong> {bill.remarks}</div>}
      </div>

      <div className="grid grid-cols-4 text-center pt-8 text-[10px]">
        <div>Prepared By</div>
        <div>Checked By</div>
        <div>Passed By</div>
        <div>For {company?.shortName ?? company?.name ?? "Authorized Signatory"}</div>
      </div>
    </LegacyPrintShell>
  );
}
