import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

const route = new URL("../../src/app/api/studio/media/upload/route.ts", import.meta.url);
const sourceRoot = new URL("../../src/", import.meta.url);
const replacements = new Set([
  "@/lib/auth/session", "@/lib/editorial/media-url", "@/lib/supabase/server",
]);
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (context.parentURL === route.href) {
      if (replacements.has(specifier)) return nextResolve(import.meta.url, context);
      if (specifier === "next/server") return nextResolve("next/server.js", context);
      if (specifier.startsWith("@/")) {
        return nextResolve(new URL(specifier.slice(2) + ".ts", sourceRoot).href, context);
      }
    }
    return nextResolve(specifier, context);
  },
});

let profile;
let calls;
let failingStage;

export async function getCurrentEditorialUser() {
  return profile;
}

export function getMediaPublicUrl(path) {
  return "/fixture-media/" + path;
}

export async function createClient() {
  calls.push({ stage: "create" });
  return {
    storage: {
      from(bucket) {
        assert.equal(bucket, "media");
        return {
          async upload(path, bytes, options) {
            calls.push({ stage: "upload", path, bytes, options });
            return { error: failingStage === "upload" ? new Error("fixture") : null };
          },
          async remove(paths) {
            calls.push({ stage: "remove", paths });
            return { error: null };
          },
        };
      },
    },
    from(table) {
      assert.ok(["media", "activity_log"].includes(table), table);
      return {
        insert(values) {
          calls.push({ stage: table, values });
          return {
            select() {
              return {
                async single() {
                  return failingStage === "media"
                    ? { data: null, error: new Error("fixture") }
                    : { data: { id: "fixture-image", ...values }, error: null };
                },
              };
            },
          };
        },
      };
    },
  };
}

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a/xQAAAAASUVORK5CYII=",
  "base64",
);
const metadata = {
  altText: " وصف بديل للصورة ",
  caption: " تعليق الصورة ",
  credit: " مصدر الصورة ",
  license: " ترخيص الصورة ",
};

function request({ file = new File([png], "fixture.png", { type: "image/png" }), fields = {} } = {}) {
  const body = new FormData();
  body.set("file", file);
  for (const [key, value] of Object.entries({ ...metadata, ...fields })) body.set(key, value);
  return new Request("https://example.test/api/studio/media/upload", { method: "POST", body });
}

test("Studio media upload validates and persists images through the server entry point", async (t) => {
  let POST;
  try {
    ({ POST } = await import(route.href));
  } finally {
    hooks.deregister();
  }

  const active = { id: "fixture-editor", role: "media_manager", is_active: true };
  t.beforeEach(() => {
    profile = active;
    calls = [];
    failingStage = undefined;
  });

  await t.test("an anonymous or disabled account cannot reach storage", async () => {
    profile = null;
    assert.equal((await POST(request())).status, 401);
    profile = { ...active, is_active: false };
    assert.equal((await POST(request())).status, 403);
    assert.deepEqual(calls, []);
  });

  await t.test("requires each editorial field before storing the image", async () => {
    const required = {
      altText: "MISSING_ALT_TEXT",
      caption: "MISSING_CAPTION",
      credit: "MISSING_CREDIT",
      license: "MISSING_LICENSE",
    };
    for (const [field, code] of Object.entries(required)) {
      const response = await POST(request({ fields: { [field]: " " } }));
      assert.equal(response.status, 400, field);
      assert.equal((await response.json()).code, code);
    }
    assert.deepEqual(calls, []);
  });

  await t.test("rejects video and files that are not images before storing them", async () => {
    const nonImage = "ملف غير صالح كصورة";
    for (const [mimeType, code] of [["video/mp4", "VIDEO_NOT_ALLOWED"], ["image/png", undefined]]) {
      const response = await POST(request({ file: new File([nonImage], "fixture.png", { type: mimeType }) }));
      assert.equal(response.status, 400);
      const body = await response.json();
      assert.equal(body.code, code);
      assert.ok(body.error);
    }
    assert.deepEqual(calls, []);
  });

  await t.test("stores a valid image and returns its metadata and focal point", async () => {
    const response = await POST(request({ fields: { focalX: "0.2", focalY: "0.8" } }));
    assert.equal(response.status, 201);
    assert.deepEqual(calls.map(({ stage }) => stage), ["create", "upload", "media", "activity_log"]);
    const [, { path, bytes, options }, { values }, { values: audit }] = calls;
    assert.match(path, /\.png$/);
    assert.deepEqual(bytes, new Uint8Array(png));
    assert.deepEqual(options, { contentType: "image/png", cacheControl: "31536000", upsert: false });
    assert.deepEqual(values, {
      storage_path: path, mime_type: "image/png", size_bytes: png.length,
      width: null, height: null, alt_text: metadata.altText.trim(), caption: metadata.caption.trim(),
      credit: metadata.credit.trim(), license: metadata.license.trim(),
      focal_x: 0.2, focal_y: 0.8, uploaded_by: active.id,
    });
    assert.equal(audit.action, "media_uploaded");
    assert.equal(audit.entity_id, "fixture-image");
    assert.deepEqual(await response.json(), {
      asset: { id: "fixture-image", ...values },
      publicUrl: getMediaPublicUrl(path),
    });
  });

  await t.test("does not register an image if storage fails and cleans up if registration fails", async () => {
    failingStage = "upload";
    assert.equal((await POST(request())).status, 500);
    assert.deepEqual(calls.map(({ stage }) => stage), ["create", "upload"]);

    calls = [];
    failingStage = "media";
    assert.equal((await POST(request())).status, 500);
    assert.deepEqual(calls.map(({ stage }) => stage), ["create", "upload", "media", "remove"]);
    assert.deepEqual(calls.at(-1).paths, [calls[1].path]);
  });
});
