const eventPath = '/api/site-event';
const guidePath = '/pdf-guide.pdf';
const sources = new Set(['direct_or_unknown', 'internal', 'other', 'youtube', 'tiktok', 'instagram', 'facebook', 'linkedin', 'google', 'newsletter', 'test']);
const placements = new Map([
  ['page_view', new Set(['home', 'guide', 'privacy', 'terms'])],
  ['pdf_click', new Set(['header', 'bento', 'footer_cta', 'guide'])],
  ['todoist_click', new Set(['bento', 'walkthrough', 'footer_cta'])],
  ['focus_start', new Set(['hero'])],
  ['focus_complete', new Set(['hero'])],
  ['workbook_sample_open', new Set(['workbook'])],
  ['workbook_checkout_click', new Set(['workbook'])],
]);

function record(env, url, event, placement, source) {
  // Local and hosted previews must never write into production reporting.
  if (url.origin !== 'https://procrastination-fix.com') return;
  try {
    env.SITE_EVENTS.writeDataPoint({ indexes: [event], blobs: [event, placement, source] });
  } catch (error) {
    console.error('Site analytics write failed', error);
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
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== eventPath) {
      const response = await env.ASSETS.fetch(request);
      if (url.pathname === guidePath && request.method === 'GET' && response.status === 200 &&
          !request.headers.has('Range') && !respectsOptOut(request)) {
        record(env, url, 'pdf_served', 'guide', 'direct_or_unknown');
      }
      return response;
    }

    if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
    if (request.headers.get('Origin') !== url.origin) return new Response(null, { status: 403 });
    if (respectsOptOut(request)) return new Response(null, { status: 204 });

    const event = await readEvent(request);
    if (!event || !placements.get(event.name)?.has(event.placement) || !sources.has(event.source)) {
      return new Response(null, { status: 400 });
    }
    record(env, url, event.name, event.placement, event.source);
    return new Response(null, { status: 204 });
  },
};
