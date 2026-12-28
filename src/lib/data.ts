// Data access. Everything the pages read is a static asset deployed alongside
// the Worker, fetched through the ASSETS binding — an internal lookup, not a
// network call, so a decision page costs one subrequest and no egress.
//
// The alternative was bundling the registry into the Worker. It is 3.8 MB;
// the script limit is 3 MB. Measured before designing, not after deploying.

import { env } from "cloudflare:workers";

export type Proof = { path: string; key: string | null; url: string };
export type Pulse = { band: "this-fortnight" | "this-quarter" | "this-half" | "cold" | "unknown"; days: number | null };

export type Plugin = {
  slug: string;
  name: string;
  repo: string;
  path?: string;
  npm?: string;
  // Hand-set in the registry when the generated line does not work (a git
  // install of uncommitted build output): the author's steps, shown instead.
  install?: string;
  description?: string;
  category?: string;
  tags: string[];
  stars: number;
  pushedAt?: string;
  official: boolean;
  status?: string;
  verifiedAgainst?: string;
  lastVerified?: string;
  proof: Proof | null;
  pulse: Pulse;
  tag: string | null;
};

export type TagFile = {
  tag: string;
  count: number;
  plugins: { slug: string; name: string; stars: number; days: number | null; npm: boolean; proof?: boolean; gone?: boolean; description?: string }[];
};

export type Meta = {
  built: string;
  source: string;
  /** The release most rows were checked under — the mass, not the newest tail. */
  verifiedAgainst: string | null;
  /** Every release the registry has rows under, biggest share first. */
  verifiedSpread?: { version: string; count: number }[];
  counts: { plugins: number; withProof: number; npm: number; themes: number; tags: number; gone?: number };
  tags: { tag: string; count: number }[];
};

// The binding, not a network call. `env.ASSETS.fetch` is an internal lookup
// into the deployed asset set, so a decision page costs no egress and cannot
// read a version of the data other than the one shipped with this code.
//
// Under `vinext dev` (plain Node) there is no binding; vite.config.ts aliases
// `cloudflare:workers` to a stub whose `env` is empty, and the fallback below
// reads the same files off the dev server's public/ directory.
async function asset<T>(path: string): Promise<T | null> {
  const rel = `/_data/${path}`;
  try {
    const res = env.ASSETS
      ? await env.ASSETS.fetch(`https://assets.local${rel}`)
      : await fetch(`${process.env.DEV_ASSET_ORIGIN ?? "http://127.0.0.1:5173"}${rel}`);
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

// The front page's charts. Its own file because only one page reads it, and a
// decision page should not fetch a survey it never draws.
export type Ecosystem = {
  built: string;
  counts: Meta["counts"];
  authors: number;
  /** How the count is spread across the accounts behind it. Thresholds, not names. */
  concentration?: {
    owners: number;
    singletons: number;
    singletonShare: number;
    largest: number;
    ladder: { k: number; share: number }[];
  };
  stars: { ladder: { min: number; count: number }[]; median: number };
  tags: { tag: string; count: number }[];
  /**
   * Which published plugins dsh's own compatibility gate refuses, on npm's
   * `latest` and `next` tags. A fact about other people's packages, measured
   * off registry.npmjs.org -- not a transform of our own rows dressed up as one.
   */
  installability?: {
    measured: string;
    /** Links to the dsh source lines the census mirrors, and to its inputs. */
    sources: Record<string, string>;
    /** The first dsh version with a gate; before it nothing reads a range. */
    gateSince: string;
    /** From this dsh version an own `engines.dsh` decides alone and the dsh peers are ignored. */
    enginesSince: string | null;
    /** Published dsh versions, and how many predate the gate. */
    versions: number;
    ungatedVersions: number;
    /** Registry npm names npm serves a `latest` manifest for. */
    packages: number;
    /** ...declaring a dsh range: a peer on `@deepseek-ai/dsh` or `@deepseek-ai/dsh-*`, or `engines.dsh`. */
    declaring: number;
    /** ...declaring none: the gate admits them without reading anything. */
    noRange: number;
    /** ...declaring `engines.dsh`, which hosts from `enginesSince` read first. */
    engines: number;
    /** `latest` first, then `next` when npm serves one ahead of it. `rule` is the gate that host runs. */
    hosts: { tag: string; version: string; rule: "peers" | "engines" | null; admitted: number; refused: number; pinned: number }[];
    /** Admitted by `latest`, refused by `next`; null without a `next`. */
    cliff: number | null;
    /** The cliff by cause: `engines.dsh`, a dsh peer (`pinned` of those an exact version), a malformed manifest. */
    cliffCause: { engines: number; peers: number; pinned: number; malformed: number } | null;
    /** `dependencies` that name a package the `latest` host already supplies. */
    shadow: {
      host: string;
      supplied: number;
      packages: number;
      harness: number;
      unseen: number;
      names: { name: string; count: number }[];
    };
    /** The plugins this org ships (src/lib/ours.ts), measured by the same rule. */
    ours: {
      name: string;
      version: string;
      peers: Record<string, string>;
      latest: "admitted" | "refused" | "ungated";
      next?: "admitted" | "refused" | "ungated";
      shadows: string[];
    }[];
  } | null;
  /** The registry's own coverage.json: repos across its discovery topics, and how many are decided. */
  coverage?: { measured: string; topics: number; unique: number; decided: number } | null;
  age: {
    measured: string;
    topic: string;
    launch: string;
    query: string;
    total: number;
    release: {
      /** What `npx @deepseek-ai/dsh` installs today — the `latest` dist-tag. */
      version: string;
      published: string | null;
      /** Newer versions sitting on another dist-tag, e.g. `next`. Not what npx gives you. */
      ahead?: { tag: string; version: string; published: string }[];
    } | null;
    beforeFirstDay: number;
    sinceLaunch: number;
    series: { date: string; created: number }[];
  } | null;
};

// The seam map: which of the harness's extension points the ecosystem
// actually uses. Its own file because only the front page draws it.
//
// `count` is "plugins whose name or description says they do this" -- a census
// over the whole registry rather than a sample of source, because the sampled
// version of this measurement got it wrong: it read 227 entry files, saw no
// `ctx.lsp`, and concluded nobody had built code intelligence while the
// registry held sixteen that had. A rare category is invisible to a sample and
// obvious to a census.
export type Seams = {
  built: string;
  /** The dsh release every `src` path below was read at. */
  harness: string;
  total: number;
  source: string;
  method: string;
  loudest: number;
  medianDeep: number;
  ratio: number;
  underOnePct: number;
  deepCount: number;
  /** Plugins carrying the `memory` tag, counted across all tags rather than the primary one. */
  memoryTagged: number;
  seams: {
    id: string;
    ctx: string;
    deep: boolean;
    src: string;
    what: string;
    rx: string;
    count: number;
    share: number;
  }[];
};

// The four seats. Read straight from the hand-edited inventory — this type
// deliberately shares no field with Plugin, and nothing joins the two. A seat
// is a box on a page; if it could ever touch a registry row, the registry
// would stop being the thing this site is for.
export type Money = { amount: number; currency: string; period: string; said: string };
export type Sponsors = {
  updated: string;
  /** The headline figure. dshthemes' loader validates on `price.said`, so it stays a single value. */
  price: Money;
  /** An intro offer with a real deadline printed on the page. Absent once it lapses. */
  sale?: { until: string; said: string; why?: string; was?: Money };
  checkout: string | null;
  terms: string;
  contact: string;
  seats: {
    n: number;
    /** Overrides the headline for this seat — how the annual seat differs from the monthly three. */
    price?: Money;
    note?: string;
    sponsor: { name: string; url: string; line: string; since: string; until: string } | null;
  }[];
};


// The plugin the front page has already decided about, picked by a printed
// rule in build-data.mjs. Not a recommendation, not for sale.
export type Specimen = {
  built: string;
  rule: string;
  plugin:
    | (Pick<Plugin, "slug" | "name" | "repo" | "npm" | "description" | "tag" | "tags" | "stars" | "pulse" | "proof" | "verifiedAgainst" | "lastVerified"> & {
        shelf: { tag: string; size: number; rank: number } | null;
      })
    | null;
};

export const getMeta = () => asset<Meta>("meta.json");
export const getSponsors = () => asset<Sponsors>("sponsors.json");
export const getSpecimen = () => asset<Specimen>("specimen.json");
export const getEcosystem = () => asset<Ecosystem>("ecosystem.json");
export const getSeams = () => asset<Seams>("seams.json");
export const getPlugin = (slug: string) => asset<Plugin>(`p/${encodeURIComponent(slug)}.json`);
export const getTag = (tag: string) => asset<TagFile>(`tags/${encodeURIComponent(tag)}.json`);

// Just the slugs, for the sitemap. The search index carries the same list
// wrapped in a megabyte of fields the sitemap discards; a purpose-built file
// is one field per row and costs the Worker nothing to parse.
export const getSlugs = () => asset<{ built: string; slugs: string[] }>("slugs.json");

// The install command the registry's README derives, reproduced so the reader
// can copy it without leaving the page.
export function installCommand(p: Plugin): string {
  if (p.install) return p.install;
  if (p.npm) return `dsh plugin --profile web add ${p.npm}`;
  const spec = p.path ? `github:${p.repo}#path=${p.path}` : `github:${p.repo}`;
  return `dsh plugin --profile web add "${spec}"`;
}

// Days since last push, said as a person would. `null` means GitHub did not
// give us a push date, which is a different fact from "a long time ago".
export function saidPulse(pulse: Pulse): string {
  if (pulse.days === null) return "no push date on record";
  if (pulse.days <= 0) return "pushed today";
  if (pulse.days === 1) return "pushed yesterday";
  if (pulse.days < 30) return `pushed ${pulse.days} days ago`;
  const months = Math.round(pulse.days / 30);
  return months < 24 ? `pushed ${months} month${months === 1 ? "" : "s"} ago` : `pushed ${Math.round(pulse.days / 365)} years ago`;
}
