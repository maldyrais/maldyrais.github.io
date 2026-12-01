# IndexNow setup for Maldy Rais portfolio

The IndexNow key file is already published at the site root. This integration sends notifications only after GitHub Pages has completed a deployment, so Bing is less likely to fetch a URL before its updated static page is live.

## 1. Add the GitHub Actions secret

In the GitHub repository, open **Settings → Secrets and variables → Actions → New repository secret**.

- Name: `INDEXNOW_KEY`
- Value: the exact IndexNow key shown in the key TXT file (without `.txt`, quotes, or whitespace).

The key is a public verification token by design, but keeping it in Actions Secrets avoids hardcoding it in source files.

## 2. Deploy the Supabase Edge Function update

Deploy the updated `supabase/functions/trigger-site-rebuild/index.ts` as the existing `trigger-site-rebuild` function. Keep the existing Supabase function secrets unchanged:

- `REBUILD_WEBHOOK_SECRET`
- `GITHUB_REBUILD_TOKEN`

No new Supabase secret is required for IndexNow; GitHub Actions reads `INDEXNOW_KEY` after the Pages deployment.

## 3. Database Webhooks

Keep the existing `rebuild-works` webhook for `public.works` (INSERT, UPDATE, DELETE).

Create matching POST webhooks for these tables:

- `public.activities`
- `public.activity_groups`

For each webhook, use the same Edge Function URL and the same `x-rebuild-secret` header as the existing `rebuild-works` webhook. Include `Content-Type: application/json`. Enable INSERT, UPDATE, and DELETE.

The Edge Function allowlist already includes these tables. Activity webhooks are needed so activity detail URLs and the localized About pages are notified too.

## 4. Expected behavior

After the webhook dispatches a repository event and GitHub Pages deploys successfully, the workflow submits the affected localized public URLs to `https://api.indexnow.org/indexnow`.

- Published work insert/update: localized work detail pages and `/works/`; homepage variants are included when the work is shown on Home.
- Published work delete/unpublish: the previous published work URL and `/works/` are notified.
- Published activity insert/update: localized activity detail pages and `/about/`.
- Published activity delete/unpublish: the previous published activity URL and `/about/` are notified.
- Activity-group changes: localized `/about/` pages are notified.

The URL list is deduplicated. Draft-only changes do not generate detail-page notifications.

## 5. Verify

1. Confirm the `INDEXNOW_KEY` Actions secret exists.
2. Deploy the Edge Function update.
3. Create the `activities` and `activity_groups` webhooks.
4. Make a harmless update to an already-published work or activity.
5. Open the resulting GitHub Actions run and inspect **Notify IndexNow after deployment**. HTTP 200 or 202 means the IndexNow endpoint accepted the submission.

IndexNow is a notification protocol, not a guarantee of immediate indexing or de-indexing. Search engines decide when to recrawl and update their indexes. A deleted URL should also return an appropriate not-found response (ideally HTTP 404 or 410) after deployment.
