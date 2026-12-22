"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { UserPlus } from "lucide-react";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { useToast } from "@/components/ui/ToastProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/label";
import {
  EntryPageShell,
  FormActionBar,
  FormSection,
} from "@/components/erp/EntryLayout";
import { useFormDraft } from "@/hooks/useFormDraft";

interface RoleRow {
  id: number;
  code: string;
  name: string;
}

const INITIAL_USER = {
  username: "",
  fullName: "",
  email: "",
  password: "",
  roleId: 0,
};

export default function NewUserPage() {
  const router = useRouter();
  const toast = useToast();
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [saving, setSaving] = useState(false);

  const { value: newUser, setValue: setNewUser, clearDraft, isDirty } = useFormDraft(
    "/admin/users/new",
    INITIAL_USER
  );

  useEffect(() => {
    fetch("/api/v1/admin/roles")
      .then((r) => (r.ok ? r.json() : null))
      .then((rData) => {
        if (rData?.roles) setRoles(rData.roles);
      });
  }, []);

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/v1/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: newUser.username,
          fullName: newUser.fullName,
          email: newUser.email,
          password: newUser.password,
          roleIds: newUser.roleId ? [newUser.roleId] : [],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Failed to create user");
        return;
      }
      clearDraft();
      toast.success(`Created user ${data.user.username}`);
      router.push("/admin/users");
    } finally {
      setSaving(false);
    }
  }

  return (
    <EntryPageShell
      title="Add Staff User"
      description="Create a login account and assign an operational role."
      recordsHref="/admin/users"
      recordsLabel="Users"
      isDirty={isDirty}
      onDiscardDraft={clearDraft}
      maxWidth="max-w-3xl"
    >
      <form onSubmit={handleCreateUser} className="flex flex-col gap-6">
        <FormSection first title="Account Credentials">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field>
              <FieldLabel htmlFor="new-user-username">Username *</FieldLabel>
              <Input
                id="new-user-username"
                required
                placeholder="e.g. ramesh"
                value={newUser.username}
                onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="new-user-name">Full Name *</FieldLabel>
              <Input
                id="new-user-name"
                required
                placeholder="Full name"
                value={newUser.fullName}
                onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="new-user-email">Email</FieldLabel>
              <Input
                id="new-user-email"
                type="email"
                placeholder="Optional"
                value={newUser.email}
                onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="new-user-password">Password *</FieldLabel>
              <Input
                id="new-user-password"
                type="password"
                required
                placeholder="Min 6 characters"
                value={newUser.password}
                onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
              />
            </Field>
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="new-user-role">Role</FieldLabel>
              <SmartSelect
                id="new-user-role"
                value={newUser.roleId}
                emptyOptionLabel="No role"
                placeholder="Select Role..."
                options={roles.map((r) => ({ value: r.id, label: r.name }))}
                onChange={(val) =>
                  setNewUser({ ...newUser, roleId: Number(val) || 0 })
                }
              />
            </Field>
          </div>
        </FormSection>

        <FormActionBar
          cancelHref="/admin/users"
          cancelLabel="Back to Users"
          onReset={isDirty ? clearDraft : undefined}
        >
          <Button type="submit" disabled={saving}>
            <UserPlus data-icon="inline-start" /> Create User
          </Button>
        </FormActionBar>
      </form>
    </EntryPageShell>
  );
}
