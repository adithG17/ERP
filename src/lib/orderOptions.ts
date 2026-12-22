import { formatDate } from "@/lib/utils";
import type { SmartSelectOption } from "@/components/ui/SmartSelect";

export interface OrderOptionItem {
  id: number;
  orderNo: string;
  styleNo?: string | null;
  buyerId?: number | null;
  buyerCode?: string | null;
  buyerName?: string | null;
  deliveryDate?: string;
  totalOrderQty?: number;
  totalEstFabricKg?: number;
  consumptionFabricIds?: number[];
}

export interface OrderRefLike {
  buyerCode?: string | null;
  buyerName?: string | null;
  styleNo?: string | null;
  orderNo?: string | null;
}

export function formatOrderDisplay(
  o: OrderRefLike | null | undefined,
  fallback = "—"
): string {
  if (!o) return fallback;
  const buyer = o.buyerCode?.trim() || o.buyerName?.trim() || "";
  const style = o.styleNo?.trim() || "";
  if (buyer && style) return `${buyer} · ${style}`;
  if (style) return style;
  if (buyer) return buyer;
  return o.orderNo?.trim() || fallback;
}

export function orderSearchText(o: OrderRefLike | null | undefined): string {
  if (!o) return "";
  return `${o.buyerCode ?? ""} ${o.buyerName ?? ""} ${o.styleNo ?? ""} ${o.orderNo ?? ""}`.toLowerCase();
}

export function orderToSmartOption(o: OrderOptionItem): SmartSelectOption {
  const primary = formatOrderDisplay(o, o.orderNo);
  const parts: string[] = [];
  if (o.orderNo && primary !== o.orderNo) parts.push(o.orderNo);
  if (o.buyerName && o.buyerCode && o.buyerName !== o.buyerCode) parts.push(o.buyerName);
  if (typeof o.totalOrderQty === "number" && o.totalOrderQty > 0) {
    parts.push(`${o.totalOrderQty} pcs`);
  }
  if (typeof o.totalEstFabricKg === "number" && o.totalEstFabricKg > 0) {
    parts.push(`~${o.totalEstFabricKg} kg fab`);
  }
  if (o.deliveryDate) parts.push(`Del ${formatDate(o.deliveryDate)}`);

  return {
    value: o.id,
    label: primary,
    sublabel: parts.join(" · ") || undefined,
    keywords: `${o.buyerCode ?? ""} ${o.styleNo ?? ""} ${o.buyerName ?? ""} ${o.orderNo}`,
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
