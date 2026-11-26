import { Suspense } from "react";
import { StateNotice } from "@/components/ui/StateNotice";
import { type UserRole } from "@/lib/auth/rbac";
import { requireEditorialUser, requireRole } from "@/lib/auth/session";

async function StudioSectionContent({
  title,
  description,
  nextPath,
  allowedRoles,
}: {
  title: string;
  description: string;
  nextPath: string;
  allowedRoles?: readonly UserRole[];
}) {
  const auth = allowedRoles
    ? await requireRole(allowedRoles, nextPath)
    : await requireEditorialUser(nextPath);

  if (auth.status === "inactive") {
    return null;
  }

  if (auth.status === "forbidden") {
    return (
      <StateNotice
        variant="error"
        title="ليست لديك صلاحية الوصول إلى هذا القسم"
        description="صلاحيات حسابك الحالي لا تشمل هذه الشاشة. عُد إلى غرفة الأخبار لمتابعة مهامك."
        actionLabel="العودة إلى اليوم"
        actionHref="/studio"
      />
    );
  }

  return (
    <section className="space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-[length:var(--text-h2)] font-semibold leading-[var(--leading-h2)] text-ink-primary">
          {title}
        </h1>
        <p className="text-[length:var(--text-meta)] text-ink-secondary">
          {description}
        </p>
      </div>

      <StateNotice
        variant="empty"
        title="هذا القسم قيد البناء في المرحلة الحالية"
        description="تم تأمين المسار والتحقق من صلاحية وصولك خادمياً، وستُستكمل واجهات التحرير والإدارة في المهمة التالية."
        actionLabel="العودة إلى اليوم"
        actionHref="/studio"
      />
    </section>
  );
}

export function StudioSectionStub(props: {
  title: string;
  description: string;
  nextPath: string;
  allowedRoles?: readonly UserRole[];
}) {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-[length:var(--text-meta)] text-ink-muted">
          جاري التحقق من الصلاحيات…
        </div>
      }
    >
      <StudioSectionContent {...props} />
    </Suspense>
  );
}
