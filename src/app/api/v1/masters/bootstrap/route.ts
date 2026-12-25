import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/core/db";
import { requireAuth } from "@/core/auth";
import { handleApiError } from "@/core/http/apiResponse";
import * as m from "@/modules/02-masters/schema";
import { ensureSystemPartyRoles } from "@/modules/02-masters/partyRolesService";

export async function GET() {
  try {
    await requireAuth();
    const allPartyRoles = await ensureSystemPartyRoles();
    const [
      parties,
      merchandisers,
      countries,
      uoms,
      colors,
      colorCombos,
      sizes,
      garmentTypes,
      styles,
      portions,
      fabrics,
      yarnCounts,
      yarnMills,
      fabricDesigns,
      diameters,
      accessoryGroups,
      accessories,
      processes,
      commercialHeads,
      currencies,
      locations,
      taxTypes,
      purposes,
      productionLines,
      shifts,
      ports,
      debitReasons,
      partyProcesses,
      partyRoleAssignments,
    ] = await Promise.all([
      db.select().from(m.parties).where(eq(m.parties.isActive, true)).orderBy(asc(m.parties.name)),
      db.select().from(m.merchandisers).where(eq(m.merchandisers.isActive, true)).orderBy(asc(m.merchandisers.name)),
      db.select().from(m.countries).where(eq(m.countries.isActive, true)).orderBy(asc(m.countries.name)),
      db.select().from(m.uoms).where(eq(m.uoms.isActive, true)).orderBy(asc(m.uoms.code)),
      db.select().from(m.colors).where(eq(m.colors.isActive, true)).orderBy(asc(m.colors.name)),
      db.select().from(m.colorCombos).where(eq(m.colorCombos.isActive, true)).orderBy(asc(m.colorCombos.name)),
      db.select().from(m.sizes).where(eq(m.sizes.isActive, true)).orderBy(asc(m.sizes.sortOrder), asc(m.sizes.id)),
      db.select().from(m.garmentTypes).where(eq(m.garmentTypes.isActive, true)).orderBy(asc(m.garmentTypes.name)),
      db.select().from(m.styles).where(eq(m.styles.isActive, true)).orderBy(asc(m.styles.name)),
      db.select().from(m.portions).where(eq(m.portions.isActive, true)).orderBy(asc(m.portions.name)),
      db.select().from(m.fabrics).where(eq(m.fabrics.isActive, true)).orderBy(asc(m.fabrics.name)),
      db.select().from(m.yarnCounts).where(eq(m.yarnCounts.isActive, true)).orderBy(asc(m.yarnCounts.name)),
      db.select().from(m.yarnMills).where(eq(m.yarnMills.isActive, true)).orderBy(asc(m.yarnMills.name)),
      db.select().from(m.fabricDesigns).where(eq(m.fabricDesigns.isActive, true)).orderBy(asc(m.fabricDesigns.name)),
      db.select().from(m.diameters).where(eq(m.diameters.isActive, true)).orderBy(asc(m.diameters.name)),
      db.select().from(m.accessoryGroups).where(eq(m.accessoryGroups.isActive, true)).orderBy(asc(m.accessoryGroups.name)),
      db.select().from(m.accessories).where(eq(m.accessories.isActive, true)).orderBy(asc(m.accessories.name)),
      db.select().from(m.processes).where(eq(m.processes.isActive, true)).orderBy(asc(m.processes.name)),
      db.select().from(m.commercialHeads).where(eq(m.commercialHeads.isActive, true)).orderBy(asc(m.commercialHeads.name)),
      db.select().from(m.currencies).where(eq(m.currencies.isActive, true)).orderBy(asc(m.currencies.code)),
      db.select().from(m.locations).where(eq(m.locations.isActive, true)).orderBy(asc(m.locations.name)),
      db.select().from(m.taxTypes).where(eq(m.taxTypes.isActive, true)).orderBy(asc(m.taxTypes.name)),
      db.select().from(m.purposes).where(eq(m.purposes.isActive, true)).orderBy(asc(m.purposes.name)),
      db.select().from(m.productionLines).where(eq(m.productionLines.isActive, true)).orderBy(asc(m.productionLines.code)),
      db.select().from(m.shifts).where(eq(m.shifts.isActive, true)).orderBy(asc(m.shifts.code)),
      db.select().from(m.ports).where(eq(m.ports.isActive, true)).orderBy(asc(m.ports.name)),
      db.select().from(m.debitReasons).where(eq(m.debitReasons.isActive, true)).orderBy(asc(m.debitReasons.name)),
      db.select().from(m.partyProcesses),
      db.select().from(m.partyRoleAssignments),
    ]);

    const partyProcessMap = new Map<number, number[]>();
    for (const link of partyProcesses) {
      const list = partyProcessMap.get(link.partyId) ?? [];
      list.push(link.processId);
      partyProcessMap.set(link.partyId, list);
    }

    const roleById = new Map(allPartyRoles.map((r) => [r.id, r]));
    const partyRoleMap = new Map<number, number[]>();
    for (const link of partyRoleAssignments) {
      const list = partyRoleMap.get(link.partyId) ?? [];
      list.push(link.roleId);
      partyRoleMap.set(link.partyId, list);
    }

    const enrichedParties = parties.map((p) => {
      const roleIds = partyRoleMap.get(p.id) ?? [];
      const roleCodes = roleIds
        .map((rid) => roleById.get(rid)?.code)
        .filter((c): c is string => Boolean(c));
      return {
        ...p,
        processIds: partyProcessMap.get(p.id) ?? [],
        roleIds,
        roleCodes,
      };
    });

    return NextResponse.json({
      parties: enrichedParties,
      partyRoles: allPartyRoles.filter((r) => r.isActive),
      merchandisers,
      countries,
      uoms,
      colors,
      colorCombos,
      sizes,
      garmentTypes,
      styles,
      portions,
      fabrics,
      yarnCounts,
      yarnMills,
      fabricDesigns,
      diameters,
      accessoryGroups,
      accessories,
      processes,
      commercialHeads,
      currencies,
      locations,
      taxTypes,
      purposes,
      productionLines,
      shifts,
      ports,
      debitReasons,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
