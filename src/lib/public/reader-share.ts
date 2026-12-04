export function articleShareUrl(origin: string, slug: string): string {
  return new URL(`/articles/${encodeURIComponent(slug)}`, origin).href;
}

export function buildArticleShareLinks(url: string, title: string) {
  const whatsapp = new URL("https://wa.me/");
  whatsapp.searchParams.set("text", `${title}\n${url}`);
  const facebook = new URL("https://www.facebook.com/sharer/sharer.php");
  facebook.searchParams.set("u", url);
  const x = new URL("https://twitter.com/intent/tweet");
  x.searchParams.set("text", title);
  x.searchParams.set("url", url);

  return [
    { label: "واتساب", href: whatsapp.href },
    { label: "فيسبوك", href: facebook.href },
    { label: "إكس", href: x.href },
  ];
}
