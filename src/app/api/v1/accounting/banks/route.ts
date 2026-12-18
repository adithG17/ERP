import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { handleApiError } from "@/core/http/apiResponse";
import { bankAccounts } from "@/modules/09-accounting/schema";

export async function GET() {
  try {
    await requirePermission("09-accounting", "vouchers", "view");
    const accounts = await db
      .select()
      .from(bankAccounts)
      .orderBy(asc(bankAccounts.name));
    return NextResponse.json({ bankAccounts: accounts });
  } catch (err) {
    return handleApiError(err);
  }
}

const createBankSchema = z.object({
  code: z.string().min(2),
  name: z.string().min(2),
  accountNo: z.string().optional().nullable(),
  ifscCode: z.string().optional().nullable(),
  branch: z.string().optional().nullable(),
  isCashAccount: z.boolean().default(false),
  openingBalance: z.union([z.string(), z.number()]).default("0"),
});

export async function POST(req: Request) {
  try {
    const user = await requirePermission("09-accounting", "vouchers", "create");
    const body = createBankSchema.parse(await req.json());

    const [created] = await db
      .insert(bankAccounts)
      .values({
        unitId: user.unitId,
        code: body.code.toUpperCase(),
        name: body.name,
        accountNo: body.accountNo || null,
        ifscCode: body.ifscCode || null,
        branch: body.branch || null,
        isCashAccount: body.isCashAccount,
        openingBalance: String(body.openingBalance),
      })
      .returning();

    await recordAuditLog({
      userId: user.id,
      username: user.username,
      action: "CREATE",
      moduleCode: "09-accounting",
      entityType: "bank_accounts",
      entityId: created.id,
      documentNo: created.code,
      afterJson: created,
      summary: `Created bank/cash account ${created.code} - ${created.name}`,
    });

    return NextResponse.json({ bankAccount: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
