import { getMeta, getSlugs } from "@/lib/data";
import { getNotes } from "@/lib/notes";

// A crawlable URL per plugin is the thing this site has and the single-page
// galleries do not. The sitemap is how a crawler learns those URLs exist
// without walking that many links off the home page.
//
// Written as a route handler rather than Next's `sitemap.ts` convention: that
// convention is not wired in vinext yet, and a sitemap that silently does not
// deploy is worse than none.
//
// /sitemap.xml is an index, and the URLs live in parts behind it: the protocol
// allows 50,000 URLs in one file, a crawler may drop a bigger one whole, and
// the single file held 48,814 on 2026-12-22. A part is `?part=N` because the
// Worker owns `/sitemap.xml*` and no other sitemap path (wrangler.jsonc), and
// because a sitemap may only list URLs under its own directory, here the root.
const PER_PART = 40_000;

const HEADERS = {
  "content-type": "application/xml; charset=utf-8",
  "cache-control": "public, max-age=3600, s-maxage=86400",
};

export async function GET(req: Request) {
  const { origin: base, searchParams } = new URL(req.url);
  const meta = await getMeta();
  if (!meta) return new Response("data not built", { status: 503 });

  // Read through the binding, not by fetching our own origin. /_data/* is a
  // Worker route at the apex, so the origin fetch resolved to this same Worker
  // and quietly returned nothing — the sitemap shipped 18 URLs instead of
  // 6,308 and looked like it had worked.
  const index = await getSlugs();
  const slugs = index?.slugs ?? [];

  const urls = [
    { loc: base, priority: "1.0" },
    { loc: `${base}/notes`, priority: "0.8" },
    ...getNotes().map((n) => ({ loc: `${base}/notes/${n.slug}`, priority: "0.7" })),
    ...meta.tags.map((t) => ({ loc: `${base}/tag/${t.tag}`, priority: "0.8" })),
    ...slugs.map((slug) => ({ loc: `${base}/p/${encodeURIComponent(slug)}`, priority: "0.5" })),
  ];
  const parts = Math.ceil(urls.length / PER_PART);

  const asked = searchParams.get("part");
  if (asked === null) {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${Array.from({ length: parts }, (_, i) => `  <sitemap><loc>${base}/sitemap.xml?part=${i + 1}</loc><lastmod>${meta.built}</lastmod></sitemap>`).join("\n")}
</sitemapindex>
`;
    return new Response(xml, { headers: HEADERS });
  }

  const part = Number(asked);
  if (!Number.isInteger(part) || part < 1 || part > parts) {
    return new Response(`no part ${asked}; there are ${parts}\n`, { status: 404 });
  }
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .slice((part - 1) * PER_PART, part * PER_PART)
  .map((u) => `  <url><loc>${u.loc}</loc><lastmod>${meta.built}</lastmod><priority>${u.priority}</priority></url>`)
  .join("\n")}
</urlset>
`;
  return new Response(xml, { headers: HEADERS });
}
