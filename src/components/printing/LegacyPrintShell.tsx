import Link from "next/link";
import { PrintButton } from "@/components/PrintButton";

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
    <div className="space-y-4">
      <div className="no-print flex items-center justify-between">
        <Link href={backHref} className="text-sm font-medium text-blue-700 hover:underline">
          ← {backLabel}
        </Link>
        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-500 hidden sm:inline">
            Legacy Standard A4 Laser Format
          </span>
          <PrintButton />
        </div>
      </div>

      <div className="print-paper bg-white border border-slate-400 p-6 sm:p-8 text-black print:border-0 print:p-0 font-sans text-[11px] leading-snug">
        <div className="text-center text-sm font-bold uppercase underline tracking-wider mb-3">
          {title}
        </div>
        {children}
      </div>
    </div>
  );
}
