import { NextResponse } from "next/server";
import { asc, eq, sql } from "drizzle-orm";
import { db } from "@/core/db";
import { requireAuth, requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { handleApiError } from "@/core/http/apiResponse";
import * as m from "@/modules/02-masters/schema";

const CATALOG_TABLES = {
  uoms: m.uoms,
  colors: m.colors,
  color_combos: m.colorCombos,
  sizes: m.sizes,
  garment_types: m.garmentTypes,
  styles: m.styles,
  portions: m.portions,
  fabrics: m.fabrics,
  yarn_counts: m.yarnCounts,
  yarn_mills: m.yarnMills,
  fabric_designs: m.fabricDesigns,
  diameters: m.diameters,
  accessory_groups: m.accessoryGroups,
  accessories: m.accessories,
  merchandisers: m.merchandisers,
  countries: m.countries,
  ports: m.ports,
  process_groups: m.processGroups,
  processes: m.processes,
  commercial_heads: m.commercialHeads,
  currencies: m.currencies,
  tax_types: m.taxTypes,
  locations: m.locations,
  production_lines: m.productionLines,
  shifts: m.shifts,
  debit_reasons: m.debitReasons,
  purposes: m.purposes,
} as const;

type CatalogKey = keyof typeof CATALOG_TABLES;

function resolveCatalog(type: string) {
  if (!(type in CATALOG_TABLES)) {
    throw new Error(`Unknown master catalog: ${type}`);
  }
  return CATALOG_TABLES[type as CatalogKey];
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ type: string }> }
) {
  try {
    await requirePermission("02-masters", "catalogs", "view");
    const { type } = await context.params;
    const table = resolveCatalog(type);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rows = await db.select().from(table as any).orderBy(asc((table as any).id));
    return NextResponse.json({ items: rows });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ type: string }> }
) {
  try {
    const user = await requireAuth();
    const { type } = await context.params;
    const table = resolveCatalog(type);
    const payload = (await req.json()) as Record<string, unknown>;

    if (typeof payload.name === "string" && payload.name.trim()) {
      const cleanName = payload.name.trim();
      payload.name = cleanName;
      // If a case-insensitive duplicate already exists, return it instead of failing
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const tableAny = table as any;
      if (tableAny.name) {
        const [existing] = await db
          .select()
          .from(tableAny)
          .where(sql`lower(${tableAny.name}) = ${cleanName.toLowerCase()}`)
          .limit(1);
        if (existing) {
          return NextResponse.json({ item: existing, existed: true }, { status: 200 });
        }
      }
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const [created] = await db.insert(table as any).values(payload).returning();

    await recordAuditLog({
      userId: user.id,
      username: user.username,
      action: "CREATE",
      moduleCode: "02-masters",
      entityType: type,
      entityId: (created as { id?: number }).id ?? null,
      afterJson: created,
      summary: `Created ${type} record`,
    });

    return NextResponse.json({ item: created, existed: false }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(
  req: Request,
  context: { params: Promise<{ type: string }> }
) {
  try {
    const user = await requirePermission("02-masters", "catalogs", "edit");
    const { type } = await context.params;
    const table = resolveCatalog(type);
    const payload = await req.json();
    const { id, ...rest } = payload;
    if (!id) throw new Error("Missing record id");

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const [existing] = await db.select().from(table as any).where(eq((table as any).id, Number(id))).limit(1);
    if (!existing) throw new Error("Record not found");

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const [updated] = await db.update(table as any).set(rest).where(eq((table as any).id, Number(id))).returning();

    await recordAuditLog({
      userId: user.id,
      username: user.username,
      action: "UPDATE",
      moduleCode: "02-masters",
      entityType: type,
      entityId: id,
      beforeJson: existing,
      afterJson: updated,
      summary: `Updated ${type} #${id}`,
    });

    return NextResponse.json({ item: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
