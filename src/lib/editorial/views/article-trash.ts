import { createClient } from "@/lib/supabase/server";

const pageSize = 30;

export async function loadArticleTrash(_profile: unknown, params: URLSearchParams) {
  const rawPage = Number(params.get("page") ?? "1");
  const page = Number.isInteger(rawPage) && rawPage > 0 && rawPage <= 100_000 ? rawPage : 1;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_article_trash", { page_offset: (page - 1) * pageSize });
  if (error?.code === "PGRST202") return { rows: [], page: 1, hasNext: false, requiresMigration: true };
  if (error) throw error;

  return { rows: data.slice(0, pageSize), page, hasNext: data.length > pageSize, requiresMigration: false };
}
