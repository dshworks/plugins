---
title: dsh 0.4.0-rc.1 is latest, and it refuses one in five plugins that 0.3 installs
summary: npm's latest tag moved to dsh 0.4.0-rc.1 on 2026-12-27. Of 15,402 published plugins that 0.3.0-rc.5 installs, it refuses 3,382 because their version ranges stop before 0.4. All five of ours were among them until 2026-12-28. Starting it once also upgrades your workspace file, and dsh 0.3 cannot read it after that. Copy two files first, or pin 0.3.0-rc.5 until your plugins catch up.
---

`latest` is what `npx @deepseek-ai/dsh` runs. It moved twice in three days: from
0.3.0-rc.4 to 0.3.0-rc.5 between 2026-12-25 and 12-26, then to
[0.4.0-rc.1](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.4.0-rc.1)
on 2026-12-27, after 11:26 UTC. npm keeps no time for a tag move; these windows
come from the daily release checks in our plugin repositories.

New for users: full-text search across sessions, workspaces with more than one
folder, and a separate model for small jobs such as titles and translation.

## Before you start it

One start is enough to stop dsh 0.3 from reading your workspaces. We opened a
home with one workspace in it on rc.5, then on 0.4.0-rc.1, then on rc.5 again.
0.4 rewrote `storages/workspace.json` from version 2 to 3, and rc.5 came back
without its workspaces:

```
dsh: warning: 4 entries did not activate
workspace (@deepseek-ai/dsh-workspace): StorageError:
  unit 'workspace': stored version 3 is not accepted by version 2
```

[DeepSeek's guide](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.4.0-rc.1/docs/upgrade-guide/v0.4.0-alpha.1/workspace-environment/guide.md)
says to copy `workspace.json` and `schedule.json` before the first start. Going
back needs those copies. It also says 0.3 cannot open a workspace session that has
run a turn in 0.4.

To stay on 0.3 for now, name the version:

```sh
npx @deepseek-ai/dsh@0.3.0-rc.5 web
```

To try 0.4 beside it, give it a home of its own:

```sh
DSH_HOME=~/.dsh-04 npx @deepseek-ai/dsh@0.4.0-rc.1 web
```

## Who is refused

The install check
([plugin-compatibility.ts](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.4.0-rc.1/packages/boot/app-boot/src/plugin-compatibility.ts))
is the same file as in 0.3. We applied it on 2026-12-27 to the manifests of
18,791 npm packages in the registry:

| dsh | Installs | Refuses |
| --- | --- | --- |
| 0.3.0-rc.5 | 15,402 | 3,389 |
| 0.4.0-rc.1 (`latest`) | 12,322 | 6,469 |
| 0.4.0, if nobody updates | 11,919 | 6,872 |

3,382 packages install on rc.5 and not on 0.4.0-rc.1. The reason is always the
range, and on 0.x a caret stops at the next minor:

| Range | 0.3.0-rc.5 | 0.4.0-rc.1 | 0.4.0 |
| --- | --- | --- | --- |
| `^0.3.0-rc.4` | yes | no | no |
| `>=0.3.0-rc.1 <0.4.0-0` | yes | no | no |
| `>=0.3.0-rc.1 <0.4.0` | yes | **yes** | no |
| `^0.3.0-rc.4` or `^0.4.0-rc.1` | yes | yes | yes |

The third row surprises people. Without the `-0`, the range lets in every 0.4
prerelease and then refuses 0.4.0 itself.

Run your plugin on 0.4.0-rc.1 first. Then write the fourth row like this:

```json
"engines": { "dsh": "^0.3.0-rc.4 || ^0.4.0-rc.1" }
```

If a plugin you use is refused, dsh prints the `allow-version` command that
accepts the risk for that exact version. The npm versions of
[the five plugins we publish](https://github.com/dshworks) were refused too when
we measured. Since 2026-12-28 npm has versions that 0.4.0-rc.1 installs:
dsh-crew 0.2.6, dsh-ego-browser 0.1.6, dsh-meter 0.5.7, dsh-solidworks 0.2.3 and
dsh-watch 0.2.5.

## What is gone

Eight packages that 0.3 ships are not in 0.4.0-rc.1:

- `dsh-workflow`, `dsh-workflow-ptc`, `dsh-tool-workflow`,
  `dsh-client-ui-workflow-run`, `dsh-tool-ralph` and
  `dsh-experimental-ralph-bundle`: the `workflow` and `ralph` tools are removed.
  Use the subagent tools instead
  ([guide](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.4.0-rc.1/docs/upgrade-guide/v0.3.0-rc.3/workflow-ralph-removal/guide.md)).
- `dsh-tool-exec-host` is now `dsh-exec-host-policy`
  ([guide](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.4.0-rc.1/docs/upgrade-guide/v0.3.0-rc.3/exec-host-policy-rename/guide.md)).
- `dsh-agent-tool-presentation`: name `dsh-tool-registry-native` or
  `dsh-tool-registry-ptc` directly
  ([guide](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.4.0-rc.1/docs/upgrade-guide/v0.3.0-rc.4/tool-registry-selector/guide.md)).

**Added 2026-12-28:** the `timer` service is now `std:timer`. A plugin that asks for
the old name installs and never starts. 215 published plugins do
([note](/notes/dsh-04-timer-plugins-never-start)).

Check your agent presets first. In the packages we opened, the removed names sat
in a preset's plugin list in `cordis.patch.yml`, copied from dsh's own preset.

On 2026-12-25 we read the published code of 3,557 packages drawn at random,
against 0.4.0-alpha.1, which removed the same eight:

| What the code has | Packages | The alpha installs |
| --- | --- | --- |
| Name of a removed package | 78 (2.2%) | 36 |
| `ctx.workflowEngine` | 17 (0.5%) | 10 |
| `outputSchema` in a subagent start | 7 (0.2%) | 4 |
| `true` as the third argument of `ctx.on()` | 5 (0.1%) | 1 |
| An old service key, such as `'remote.session'` | 383 (10.8%) | 230 |

The right-hand column is the one to worry about: the check reads ranges, not
code, so those packages install and meet the change later.

The last row still works. Service keys are now written with a colon
(`'remote:session'`), dsh converts the old dot by itself, and
[the guide](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.4.0-rc.1/docs/upgrade-guide/v0.4.0-alpha.1/cordis-associate-colon/guide.md)
says a later release will stop doing so. Reading `ctx.remote.session` as a
property does not change. The boolean in `ctx.on()` is quieter: it is ignored,
so a listener that asked to run first now runs in ordinary order
([guide](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.4.0-rc.1/docs/upgrade-guide/v0.4.0-alpha.1/cordis-event-options/guide.md)).

Themes: 0.4.0-rc.1 declares the same `--dsw-*` tokens as 0.3, with the same
values. One thing moved beside them. Content that a plugin renders inside the
chat transcript no longer inherits `--dsh-chat-content-width`
([guide](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.4.0-rc.1/docs/upgrade-guide/v0.4.0-alpha.2/transcript-width-variables/guide.md)).

## What this cannot see

- This is a release candidate. 0.4.0 itself can still differ.
- Naming a removed package is not proof of a break. At least one of the 78 names
  it to support both versions.
- The code scan reads text in published files. It runs nothing, and it misses a
  name that is put together at run time.
- 0.4.0-rc.1 has 53 upgrade guides that 0.3.0-rc.5 does not. We counted only the
  changes a search can find.

Every refused package with its range is in
[/_data/notes/dsh-040-rc1.json](/_data/notes/dsh-040-rc1.json). Every package
whose code we read is in
[/_data/notes/dsh-040-alpha1.json](/_data/notes/dsh-040-alpha1.json).
