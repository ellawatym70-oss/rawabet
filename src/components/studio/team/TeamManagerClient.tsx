"use client";

import { useRefreshBrowserData } from "@/components/ui/BrowserData";

import { useState } from "react";
import Link from "next/link";
import { Pencil, ShieldCheck, UserPlus } from "lucide-react";
import {
  createTeamMemberAction,
  updateTeamMemberAction,
} from "@/app/studio/team/actions";
import { removeTeamMemberAction } from "@/app/studio/team/remove-member";
import { Button } from "@/components/ui/Button";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { StateNotice } from "@/components/ui/StateNotice";
import { Textarea } from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { ROLE_LABELS, type UserRole } from "@/lib/auth/rbac";

export interface TeamMemberRow {
  id: string;
  full_name: string;
  slug: string;
  email: string | null;
  role: UserRole;
  can_review_facts: boolean;
  bio: string;
  is_active: boolean;
  created_at: string;
}

export interface TeamManagerClientProps {
  currentUserId: string;
  canManage: boolean;
  members: TeamMemberRow[];
  firebaseEnrollment?: boolean;
}

export function TeamManagerClient({
  currentUserId,
  canManage,
  members,
  firebaseEnrollment = false,
}: TeamManagerClientProps) {
  const refresh = useRefreshBrowserData();
  const { pushToast } = useToast();

  // Create modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [newName, setNewName] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<UserRole>("writer");
  const [newCanReviewFacts, setNewCanReviewFacts] = useState(false);
  const [newBio, setNewBio] = useState("");
  const [saving, setSaving] = useState(false);

  // Edit modal state
  const [editingMember, setEditingMember] = useState<TeamMemberRow | null>(null);
  const [editName, setEditName] = useState("");
  const [editSlug, setEditSlug] = useState("");
  const [editRole, setEditRole] = useState<UserRole>("writer");
  const [editCanReviewFacts, setEditCanReviewFacts] = useState(false);
  const [editIsActive, setEditIsActive] = useState(true);
  const [editBio, setEditBio] = useState("");
  const [removingMember, setRemovingMember] = useState<TeamMemberRow | null>(null);
  const [removalError, setRemovalError] = useState<string>();

  function openEditModal(member: TeamMemberRow) {
    setEditingMember(member);
    setEditName(member.full_name);
    setEditSlug(member.slug);
    setEditRole(member.role);
    setEditCanReviewFacts(member.can_review_facts);
    setEditIsActive(member.is_active);
    setEditBio(member.bio);
  }

  async function handleCreateMember(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await createTeamMemberAction({
        email: newEmail,
        full_name: newName,
        slug: newSlug,
        password: newPassword,
        role: newRole,
        can_review_facts: newCanReviewFacts,
        bio: newBio,
      });
      if (!res.ok) {
        pushToast({
          message: res.error ?? "تعذّر إنشاء حساب العضو.",
          tone: "danger",
        });
        return;
      }
      setCreateOpen(false);
      setNewEmail("");
      setNewName("");
      setNewSlug("");
      setNewPassword("");
      setNewRole("writer");
      setNewCanReviewFacts(false);
      setNewBio("");
      pushToast({ message: "تمت إضافة العضو إلى فريق التحرير.", tone: "calm" });
      refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdateMember(e: React.FormEvent) {
    e.preventDefault();
    if (!editingMember) return;
    setSaving(true);
    try {
      const res = await updateTeamMemberAction({
        id: editingMember.id,
        full_name: editName,
        slug: editSlug,
        role: editRole,
        can_review_facts: editCanReviewFacts,
        is_active: editIsActive,
        bio: editBio,
      });
      if (!res.ok) {
        pushToast({
          message: res.error ?? "تعذّر تحديث بيانات العضو.",
          tone: "danger",
        });
        return;
      }
      setEditingMember(null);
      pushToast({ message: "تم تحديث بيانات وصلاحيات العضو.", tone: "calm" });
      refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleRemoveMember(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!removingMember || saving) return;
    const form = event.currentTarget;
    const password = String(new FormData(form).get("password") ?? "");
    form.reset();
    setRemovalError(undefined);
    setSaving(true);
    try {
      const result = await removeTeamMemberAction({ id: removingMember.id, password });
      if (!result.ok) {
        setRemovalError(result.error ?? "تعذّرت إزالة العضو.");
        return;
      }
      setRemovingMember(null);
      pushToast({ message: "تمت إزالة العضو من الفريق.", tone: "calm" });
      refresh();
    } catch {
      setRemovalError("تعذّرت إزالة العضو. تحقق من الاتصال وحاول مجددًا.");
    } finally {
      setSaving(false);
    }
  }

  const columns: DataTableColumn<TeamMemberRow>[] = [
    {
      key: "full_name",
      header: "العضو",
      cell: (row) => (
        <div className="space-y-0.5 py-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-ink-primary">
              {row.full_name}
            </span>
            {row.id === currentUserId ? (
              <span className="rounded-[var(--radius-pill)] border border-border-hairline bg-surface-subtle px-2 py-0.5 text-[length:var(--text-caption)] text-ink-secondary">
                حسابك
              </span>
            ) : null}
          </div>
          <p className="text-[length:var(--text-caption)] text-ink-muted">
            <bdi>{row.email ?? row.slug}</bdi>
          </p>
        </div>
      ),
    },
    {
      key: "role",
      header: "الدور",
      cell: (row) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center rounded-[var(--radius-pill)] border border-border-hairline bg-surface-subtle px-2.5 py-0.5 text-[length:var(--text-caption)] font-medium text-ink-primary">
            {ROLE_LABELS[row.role]}
          </span>
          {row.can_review_facts ? (
            <span className="inline-flex items-center gap-1 rounded-[var(--radius-pill)] border border-accent-calm bg-surface-subtle px-2 py-0.5 text-[length:var(--text-caption)] font-medium text-accent-calm">
              <ShieldCheck size={12} strokeWidth={1.5} aria-hidden="true" />
              <span>مدقّق حقائق</span>
            </span>
          ) : null}
        </div>
      ),
    },
    {
      key: "status",
      header: "الحالة",
      cell: (row) => (
        <span
          className={`inline-flex items-center rounded-[var(--radius-pill)] border px-2.5 py-0.5 text-[length:var(--text-caption)] font-medium ${
            row.is_active
              ? "border-accent-calm text-accent-calm"
              : "border-status-danger text-status-danger"
          }`}
        >
          {row.is_active ? "نشط" : "معطّل"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "إجراء",
      cell: (row) =>
        canManage ? (
          <div className="flex flex-wrap gap-[var(--space-2)]">
            <Button
              type="button"
              variant="secondary"
              size="compact"
              onClick={() => openEditModal(row)}
              icon={<Pencil size={13} strokeWidth={1.5} aria-hidden="true" />}
            >
              تعديل
            </Button>
            {row.id !== currentUserId && (
              <Button variant="danger" size="compact" onClick={() => {
                setRemovalError(undefined);
                setRemovingMember(row);
              }}>
                إزالة
              </Button>
            )}
          </div>
        ) : (
          <span className="text-[length:var(--text-caption)] text-ink-muted">
            للاطلاع
          </span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-[length:var(--text-h2)] font-semibold leading-[var(--leading-h2)] text-ink-primary">
            الفريق والكتّاب
          </h1>
          <p className="text-[length:var(--text-meta)] text-ink-secondary">
            إدارة حسابات غرفة التحرير، صلاحية تدقيق الحقائق، وحالة التفعيل.
          </p>
        </div>

        {canManage ? (
          <div className="flex flex-wrap items-center gap-[var(--space-4)]">
            <Link href="/studio/team/requests" className="text-[length:var(--text-ui-studio)] underline">طلبات الانضمام</Link>
            {!firebaseEnrollment && <Button
              type="button"
              variant="primary"
              size="studio"
              onClick={() => setCreateOpen(true)}
              icon={<UserPlus size={15} strokeWidth={1.75} aria-hidden="true" />}
            >
              إضافة عضو جديد
            </Button>}
          </div>
        ) : null}
      </div>

      {!canManage ? (
        <StateNotice
          variant="empty"
          title="عرض للقراءة فقط"
          description="يمكنك استعراض أعضاء فريق التحرير وصلاحياتهم؛ إنشاء الحسابات وتعديل الأدوار محصور بمدير النظام فقط."
        />
      ) : null}

      <DataTable
        columns={columns}
        rows={members}
        getRowId={(r) => r.id}
        caption="قائمة أعضاء فريق التحرير"
        emptyTitle="لا أعضاء مسجلين بعد"
        emptyDescription="أضف أول عضو في غرفة التحرير ليتمكّن من العمل داخل روابط."
      />

      <Modal
        open={removingMember !== null}
        onOpenChange={(open) => { if (!open && !saving) setRemovingMember(null); }}
        title={`إزالة ${removingMember?.full_name ?? "العضو"} من الفريق`}
        description="سيتوقف دخول هذا الحساب إلى غرفة التحرير. تُحفظ مواده وسجل عمله."
        size="sm"
        footer={
          <>
            <Button disabled={saving} onClick={() => setRemovingMember(null)}>إلغاء</Button>
            <Button type="submit" form="team-remove-member" variant="danger" destructiveConfirm loading={saving}>
              تأكيد الإزالة
            </Button>
          </>
        }
      >
        <form id="team-remove-member" className="space-y-[var(--space-3)]" onSubmit={handleRemoveMember}>
          <FormField htmlFor="team-admin-password" label="كلمة مرور حساب مدير النظام الحالي" required>
            <Input id="team-admin-password" name="password" type="password" autoComplete="current-password"
              density="studio" maxLength={1024} required disabled={saving} />
          </FormField>
          {removalError && <p role="alert" className="text-status-danger">{removalError}</p>}
        </form>
      </Modal>

      {/* Create Member Modal */}
      <Modal
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="إضافة عضو جديد إلى غرفة التحرير"
        description="يُنشأ الحساب مع تفعيل البريد مباشرة وتعيين الصلاحيات الخادمية."
        size="md"
        footer={
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="studio"
              onClick={() => setCreateOpen(false)}
            >
              إلغاء
            </Button>
            <Button
              type="submit"
              form="create-team-member-form"
              variant="primary"
              size="studio"
              loading={saving}
            >
              إنشاء الحساب
            </Button>
          </div>
        }
      >
        <form
          id="create-team-member-form"
          onSubmit={handleCreateMember}
          className="space-y-4"
        >
          <FormField htmlFor="tm-new-name" label="الاسم الكامل">
            <Input
              id="tm-new-name"
              density="studio"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
          </FormField>

          <FormField htmlFor="tm-new-email" label="البريد الإلكتروني">
            <Input
              id="tm-new-email"
              type="email"
              dir="ltr"
              density="studio"
              required
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
            />
          </FormField>

          <FormField htmlFor="tm-new-password" label="كلمة المرور المؤقتة">
            <Input
              id="tm-new-password"
              type="password"
              dir="ltr"
              density="studio"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField htmlFor="tm-new-role" label="الدور التحريري">
              <Select
                id="tm-new-role"
                density="studio"
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as UserRole)}
              >
                {(Object.keys(ROLE_LABELS) as UserRole[]).map((key) => (
                  <option key={key} value={key}>
                    {ROLE_LABELS[key]}
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField htmlFor="tm-new-slug" label="الرابط التعريفي (اختياري)">
              <Input
                id="tm-new-slug"
                density="studio"
                value={newSlug}
                onChange={(e) => setNewSlug(e.target.value)}
              />
            </FormField>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 text-[length:var(--text-meta)] text-ink-primary">
            <input
              type="checkbox"
              checked={newCanReviewFacts}
              onChange={(e) => setNewCanReviewFacts(e.target.checked)}
              className="h-4 w-4 accent-accent-primary"
            />
            <span>منح صلاحية تدقيق الحقائق واعتمادها</span>
          </label>

          <FormField htmlFor="tm-new-bio" label="نبذة تعريفية (اختيارية)">
            <Textarea
              id="tm-new-bio"
              density="studio"
              rows={2}
              value={newBio}
              onChange={(e) => setNewBio(e.target.value)}
            />
          </FormField>
        </form>
      </Modal>

      {/* Edit Member Modal */}
      <Modal
        open={Boolean(editingMember)}
        onOpenChange={(open) => {
          if (!open) setEditingMember(null);
        }}
        title={
          editingMember
            ? `تعديل حساب: ${editingMember.full_name}`
            : "تعديل عضو"
        }
        size="md"
        footer={
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="studio"
              onClick={() => setEditingMember(null)}
            >
              إلغاء
            </Button>
            <Button
              type="submit"
              form="edit-team-member-form"
              variant="primary"
              size="studio"
              loading={saving}
            >
              حفظ التعديلات
            </Button>
          </div>
        }
      >
        {editingMember ? (
          <form
            id="edit-team-member-form"
            onSubmit={handleUpdateMember}
            className="space-y-4"
          >
            {editingMember.id === currentUserId ? (
              <p
                role="status"
                className="rounded-[var(--radius-control)] border border-border-hairline bg-surface-subtle p-3 text-[length:var(--text-caption)] text-ink-secondary"
              >
                حماية الجلسة: لا يُسمح بخفض دور حسابك الحالي أو تعطيله من هذه الشاشة.
              </p>
            ) : null}

            <FormField htmlFor="tm-edit-name" label="الاسم الكامل">
              <Input
                id="tm-edit-name"
                density="studio"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
              />
            </FormField>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField htmlFor="tm-edit-role" label="الدور التحريري">
                <Select
                  id="tm-edit-role"
                  density="studio"
                  disabled={editingMember.id === currentUserId}
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value as UserRole)}
                >
                  {(Object.keys(ROLE_LABELS) as UserRole[]).map((key) => (
                    <option key={key} value={key}>
                      {ROLE_LABELS[key]}
                    </option>
                  ))}
                </Select>
              </FormField>

              <FormField htmlFor="tm-edit-slug" label="الرابط التعريفي">
                <Input
                  id="tm-edit-slug"
                  density="studio"
                  required
                  value={editSlug}
                  onChange={(e) => setEditSlug(e.target.value)}
                />
              </FormField>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 text-[length:var(--text-meta)] text-ink-primary">
              <input
                type="checkbox"
                checked={editCanReviewFacts}
                onChange={(e) => setEditCanReviewFacts(e.target.checked)}
                className="h-4 w-4 accent-accent-primary"
              />
              <span>منح صلاحية تدقيق الحقائق والمصادر</span>
            </label>

            <label className="flex cursor-pointer items-center gap-2.5 text-[length:var(--text-meta)] text-ink-primary">
              <input
                type="checkbox"
                disabled={editingMember.id === currentUserId}
                checked={editIsActive}
                onChange={(e) => setEditIsActive(e.target.checked)}
                className="h-4 w-4 accent-accent-primary"
              />
              <span>الحساب نشط ويملك حق دخول غرفة التحرير</span>
            </label>

            <FormField htmlFor="tm-edit-bio" label="النبذة التعريفية">
              <Textarea
                id="tm-edit-bio"
                density="studio"
                rows={3}
                value={editBio}
                onChange={(e) => setEditBio(e.target.value)}
              />
            </FormField>
          </form>
        ) : null}
      </Modal>
    </div>
  );
}
