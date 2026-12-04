import { NextResponse } from "next/server";
import { z } from "zod";
import { canUploadMedia } from "@/lib/auth/rbac";
import { getCurrentEditorialUser } from "@/lib/auth/session";
import {
  detectImageMimeFromBytes,
  getExtensionForMime,
  MAX_MEDIA_SIZE_BYTES,
  validateMediaUpload,
} from "@/lib/editorial/helpers";
import { getMediaPublicUrl } from "@/lib/editorial/media-url";
import { createClient } from "@/lib/supabase/server";

const dimensionSchema = z.preprocess(
  (val) => {
    if (typeof val === "string" && val.trim() !== "") {
      const n = Number(val);
      return Number.isFinite(n) ? Math.round(n) : null;
    }
    return null;
  },
  z.number().int().positive().max(25000).nullable()
);

const focalCoordSchema = z.preprocess(
  (val) => {
    if (typeof val === "string" && val.trim() !== "") {
      const n = Number(val);
      return Number.isFinite(n) ? n : 0.5;
    }
    return 0.5;
  },
  z.number().min(0).max(1)
);

const textFieldSchema = z
  .unknown()
  .transform((v) => (typeof v === "string" ? v.trim() : ""));

export async function POST(request: Request) {
  const profile = await getCurrentEditorialUser();
  if (!profile) {
    return NextResponse.json(
      { error: "انتهت الجلسة. يرجى تسجيل الدخول مجدداً." },
      { status: 401 }
    );
  }

  if (!canUploadMedia(profile)) {
    return NextResponse.json(
      { error: "لا تملك صلاحية رفع ملفات إلى مكتبة الوسائط." },
      { status: 403 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "تعذّر قراءة بيانات الملف المرفوع." },
      { status: 400 }
    );
  }

  const fileEntry = formData.get("file");
  if (!(fileEntry instanceof File)) {
    return NextResponse.json(
      { error: "يرجى اختيار ملف صورة أولاً." },
      { status: 400 }
    );
  }

  const altText = textFieldSchema.parse(formData.get("altText"));
  const caption = textFieldSchema.parse(formData.get("caption"));
  const credit = textFieldSchema.parse(formData.get("credit"));
  const license = textFieldSchema.parse(formData.get("license"));

  const widthParsed = dimensionSchema.safeParse(formData.get("width"));
  const heightParsed = dimensionSchema.safeParse(formData.get("height"));
  const focalXParsed = focalCoordSchema.safeParse(formData.get("focalX"));
  const focalYParsed = focalCoordSchema.safeParse(formData.get("focalY"));

  const metaCheck = validateMediaUpload({
    mimeType: fileEntry.type,
    sizeBytes: fileEntry.size,
    altText,
    caption,
    credit,
    license,
  });

  if (!metaCheck.valid) {
    return NextResponse.json(
      { error: metaCheck.error, code: metaCheck.code },
      { status: metaCheck.code === "FILE_TOO_LARGE" ? 413 : 400 }
    );
  }

  const arrayBuffer = await fileEntry.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);

  if (bytes.byteLength === 0 || bytes.byteLength > MAX_MEDIA_SIZE_BYTES) {
    return NextResponse.json(
      { error: "حجم الصورة يتجاوز الحد الأقصى المسموح به (5 ميجابايت)." },
      { status: 413 }
    );
  }

  const detectedMime = detectImageMimeFromBytes(bytes);
  if (!detectedMime) {
    return NextResponse.json(
      {
        error:
          "محتوى الملف لا يطابق صيغة صورة صالحة (JPEG أو PNG أو WebP أو AVIF). الفيديوهات تُضاف عبر رابط يوتيوب داخل المحرر لتوفير الاستهلاك.",
      },
      { status: 400 }
    );
  }

  const now = new Date();
  const year = String(now.getUTCFullYear());
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const ext = getExtensionForMime(detectedMime);
  const storagePath = `${year}/${month}/${crypto.randomUUID()}.${ext}`;

  const supabase = await createClient();

  const { error: uploadError } = await supabase.storage
    .from("media")
    .upload(storagePath, bytes, {
      contentType: detectedMime,
      cacheControl: "31536000",
      upsert: false,
    });

  if (uploadError) {
    return NextResponse.json(
      { error: "تعذّر رفع الصورة إلى التخزين. حاول مرة أخرى." },
      { status: 500 }
    );
  }

  const { data: inserted, error: insertError } = await supabase
    .from("media")
    .insert({
      storage_path: storagePath,
      mime_type: detectedMime,
      size_bytes: bytes.byteLength,
      width: widthParsed.success ? widthParsed.data : null,
      height: heightParsed.success ? heightParsed.data : null,
      alt_text: altText,
      caption,
      credit,
      license,
      focal_x: focalXParsed.success ? focalXParsed.data : 0.5,
      focal_y: focalYParsed.success ? focalYParsed.data : 0.5,
      uploaded_by: profile.id,
    })
    .select(
      "id, storage_path, mime_type, size_bytes, width, height, alt_text, caption, credit, license, focal_x, focal_y, uploaded_by, created_at, updated_at"
    )
    .single();

  if (insertError || !inserted) {
    await supabase.storage.from("media").remove([storagePath]);
    return NextResponse.json(
      { error: "تعذّر تسجيل بيانات الصورة في قاعدة البيانات. حاول مرة أخرى." },
      { status: 500 }
    );
  }

  // Record audit trail for studio overview (best-effort)
  await supabase.from("activity_log").insert({
    actor_id: profile.id,
    entity_type: "media",
    entity_id: inserted.id,
    action: "media_uploaded",
    metadata: { mime_type: detectedMime, size_bytes: bytes.byteLength },
  });

  return NextResponse.json(
    {
      asset: inserted,
      publicUrl: getMediaPublicUrl(inserted.storage_path),
    },
    { status: 201 }
  );
}
