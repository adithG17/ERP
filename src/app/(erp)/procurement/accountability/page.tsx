"use client";

import { PageHeader } from "@/components/ui/page-header";
import { MaterialAccountabilityView } from "@/components/procurement/MaterialAccountabilityView";

export default function MaterialAccountabilityPage() {
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Accessory & Material Accountability" />
      <MaterialAccountabilityView />
    </div>
  );
}
