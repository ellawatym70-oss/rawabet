export type UserRole =
  | "admin"
  | "editor_in_chief"
  | "editor"
  | "writer"
  | "media_manager";

export type ArticleStatus =
  | "pitch"
  | "draft"
  | "in_review"
  | "changes_requested"
  | "ready"
  | "scheduled"
  | "published"
  | "archived";

export interface EditorialProfile {
  id: string;
  full_name: string;
  slug: string;
  email: string | null;
  role: UserRole;
  can_review_facts: boolean;
  bio: string;
  avatar_media_id: string | null;
  is_active: boolean;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: "مدير النظام",
  editor_in_chief: "رئيس التحرير",
  editor: "محرر",
  writer: "كاتب",
  media_manager: "مدير الوسائط",
};

const WRITER_EDITABLE_STATUSES = new Set<ArticleStatus>([
  "pitch",
  "draft",
  "changes_requested",
]);

const WRITER_TARGET_STATUSES = new Set<ArticleStatus>([
  "pitch",
  "draft",
  "in_review",
]);

/**
 * Validates that a post-login redirect target is strictly a relative internal path
 * (blocks protocol-relative //host, /\host, and external URLs).
 */
export function safeRedirectPath(
  raw: string | null | undefined,
  fallback = "/studio"
): string {
  if (typeof raw !== "string") {
    return fallback;
  }
  const trimmed = raw.trim();
  const hasControlCharacter = Array.from(trimmed).some((character) => {
    const code = character.charCodeAt(0);
    return code < 32 || code === 127;
  });
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    hasControlCharacter
  ) {
    return fallback;
  }
  return trimmed;
}

export function canAccessStudio(
  profile: EditorialProfile | null | undefined
): profile is EditorialProfile {
  return Boolean(profile && profile.is_active === true);
}

export function canCreateArticle(
  profile: EditorialProfile | null | undefined
): boolean {
  if (!canAccessStudio(profile)) return false;
  return (
    profile.role === "admin" ||
    profile.role === "editor_in_chief" ||
    profile.role === "editor" ||
    profile.role === "writer"
  );
}

export function canEditArticle(
  profile: EditorialProfile | null | undefined,
  articleCreatedBy: string,
  articleStatus: ArticleStatus,
  isCoAuthor = false
): boolean {
  if (!canAccessStudio(profile)) return false;

  if (profile.role === "admin" || profile.role === "editor_in_chief") {
    return true;
  }

  if (profile.role === "editor") {
    return articleStatus !== "archived";
  }

  if (profile.role === "writer") {
    const isOwner = profile.id === articleCreatedBy || isCoAuthor;
    return isOwner && WRITER_EDITABLE_STATUSES.has(articleStatus);
  }

  return false;
}

export function canTransitionArticle(
  profile: EditorialProfile | null | undefined,
  fromStatus: ArticleStatus,
  toStatus: ArticleStatus,
  isAuthorOrCreator = true
): boolean {
  if (!canAccessStudio(profile)) return false;

  if (
    toStatus === "published" ||
    toStatus === "scheduled" ||
    toStatus === "ready" ||
    toStatus === "changes_requested" ||
    (fromStatus === "scheduled" && toStatus !== "archived")
  ) {
    return canPublishOrSchedule(profile);
  }

  if (profile.role === "admin" || profile.role === "editor_in_chief") {
    return true;
  }

  if (profile.role === "editor") {
    if (fromStatus === "archived" || toStatus === "archived") {
      return false;
    }
    if (fromStatus === "published") {
      return false;
    }
    return true;
  }

  if (profile.role === "writer") {
    return (
      isAuthorOrCreator &&
      WRITER_EDITABLE_STATUSES.has(fromStatus) &&
      WRITER_TARGET_STATUSES.has(toStatus)
    );
  }

  return false;
}

export function canPublishOrSchedule(
  profile: EditorialProfile | null | undefined
): boolean {
  return canAccessStudio(profile) && profile.role === "editor_in_chief";
}

export function canArchiveOrUnpublish(
  profile: EditorialProfile | null | undefined
): boolean {
  if (!canAccessStudio(profile)) return false;
  return profile.role === "admin" || profile.role === "editor_in_chief";
}

export function canDeleteArticle(
  profile: EditorialProfile | null | undefined,
  articleCreatedBy: string,
  articleStatus: ArticleStatus
): boolean {
  if (!canAccessStudio(profile)) return false;
  if (profile.role === "admin" || profile.role === "editor_in_chief") {
    return true;
  }
  if (profile.role === "writer") {
    return (
      profile.id === articleCreatedBy &&
      (articleStatus === "pitch" || articleStatus === "draft")
    );
  }
  return false;
}

export function canAccessArticleTrash(profile: EditorialProfile | null | undefined): boolean {
  return canAccessStudio(profile) &&
    (profile?.role === "admin" || profile?.role === "editor_in_chief" || profile?.role === "writer");
}

export function canManageDemoContent(
  profile: EditorialProfile | null | undefined
): boolean {
  if (!canAccessStudio(profile)) return false;
  return profile.role === "admin" || profile.role === "editor_in_chief";
}

export function canRecordPublicCorrection(
  profile: EditorialProfile | null | undefined
): boolean {
  return canArchiveOrUnpublish(profile);
}

export function canManageFrontpage(
  profile: EditorialProfile | null | undefined
): boolean {
  if (!canAccessStudio(profile)) return false;
  return profile.role === "admin" || profile.role === "editor_in_chief";
}

export function canManageTaxonomyAndCollections(
  profile: EditorialProfile | null | undefined
): boolean {
  if (!canAccessStudio(profile)) return false;
  return profile.role === "admin" || profile.role === "editor_in_chief";
}

export function canUploadMedia(
  profile: EditorialProfile | null | undefined
): boolean {
  if (!canAccessStudio(profile)) return false;
  return (
    profile.role === "admin" ||
    profile.role === "editor_in_chief" ||
    profile.role === "editor" ||
    profile.role === "writer" ||
    profile.role === "media_manager"
  );
}

export function canEditMedia(
  profile: EditorialProfile | null | undefined,
  uploadedBy: string | null | undefined
): boolean {
  if (!canAccessStudio(profile)) return false;
  if (
    profile.role === "admin" ||
    profile.role === "editor_in_chief" ||
    profile.role === "editor" ||
    profile.role === "media_manager"
  ) {
    return true;
  }
  return Boolean(uploadedBy && uploadedBy === profile.id);
}

export function canDeleteMedia(
  profile: EditorialProfile | null | undefined,
  uploadedBy: string | null | undefined
): boolean {
  if (!canAccessStudio(profile)) return false;
  if (
    profile.role === "admin" ||
    profile.role === "editor_in_chief" ||
    profile.role === "media_manager"
  ) {
    return true;
  }
  return Boolean(uploadedBy && uploadedBy === profile.id);
}

export function canManageUsers(
  profile: EditorialProfile | null | undefined
): boolean {
  if (!canAccessStudio(profile)) return false;
  return profile.role === "admin";
}

export function canViewTeam(
  profile: EditorialProfile | null | undefined
): boolean {
  if (!canAccessStudio(profile)) return false;
  return profile.role === "admin" || profile.role === "editor_in_chief";
}

export function canViewAnalytics(
  profile: EditorialProfile | null | undefined
): boolean {
  if (!canAccessStudio(profile)) return false;
  return (
    profile.role === "admin" ||
    profile.role === "editor_in_chief" ||
    profile.role === "editor"
  );
}

export function canReviewFacts(
  profile: EditorialProfile | null | undefined
): boolean {
  if (!canAccessStudio(profile)) return false;
  return (
    profile.role === "admin" ||
    profile.role === "editor_in_chief" ||
    profile.role === "editor" ||
    profile.can_review_facts === true
  );
}
