#!/usr/bin/env node
// Build-time data pass. The registries are the source of truth; this script
// projects them into what the decision pages actually need and nothing else.
//
// Why a projection and not the raw file: data/plugins.json is 3.2 MB, most of
// which is fields no reader of a decision page ever sees. The Worker bundle has
// a hard size limit, and shipping a megabyte of unread JSON to the edge to
// render one page is the kind of waste that turns into a rewrite later.
//
// Everything here is derived from data that already exists. No field is
// invented, estimated, or scored — if we cannot point at where a number came
// from, it does not go in the file.
//
// Env: DATA_SOURCE=local reads the sibling checkouts instead of the network.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const TODAY = new Date().toISOString().slice(0, 10);
const LOCAL = process.env.DATA_SOURCE === "local";

const REMOTE = {
  plugins: "https://raw.githubusercontent.com/dshworks/awesome-dsh-plugins/main/data/plugins.json",
  themes: "https://raw.githubusercontent.com/dshworks/awesome-dsh-themes/main/data/themes.json",
  coverage: "https://raw.githubusercontent.com/dshworks/awesome-dsh-plugins/main/data/coverage.json",
};
const LOCAL_PATHS = {
  plugins: join(ROOT, "../awesome-dsh-plugins/data/plugins.json"),
  themes: join(ROOT, "../awesome-dsh-themes/data/themes.json"),
  coverage: join(ROOT, "../awesome-dsh-plugins/data/coverage.json"),
};

async function load(which) {
  if (LOCAL) return JSON.parse(readFileSync(LOCAL_PATHS[which], "utf8"));
  const res = await fetch(REMOTE[which], { signal: AbortSignal.timeout(60000) });
  if (!res.ok) throw new Error(`${which}: HTTP ${res.status}`);
  return res.json();
}

// --- derivations ------------------------------------------------------------

const days = (iso) => (iso ? Math.round((Date.parse(TODAY) - Date.parse(iso)) / 86400000) : null);

// dsh is a developer preview that has already removed one manifest format with
// no migration. "Last pushed" is the only maintenance signal in the data, and
// it is a fact, not a score — so the buckets are named after what was observed,
// never after a judgment ("healthy", "quality", "grade A").
function pulse(pushedAt) {
  const d = days(pushedAt);
  if (d === null) return { band: "unknown", days: null };
  if (d <= 14) return { band: "this-fortnight", days: d };
  if (d <= 60) return { band: "this-quarter", days: d };
  if (d <= 180) return { band: "this-half", days: d };
  return { band: "cold", days: d };
}

// `evidence` is `path#key`. The link has to land on the file, and the key has
// to stay visible as a label, or the reader does not know what to look for.
function proof(entry) {
  if (!entry.evidence) return null;
  // A patch layer is its own proof, so its evidence is a bare path with no key.
  // Until 2026-12-28 those rows came out as "no receipt", a thousand of them.
  const hash = entry.evidence.indexOf("#");
  const path = hash < 0 ? entry.evidence : entry.evidence.slice(0, hash);
  const key = hash < 0 ? null : entry.evidence.slice(hash + 1);
  if (!path) return null;
  return { path, key, url: `https://github.com/${entry.repo}/blob/HEAD/${path}` };
}

// --- run --------------------------------------------------------------------

const [pluginsFile, themesFile] = await Promise.all([load("plugins"), load("themes")]);
// The registry's own coverage figure: how much of the dsh discovery topics has
// been opened and decided. The front page quoted "98.8% of the dsh-plugin
// topic decided" as typed text from 2026-08-19 onward; the registry widened
// its denominator to eleven topics the next day and published 86% on
// 2026-09-17 while this page still said 98.8. Read, never typed. Optional: a
// missing file drops the clause, it does not fail a deploy.
const coverage = await load("coverage").catch((err) => {
  console.log(`data: no registry coverage (${err.message}); the registries paragraph will omit it`);
  return null;
});
const raw = pluginsFile.plugins ?? [];
const themes = themesFile.themes ?? [];

const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const takenSlugs = new Set();
const entries = raw.map((p) => {
  // A repo can be named "-", and an empty slug has no page: /p/ redirects.
  let s = slug(p.name) || slug(p.repo.split("/")[0]);
  while (takenSlugs.has(s)) s = `${s}-${slug(p.repo.split("/")[0])}`;
  takenSlugs.add(s);
  return {
    slug: s,
    name: p.name,
    repo: p.repo,
    path: p.path,
    npm: p.npm,
    install: p.install,
    description: p.description,
    category: p.category,
    tags: p.tags ?? [],
    stars: p.stars ?? 0,
    pushedAt: p.pushedAt,
    official: p.official === true,
    status: p.status,
    verifiedAgainst: p.verifiedAgainst,
    lastVerified: p.lastVerified,
    proof: proof(p),
    pulse: pulse(p.pushedAt),
  };
});

// The primary tag, for the "what else carries this" panel. A plugin usually
// carries several; the rarest one is the most specific thing it claims to be,
// which beats the first tag in the array (that is just alphabetical).
//
// This is a TAG, not a job, and the site says so. 451 entries carry `memory`
// and they do not all do the same thing — a context-insight panel, a shell
// bridge and a session-deleter all land there. Calling that "451 plugins that
// do this job" would be the same unfalsifiable overclaim this registry exists
// to avoid. Tighter grouping is real work; misnaming the loose one is a lie.
const tagCount = new Map();
for (const e of entries) for (const t of e.tags) tagCount.set(t, (tagCount.get(t) ?? 0) + 1);
for (const e of entries) {
  e.tag = e.tags.length
    ? e.tags.slice().sort((a, b) => (tagCount.get(a) ?? 0) - (tagCount.get(b) ?? 0))[0]
    : null;
}

// Grouped by primary tag, ordered by what a reader actually wants to know
// first: is anyone still working on it. Stars break ties; stars alone would
// just reproduce the popularity ranking every other directory already prints.
const byTag = new Map();
for (const e of entries) {
  if (!e.tag) continue;
  if (!byTag.has(e.tag)) byTag.set(e.tag, []);
  byTag.get(e.tag).push(e);
}
for (const [, list] of byTag) {
  list.sort((a, b) => (a.pulse.days ?? 1e9) - (b.pulse.days ?? 1e9) || b.stars - a.stars);
}

// The tag lists are an index, not a copy. Embedding five sibling records on
// every entry took the output from 1.5 MB to 10.8 MB — measured, which is why
// it is not the design.
const bySlug = new Map(entries.map((e) => [e.slug, e]));
const tags = [...byTag.entries()]
  .map(([tag, list]) => ({ tag, count: list.length, order: list.map((e) => e.slug) }))
  .sort((a, b) => b.count - a.count);

// --- emit -------------------------------------------------------------------
//
// Three shapes, because they have three different readers:
//
//   index.json        the browser, for search. Every entry, smallest useful form.
//   p/<slug>.json     the Worker, for one decision page. Fetched per request
//                     through the ASSETS binding, so it never enters the bundle.
//   tags/<tag>.json   the Worker, for "what else carries this tag".
//
// The whole set is ~4 MB. Bundling it into the Worker would blow the 3 MB
// script limit; putting it in KV would add a service to keep in sync with git
// for data that is already static. Static assets are the honest fit: same
// deploy, same version, no second source of truth.

const OUT = join(ROOT, "public/_data");
mkdirSync(join(OUT, "p"), { recursive: true });
mkdirSync(join(OUT, "tags"), { recursive: true });

const write = (rel, value) => {
  const json = JSON.stringify(value);
  writeFileSync(join(OUT, rel), json);
  return json.length;
};

// Every dsh release the registry has rows under, biggest share first. Ties
// break toward the newer release so a 50/50 split does not read as older than
// it is.
const verifiedSpread = (() => {
  const byVersion = new Map();
  for (const e of entries) {
    if (!e.verifiedAgainst) continue;
    byVersion.set(e.verifiedAgainst, (byVersion.get(e.verifiedAgainst) ?? 0) + 1);
  }
  return [...byVersion]
    .map(([version, count]) => ({ version, count }))
    .sort((a, b) => b.count - a.count || b.version.localeCompare(a.version));
})();

const meta = {
  built: TODAY,
  source: LOCAL ? "local checkout" : "dshworks registries",
  // The release MOST rows were checked under, not the newest one any row
  // carries. Those are the same number only while the registry re-verifies in
  // one pass, and it does not: triage stamps the release it ran under, so the
  // day a few hundred new entries land under rc.8 the newest-wins rule would
  // headline "checked against rc.8" over six thousand rows that say rc.6.
  // A one-line summary that flatters the tail is the exact move this site
  // exists to argue against, so the summary follows the mass and the spread
  // is published beside it.
  verifiedAgainst: verifiedSpread[0]?.version ?? null,
  verifiedSpread,
  counts: {
    plugins: entries.length,
    withProof: entries.filter((e) => e.proof).length,
    npm: entries.filter((e) => e.npm).length,
    themes: themes.length,
    tags: tags.length,
    // Entries whose repository stopped resolving. Counted and published rather
    // than quietly dropped: "6,290 plugins" with 59 dead ones inside it is a
    // number doing exactly what this site accuses other directories of.
    gone: entries.filter((e) => e.status === "broken").length,
  },
  tags: tags.map(({ tag, count }) => ({ tag, count })),
};

// Search index rows are tuples, not objects: 6,290 objects with eight named
// keys each is ~400 KB of repeated key names on the wire for no reader.
// Descriptions are cut to one line's worth for the same reason — on a word
// boundary, because "Default whale, four skins, four silent states. Not a"
// reads as a bug, and a list of them reads as a broken site.
const oneLine = (text) => {
  const s = (text ?? "").trim();
  if (s.length <= 96) return s;
  const cut = s.slice(0, 96);
  const at = Math.max(cut.lastIndexOf(" "), cut.lastIndexOf("，"), cut.lastIndexOf("。"), cut.lastIndexOf("、"));
  return `${(at > 60 ? cut.slice(0, at) : cut).replace(/[\s,;:·、，。—-]+$/, "")}…`;
};
const indexBytes = write("index.json", {
  built: meta.built,
  counts: meta.counts,
  tags: meta.tags,
  plugins: entries.map((e) => [
    e.slug, e.name, oneLine(e.description), e.tag ?? "",
    e.stars, e.pulse.days ?? -1, e.npm ? 1 : 0, e.proof ? 1 : 0,
    // 9th field: the repository stopped resolving. Carried in the index rather
    // than looked up per row, so a search result can say so before the reader
    // clicks through and copies a command that cannot work.
    e.status === "broken" ? 1 : 0,
  ]),
});

const metaBytes = write("meta.json", meta);

// The sitemap needs 6,290 slugs and nothing else. Reading them out of the
// 1 MB search index means parsing a megabyte of names, descriptions and star
// counts inside the Worker to throw all but one field away — and at the apex
// that read came back empty, which is exactly the kind of failure that ships
// looking like it worked (a valid sitemap, 18 URLs, no error anywhere).
const slugBytes = write("slugs.json", { built: TODAY, slugs: entries.map((e) => e.slug) });

// The front page's charts. Split out because only one page reads it and the
// decision pages should not pay for it.
//
// Two of these three series are measured elsewhere and committed — the topic's
// age curve by scripts/measure-ecosystem.mjs, the directory claims by hand off
// the sites themselves — so each carries the date it was taken. The rest is
// counted here from the registry, which means the numbers on the chart and the
// numbers in the prose cannot drift apart.
const readLocal = (name, fallback) => {
  try {
    return JSON.parse(readFileSync(join(ROOT, "data", name), "utf8"));
  } catch {
    console.log(`data: no data/${name}; the front page will omit that chart`);
    return fallback;
  }
};
const ecosystem = readLocal("ecosystem.json", null);
const directories = readLocal("directories.json", null);
// Measured by scripts/measure-seams.mjs against a named harness release, and
// committed, so the map of what is unbuilt carries the version it was true for.
const seams = readLocal("seams.json", null);
// Measured by scripts/measure-installability.mjs off registry.npmjs.org: which
// published plugins dsh's own compatibility gate refuses, on the dsh `latest`
// and `next` tags. The one question this site exists to answer, asked of the
// shelf rather than of one plugin, under the rule dsh actually applies.
const installability = readLocal("installability.json", null);

// Stars are a dated popularity snapshot, not a quality signal, and the whole
// point of showing the distribution is that it is a power law: the median
// plugin has one star, so ranking six thousand of them by stars is ranking
// noise. Thresholds, not buckets — "how many clear this bar" is the question.
const starLadder = [0, 1, 2, 5, 10, 50, 100, 1000].map((min) => ({
  min,
  count: entries.filter((e) => e.stars >= min).length,
}));

// The seam map is its own file for the same reason the survey is: only the
// front page draws it, and a decision page should not fetch a map it never
// shows. Passed through rather than recomputed -- the measuring script owns
// the regexes and the harness source paths, and this pass must not quietly
// disagree with the file a reader can re-derive.
const seamBytes = seams ? write("seams.json", seams) : 0;

// The editor's pick is a hand-written slug in src/lib/pick.ts, and the front
// page links it as /p/<slug>. If that entry ever leaves the registry — renamed,
// rejected on a re-prove, repo deleted — the link becomes a 404 in the one
// block on the site that is a personal recommendation. Fail the build instead
// of shipping a dead endorsement.
try {
  const pickSrc = readFileSync(join(ROOT, "src/lib/pick.ts"), "utf8");
  const slug = pickSrc.match(/slug:\s*"([^"]+)"/)?.[1];
  if (!slug) throw new Error("no slug found in src/lib/pick.ts");
  if (!entries.some((e) => e.slug === slug)) {
    console.error(`data: the editor's pick "${slug}" is no longer in the registry — /p/${slug} would 404.`);
    console.error(`data: pick another in src/lib/pick.ts, or say why this one left.`);
    process.exit(1);
  }
  console.log(`data: editor's pick ${slug} is listed`);
} catch (err) {
  console.error(`data: could not verify the editor's pick (${err.message})`);
  process.exit(1);
}

// How the plugin count is spread across the accounts that produced it.
//
// "11,690 plugins" reads as eleven thousand decisions by eleven thousand
// people, and it is not: the top account holds one entry in eight. Those
// entries are real -- each was proven, each installs, none of it is spam --
// but a catalogue and a community are different things, and only one of them
// is what a count implies. This is the same argument as the star ladder, on
// the axis nobody publishes.
//
// Thresholds again rather than a top-N list. The question is "how much of the
// shelf comes from how few accounts", and naming the accounts would turn a
// fact about the denominator into a fact about a person.
const byOwner = new Map();
for (const e of entries) {
  const owner = e.repo.split("/")[0].toLowerCase();
  byOwner.set(owner, (byOwner.get(owner) ?? 0) + 1);
}
const ownerCounts = [...byOwner.values()].sort((a, b) => b - a);
const shareOfTop = (k) =>
  entries.length ? ownerCounts.slice(0, k).reduce((n, v) => n + v, 0) / entries.length : 0;
const concentration = {
  owners: byOwner.size,
  /** Accounts that published exactly one plugin, and their share of the shelf. */
  singletons: ownerCounts.filter((v) => v === 1).length,
  singletonShare: entries.length ? ownerCounts.filter((v) => v === 1).length / entries.length : 0,
  largest: ownerCounts[0] ?? 0,
  ladder: [1, 5, 10, 50, 100].map((k) => ({ k, share: shareOfTop(k) })),
};

const ecosystemBytes = write("ecosystem.json", {
  built: TODAY,
  counts: meta.counts,
  authors: new Set(entries.map((e) => e.repo.split("/")[0].toLowerCase())).size,
  concentration,
  stars: {
    ladder: starLadder,
    median: entries.length
      ? entries
          .map((e) => e.stars)
          .sort((a, b) => a - b)[Math.floor(entries.length / 2)]
      : 0,
  },
  tags: tags.map(({ tag, count }) => ({ tag, count })),
  // Not a fact about our registry: a fact about the packages it points at.
  installability: installability?.hosts && {
    measured: installability.measured,
    sources: installability.sources,
    gateSince: installability.gateSince,
    enginesSince: installability.enginesSince ?? null,
    versions: installability.dshVersions.length,
    ungatedVersions: installability.ungatedVersions,
    packages: installability.packages,
    declaring: installability.declaring,
    noRange: installability.noRange,
    engines: installability.engines ?? 0,
    hosts: installability.hosts.map(({ tag, version, rule, admitted, refused, pinned }) => ({ tag, version, rule: rule ?? null, admitted, refused, pinned })),
    cliff: installability.cliff,
    cliffCause: installability.cliffCause ?? null,
    shadow: installability.shadow,
    ours: installability.ours ?? [],
  },
  coverage: coverage && {
    measured: coverage.measured,
    topics: Object.keys(coverage.topics ?? {}).length,
    unique: coverage.unique,
    decided: coverage.decided,
  },
  age: ecosystem && {
    measured: ecosystem.measured,
    topic: ecosystem.topic,
    launch: ecosystem.launch,
    query: ecosystem.query,
    total: ecosystem.total,
    release: ecosystem.release ?? null,
    beforeFirstDay: ecosystem.beforeFirstDay,
    sinceLaunch: ecosystem.sinceLaunch,
    series: ecosystem.series,
  },
  // `directories` (the 22-site survey) is deliberately no longer projected.
  // The front page used to rank every competing directory by its own claimed
  // count, on our own front door, with the largest of them printed above us.
  // The argument was true and the section was an advertisement for twenty-one
  // other sites in the space that should answer "should you install it". The
  // survey stays in data/directories.json as research; nothing renders it.
  // The front page's rail: what was pushed most recently across the whole
  // registry, stars breaking ties. Same order every shelf uses, so the rail is
  // the top of the pile and not a second ranking. Description is cut on a word
  // like the search index; a card is narrower than a page.
  fresh: entries
    .slice()
    .sort((a, b) => (a.pulse.days ?? 1e9) - (b.pulse.days ?? 1e9) || b.stars - a.stars)
    .slice(0, 24)
    .map((e) => ({
      slug: e.slug, name: e.name, repo: e.repo, description: oneLine(e.description),
      tag: e.tag, stars: e.stars, days: e.pulse.days, npm: !!e.npm, proof: !!e.proof,
    })),
  pushedToday: entries.filter((e) => e.pulse.days === 0).length,
});

// The specimen: the one plugin the front page has already decided about
// before the visitor types anything. It is not a recommendation and not a
// paid slot — it is whichever entry currently carries the most complete
// receipt, picked by a rule printed under it so nobody has to wonder how a
// plugin gets there. Freshest first among entries that have every field a
// decision needs (proof, an npm install path, and at least one star), which
// means it rotates on its own as the registry moves.
//
// The proof has to be from the dsh a visitor installs. On 2026-12-22 the slot
// held an entry pushed that day and last checked under 0.1.0-rc.8, four months
// earlier: the freshest push on the page over the stalest verdict. While no
// entry has been checked under a new `latest` yet, the older rule stands in,
// and the printed rule is always the one that was applied.
//
// The rule is here rather than in the page so the page cannot quietly change
// it. If this slot ever becomes purchasable it stops being a specimen, and
// the four seats exist precisely so it never has to.
const shipping = ecosystem?.release?.version ?? null;
const complete = entries
  // `status !== broken` is not a quality filter — it is the one case where
  // showing the entry would hand the visitor an install command for a
  // repository that no longer exists, on the surface whose entire promise is
  // that its commands are real.
  .filter((e) => e.proof && e.npm && e.stars >= 1 && e.status !== "broken")
  .sort((a, b) => (a.pulse.days ?? 1e9) - (b.pulse.days ?? 1e9) || b.stars - a.stars);
const current = complete.find((e) => shipping && e.verifiedAgainst === shipping);

const specimen = current ?? complete[0] ?? null;
const specimenBytes = write("specimen.json", {
  built: TODAY,
  rule: "freshest entry carrying a proof file, an npm install path, and at least one star"
    + (current ? `, among those checked under dsh ${shipping}` : ""),
  plugin: specimen && {
    slug: specimen.slug, name: specimen.name, repo: specimen.repo, npm: specimen.npm,
    description: specimen.description, tag: specimen.tag, tags: specimen.tags,
    stars: specimen.stars, pulse: specimen.pulse, proof: specimen.proof,
    verifiedAgainst: specimen.verifiedAgainst, lastVerified: specimen.lastVerified,
    // Where it sits on its own shelf, so the card can say "41st of 451 by last
    // push" without the page loading the whole tag file to count.
    shelf: specimen.tag
      ? { tag: specimen.tag, size: byTag.get(specimen.tag).length, rank: byTag.get(specimen.tag).indexOf(specimen) + 1 }
      : null,
  },
});

// The seat inventory, copied through untouched. It is hand-edited in
// data/sponsors.json and read by the page exactly as written — no derivation,
// no join against the registry, deliberately. The moment sponsorship data can
// reach a plugin record, the registry stops being worth reading.
const sponsorsBytes = write("sponsors.json", JSON.parse(readFileSync(join(ROOT, "data/sponsors.json"), "utf8")));

let detailBytes = 0;
for (const e of entries) detailBytes += write(`p/${e.slug}.json`, e);

let tagBytes = 0;
for (const t of tags) {
  const list = t.order.map((slug) => {
    const o = bySlug.get(slug);
    return { slug: o.slug, name: o.name, repo: o.repo, stars: o.stars, days: o.pulse.days, npm: !!o.npm, proof: !!o.proof, gone: o.status === "broken", description: o.description };
  });
  tagBytes += write(`tags/${t.tag}.json`, { tag: t.tag, count: t.count, plugins: list });
}

const kb = (n) => `${(n / 1024).toFixed(0)} KB`;
console.log(`data: ${entries.length} plugins, ${tags.length} tags, ${themes.length} themes`);
console.log(`data: index ${kb(indexBytes)}, meta ${kb(metaBytes)}, slugs ${kb(slugBytes)}, ecosystem ${kb(ecosystemBytes)}, seams ${kb(seamBytes)}, ${entries.length} detail ${kb(detailBytes)}, ${tags.length} tag ${kb(tagBytes)}, specimen ${kb(specimenBytes)}, sponsors ${kb(sponsorsBytes)}`);
console.log(`data: specimen is ${specimen ? `${specimen.name} (${specimen.pulse.days}d, ${specimen.stars}★)` : "none — no entry carries a full receipt"}`);
const noProof = entries.filter((e) => !e.proof).length;
if (noProof) console.log(`data: ${noProof} entries carry no proof and will say so on their page`);
