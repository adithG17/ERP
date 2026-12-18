import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getSessionUser } from "@/core/auth";
import { db } from "@/core/db";
import { companyProfile, financialYears } from "@/modules/01-admin/schema";
import { AppShell } from "@/components/AppShell";

export const dynamic = "force-dynamic";

export default async function ErpLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }

  const [company] = await db.select().from(companyProfile).limit(1);
  const [activeFy] = await db
    .select()
    .from(financialYears)
    .where(eq(financialYears.isActive, true))
    .limit(1);

  return (
    <AppShell
      user={{
        id: user.id,
        username: user.username,
        fullName: user.fullName,
        isSuperAdmin: user.isSuperAdmin,
        roles: user.roles,
      }}
      companyName={company?.shortName || company?.name || "Garment ERP"}
      activeFyLabel={activeFy?.label || "No Active FY"}
    >
      {children}
    </AppShell>
  );
}
