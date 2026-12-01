# Robots and AI crawler policy — Maldy Rais

This project generates `dist/robots.txt` during `npm run build` from `scripts/postbuild-seo.mjs`. Edit that generator rather than maintaining a second `public/robots.txt` copy.

## Current policy

- Public pages are crawlable; `/admin` is disallowed for named crawlers.
- OpenAI `OAI-SearchBot` and `ChatGPT-User` are allowed; `GPTBot` is disallowed.
- Anthropic `Claude-SearchBot` and `Claude-User` are allowed; `ClaudeBot` is disallowed.
- Perplexity `PerplexityBot` and `Perplexity-User` are allowed. Perplexity documents `PerplexityBot` as a search crawler, not a foundation-model training crawler.
- Googlebot, Bingbot, and DuckDuckBot are allowed.
- `__usage_ai-training` expresses a shared no-training preference for providers that have adopted the emerging IETF AIPREF signal. Adoption is not universal.
- `Google-Extended` is explicitly allowed as a visibility-first trade-off. Google documents that this token controls both training and grounding in Gemini Apps outside Google Search; it does not control inclusion in Google Search or AI Overviews/AI Mode. Keeping it allowed means Google may use public portfolio content for those non-Search Gemini uses, including training.

## Important limitations

`robots.txt` is a voluntary crawler preference, not authentication or a security boundary. Keep admin protected by application authentication and Supabase RLS. Unknown or non-compliant crawlers may ignore these rules.

The shared `__usage_ai-training` token is based on an IETF Internet-Draft and provider rollout is evolving. Re-check provider documentation periodically.
