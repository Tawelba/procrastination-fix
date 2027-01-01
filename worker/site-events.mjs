const eventPath = '/api/site-event';
const guidePath = '/pdf-guide.pdf';
const sources = new Set(['direct_or_unknown', 'internal', 'other', 'youtube', 'tiktok', 'instagram', 'facebook', 'whatsapp', 'linkedin', 'google', 'newsletter', 'test']);
const placements = new Map([
  ['page_view', new Set(['home', 'guide', 'workbook', 'focus_journey', 'article_overwhelmed', 'article_student', 'article_work', 'privacy', 'terms'])],
  ['pdf_click', new Set(['header', 'bento', 'footer_cta', 'guide'])],
  ['todoist_click', new Set(['bento', 'walkthrough', 'footer_cta'])],
  ['focus_start', new Set(['hero'])],
  ['focus_complete', new Set(['hero'])],
  ['focus_milestone', new Set(['focus_5', 'focus_10', 'focus_15', 'focus_20', 'focus_25'])],
  ['focus_journey_complete', new Set(['hero'])],
  ['focus_journey_resume', new Set(['hero'])],
  ['workbook_journey_click', new Set(['focus_journey'])],
  ['workbook_sample_open', new Set(['workbook'])],
  ['workbook_checkout_click', new Set(['workbook', 'workbook_whop', 'workbook_gumroad'])],
]);

// Anonymous, per-Cloudflare-location budget. No IP address, visitor ID, or
// other user attribute is used as a key or written to analytics or our logs.
const analyticsBudgetKey = 'procrastination-fix:anonymous-events:v1';
const apiHeaders = {
  'Cache-Control': 'no-store',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; script-src-attr 'none'; style-src 'self'; style-src-attr 'none'; img-src 'self' data:; font-src 'self'; connect-src 'self'; media-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'; frame-src 'none'; frame-ancestors 'none'; worker-src 'none'; manifest-src 'self'; upgrade-insecure-requests",
  'Strict-Transport-Security': 'max-age=31536000',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'X-Permitted-Cross-Domain-Policies': 'none',
};

function apiResponse(status, headers = {}) {
  return new Response(null, { status, headers: { ...apiHeaders, ...headers } });
}

async function record(env, url, event, placement, source) {
  // Local and hosted previews must never use production quotas or reporting.
  if (url.origin !== 'https://procrastination-fix.com') return 'preview';
  try {
    // Skip recording if the budget cannot be enforced. A missing or failing
    // binding must not turn analytics into an unbounded write endpoint.
    const decision = await env.SITE_EVENT_RATE_LIMITER.limit({ key: analyticsBudgetKey });
    if (!decision || typeof decision.success !== 'boolean') return 'unavailable';
    if (!decision.success) return 'limited';
    env.SITE_EVENTS.writeDataPoint({ indexes: [event], blobs: [event, placement, source] });
    return 'recorded';
  } catch {
    // Do not log exception details, request attributes, or submitted bodies.
    return 'unavailable';
  }
}

function respectsOptOut(request) {
  return request.headers.get('Sec-GPC') === '1' || request.headers.get('DNT') === '1';
}

async function readEvent(request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const bytes = new Uint8Array(256);
  let offset = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (offset + value.length > bytes.length) {
        await reader.cancel();
        return null;
      }
      bytes.set(value, offset);
      offset += value.length;
    }
    return JSON.parse(new TextDecoder().decode(bytes.subarray(0, offset)));
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname !== eventPath) {
      const response = await env.ASSETS.fetch(request);
      if (url.pathname === guidePath && request.method === 'GET' && response.status === 200 &&
          !request.headers.has('Range') && !respectsOptOut(request)) {
        // The asset response must not depend on the optional analytics budget.
        // Keep the bounded, anonymous recording alive after the response.
        const telemetry = record(env, url, 'pdf_served', 'guide', 'direct_or_unknown');
        if (ctx?.waitUntil) ctx.waitUntil(telemetry);
        else await telemetry; // Non-Worker test harnesses without an execution context.
      }
      return response;
    }

    if (request.method !== 'POST') return apiResponse(405, { Allow: 'POST' });
    if (request.headers.get('Origin') !== url.origin) return apiResponse(403);
    if (respectsOptOut(request)) return apiResponse(204);

    const event = await readEvent(request);
    if (!event || typeof event !== 'object' || Array.isArray(event) ||
        Object.keys(event).length !== 3 || !placements.get(event.name)?.has(event.placement) || !sources.has(event.source)) {
      return apiResponse(400);
    }
    const result = await record(env, url, event.name, event.placement, event.source);
    if (result === 'limited') return apiResponse(429, { 'Retry-After': '60' });
    if (result === 'unavailable') return apiResponse(503);
    return apiResponse(204);
  },
};
