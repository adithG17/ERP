import type { DbClient, DbTransaction } from "@/core/db";
import { colorCombos, styles } from "@/modules/02-masters/schema";

export function normalizeMasterName(value: string): string {
  return value.replace(/\s+/g, "").toLowerCase();
}

type NamedMasterTable = typeof styles | typeof colorCombos;

/**
 * Resolve a master record ID either from an explicit positive ID or by matching
 * rawName case-insensitively and ignoring whitespace. Creates a new master row if none matches.
 */
export async function resolveOrCreateMasterByName(
  executor: DbClient | DbTransaction,
  table: NamedMasterTable,
  explicitId: number | null | undefined,
  rawName: string | null | undefined
): Promise<number | null> {
  if (explicitId && explicitId > 0) return explicitId;

  const cleaned = rawName?.replace(/\s+/g, " ").trim() ?? "";
  if (!cleaned) return null;

  const target = normalizeMasterName(cleaned);
  const existing = await executor
    .select({ id: table.id, name: table.name })
    .from(table);

  const matched = existing.find((row) => normalizeMasterName(row.name) === target);
  if (matched) return matched.id;

  const [created] = await executor
    .insert(table)
    .values({ name: cleaned })
    .returning({ id: table.id });

  return created.id;
}
