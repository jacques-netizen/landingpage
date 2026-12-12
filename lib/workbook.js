// Brand workbook: one private workbook per client, answers saved in R2.
//   /workbook/new?name=<client>  -> makes a new private link and redirects to it
//   /workbook/<token>/           -> the workbook page (workbook/index.html)
//   GET/PUT /api/workbook/<token> -> load / save the answers (JSON)
// The token is the only key, so links are long and random.

const TOKEN = /^[a-z0-9-]{12,80}$/;
const MAX_BYTES = 1500000;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

function slugify(s) {
  return String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30);
}

function randomPart(n = 10) {
  const abc = 'abcdefghijkmnpqrstuvwxyz23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(n));
  return Array.from(bytes, (b) => abc[b % abc.length]).join('');
}

export async function handleWorkbookApi(request, env) {
  const url = new URL(request.url);
  const token = url.pathname.replace(/^\/api\/workbook\//, '').replace(/\/$/, '');
  if (!TOKEN.test(token)) return json({ error: 'bad link' }, 400);
  const key = `workbooks/${token}.json`;
  if (request.method === 'GET') {
    const obj = await env.MEDIA.get(key);
    if (!obj) return json({ data: null });
    return json({ data: JSON.parse(await obj.text()) });
  }
  if (request.method === 'PUT' || request.method === 'POST') {
    const body = await request.text();
    if (body.length > MAX_BYTES) return json({ error: 'too large' }, 413);
    let data;
    try { data = JSON.parse(body); } catch (e) { return json({ error: 'bad json' }, 400); }
    data.savedAt = new Date().toISOString();
    await env.MEDIA.put(key, JSON.stringify(data), { httpMetadata: { contentType: 'application/json' } });
    return json({ ok: true, savedAt: data.savedAt });
  }
  return json({ error: 'method' }, 405);
}

export async function handleWorkbookPage(request, env) {
  const url = new URL(request.url);
  const seg = url.pathname.split('/').filter(Boolean); // ['workbook', ...]
  if (seg.length === 2 && seg[1] === 'new') {
    const name = slugify(url.searchParams.get('name'));
    const token = (name ? name + '-' : '') + randomPart(10);
    return Response.redirect(new URL(`/workbook/${token}/`, url).toString(), 302);
  }
  if (seg.length === 2 && TOKEN.test(seg[1])) {
    if (!url.pathname.endsWith('/')) return Response.redirect(new URL(url.pathname + '/', url).toString(), 301);
    let res = await env.ASSETS.fetch(new Request(new URL('/workbook/', url).toString(), request));
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      res = await env.ASSETS.fetch(new Request(new URL(res.headers.get('location'), url).toString(), request));
    }
    return res;
  }
  return null;
}
