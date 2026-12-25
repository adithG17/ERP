import { asc, eq } from "drizzle-orm";
import { db, type DbTransaction } from "@/core/db";
import {
  parties,
  partyRoleAssignments,
  partyRoles,
} from "@/modules/02-masters/schema";

export const SYSTEM_PARTY_ROLES = [
  {
    code: "BUYER",
    name: "Buyer",
    description: "Customer / garment export or domestic buyer",
    flag: "isBuyer" as const,
  },
  {
    code: "YARN_FAB_SUPPLIER",
    name: "Yarn / Fabric Supplier",
    description: "Mill, yarn dealer, or fabric supplier",
    flag: "isYarnFabSupplier" as const,
  },
  {
    code: "ACC_SUPPLIER",
    name: "Accessory Supplier",
    description: "Trims, labels, packing, and store item supplier",
    flag: "isAccSupplier" as const,
  },
  {
    code: "JOB_WORKER",
    name: "Job Worker",
    description: "Knitting, dyeing, compacting, printing, embroidery, or CMT contractor",
    flag: "isJobWorker" as const,
  },
  {
    code: "TRANSPORTER",
    name: "Transporter",
    description: "Roadways, carrier, or logistics provider",
    flag: "isTransporter" as const,
  },
] as const;

export const SYSTEM_ROLE_FLAG_BY_CODE: Record<
  string,
  "isBuyer" | "isYarnFabSupplier" | "isAccSupplier" | "isJobWorker" | "isTransporter"
> = {
  BUYER: "isBuyer",
  YARN_FAB_SUPPLIER: "isYarnFabSupplier",
  ACC_SUPPLIER: "isAccSupplier",
  JOB_WORKER: "isJobWorker",
  TRANSPORTER: "isTransporter",
};

/**
 * Ensures the 5 core system party roles exist in `party_roles`, and backfills
 * `party_role_assignments` for any party whose boolean flags aren't linked yet.
 */
export async function ensureSystemPartyRoles(executor: DbTransaction | typeof db = db) {
  for (const r of SYSTEM_PARTY_ROLES) {
    await executor
      .insert(partyRoles)
      .values({
        code: r.code,
        name: r.name,
        description: r.description,
        isSystem: true,
        isActive: true,
      })
      .onConflictDoNothing();
  }

  const allRoles = await executor.select().from(partyRoles).orderBy(asc(partyRoles.id));
  const roleByCode = new Map(allRoles.map((r) => [r.code, r]));

  const existingAssignments = await executor.select().from(partyRoleAssignments);
  const existingKeys = new Set(existingAssignments.map((a) => `${a.partyId}:${a.roleId}`));

  const allParties = await executor.select().from(parties);
  const toInsert: { partyId: number; roleId: number }[] = [];

  for (const p of allParties) {
    for (const r of SYSTEM_PARTY_ROLES) {
      if (p[r.flag]) {
        const roleRow = roleByCode.get(r.code);
        if (roleRow && !existingKeys.has(`${p.id}:${roleRow.id}`)) {
          toInsert.push({ partyId: p.id, roleId: roleRow.id });
        }
      }
    }
  }

  if (toInsert.length > 0) {
    await executor.insert(partyRoleAssignments).values(toInsert).onConflictDoNothing();
  }

  return allRoles;
}

export function derivePartyFlagsFromRoleIds(
  selectedRoleIds: number[],
  allRoles: { id: number; code: string }[],
  fallbackFlags?: {
    isBuyer?: boolean;
    isYarnFabSupplier?: boolean;
    isAccSupplier?: boolean;
    isJobWorker?: boolean;
    isTransporter?: boolean;
  }
) {
  const selectedSet = new Set(selectedRoleIds);
  const roleByCode = new Map(allRoles.map((r) => [r.code, r.id]));

  const has = (code: string, fallbackVal?: boolean) => {
    const rid = roleByCode.get(code);
    if (rid !== undefined && selectedRoleIds.length > 0) {
      return selectedSet.has(rid);
    }
    if (selectedRoleIds.length > 0 && rid === undefined) return false;
    return Boolean(fallbackVal);
  };

  // When explicit roleIds are sent, derive booleans strictly from them;
  // when roleIds is empty (legacy API caller), derive from boolean flags.
  if (selectedRoleIds.length > 0) {
    return {
      isBuyer: has("BUYER"),
      isYarnFabSupplier: has("YARN_FAB_SUPPLIER"),
      isAccSupplier: has("ACC_SUPPLIER"),
      isJobWorker: has("JOB_WORKER"),
      isTransporter: has("TRANSPORTER"),
    };
  }

  return {
    isBuyer: Boolean(fallbackFlags?.isBuyer),
    isYarnFabSupplier: Boolean(fallbackFlags?.isYarnFabSupplier),
    isAccSupplier: Boolean(fallbackFlags?.isAccSupplier),
    isJobWorker: Boolean(fallbackFlags?.isJobWorker),
    isTransporter: Boolean(fallbackFlags?.isTransporter),
  };
}

export function deriveRoleIdsFromFlags(
  flags: {
    isBuyer?: boolean;
    isYarnFabSupplier?: boolean;
    isAccSupplier?: boolean;
    isJobWorker?: boolean;
    isTransporter?: boolean;
  },
  allRoles: { id: number; code: string }[]
): number[] {
  const roleByCode = new Map(allRoles.map((r) => [r.code, r.id]));
  const ids: number[] = [];
  for (const r of SYSTEM_PARTY_ROLES) {
    if (flags[r.flag]) {
      const rid = roleByCode.get(r.code);
      if (rid !== undefined) ids.push(rid);
    }
  }
  return ids;
}

export async function syncPartyRoleAssignments(
  tx: DbTransaction,
  partyId: number,
  roleIds: number[]
) {
  await tx.delete(partyRoleAssignments).where(eq(partyRoleAssignments.partyId, partyId));
  const uniqueIds = [...new Set(roleIds.filter((id) => id > 0))];
  if (uniqueIds.length > 0) {
    await tx
      .insert(partyRoleAssignments)
      .values(uniqueIds.map((roleId) => ({ partyId, roleId })))
      .onConflictDoNothing();
  }
}
