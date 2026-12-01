const GITHUB_OWNER = 'maldyrais'
const GITHUB_REPO = 'maldyrais.github.io'
const EVENT_TYPE = 'portfolio-content-changed'
const SITE_URL = 'https://maldyrais.github.io'
const LANGUAGES = ['id', 'en', 'ja']

const ALLOWED_TABLES = new Set([
  'profile',
  'profile_tools',
  'works',
  'work_media',
  'categories',
  'activities',
  'activity_groups',
  'activity_work_links',
  'home_showcase_slides',
  'home_showcase_images',
  'site_pages',
])

type Row = Record<string, unknown>

function asRow(value: unknown): Row | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  return value as Row
}

function addLocalizedPath(urls: Set<string>, contentPath: string) {
  const clean = contentPath === '/'
    ? ''
    : `/${contentPath.replace(/^\/+|\/+$/g, '')}`

  for (const language of LANGUAGES) {
    urls.add(`${SITE_URL}/${language}${clean}/`)
  }
}

function publishedRows(record: Row | null, oldRecord: Row | null) {
  return [oldRecord, record].filter(
    (row): row is Row => Boolean(row && row.is_published === true),
  )
}

function buildIndexNowUrls(
  table: string,
  record: Row | null,
  oldRecord: Row | null,
): string[] {
  const urls = new Set<string>()
  const rows = [oldRecord, record].filter((row): row is Row => Boolean(row))
  const publicRows = publishedRows(record, oldRecord)

  switch (table) {
    case 'works': {
      if (!publicRows.length) break
      addLocalizedPath(urls, '/works')
      for (const row of publicRows) {
        if (typeof row.slug === 'string' && row.slug.trim()) {
          addLocalizedPath(urls, `/works/${encodeURIComponent(row.slug.trim())}`)
        }
      }
      if (publicRows.some((row) => row.show_on_home === true)) {
        addLocalizedPath(urls, '/')
      }
      break
    }

    case 'activities': {
      if (!publicRows.length) break
      addLocalizedPath(urls, '/about')
      for (const row of publicRows) {
        if (typeof row.slug === 'string' && row.slug.trim()) {
          addLocalizedPath(urls, `/about/activity/${encodeURIComponent(row.slug.trim())}`)
        }
      }
      break
    }

    case 'activity_groups':
      if (rows.some((row) => row.is_published === true)) {
        addLocalizedPath(urls, '/about')
      }
      break

    case 'profile':
      if (rows.some((row) => row.is_published === true)) {
        addLocalizedPath(urls, '/')
        addLocalizedPath(urls, '/about')
      }
      break

    case 'profile_tools':
      addLocalizedPath(urls, '/')
      addLocalizedPath(urls, '/about')
      break

    case 'categories':
      if (rows.some((row) => row.is_active !== false)) {
        addLocalizedPath(urls, '/works')
        addLocalizedPath(urls, '/')
      }
      break

    case 'work_media':
      addLocalizedPath(urls, '/works')
      addLocalizedPath(urls, '/')
      break

    case 'activity_work_links':
      addLocalizedPath(urls, '/about')
      addLocalizedPath(urls, '/works')
      break

    case 'home_showcase_slides':
    case 'home_showcase_images':
      addLocalizedPath(urls, '/')
      break

    case 'site_pages':
      addLocalizedPath(urls, '/')
      addLocalizedPath(urls, '/about')
      addLocalizedPath(urls, '/works')
      break
  }

  return [...urls]
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 })
  }

  const webhookSecret = Deno.env.get('REBUILD_WEBHOOK_SECRET')
  const suppliedSecret = request.headers.get('x-rebuild-secret')

  if (!webhookSecret || suppliedSecret !== webhookSecret) {
    return new Response('Unauthorized', { status: 401 })
  }

  let payload: Record<string, unknown>

  try {
    payload = await request.json()
  } catch {
    return new Response('Invalid JSON', { status: 400 })
  }

  const table = String(payload?.table || '')
  const event = String(payload?.type || '')

  if (!ALLOWED_TABLES.has(table)) {
    return Response.json({ ok: true, skipped: true, reason: 'table-not-indexed' })
  }

  if (!['INSERT', 'UPDATE', 'DELETE'].includes(event)) {
    return Response.json({ ok: true, skipped: true, reason: 'event-not-indexed' })
  }

  const record = asRow(payload.record)
  const oldRecord = asRow(payload.old_record)
  const indexnowUrls = buildIndexNowUrls(table, record, oldRecord)
  const githubToken = Deno.env.get('GITHUB_REBUILD_TOKEN')

  if (!githubToken) {
    console.error('GITHUB_REBUILD_TOKEN is not configured.')
    return new Response('Server configuration error', { status: 500 })
  }

  const response = await fetch(
    `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/dispatches`,
    {
      method: 'POST',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${githubToken}`,
        'X-GitHub-Api-Version': '2022-11-28',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        event_type: EVENT_TYPE,
        client_payload: {
          source: 'supabase-database-webhook',
          table,
          event,
          indexnow_urls: indexnowUrls,
        },
      }),
    },
  )

  if (!response.ok) {
    const detail = await response.text()
    console.error(`GitHub dispatch failed (${response.status}):`, detail)
    return new Response('GitHub dispatch failed', { status: 502 })
  }

  return Response.json({
    ok: true,
    dispatched: true,
    table,
    event,
    indexnowUrlCount: indexnowUrls.length,
    indexnowUrls,
  })
})
