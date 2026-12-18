import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { handleApiError } from "@/core/http/apiResponse";
import {
  appSettings,
  companyProfile,
  documentSequences,
  financialYears,
  units,
} from "@/modules/01-admin/schema";

export async function GET() {
  try {
    await requirePermission("01-admin", "company", "view");
    const [company] = await db.select().from(companyProfile).limit(1);
    const unitRows = await db.select().from(units);
    const fyRows = await db
      .select()
      .from(financialYears)
      .orderBy(desc(financialYears.startDate));
    const seqRows = await db.select().from(documentSequences);
    const [settings] = await db.select().from(appSettings).limit(1);

    return NextResponse.json({
      company,
      units: unitRows,
      financialYears: fyRows,
      documentSequences: seqRows,
      settings,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const updateCompanySchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("update_company"),
    name: z.string().trim().min(1),
    shortName: z.string().trim().optional().nullable(),
    addressLine1: z.string().trim().optional().nullable(),
    addressLine2: z.string().trim().optional().nullable(),
    city: z.string().trim().optional().nullable(),
    state: z.string().trim().optional().nullable(),
    pincode: z.string().trim().optional().nullable(),
    phone: z.string().trim().optional().nullable(),
    email: z.string().trim().optional().nullable(),
    gstin: z.string().trim().optional().nullable(),
    pan: z.string().trim().optional().nullable(),
  }),
  z.object({
    action: z.literal("update_settings"),
    requireBudgetApproval: z.boolean(),
    lockOrdersOnBudget: z.boolean(),
    allowRateEdit: z.boolean(),
    backdateLockDate: z.string().optional().nullable(),
  }),
  z.object({
    action: z.literal("update_sequence"),
    id: z.number().int(),
    prefix: z.string().trim().min(1),
    nextNumber: z.number().int().min(1),
    padding: z.number().int().min(2).max(8),
  }),
  z.object({
    action: z.literal("create_fy"),
    code: z.string().trim().min(4),
    shortCode: z.string().trim().min(2),
    label: z.string().trim().min(3),
    startDate: z.string(),
    endDate: z.string(),
    activateImmediately: z.boolean().default(false),
  }),
  z.object({
    action: z.literal("activate_fy"),
    financialYearId: z.number().int(),
  }),
  z.object({
    action: z.literal("toggle_fy_lock"),
    financialYearId: z.number().int(),
    isLocked: z.boolean(),
  }),
]);

export async function PUT(req: Request) {
  try {
    const user = await requirePermission("01-admin", "company", "edit");
    const payload = updateCompanySchema.parse(await req.json());

    if (payload.action === "update_company") {
      const [existing] = await db.select().from(companyProfile).limit(1);
      const [updated] = await db
        .update(companyProfile)
        .set({
          name: payload.name,
          shortName: payload.shortName ?? null,
          addressLine1: payload.addressLine1 ?? null,
          addressLine2: payload.addressLine2 ?? null,
          city: payload.city ?? null,
          state: payload.state ?? null,
          pincode: payload.pincode ?? null,
          phone: payload.phone ?? null,
          email: payload.email ?? null,
          gstin: payload.gstin ?? null,
          pan: payload.pan ?? null,
          updatedAt: new Date(),
          updatedBy: user.id,
        })
        .where(eq(companyProfile.id, existing.id))
        .returning();

      await recordAuditLog({
        userId: user.id,
        username: user.username,
        action: "UPDATE",
        moduleCode: "01-admin",
        entityType: "company_profile",
        entityId: updated.id,
        beforeJson: existing,
        afterJson: updated,
        summary: "Updated company profile",
      });
      return NextResponse.json({ company: updated });
    }

    if (payload.action === "update_settings") {
      const [existing] = await db.select().from(appSettings).limit(1);
      const [updated] = await db
        .update(appSettings)
        .set({
          requireBudgetApproval: payload.requireBudgetApproval,
          lockOrdersOnBudget: payload.lockOrdersOnBudget,
          allowRateEdit: payload.allowRateEdit,
          backdateLockDate: payload.backdateLockDate || null,
          updatedAt: new Date(),
          updatedBy: user.id,
        })
        .where(eq(appSettings.id, existing.id))
        .returning();

      await recordAuditLog({
        userId: user.id,
        username: user.username,
        action: "UPDATE",
        moduleCode: "01-admin",
        entityType: "app_settings",
        entityId: updated.id,
        beforeJson: existing,
        afterJson: updated,
        summary: "Updated application settings",
      });
      return NextResponse.json({ settings: updated });
    }

    if (payload.action === "update_sequence") {
      const [existing] = await db
        .select()
        .from(documentSequences)
        .where(eq(documentSequences.id, payload.id))
        .limit(1);
      const [updated] = await db
        .update(documentSequences)
        .set({
          prefix: payload.prefix,
          nextNumber: payload.nextNumber,
          padding: payload.padding,
        })
        .where(eq(documentSequences.id, payload.id))
        .returning();

      await recordAuditLog({
        userId: user.id,
        username: user.username,
        action: "UPDATE",
        moduleCode: "01-admin",
        entityType: "document_sequences",
        entityId: payload.id,
        beforeJson: existing,
        afterJson: updated,
        summary: `Updated sequence for ${updated.docType}`,
      });
      return NextResponse.json({ sequence: updated });
    }

    if (payload.action === "create_fy") {
      const created = await db.transaction(async (tx) => {
        if (payload.activateImmediately) {
          await tx.update(financialYears).set({ isActive: false });
        }
        const [fy] = await tx
          .insert(financialYears)
          .values({
            code: payload.code,
            shortCode: payload.shortCode,
            label: payload.label,
            startDate: payload.startDate,
            endDate: payload.endDate,
            isActive: payload.activateImmediately,
            isLocked: false,
            createdBy: user.id,
          })
          .returning();

        const docTypes = ["SAMPLE", "ORDER", "PO", "GRN", "DC", "BILL"];
        const shortPrefixes: Record<string, string> = {
          SAMPLE: "SMP",
          ORDER: "ORD",
          PO: "PO",
          GRN: "GRN",
          DC: "DC",
          BILL: "INV",
        };
        for (const dt of docTypes) {
          await tx.insert(documentSequences).values({
            unitId: user.unitId,
            financialYearId: fy.id,
            docType: dt,
            prefix: `${shortPrefixes[dt]}/${fy.shortCode}/`,
            nextNumber: 1,
            padding: 4,
          });
        }

        await recordAuditLog(
          {
            userId: user.id,
            username: user.username,
            action: "YEAR_ROLLOVER",
            moduleCode: "01-admin",
            entityType: "financial_years",
            entityId: fy.id,
            afterJson: fy,
            summary: `Created financial year ${fy.label}`,
          },
          tx
        );
        return fy;
      });
      return NextResponse.json({ financialYear: created });
    }

    if (payload.action === "activate_fy") {
      await db.transaction(async (tx) => {
        await tx.update(financialYears).set({ isActive: false });
        const [fy] = await tx
          .update(financialYears)
          .set({ isActive: true })
          .where(eq(financialYears.id, payload.financialYearId))
          .returning();

        await recordAuditLog(
          {
            userId: user.id,
            username: user.username,
            action: "YEAR_ROLLOVER",
            moduleCode: "01-admin",
            entityType: "financial_years",
            entityId: fy.id,
            afterJson: fy,
            summary: `Activated financial year ${fy.label}`,
          },
          tx
        );
      });
      return NextResponse.json({ ok: true });
    }

    const [fy] = await db
      .update(financialYears)
      .set({ isLocked: payload.isLocked })
      .where(eq(financialYears.id, payload.financialYearId))
      .returning();

    await recordAuditLog({
      userId: user.id,
      username: user.username,
      action: "UPDATE",
      moduleCode: "01-admin",
      entityType: "financial_years",
      entityId: fy.id,
      afterJson: fy,
      summary: `${payload.isLocked ? "Locked" : "Unlocked"} financial year ${fy.label}`,
    });
    return NextResponse.json({ financialYear: fy });
  } catch (err) {
    return handleApiError(err);
  }
}
