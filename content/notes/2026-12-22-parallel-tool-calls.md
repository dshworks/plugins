---
title: DeepSeek calls your tools several at a time, and dsh runs them one by one unless you say otherwise
summary: DeepSeek promotes V4.1-Flash-1214 for its parallel tool calls. In 240 first replies from its two models, 217 held more than one call. dsh 0.3.0-rc.4 overlaps two calls only when the tool sets isConcurrencySafe, and runs every other tool alone. In a sample of the registry, 90 of 372 plugins that register tools set it. None of our five does yet.
---

`deepseek-flash` has served DeepSeek-V4.1-Flash-1214 since 2026-12-14, at the
[same price](https://api-docs.deepseek.com/quick_start/pricing/) and under the
same name. DeepSeek's [release note](https://api-docs.deepseek.com/news/news261214/)
says parallel tool calls cut the time a task takes. Whether your plugin's tools
gain anything from that depends on one line in the tool.

## The line

A tool that is safe to run beside other calls says so:

```js
ctx.tools.register(defineTool({
  name: 'lookup',
  isConcurrencySafe: () => true,
  // ...
}))
```

Without it, dsh runs the call alone. It waits for everything before it, and
everything after it waits too. The function gets the call's arguments, so one
tool can answer `true` for a read and `false` for a write. If it throws, or
returns anything but `true`, the call runs alone
([pipeline.ts](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.4/packages/core/tools/src/pipeline.ts#L170-L180)).
Up to 10 flagged calls overlap by default; the agent loop's
`maxParallelToolCalls` setting changes that. The flag is not new. It was already
in dsh 0.1.0-rc.8.

We gave a scratch plugin two tools that each take two seconds, one with the flag
and one without, and asked `deepseek-flash` for several calls in one turn on dsh
0.3.0-rc.4:

| Calls in the turn | Started at (s) | All done at (s) |
| --- | --- | --- |
| 3 without the flag | 0, 2.0, 4.0 | 6.0 |
| 3 with the flag | 0, 0, 0 | 2.0 |
| with, without, with, with | 0, 2.0, 4.0, 4.0 | 6.0 |

The third row is the one to remember. One unflagged call in the middle splits
the turn, so your tool can slow down its neighbours too.

## When to set it

dsh sets it on its own `read`, `grep`, `glob`, web search and web fetch, and
leaves it off `edit`, `write` and `bash`. That is a good rule to copy:

- **Set it** when the call only reads, or when each call works on its own data.
- **Leave it off** when the call writes a shared file, drives one browser or one
  app, or changes session state. The
  [contract](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.4/packages/core/tools/src/contracts.ts#L141-L154)
  asks that shared state tolerate calls that overlap.

Tools from an MCP server have no way to say it. dsh's
[MCP client](https://github.com/deepseek-ai/deepseek-harness/tree/dsh-v0.3.0-rc.4/packages/mcp/mcp-client)
never sets the flag, so by the rule above each MCP call runs alone. We read that
in the code and did not run it.

## How often the models do it

We sent three small tasks to the API with `read`, `grep` and `edit` tools, 20
times each, with thinking on and off, and looked at the first reply:

| Task | `deepseek-flash` | `deepseek-v4-pro` |
| --- | --- | --- |
| Compare three files | 40 of 40 replies held 3 calls | 40 of 40 |
| Change one line in each of three files | 40 of 40 held 3 calls | 40 of 40 |
| Make two changes in one file | 23 of 40 held 2 calls | 34 of 40 |

So `deepseek-v4-pro` does it as well, and it is not only for reads. In the last
row every one of those 57 replies edited the same file twice in one turn. If
your tool writes files and sets the flag for every call, two of its own calls
can land on one file together.

## How many plugins set it

From the 18,447 npm names in the registry we drew 1,000 at random and could read
992. 372 register a tool, and 90 of those (24%) set the flag on at least one.
For the whole registry that puts the share between about 20% and 29%, at 95%
confidence. The other 282 may be right to leave it off. The count cannot tell a
choice from an oversight.

None of [the five plugins we publish](https://github.com/dshworks) sets it.
Some of their tools only read, such as dsh-ego-browser's `ego_recall`, and those
should.

Every reply count, the three timings and the full sample are in
[/_data/notes/parallel-tool-calls.json](/_data/notes/parallel-tool-calls.json).

## Also in this model

Computer Use needs V4.1-Flash-1214 or later. dsh turns it on by default from
0.3.0-rc.3, on macOS 14 or later and Windows 11 x64, and asks before it controls
an app. macOS also needs the Accessibility and Screen Recording permissions. The
switch is under **Plugins**, then **Built-in plugin settings**
([guide](https://api-docs.deepseek.com/guides/computer_use/)).

## What this cannot see

- We ran no benchmark, and this note says nothing about how good the model's
  answers are.
- Our tasks invite parallel calls. The rates are for these prompts, not for your
  users' sessions.
- We could not compare with Flash-1017: the API no longer serves it.
- The plugin count matches text in published code. It does not run the plugins,
  and it misses a tool registered some other way.
