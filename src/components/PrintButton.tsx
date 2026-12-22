"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PrintButton() {
  return (
    <Button onClick={() => window.print()} size="sm" className="no-print">
      <Printer data-icon="inline-start" />
      Print A4 / Save PDF
    </Button>
  );
}
