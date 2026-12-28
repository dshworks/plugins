---
title: On dsh 0.4, 215 plugins install and then do not fully start
summary: dsh 0.4.0-rc.1 renamed the service behind plugin timers from timer to std:timer. The install check reads version ranges, not code, so a plugin that still asks for timer installs without a complaint and then waits forever. We read the code of 12,751 npm plugins that 0.4.0-rc.1 accepts, and 215 of them ask for the old name in their server part, their browser part or both. The only sign is a warning when dsh starts, or one in the browser console.
---

If a plugin went quiet after you moved to dsh 0.4, look at what dsh printed when
it started:

```
dsh: warning: 1 entry did not activate
probe-plug (probe-plug): pending (waiting for service: timer)
```

That is our test plugin. It is installed and enabled, and it is not running. dsh starts a
plugin's code only when every service it asks for exists. 0.4.0-rc.1 has no
`timer` any more. The service is called `std:timer` now
([DeepSeek's guide](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.4.0-rc.1/docs/upgrade-guide/v0.4.0-alpha.2/cordis-std-timer/guide.md)).

## How many

We took every npm plugin in the registry whose version range 0.4.0-rc.1 accepts
and read the published code of 12,751 of them on 2026-12-28. 215 name `timer` in
the `inject` list that decides whether they start, and never mention `std:timer`:

| Which part asks for it | Plugins | What you see on 0.4 |
| --- | --- | --- |
| Server part | 142 | The warning above, where you started dsh |
| Browser part | 91 | The same, in the browser console |
| Both, counted above too | 18 | Both |

We also ran some of them on 0.4.0-rc.1, in a container. Of 11 picked with
`timer` in the server part, 9 printed that warning and did not start. One comes
switched off, and one adds no entry of its own to a profile. For the browser part we
used a test plugin: with `timer` it runs on 0.3.0-rc.5 and waits on 0.4.0-rc.1, and
with `std:timer` it is the other way round.

The list is in
[/_data/notes/dsh-040-timer.json](/_data/notes/dsh-040-timer.json).

## If you use one of them

Update the plugin first: a new version may already have the new name. If there is
none, dsh 0.3 still runs it:

```sh
npx @deepseek-ai/dsh@0.3.0-rc.5 web
```

Read [this first](/notes/dsh-040-rc1-is-latest) if you have already started 0.4
in the same home. 0.3 cannot read the workspaces after that.

## If you publish one

For 0.4 only, change the name:

```js
export const inject = ['std:timer']
```

That version does not start on 0.3, for the same reason the other way round. We
tried both names on both versions, and each runs on one of them.

To support both, do without the service. This ran on 0.3.0-rc.5 and on
0.4.0-rc.1:

```js
export function apply(ctx) {
  ctx.effect(() => {
    const t = setTimeout(work, 500)
    return () => clearTimeout(t)
  })
}
```

`ctx.effect` runs the returned function when the plugin is unloaded, so the timer
does not outlive it. Remove `timer` from `inject`, and replace `ctx.setTimeout`,
`ctx.setInterval`, `ctx.throttle` and `ctx.debounce`, which need the service.

Our earlier [0.4 note](/notes/dsh-040-rc1-is-latest) missed this. Its code scan
ran against 0.4.0-alpha.1, and the rename came in alpha.2.

## What this cannot see

- The scan reads published JavaScript and runs nothing. It misses a name that is
  put together at run time, and 24 packages had a file it could not parse.
- 28 more packages name `timer` somewhere we could not tie to a part that dsh
  starts. They are not in the 215.
- We did not open the browser part of any of the 91.
- Plugins that are only on GitHub were not read.
