---
title: dsh 0.2.2-rc.5 is latest, and its free web search is still billed in tokens
summary: npm's latest tag moved from dsh 0.2.2-rc.1 to rc.5 on 2026-11-18 or 19, so every new install now gets the package removals that let a plugin install and then not load. On one set of 13,506 manifests, rc.5 refuses 64 plugins that rc.1 installs and admits 246 that rc.1 refuses. rc.5 also sends web search on DeepSeek models to DeepSeek's server-side search, which stopped charging per search on 2026-11-18. Each search is still one extra model request; in four we measured it cost more in tokens than a paid Search API request. Behind a gateway, that search goes around the gateway.
---

npm published `@deepseek-ai/dsh` 0.2.2-rc.4 on 2026-11-17 and 0.2.2-rc.5 on
2026-11-18 at 13:17 UTC, both under `next`. Between 22:59 UTC that night and
08:54 UTC on 2026-11-19, `latest` moved to rc.5 as well. npm keeps no time for
a dist-tag move; those are two snapshots of the
[docs mirror](https://github.com/thevibeworks/deepseek-docs)'s copy of the npm
page. `latest` is what `npx @deepseek-ai/dsh` runs. The
[GitHub release](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.2.2-rc.5)
is still marked prerelease. `alpha` is 0.2.3-alpha.4 (2026-12-05).

## What reaches every new install

rc.5 is [1,587 commits after rc.1](https://github.com/deepseek-ai/deepseek-harness/compare/dsh-v0.2.2-rc.1...dsh-v0.2.2-rc.5).
All but 13 of them were already in rc.3, which
[our 2026-11-16 note](/notes/dsh-022-rc3-is-next) covered while it sat on
`next`. That note's main finding now applies to everyone who installs dsh: rc.2
renamed or removed seven `@deepseek-ai/dsh-*` packages, and a plugin that
imports one passes the install gate, then does not activate at startup. The
rc.5 install has the same 338 `@deepseek-ai` packages as the rc.3 install, so the
list is unchanged.

The 13 commits after rc.3 add two changes a plugin can see:

- **rc.4: a refused answer has its own error code.** When DeepSeek ends a
  stream with `stop_reason: "refusal"`, dsh reports `CONTENT_REFUSED` instead of
  `MALFORMED_RESPONSE`, after it reports the tokens the refused stream used
  ([guide](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.5/docs/upgrade-guide/v0.2.2-rc.3/deepseek-refusal-code/guide.md)).
  Code that sorts LLM failures by code needs the new case.
- **rc.5: search picks its provider by model route.** Below.

What did not change from rc.3 to rc.5: the install gate
([plugin-compatibility.ts](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.5/packages/boot/app-boot/src/plugin-compatibility.ts),
the same blob since rc.1), the platform check, profile.ts, the plugin manager,
the plugin index parser, and the `ctx` services a plugin can read. rc.5 carries
145 upgrade guides. rc.1 carried 98.

Much of what `master`'s guides describe is not in rc.5. 110 of the 255 guides
on `master` are in 0.2.3-alpha.4 and not in rc.5, among them Node
`^24.22.3 || >=26.13.1` (rc.5 declares `>=24.9.0`) and React 19 for client
plugins
([guide](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.3-alpha.4/docs/upgrade-guide/v0.2.3-alpha.2/react-19-client-runtime/guide.md)).

## Who is refused on rc.5

Measured on 2026-12-08, both versions judged the same `latest` manifests of the
same 13,506 packages:

- rc.1 refuses 1,768. rc.5 refuses 1,586, the same count the
  [front page](/#installs) published from its own nightly run.
- **64 install on rc.1 and are refused by rc.5**: 49 by an `engines.dsh` range
  and 15 by a dsh peer range.
- 246 go the other way. The first release after rc.1 that each admits is
  rc.2 for 47 of them, rc.3 for 70, rc.4 for 20 and rc.5 for 109. 12 of the
  246 also admit a release older than rc.1 and leave rc.1 out.

As before, none of the 64 trips on anything rc.5 changed. Each range names
versions and stops before rc.5:

- 39 name 0.2.2-rc.1 alone.
- 23 list exact versions joined by `||`, and none of those lists has rc.5. 9 of
  them name rc.2, rc.3 or rc.4.
- 2 stop at `<=0.2.2-rc.3`.

If you were on `next`, the step from rc.3 is smaller: rc.5 refuses 16 that rc.3
installs, 6 of them pinned to rc.3, and admits 138 that rc.3 refuses.

The five of the 64 with the most npm downloads from 2026-11-07 to 2026-12-06
had between 2,421 and 5,876 each: three pins and two lists. We ran five
packages through the real `dsh plugin add` of both versions, three of the 64
and two of the 246, and all ten verdicts matched the census. Every package, its
rule and its downloads are in
[/_data/notes/dsh-022-rc5-latest.json](/_data/notes/dsh-022-rc5-latest.json).

The registry's [plugin index](https://dsh.works/awesome-dsh-plugins/market/index.json)
passes rc.5's own parser: 12,867 plugins and 112,288 versions.

## Search: free per call, not free

From 12:00 on 2026-11-18, Beijing time, DeepSeek stopped charging per call for
searches and page fetches the model triggers through its server-side tools.
Only direct calls to the standalone Search and Fetch APIs are still billed, at
$0.75 per 1,000 successful requests
([pricing](https://api-docs.deepseek.com/quick_start/pricing/)). The
[search guide](https://api-docs.deepseek.com/guides/search/#billing) names dsh
on both sides of that line. The Change Log has no entry for it; its newest
entry is still 2026-11-13.

rc.5 shipped the same day and moved dsh's default. A search made for a model
request on a DeepSeek route, with an API key or a DeepSeek account, now runs
DeepSeek's server-side search. Every other route still runs the Search API
([guide](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.5/docs/upgrade-guide/v0.2.2-rc.4/web-search-deepseek-model-default/guide.md)).
We ran it on rc.5, headless, on `deepseek-flash`, and captured the traffic:

- The model's `web_search` call became one extra Messages request to
  `api.deepseek.com/anthropic/v1/messages`: model `deepseek-v4-flash`, thinking
  off, the server-side `web_search` tool with up to 5 uses. dsh made no Search
  API request.
- DeepSeek ran one search and returned ten results.
- That extra request's own tokens are billed. In four requests of the same
  shape we measured 6,098 to 8,947 uncached input tokens and 733 to 974 output
  tokens. At `deepseek-flash` list prices that is $0.0014 to $0.0018 a search
  off-peak and $0.0027 to $0.0036 at peak. One Search API request is $0.00075.

On those four, the free search cost about two to five times what the paid one
does. That is before the results are added to your conversation, which happens
with either provider. Four searches are a small sample, and we did not check
them against a bill. If the cost per search is what you care about, select
**DeepSeek Search API** in Plugins > Built-in plugin settings > Web search and
fetch.

### Behind a gateway

The server-side search does not use the model's base URL. Its endpoint is
`web-search-deepseek.baseURL`, else `DEEPSEEK_SEARCH_BASE_URL`, else
`https://api.deepseek.com/anthropic/v1`. The Search API, the default before
rc.5, follows the model's base URL. We pointed `DEEPSEEK_BASE_URL` at a
stand-in gateway:

- All model requests went through it. The search went straight to
  `api.deepseek.com`, with the key dsh held.
- With a key that only the gateway accepts, the search failed with HTTP 401.
  dsh's error named the endpoint it used and the settings page that changes it.

A gateway deployment that upgrades to rc.5 sends the key dsh holds to DeepSeek
on the first search, and search stops working. Set the server-side search's Base URL
to the gateway's Anthropic-compatible base, or select the Search API.

## Our plugins

All four of ours install on rc.5 through the real `dsh plugin add`, and none of
them puts a dsh package in the profile.

- **dsh-watch 0.2.3, the version on npm, is still broken.** Its standing
  watches (`autoArm`) did not arm in 30 seconds, and it printed nothing about
  it. Under the build in [dsh-watch#12](https://github.com/dshworks/dsh-watch/pull/12)
  the probe watch started in 2 seconds. #12 is not published.
- dsh-meter 0.5.5, and the 0.5.6 build in
  [dsh-meter#38](https://github.com/dshworks/dsh-meter/pull/38), each counted
  a real headless `deepseek-flash` call: 1 request, 15,926 input tokens.
  Neither counts the extra search request above: dsh writes that request to
  the Session log but not what it used. Both builds also counted each search
  after 2026-11-18 as up to five billed searches. dsh-meter's main branch
  counts those free since
  [dsh-meter#42](https://github.com/dshworks/dsh-meter/pull/42) (2026-12-08),
  which also carries 2027's Chinese public holidays; it is not published yet.
- dsh-ego-browser 0.1.4 and dsh-crew 0.2.4 answer on their web routes.

## What this cannot see

- The gate census reads manifests. A plugin that imports a removed package
  without declaring it is not counted; our 2026-11-16 sample found none in
  1,000.
- The search cost is four requests and one kind of query, priced at list
  rates. A query that makes the model search more than once costs more.
- Downloads are npm's counts, which include mirrors and CI.
- 63 names the registry lists are not served by npm and are not counted.
