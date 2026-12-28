---
title: One in 22 listed plugins has lost its repository, and our front page said 102
summary: On 2026-12-28, 2,313 of the 51,066 community plugins in our registry pointed at a GitHub repository that no longer exists or is private. Our front page had said 102 since August, because nobody had re-counted. Half of them were last seen within 19 days of being listed. For 341, npm still serves the package, so you can install code whose source repository nobody can open.
---

Our front page counts the plugins "whose repository has since vanished". It said
102 from 2026-08-28 on. That was a count made by hand, once. The job that
refreshes stars had been printing the real number several times a day, and
nothing acted on it. The rows went on saying *verified*.

We checked all of them on 2026-12-28. A repository counts as gone here when our
star refresh has not found it for seven days and GitHub's REST API also answers
404. 2,313 of 51,066 community rows are gone, 4.5%. Three had come back.

## Which ones go

| Listed in | Rows | Gone |
| --- | --- | --- |
| August | 11,642 | 1,169 (10.0%) |
| September | 5,673 | 359 (6.3%) |
| October | 4,606 | 195 (4.2%) |
| November | 14,997 | 491 (3.3%) |
| December | 14,148 | 99 (0.7%) |

They go early. Half were last seen within 19 days of being listed, and 799 of
the 2,313 within a week.

| Stars when last seen | Rows | Gone |
| --- | --- | --- |
| 0 to 4 | 45,926 | 2,230 (4.9%) |
| 5 to 19 | 3,313 | 63 (1.9%) |
| 20 or more | 1,827 | 20 (1.1%) |

A few stars are a small sign of staying power and no guarantee: the most starred
one that is gone had 20,359.

The 2,313 rows belong to 1,385 owners. Two accounts make up 354 of them.

## npm still has 341 of them

Deleting a repository does not touch npm. 341 of the gone plugins have an npm
name, and on 2026-12-28 npm served all 341. `dsh plugin add` can still install
them. The code you get is what the author last published, but the history, the
issues and the source it was built from are out of reach, and so is the place a
fix would appear.

If a plugin you use has a **repo gone** label on its page here, look at what you
have before you keep it:

```sh
# download it without running it
npm pack <package>
# take it out of a profile
dsh plugin --profile web remove <package>
```

## What we changed

- The check now runs after every star refresh. A repository that goes missing is
  marked about a week later, and one that comes back is unmarked.
- A gone row stays listed, with its label, at the end of its table. It no longer
  shows a proof link, because nobody can open that file.
- The registry's README said every entry carries the file its install path was
  proven in. 48,395 of 51,071 do, and it says that now.

## What this cannot see

- Deleted, made private and suspended look the same from outside.
- "Last seen" is the last star refresh that found the repository. Older listings
  have had more time to disappear, so the months are not a trend.
- We did not check whether the 341 packages still work.

Every gone repository is in
[data/gone.json](https://github.com/dshworks/awesome-dsh-plugins/blob/main/data/gone.json).
The counts and the 341 npm names are in
[/_data/notes/gone-repositories.json](/_data/notes/gone-repositories.json).
