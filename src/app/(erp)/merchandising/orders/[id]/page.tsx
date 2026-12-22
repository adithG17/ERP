import { Suspense } from "react";
import { OrderWorkspace } from "@/components/merchandising/OrderWorkspace";

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense fallback={<div className="p-8 text-sm text-muted-foreground">Loading order...</div>}>
      <OrderWorkspace orderId={Number(id)} />
    </Suspense>
  );
}
