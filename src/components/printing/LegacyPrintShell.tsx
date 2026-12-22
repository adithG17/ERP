import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PrintButton } from "@/components/PrintButton";
import { buttonVariants } from "@/components/ui/button";

interface LegacyPrintShellProps {
  backHref: string;
  backLabel: string;
  title: string;
  children: React.ReactNode;
}

export function LegacyPrintShell({
  backHref,
  backLabel,
  title,
  children,
}: LegacyPrintShellProps) {
  return (
    <div className="flex flex-col gap-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          href={backHref}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          <ArrowLeft data-icon="inline-start" />
          {backLabel}
        </Link>
        <div className="flex items-center gap-3">
          <span className="text-xs text-muted-foreground hidden sm:inline">
            Legacy Standard A4 Laser Format
          </span>
          <PrintButton />
        </div>
      </div>

      <div className="print-paper rounded-sm border border-border p-6 sm:p-8 shadow-xs font-sans text-[11px] leading-snug overflow-x-auto">
        <div className="text-center text-sm font-bold uppercase underline tracking-wider mb-3">
          {title}
        </div>
        {children}
      </div>
    </div>
  );
}
