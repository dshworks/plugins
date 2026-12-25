---
title: DeepSeek's Search API finds images now, and content changes type with it
summary: Since 2026-12-25 DeepSeek's Search API can search images by text or by another image, at the same $0.75 per 1,000 successful requests. Text search works as before. In an image search the content field is an array instead of a string, so a parser that expects text needs a second case. dsh does not use image search yet.
---

DeepSeek added image search to its
[Search API](https://api-docs.deepseek.com/guides/search/) on 2026-12-25. It is
the same endpoint, with a new `type` field:

| `type` | You send | You get |
| --- | --- | --- |
| `text` (default) | `query` | web pages |
| `text_to_image` | `query` | pages with a matching image |
| `image_to_image` | `image`, and `query` if you like | pages with a similar image |

A request without `type` is still a text search, so existing code keeps working.
Image search costs the same as text search: $0.75 per 1,000 successful requests
([pricing](https://api-docs.deepseek.com/quick_start/pricing/)).

```sh
curl https://api.deepseek.com/v1/tools/search \
  -H "Authorization: Bearer $DEEPSEEK_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"type": "text_to_image", "query": "blue whale breaching", "count": 3}'
```

## What to watch for

- **`content` changes type.** Text search returns a string. Image search returns
  an array of text and image parts, and an empty array when you did not set
  `need_content`. We called both on 2026-12-25 and got exactly that. If one
  function in your plugin reads both, check the type first.
- **Image links expire.** `image.url` and `image.thumbnail_url` are DeepSeek's own
  temporary links. They open without an API key and last 7 days, so save the
  image or `image.originurl`, not the link. `originurl` can be missing, and the
  page behind it may be gone.
- **`image` belongs to one type.** Sent with `text_to_image`, it returns a 400:
  `'image' is only supported when type is 'image_to_image'`.
- **Limits for the image you send:** JPEG, PNG, GIF or WebP, up to 32 MiB, and
  10 to 8,192 pixels a side. `image.region` searches only a part of it.

## In dsh

dsh's web search does not ask for images: neither 0.3.0-rc.5 nor 0.4.0-alpha.1
has the new types in its
[search code](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.4.0-alpha.1/packages/web/web-deepseek-api/src/search.ts).

Only calls to this API are billed per request. Searches that the model runs by
itself have been free of that charge
[since 2026-11-18](/notes/dsh-022-rc5-is-latest), and you pay for the tokens they
bring back.

## What this cannot see

We made a handful of calls to check the format. We did not measure how good the
results are.
