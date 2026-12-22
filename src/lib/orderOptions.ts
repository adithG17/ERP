import { formatDate } from "@/lib/utils";
import type { SmartSelectOption } from "@/components/ui/SmartSelect";

export interface OrderOptionItem {
  id: number;
  orderNo: string;
  styleNo?: string;
  buyerName?: string | null;
  deliveryDate?: string;
  totalOrderQty?: number;
  totalEstFabricKg?: number;
  consumptionFabricIds?: number[];
}

export function orderToSmartOption(o: OrderOptionItem): SmartSelectOption {
  const parts: string[] = [];
  if (o.buyerName) parts.push(o.buyerName);
  if (o.styleNo) parts.push(o.styleNo);
  if (typeof o.totalOrderQty === "number" && o.totalOrderQty > 0) {
    parts.push(`${o.totalOrderQty} pcs`);
  }
  if (typeof o.totalEstFabricKg === "number" && o.totalEstFabricKg > 0) {
    parts.push(`~${o.totalEstFabricKg} kg fab`);
  }
  if (o.deliveryDate) parts.push(`Del ${formatDate(o.deliveryDate)}`);

  return {
    value: o.id,
    label: o.orderNo,
    sublabel: parts.join(" • ") || undefined,
    keywords: `${o.orderNo} ${o.buyerName ?? ""} ${o.styleNo ?? ""}`,
  };
}

export function filterFabricsForOrder<T extends { id: number }>(
  fabrics: T[],
  orders: OrderOptionItem[],
  orderId: number | null | undefined
): T[] {
  if (!orderId) return fabrics;
  const order = orders.find((o) => o.id === orderId);
  if (!order?.consumptionFabricIds || order.consumptionFabricIds.length === 0) {
    return fabrics;
  }
  const allowed = new Set(order.consumptionFabricIds);
  const filtered = fabrics.filter((f) => allowed.has(f.id));
  return filtered.length > 0 ? filtered : fabrics;
}
