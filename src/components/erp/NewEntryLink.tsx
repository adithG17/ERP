"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { useHasDraft } from "@/hooks/useFormDraft";

export function NewEntryLink({
  href,
  label,
  draftKey,
  variant = "default",
}: {
  href: string;
  label: string;
  draftKey?: string | string[];
  variant?: "default" | "outline" | "secondary";
}) {
  const hasDraft = useHasDraft(draftKey ?? href);

  return (
    <Link href={href} className={buttonVariants({ variant, size: "sm" })}>
      <Plus data-icon="inline-start" />
      <span>{hasDraft ? `Resume Draft` : label}</span>
      {hasDraft && (
        <span
          className="ml-0.5 size-1.5 rounded-full bg-warning"
          aria-label="Unsaved draft available"
        />
      )}
    </Link>
  );
}
