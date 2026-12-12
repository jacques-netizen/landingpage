// Worker entry. Handles the upload API and media streaming; everything else
// (index.html, /admin, /talent, images) is served from static assets.
import { handleRunItBakApi, handleRunItBakPage } from './lib/runitbak.js';
import { handleOnboarding } from './lib/onboarding.js';
import { handleBlueprintApi } from './lib/blueprint.js';
import { handleWorkbookApi, handleWorkbookPage } from './lib/workbook.js';
import { runSequence } from './lib/sequence.js';
import { handleUpload, handleList, handleMedia, handleNotify, handleBrandSheet, handleCampaign, handleCampaignList, handleCampaignImport, handleCampaignBanner, pullCampaignCSV, handleWhopProbe, handleThumbTest, handleResolveThumbs, handleImageProxy, resolveStoredThumbnails } from './lib/handlers.js';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === '/api/upload') return handleUpload(request, env);
    if (path === '/api/list') return handleList(request, env);
    if (path === '/api/notify') return handleNotify(request, env);
    if (path === '/api/brandsheet') return handleBrandSheet(request, env, ctx);
    if (path === '/api/campaign') return handleCampaign(request, env);
    if (path === '/api/campaigns') return handleCampaignList(request, env);
    if (path === '/api/campaign/import') return handleCampaignImport(request, env, ctx);
    if (path === '/api/campaign/banner') return handleCampaignBanner(request, env);
    if (path === '/api/campaign/whop') return handleWhopProbe(request, env);
    if (path === '/api/campaign/thumbtest') return handleThumbTest(request, env);
    if (path === '/api/campaign/resolve') return handleResolveThumbs(request, env);
    if (path === '/api/img') return handleImageProxy(request, env);
    if (path.startsWith('/v/')) return handleMedia(request, env);
    if (path.startsWith('/api/runitbak/')) return handleRunItBakApi(request, env);
    // Brand workbook (one private link per client). Page in workbook/, code in lib/workbook.js.
    if (path.startsWith('/api/workbook/')) return handleWorkbookApi(request, env);
    if (path.startsWith('/workbook/') && path !== '/workbook/') {
      const wb = await handleWorkbookPage(request, env);
      if (wb) return wb;
    }
    // The Athlete Income Blueprint opt-in (Chris Bak). Pages in blueprint/,
    // settings in lib/blueprint-config.js. On a blueprint.* host the root is the opt-in.
    if (path.startsWith('/api/blueprint/')) return handleBlueprintApi(request, env, ctx);
    if (url.hostname.startsWith('blueprint.') && path === '/') {
      return env.ASSETS.fetch(new Request(new URL('/blueprint/', request.url).toString(), request));
    }
    // Client onboarding form, its admin page and API all live under /onboarding.
    // On onboarding.maisondelites.com the form sits at the root instead:
    //   /<token> -> the form, /admin -> admin, / -> the main site.
    // Answered on every host, before the campaigns.* slug routing.
    if (path === '/onboarding' || path.startsWith('/onboarding/')) return handleOnboarding(request, env, ctx);
    if (url.hostname.startsWith('onboarding.')) {
      if (path === '/') return Response.redirect('https://maisondelites.com', 302);
      if (!path.slice(1).includes('.')) {
        const inner = new URL(request.url);
        inner.pathname = '/onboarding' + path;
        return handleOnboarding(new Request(inner.toString(), request), env, ctx);
      }
    }
    if (path === '/runitbak' || path.startsWith('/runitbak/') || (path === '/' && url.hostname.startsWith('runitbak.'))) return handleRunItBakPage(request, env);

    // On the booking subdomain (book.*), the root IS the calendar.
    if (url.hostname.startsWith('book.') && path === '/') {
      return Response.redirect(new URL('/book', request.url).toString(), 302);
    }

    // Client reports on reports.maisondelites.com:
    //   /<report>/  -> /reports/<report>/ in the repo (e.g. reports/winnerman-week-1/)
    //   /           -> the main site (no public list of reports)
    // Site-wide root files (favicons, robots.txt) fall through to the assets.
    if (url.hostname.startsWith('reports.')) {
      const ROOT_FILES = new Set(['/favicon.ico', '/favicon-32.png', '/apple-touch-icon.png', '/robots.txt']);
      if (path === '/') return Response.redirect('https://maisondelites.com', 302);
      if (!ROOT_FILES.has(path)) {
        const last = path.split('/').pop();
        // Folder pages need the trailing slash so their relative img/ paths resolve.
        if (!path.endsWith('/') && !last.includes('.')) {
          return Response.redirect(new URL(path + '/' + url.search, url).toString(), 301);
        }
        const target = path.startsWith('/reports/') ? path : '/reports' + path;
        let res = await env.ASSETS.fetch(new Request(new URL(target, url).toString(), request));
        if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
          res = await env.ASSETS.fetch(new Request(new URL(res.headers.get('location'), url).toString(), request));
        }
        return res;
      }
    }

    // Per-client campaign dashboards on campaigns.maisondelites.com:
    //   /<slug>        -> that client's dashboard
    //   /<slug>/admin  -> that client's editor
    //   /              -> a branded placeholder (no public client list)
    // The dashboard/admin pages read the slug from the URL and call the API with
    // ?client=<slug>. Reserved words and real files fall through to the assets.
    if (url.hostname.startsWith('campaigns.')) {
      const RESERVED = new Set(['api', 'v', 'img', 'dashboard', 'campaign-admin', 'campaign-hub', 'book', 'booked', 'admin', 'assets', 'favicon.ico', 'robots.txt']);
      const seg = path.split('/').filter(Boolean);
      // Request the trailing-slash directory form (e.g. "/dashboard/"), not the
      // literal "/dashboard/index.html" — Cloudflare's static-asset handler
      // redirects requests for the literal index.html path (stripping it back
      // to "/dashboard"), and forwarding that redirect to the browser would
      // wipe out the client slug from the URL, always landing on the default.
      // asResponse() is a second safety net: if anything still comes back as a
      // redirect, follow it here instead of ever exposing it to the browser.
      async function asResponse(p) {
        let res = await env.ASSETS.fetch(new Request(new URL(p, url).toString(), request));
        if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
          res = await env.ASSETS.fetch(new Request(new URL(res.headers.get('location'), url).toString(), request));
        }
        return res;
      }
      if (seg.length === 0) return asResponse('/campaigns/');
      // /admin -> operator hub listing every client
      if (seg.length === 1 && seg[0] === 'admin') return asResponse('/campaign-hub/');
      const looksLikeFile = seg[seg.length - 1].includes('.');
      if (!looksLikeFile && !RESERVED.has(seg[0])) {
        if (seg.length === 1) return asResponse('/dashboard/');
        if (seg.length === 2 && seg[1] === 'admin') return asResponse('/campaign-admin/');
      }
    }

    // Static site (served by the assets binding).
    return env.ASSETS.fetch(request);
  },

  // Cron trigger (see wrangler.toml). Pulls the campaign CSV source, if one is
  // configured via the CAMPAIGN_CSV_URL var, and refreshes the dashboard data.
  async scheduled(event, env, ctx) {
    // Refresh from a CSV source if configured, and fill in any thumbnails that
    // didn't resolve at publish time — so every tile self-heals within the cron
    // interval.
    ctx.waitUntil((async () => {
      await pullCampaignCSV(env);
      await resolveStoredThumbnails(env);
      // Client email sequence: form reminders and weekly check-in alerts.
      try { await runSequence(env); } catch (e) { console.error('sequence', e); }
    })());
  },
};
