export interface PartyLookup {
  id: number;
  name: string;
  isBuyer?: boolean;
  isYarnFabSupplier?: boolean;
  isAccSupplier?: boolean;
  isJobWorker?: boolean;
  isTransporter?: boolean;
  processIds?: number[];
  roleIds?: number[];
  roleCodes?: string[];
}

export interface ProcessLookup {
  id: number;
  name: string;
  category?: string;
}

export type PartyRoleFilter =
  | "BUYER"
  | "YARN_FAB_SUPPLIER"
  | "ACC_SUPPLIER"
  | "SUPPLIER"
  | "JOB_WORKER"
  | "TRANSPORTER"
  | "VENDOR"
  | "STORE_PARTIES"
  | "ALL";

export type ProcessCategoryFilter = "YARN_FABRIC" | "GARMENT_CMT" | "ACCESSORY";

/**
 * Filter master parties strictly by their configured role flags.
 * For JOB_WORKER, if a processId is given and the party has explicit processIds mapped,
 * require that processId to be included; job workers with no processIds stay eligible.
 */
export function filterPartiesByRole<T extends PartyLookup>(
  parties: T[],
  role: PartyRoleFilter,
  processId?: number | null
): T[] {
  return parties.filter((p) => {
    switch (role) {
      case "BUYER":
        return Boolean(p.isBuyer);
      case "YARN_FAB_SUPPLIER":
        return Boolean(p.isYarnFabSupplier);
      case "ACC_SUPPLIER":
        return Boolean(p.isAccSupplier);
      case "SUPPLIER":
        return Boolean(p.isYarnFabSupplier || p.isAccSupplier);
      case "JOB_WORKER": {
        if (!p.isJobWorker) return false;
        if (processId && processId > 0 && p.processIds && p.processIds.length > 0) {
          return p.processIds.includes(processId);
        }
        return true;
      }
      case "TRANSPORTER":
        return Boolean(p.isTransporter);
      case "VENDOR":
        return Boolean(
          p.isYarnFabSupplier || p.isAccSupplier || p.isJobWorker || p.isTransporter
        );
      case "STORE_PARTIES":
        return Boolean(p.isJobWorker || p.isYarnFabSupplier || p.isAccSupplier);
      case "ALL":
      default:
        return true;
    }
  });
}

/**
 * Filter master processes by category (YARN_FABRIC | GARMENT_CMT | ACCESSORY).
 */
export function filterProcessesByCategory<T extends ProcessLookup>(
  processes: T[],
  category: ProcessCategoryFilter | ProcessCategoryFilter[]
): T[] {
  const allowed = Array.isArray(category) ? category : [category];
  return processes.filter((p) => !p.category || allowed.includes(p.category as ProcessCategoryFilter));
}

export function filterPoSuppliers<T extends PartyLookup>(
  parties: T[],
  poDomain: string
): T[] {
  if (poDomain === "YARN_FABRIC") return filterPartiesByRole(parties, "YARN_FAB_SUPPLIER");
  if (poDomain === "ACCESSORY") return filterPartiesByRole(parties, "ACC_SUPPLIER");
  return filterPartiesByRole(parties, "SUPPLIER");
}

export function filterGrnParties<T extends PartyLookup>(
  parties: T[],
  grnType: string,
  stockDomain: string
): T[] {
  if (grnType === "JOB_RECEIPT_GRN") {
    return filterPartiesByRole(parties, "JOB_WORKER");
  }
  if (grnType === "PURCHASE_GRN") {
    if (stockDomain === "YARN" || stockDomain === "GREY_FABRIC" || stockDomain === "DYED_FABRIC") {
      return filterPartiesByRole(parties, "YARN_FAB_SUPPLIER");
    }
    if (stockDomain === "ACCESSORY") {
      return filterPartiesByRole(parties, "ACC_SUPPLIER");
    }
    return filterPartiesByRole(parties, "SUPPLIER");
  }
  return filterPartiesByRole(parties, "STORE_PARTIES");
}

export function filterStoreIssueParties<T extends PartyLookup>(
  parties: T[],
  issueType: string,
  stockDomain: string
): T[] {
  if (issueType === "JOB_RETURN" || issueType === "SUBCONTRACTOR_ISSUE") {
    return filterPartiesByRole(parties, "JOB_WORKER");
  }
  if (issueType === "PURCHASE_RETURN") {
    if (stockDomain === "YARN" || stockDomain === "GREY_FABRIC" || stockDomain === "DYED_FABRIC") {
      return filterPartiesByRole(parties, "YARN_FAB_SUPPLIER");
    }
    if (stockDomain === "ACCESSORY") {
      return filterPartiesByRole(parties, "ACC_SUPPLIER");
    }
    return filterPartiesByRole(parties, "SUPPLIER");
  }
  return filterPartiesByRole(parties, "STORE_PARTIES");
}

export function filterQuotationParties<T extends PartyLookup>(
  parties: T[],
  processes: ProcessLookup[],
  processId?: number | null
): T[] {
  if (!processId || processId <= 0) {
    return filterPartiesByRole(parties, "STORE_PARTIES");
  }
  const proc = processes.find((p) => p.id === processId);
  if (proc && /purchase/i.test(proc.name)) {
    return parties.filter((p) =>
      proc.category === "ACCESSORY"
        ? Boolean(p.isAccSupplier || p.isJobWorker)
        : Boolean(p.isYarnFabSupplier || p.isJobWorker)
    );
  }
  return filterPartiesByRole(parties, "JOB_WORKER", processId);
}

export function filterBillProcesses<T extends ProcessLookup>(
  processes: T[],
  billType: string
): T[] {
  if (billType === "JOB_WORK_BILL") return filterProcessesByCategory(processes, "YARN_FABRIC");
  if (billType === "CMT_BILL") return filterProcessesByCategory(processes, "GARMENT_CMT");
  return processes;
}

export function filterBillParties<T extends PartyLookup>(
  parties: T[],
  billType: string,
  processId?: number | null
): T[] {
  switch (billType) {
    case "SALES_INVOICE":
      return filterPartiesByRole(parties, "BUYER");
    case "JOB_WORK_BILL":
    case "CMT_BILL":
      return filterPartiesByRole(parties, "JOB_WORKER", processId);
    case "PURCHASE_BILL":
      return filterPartiesByRole(parties, "SUPPLIER");
    case "EXPENSE_BILL":
      return filterPartiesByRole(parties, "VENDOR");
    default:
      return parties;
  }
}

export function filterVoucherParties<T extends PartyLookup>(
  parties: T[],
  voucherType: string
): T[] {
  if (voucherType === "BANK_PAYMENT" || voucherType === "CASH_PAYMENT") {
    return filterPartiesByRole(parties, "VENDOR");
  }
  if (voucherType === "BANK_RECEIPT" || voucherType === "CASH_RECEIPT") {
    return filterPartiesByRole(parties, "BUYER");
  }
  return parties;
}
