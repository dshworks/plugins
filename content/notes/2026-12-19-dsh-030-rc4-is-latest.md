---
title: dsh 0.3.0-rc.4 is latest, and a range written for 0.2 refuses it
summary: npm's latest tag left dsh 0.2.2-rc.5 for 0.3.0-rc.1 on 2026-12-14 and has pointed at 0.3.0-rc.4 since 2026-12-18. dsh's install check is the same code, but 0.3.0 falls outside every range written ^0.2.x or <0.3.0-0. Of 16,989 published plugins measured on 2026-12-19, rc.4 refuses 1,751 that rc.5 installs, all five of ours among them, and admits 811 that rc.5 refuses. For a plugin the step from rc.5 is 138 upgrade guides at once, among them React 19, Node 24.22.3, web routes that need sign-in, and eight packages gone from the install.
---

Update, 2026-12-27: `latest` is now 0.4.0-rc.1. See [the newer note](/notes/dsh-040-rc1-is-latest).

npm published `@deepseek-ai/dsh` 0.3.0-rc.1 on 2026-12-12 under `next`.
Between 02:28 and 06:31 UTC on 2026-12-14, `latest` moved to it from 0.2.2-rc.5.
rc.2 and rc.3 followed as `latest` within hours of publishing. rc.4 was
published on 2026-12-17 at 12:17 UTC under `next`, and `latest` followed
between 06:40 and 13:01 UTC on 2026-12-18. npm keeps no time for a dist-tag
move. The windows come from snapshots of the
[docs mirror](https://github.com/thevibeworks/deepseek-docs)'s copy of the npm
page, and the release watch on
[dsh-meter#44](https://github.com/dshworks/dsh-meter/issues/44) agrees with
them. `latest` is what `npx @deepseek-ai/dsh` runs. Every
[GitHub release](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.3.0-rc.4)
of 0.3.0 is still marked prerelease. `alpha` is 0.3.0-alpha.1 (2026-12-11),
which is now behind `latest`.

## What reaches every new install

rc.4 is [5,170 commits after rc.5](https://github.com/deepseek-ai/deepseek-harness/compare/dsh-v0.2.2-rc.5...dsh-v0.3.0-rc.4).
For a plugin, the step is the whole 0.2.3-alpha line plus 0.3.0. rc.4's tree
holds 283 upgrade guides, and 138 of them are not in rc.5's. Our
[2026-12-08 note](/notes/dsh-022-rc5-is-latest) called much of this alpha-only;
it now reaches everyone who installs dsh.

What did not change: the install check
([plugin-compatibility.ts](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.4/packages/boot/app-boot/src/plugin-compatibility.ts),
the same blob since 0.2.2-rc.1), the plugin manager's install operations, and
the platform check's verdicts. The registry's
[plugin index](https://dsh.works/awesome-dsh-plugins/market/index.json)
passes rc.4's own parser: 16,251 plugins and 143,163 versions.

## Who is refused on rc.4

Measured on 2026-12-19. Both versions judged the same `latest` manifests of
the same 16,989 packages, with the check's own code taken from each git tag:

- rc.5 refuses 2,312. rc.4 refuses 3,252.
- **1,751 install on rc.5 and are refused by rc.4**: 1,041 by an `engines.dsh`
  range and 710 by a dsh peer range.
- 811 go the other way. Their authors already wrote ranges for 0.3.0, such as
  `^0.3.0-rc.1`, which rc.5 refuses.

The check did nothing new. 0.3.0 is a new minor version, and on 0.x a caret
range ends before the next minor. By how the refusing range is written:

- 878 end at `<0.3.0-0`. 80 of those carry exactly `>=0.2.0-rc.2 <0.3.0-0`, the
  example range our [2026-10-17 note](/notes/v41-flash-1017-and-the-engines-gate)
  gave. That example covered the 0.2 line and nothing after it, and the note did
  not say so.
- 622 use a caret on 0.2, such as `^0.2.0-rc.2`, which means the same bound.
- 50 name one exact version and 57 a `||` list of exact versions. None of those
  names rc.4.
- 144 stop below 0.3.0 some other way, most at `<0.2.3-0`.

All five of our published plugins are among the 1,751. The newest line each of
their ranges names is `^0.2.0-rc.1`, in `engines.dsh` or in the dsh peers. Each
was run on rc.4 and widened on main (dsh-watch 0.2.4, which also needed a code
fix, dsh-meter 0.5.6, dsh-crew 0.2.5, dsh-ego-browser 0.1.5, dsh-solidworks
0.2.2); until those versions reach npm, the published ones stay refused.

On the 13,506 manifests of the 2026-12-08 census, the same check gives the 1,586
refusals by rc.5 counted then and 3,817 by rc.4: 2,255 lost and 24 gained. The
newer manifests fare better, and 811 of them already name a 0.3.0 release.

We ran six packages through the real `dsh plugin add` of both versions: four
of the 1,751 (a pin, a list, a `<0.3.0-0` bound, a caret) and two of the 811.
All twelve verdicts matched the census. The five of the 1,751 with the most npm
downloads from 2026-11-19 to 2026-12-18 had between 20,403 and 644,467 each,
and the 1,751 together had 3,364,584. Every package, its rule, its range and
its downloads are in
[/_data/notes/dsh-030-rc4-latest.json](/_data/notes/dsh-030-rc4-latest.json).

## What to change in your plugin

**The range.** Run your plugin on 0.3.0-rc.4 first. Then add the new line to
`engines.dsh`, or to every dsh peer if you have no `engines.dsh`:

```json
"engines": { "dsh": "^0.2.2-rc.5 || ^0.3.0-rc.4" }
```

dsh's own check admits that range on 0.2.2-rc.5, 0.3.0-rc.4 and 0.3.0, and
refuses 0.4.0-rc.1. A bound written `<0.3.0`, without the `-0`, still admits
0.3.0-rc.4, because dsh counts prereleases. It will refuse 0.3.0 itself. Name
the rc you tested with a caret, not alone: of the packages rc.4 refuses, 58 list
an earlier 0.3.0 rc as an exact version and 3 more stop at one. When a range
fails, dsh names it:

```
dsh: installation rejected: Plugin <name>@<version> is incompatible with dsh 0.3.0-rc.4: requirements {"engines.dsh":"0.2.2-rc.5"}.
```

A user can still install a refused version on purpose with
`dsh plugin --profile <profile> allow-version <name>@<version> --dsh-version 0.3.0-rc.4 --accept-risk`.
That is their risk to take, not a fix.

**Node.** The CLI declares `^24.22.3 || >=26.13.1`; rc.5 declared `>=24.9.0`
([guide](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.4/docs/upgrade-guide/v0.2.3-alpha.1/node-24-22-3/guide.md)).
npm only warns, and dsh does not check the version when it starts. We installed
rc.4 on Node 22.24.0 and served `dsh web` from it. Test your plugin on a Node
that rc.4 declares anyway.

**Client plugins run on React 19.** The Web and Desktop clients hand plugins
React 19.3 from their shared module table. Elements made by a bundled React 18
copy do not render in it
([guide](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.4/docs/upgrade-guide/v0.2.3-alpha.2/react-19-client-runtime/guide.md)).
Declare `react` and `react-dom` as `^19.3.1` and keep them external in the
browser build. In the published code we scanned, 2,222 packages declare
`react`, and for 1,627 of them no declared range admits 19.3.1. 133 packages
ship a copy of React 18 or older. That copy is harmless in a page that mounts
its own root and breaks when its elements go into dsh's tree. We did not tell
those two cases apart.

**Web routes need sign-in.** A route registered with `webServer.register`,
`registerFallback` or `registerUpgrade` now defaults to `auth: 'required'`
([webserver](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.4/packages/host/webserver/src/index.ts#L781),
[guide](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.4/docs/upgrade-guide/v0.2.2-rc.2/connection-page-peer/guide.md)).
On rc.5 a plugin's route answered without sign-in; we measured two of ours on
2026-12-08. On rc.4 a request without dsh's sign-in never reaches your handler.
It gets 401, or 403 from an untrusted source, or 503 if no sign-in provider is
mounted. The Web UI's own requests carry the sign-in cookie. A webhook, a CLI
or another app calling your route does not. Declare
`auth: 'anonymous'` for assets and login endpoints only, and read the Peer that
dsh passes to your handler as its last argument. 6,476 published packages call
one of these methods in their code. 5,935 of them have no `auth:` option
anywhere in their code.

**Server APIs you will hit first:**

- `ctx.root` throws. Use `ctx[Context.root]`, or `ctx[Symbol.for('cordis.root')]`
  from plain JavaScript (Cordis 4.0.0-rc.12).
- `@deepseek-ai/dsh-session` is a library now, not a plugin. Import `Session`
  and `SessionStore` from `@deepseek-ai/dsh-session-store`, and create, open
  and fork sessions through `ctx.sessionData`.
- Agents are created through `ctx.agents`. `ctx.configuredAgentIdentities` and
  `ctx.sessionFileReferences` are gone; they are the only two `ctx` names rc.5
  has that rc.4 lacks. rc.4 adds 46.
- Tool executors became registries: `ctx.tools.setRoot` replaces `setExecutor`,
  and conditional tools become an `AgentToolRegistry`.

**Packages gone from the install.** Eight `@deepseek-ai/dsh-*` packages in the
rc.5 install are not in rc.4's:

- `dsh-tool-office` is now `dsh-tool-document`, and its tools are named
  `document_*`.
- `dsh-tool-executor-native` and `dsh-tool-executor-ptc` are now
  `dsh-tool-registry-native` and `dsh-tool-registry-ptc`.
- `dsh-tool-working-directory` is removed with its `working_directory` tool.
- `dsh-client-ui-settings-plugins` and `dsh-client-ui-settings-plugin-inventory`
  are removed with the `settings.plugins.tab` slot.
- `dsh-cua-bundle` and `dsh-personalized-recommendations` became built-in
  settings.

195 published packages name one of the eight: 24 import one at run time, 97
declare it as a dependency, and 91 name it in a configuration row. The install
check reads ranges, not names, so rc.4 installs 120 of the 195. What each does
when it loads depends on where the name sits, and we did not measure that.

**Themes and client surfaces.** Slots now wrap what they render in
`display: contents` elements: `[data-slot-factory]`, `[data-slot-children]`
and `[data-slot-item]`. A selector that uses `>`, `+` or `~`, or a check
for `:empty`, can stop matching
([guide](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.4/docs/upgrade-guide/v0.2.3-alpha.2/list-item-roots/guide.md)).
Other changes:

- The CSS Module class names of dsh's own UI libraries change from
  `_<local>_<hash>` to `<hash>_<local>`. Match `data-*` attributes or roles
  instead.
- `style[data-plugin-css]` is now `style[data-plugin][data-path]`.
- Hand-built slot props must supply `useTheme`.
- `conversation.session.panel.indicator` and `settings.plugins.tab` are removed.

## Also new for users

- Computer use loads by default on macOS and Windows from rc.3 on. To keep it
  off in a profile, set `ui-cua.enabled: false`
  ([guide](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.4/docs/upgrade-guide/v0.3.0-rc.2/cua-default-enabled/guide.md)).
- `apply_patch` is offered beside `edit` by default.
- The model behind `deepseek-flash` changed on 2026-12-14 as well: it now
  serves DeepSeek-V4.1-Flash-1214, at the same price
  ([release note](https://api-docs.deepseek.com/news/news261214/)). See
  [our note on V4.1-Flash-1214](/notes/flash-1214-and-the-bare-hello).

## What this cannot see

- The census reads manifests and the scan reads names in published code. Neither
  runs a plugin. A plugin that passes both can still break on an API rename.
- The React and web-route counts match text in a package's files, not what
  runs.
- 79 tarballs unpack to more than 64 MiB or would not unpack, so the scan skipped
  them.
- Downloads are npm's counts, which include mirrors and CI.
- The upgrade guides are DeepSeek's account of the change. We checked the
  install check, the web server default, the package list and the `ctx` names
  against the code, and the rest against the guides.
