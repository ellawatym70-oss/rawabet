import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  canAccessStudio,
  canArchiveOrUnpublish,
  canCreateArticle,
  canDeleteArticle,
  canDeleteMedia,
  canEditArticle,
  canEditMedia,
  canManageDemoContent,
  canManageFrontpage,
  canManageTaxonomyAndCollections,
  canManageUsers,
  canPublishOrSchedule,
  canRecordPublicCorrection,
  canReviewFacts,
  canTransitionArticle,
  canUploadMedia,
  canViewAnalytics,
  canViewTeam,
  safeRedirectPath,
  type EditorialProfile,
} from "./rbac.ts";

function makeProfile(
  overrides: Partial<EditorialProfile> = {}
): EditorialProfile {
  return {
    id: "user-1",
    full_name: "محرر تجريبي",
    slug: "editor-1",
    email: "editor@rawabet.example",
    role: "writer",
    can_review_facts: false,
    bio: "",
    avatar_media_id: null,
    is_active: true,
    ...overrides,
  };
}

describe("RBAC matrix enforcement", () => {
  it("denies studio and all capabilities when profile is null or inactive", () => {
    const inactiveAdmin = makeProfile({
      role: "admin",
      can_review_facts: true,
      is_active: false,
    });

    for (const user of [null, undefined, inactiveAdmin]) {
      assert.equal(canAccessStudio(user), false);
      assert.equal(canCreateArticle(user), false);
      assert.equal(canEditArticle(user, "user-1", "draft"), false);
      assert.equal(canTransitionArticle(user, "draft", "in_review"), false);
      assert.equal(canPublishOrSchedule(user), false);
      assert.equal(canArchiveOrUnpublish(user), false);
      assert.equal(canManageFrontpage(user), false);
      assert.equal(canManageTaxonomyAndCollections(user), false);
      assert.equal(canUploadMedia(user), false);
      assert.equal(canManageUsers(user), false);
      assert.equal(canReviewFacts(user), false);
      assert.equal(canViewTeam(user), false);
      assert.equal(canViewAnalytics(user), false);
      assert.equal(canDeleteArticle(user, "user-1", "draft"), false);
      assert.equal(canManageDemoContent(user), false);
    }
  });

  it("enforces writer boundaries strictly (own editable drafts only, no publish/archive)", () => {
    const writer = makeProfile({ id: "w-1", role: "writer" });

    assert.equal(canAccessStudio(writer), true);
    assert.equal(canCreateArticle(writer), true);
    assert.equal(canUploadMedia(writer), true);
    assert.equal(canPublishOrSchedule(writer), false);
    assert.equal(canArchiveOrUnpublish(writer), false);
    assert.equal(canManageFrontpage(writer), false);
    assert.equal(canManageTaxonomyAndCollections(writer), false);
    assert.equal(canManageUsers(writer), false);
    assert.equal(canReviewFacts(writer), false);

    // Own pitch/draft/changes_requested allowed; other user's draft or in_review/published denied
    assert.equal(canEditArticle(writer, "w-1", "pitch"), true);
    assert.equal(canEditArticle(writer, "w-1", "draft"), true);
    assert.equal(canEditArticle(writer, "w-1", "changes_requested"), true);
    assert.equal(canEditArticle(writer, "w-1", "in_review"), false);
    assert.equal(canEditArticle(writer, "w-1", "published"), false);
    assert.equal(canEditArticle(writer, "w-2", "draft"), false);
    assert.equal(canEditArticle(writer, "w-2", "draft", true), true);

    // Transitions
    assert.equal(canTransitionArticle(writer, "draft", "in_review"), true);
    assert.equal(
      canTransitionArticle(writer, "changes_requested", "in_review"),
      true
    );
    assert.equal(canTransitionArticle(writer, "draft", "ready"), false);
    assert.equal(canTransitionArticle(writer, "draft", "published"), false);
    assert.equal(canTransitionArticle(writer, "in_review", "draft"), false);
    assert.equal(canTransitionArticle(writer, "draft", "in_review", false), false);
  });

  it("supports composable can_review_facts flag without granting publish or admin powers", () => {
    const reviewerWriter = makeProfile({
      id: "w-rev",
      role: "writer",
      can_review_facts: true,
    });

    assert.equal(canReviewFacts(reviewerWriter), true);
    assert.equal(canPublishOrSchedule(reviewerWriter), false);
    assert.equal(canManageUsers(reviewerWriter), false);
    assert.equal(canEditArticle(reviewerWriter, "other-id", "draft"), false);
  });

  it("enforces editor vs editor_in_chief vs admin vs media_manager capabilities", () => {
    const editor = makeProfile({ role: "editor" });
    const chief = makeProfile({ role: "editor_in_chief" });
    const admin = makeProfile({ role: "admin" });
    const media = makeProfile({ role: "media_manager" });

    // media_manager: media upload only, no article/taxonomy/admin actions
    assert.equal(canAccessStudio(media), true);
    assert.equal(canUploadMedia(media), true);
    assert.equal(canCreateArticle(media), false);
    assert.equal(canEditArticle(media, media.id, "draft"), false);
    assert.equal(canTransitionArticle(media, "draft", "in_review"), false);
    assert.equal(canReviewFacts(media), false);

    // Editors can prepare and submit a draft for review.
    assert.equal(canEditArticle(editor, "other", "draft"), true);
    assert.equal(canEditArticle(editor, "other", "archived"), false);
    assert.equal(canTransitionArticle(editor, "draft", "in_review"), true);
    for (const profile of [editor, admin]) {
      assert.equal(canPublishOrSchedule(profile), false);
      assert.equal(canTransitionArticle(profile, "ready", "published"), false);
      assert.equal(canTransitionArticle(profile, "ready", "scheduled"), false);
      assert.equal(canTransitionArticle(profile, "in_review", "changes_requested"), false);
    }
    assert.equal(canPublishOrSchedule(chief), true);
    assert.equal(canTransitionArticle(chief, "ready", "published"), true);
    assert.equal(canTransitionArticle(chief, "ready", "scheduled"), true);
    assert.equal(canTransitionArticle(chief, "in_review", "changes_requested"), true);
    assert.equal(canTransitionArticle(editor, "published", "draft"), false);
    assert.equal(canTransitionArticle(editor, "ready", "archived"), false);
    assert.equal(canArchiveOrUnpublish(editor), false);
    assert.equal(canRecordPublicCorrection(editor), false);
    assert.equal(canRecordPublicCorrection(chief), true);
    assert.equal(canManageFrontpage(editor), false);
    assert.equal(canManageTaxonomyAndCollections(editor), false);
    assert.equal(canViewAnalytics(editor), true);
    assert.equal(canViewTeam(editor), false);
    assert.equal(canManageUsers(editor), false);

    // editor_in_chief: full editorial control, frontpage, taxonomy/collections, team view; CANNOT manage users/settings
    assert.equal(canEditArticle(chief, "other", "archived"), true);
    assert.equal(canTransitionArticle(chief, "published", "draft"), true);
    assert.equal(canTransitionArticle(chief, "published", "archived"), true);
    assert.equal(canArchiveOrUnpublish(chief), true);
    assert.equal(canManageFrontpage(chief), true);
    assert.equal(canManageTaxonomyAndCollections(chief), true);
    assert.equal(canViewTeam(chief), true);
    assert.equal(canManageUsers(chief), false);

    // admin: everything including user management
    assert.equal(canManageUsers(admin), true);
    assert.equal(canManageFrontpage(admin), true);
    assert.equal(canArchiveOrUnpublish(admin), true);

    // media edit/delete boundaries
    const writer = makeProfile({ id: "writer-1", role: "writer" });
    assert.equal(canEditMedia(writer, "writer-1"), true);
    assert.equal(canEditMedia(writer, "other-id"), false);
    assert.equal(canDeleteMedia(writer, "writer-1"), true);
    assert.equal(canDeleteMedia(writer, "other-id"), false);
    assert.equal(canEditMedia(editor, "other-id"), true);
    assert.equal(canDeleteMedia(editor, "other-id"), false);
    assert.equal(canDeleteMedia(media, "other-id"), true);
    assert.equal(canDeleteMedia(chief, "other-id"), true);

    // article delete boundaries matching 0009 RLS
    assert.equal(canDeleteArticle(admin, "writer-1", "published"), true);
    assert.equal(canDeleteArticle(chief, "writer-1", "archived"), true);
    assert.equal(canDeleteArticle(editor, "editor-1", "draft"), false);
    assert.equal(canDeleteArticle(media, "media-1", "draft"), false);
    assert.equal(canDeleteArticle(writer, "writer-1", "pitch"), true);
    assert.equal(canDeleteArticle(writer, "writer-1", "draft"), true);
    assert.equal(canDeleteArticle(writer, "writer-1", "in_review"), false);
    assert.equal(canDeleteArticle(writer, "writer-1", "changes_requested"), false);
    assert.equal(canDeleteArticle(writer, "writer-1", "published"), false);
    assert.equal(canDeleteArticle(writer, "other-writer", "draft"), false);

    // demo manager RBAC
    assert.equal(canManageDemoContent(admin), true);
    assert.equal(canManageDemoContent(chief), true);
    assert.equal(canManageDemoContent(editor), false);
    assert.equal(canManageDemoContent(writer), false);
    assert.equal(canManageDemoContent(media), false);
  });

  it("validates safe relative redirect paths to block open redirects", () => {
    assert.equal(safeRedirectPath("/studio"), "/studio");
    assert.equal(safeRedirectPath("/studio/articles?status=draft"), "/studio/articles?status=draft");
    assert.equal(safeRedirectPath("/studio/articles?q=%D8%B9%D8%B1%D8%A8%D9%8A"), "/studio/articles?q=%D8%B9%D8%B1%D8%A8%D9%8A");
    assert.equal(safeRedirectPath("/studio\n/articles"), "/studio");
    assert.equal(safeRedirectPath("/studio\t/articles"), "/studio");
    assert.equal(safeRedirectPath("//evil.example/phish"), "/studio");
    assert.equal(safeRedirectPath("/\\evil.example"), "/studio");
    assert.equal(safeRedirectPath("https://evil.example"), "/studio");
    assert.equal(safeRedirectPath("javascript:alert(1)"), "/studio");
    assert.equal(safeRedirectPath(undefined), "/studio");
  });
});
