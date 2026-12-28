---
title: deepseek-flash now serves V4.1-Flash-1214, and a bare "hello" breaks it
summary: Since 2026-12-14 every Flash model name on DeepSeek's API runs DeepSeek-V4.1-Flash-1214, at the same price. In our runs it corrupts short replies when a chat holds almost no context. A bare "hello" came back broken 34 times in 60 on 2026-12-14, and it still broke on 2026-12-27. A system prompt of 80 tokens or more of real sentences cleared it in every run we made; padding with a repeated word did not. dsh's own calls carry far more context than that. A plugin or app that sends the model a one-line prompt does not.
---

DeepSeek [released V4.1-Flash-1214](https://api-docs.deepseek.com/news/news261214/)
on 2026-12-14. `deepseek-flash` serves it now, and so do the legacy names
`deepseek-v4-flash`, `deepseek-chat` and `deepseek-reasoner`. Price and calling
method are unchanged ([pricing](https://api-docs.deepseek.com/quick_start/pricing/)).
The open weights are on
[Hugging Face](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash-1214)
under MIT. Their `config.json` is byte-identical to Flash-1017's.
dsh defaults to `deepseek-flash`, so every dsh user moved to the new build
without changing anything.

## What breaks

We sent the request below to the official API 60 times on 2026-12-14. It is one
user message and no other field.

```json
{"model":"deepseek-flash","messages":[{"role":"user","content":"hello"}]}
```

34 of the 60 replies came back broken. 29 broke in the answer, right after
"Hello! How can", and 5 only in the reasoning:

```
Hello! How can\n can I help you today?
Hello! How can黄金 can I help you today?
Hello! How canimport can I help you today?
```

- With thinking off, 59 of 60 broke. At temperature 0, 30 of 30 read
  `Hello! How can\n can I help you today?`.
- "hi" broke too: 8 of 10 with thinking on, 9 of 10 with it off.
- Some broken replies turn into another document. Five of our runs held a
  `<ds_safety>` review block about our own message, three of them in the
  answer, and one answer held `<script>alert(1)</script>`. An app that renders
  raw output shows that to its users.

The odds at that step are already wrong before sampling. With thinking off,
`logprobs` had no " I" in the top five after "Hello! How can" in any of 56
runs; the top token was a newline at 0.12. The same thing happens on the raw
completions endpoint with plain text, so no request setting avoids it.

We ran it again on 2026-12-26 at 06:08 UTC. The four model names still return
the same `system_fingerprint` (`73542ed2c8053d571c85d712aa4ac397`) and the same
broken greedy reply. By one simple rule, a wrong word after "How can" or Chinese
inside the English answer, 26 of 60 answers broke; the same rule counts 28 of 60
in the runs of 2026-12-14. The pinned name `deepseek-flash-1017` is refused, so
no model name avoids this build.

## What stops it

Context. With thinking off:

- The system prompt "You are a helpful assistant." broke 20 of 20.
- A one-line real system prompt of 22 prompt tokens broke 10 of 10.
- 27 to 203 prompt tokens of documentation broke 0 of 50.
- One earlier exchange in the chat and no system prompt, 21 tokens, broke 0 of
  10.

With thinking on, that same prompt still broke 6 of 20. About 200 tokens of
system prompt broke 0 of 20, and so did 1,000 and 16,000. Across every arm with
that much context, in both modes, 190 runs were clean.

If you call `deepseek-flash` with a short prompt from a plugin, a script or an
app, give it a system prompt of real sentences, 80 tokens or more. A one-line
system prompt is not enough, and neither is filler.

**Added 2026-12-28.** We looked for the exact point where it stops. For each
prompt length we asked the API for the odds of " I" right after "Hello! How
can", with thinking off, three times. The answer is nearly always 0% or 100%.

- An ordinary short system prompt, in English or Chinese, breaks up to about 20
  prompt tokens. From 25 on, 1 of 288 calls broke.
- Some text needs more. DeepSeek's own API guide, used as the prompt, still broke
  at 60 tokens. From 80 tokens on, all 177 calls with normal text were clean.
- Padding with one repeated word does not work. "note" 200 times, 206 prompt
  tokens, broke 18 of 20 ordinary replies. 1,000 times broke 0 of 20.
- With thinking on, the same 200 repeats broke 0 of 20.

Every count is in
[/_data/notes/flash-1214-bare-hello.json](/_data/notes/flash-1214-bare-hello.json).

## Others found it first

This is a known problem of the released weights, not only of the API:

- A user [reported it for Flash-1017](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash-1017/discussions/33)
  on 2026-10-23: short greetings with a system prompt, thinking off.
- On 1214 it [no longer needs a system prompt, and it hits more than
  greetings](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash-1214/discussions/27).
  Asked to count from 1 to 20, a hosted 1214 broke 21 of 25 replies and a hosted
  1017 broke none.
- A [trace on the open weights](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash-1214/discussions/26)
  shows the same broken odds. A [follow-up test](https://github.com/vllm-project/vllm/issues/70767)
  ties them to the token that starts every chat: replies went wrong only within
  128 tokens of it, and replacing that token brought " I" back to 100%.

The hosted API does not show that limit: in our runs of 2026-12-28 it turned
clean at about 25 tokens of normal text, and one repeated word still broke at
310. We did not repeat the tests on the weights. When we read the three Hugging Face threads on
2026-12-26, nobody from DeepSeek had replied in them.

We reported it to DeepSeek on 2026-12-27, with the request and the counts:
[DeepSeek-V3#1847](https://github.com/deepseek-ai/DeepSeek-V3/issues/1847).

## Where dsh stands

dsh's agent calls carry long system prompts: one headless call we counted sent
15,910 input tokens. Its one short side call, the session title, sends 110 to 118
prompt tokens with thinking off. We replayed it 30 times with dsh's own prompt
and settings, and all 30 titles were clean. So dsh's own calls are on the clean
side. A plugin that calls the model with its own short prompt is not covered by
that, and neither is a quick `curl` test of the API.

## What this cannot see

- The counts are from 2026-12-14 unless a line says otherwise, all on one build.
  On 2026-12-26 we repeated three of the tests: "hello" with thinking on, "hello"
  at temperature 0 (10 of 10 broke) and 200 tokens of context (0 of 20). On
  2026-12-27 we repeated only temperature 0, 6 times, and all 6 broke.
- Our detector misses a broken reply that swaps in a real word, so every count
  is a floor. We read the flagged replies by hand.
- 190 clean runs put the rate with enough context below about 1.6%, at 95%
  confidence. They test "hello", not every short prompt.
- The tests on the weights are other people's work. They point at the model and
  not at the API. Only DeepSeek can say what in the training caused it.
