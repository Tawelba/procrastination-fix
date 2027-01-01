(() => {
  if (navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;

  const pageNames = { '/': 'home', '/7-day-procrastination-guide/': 'guide', '/workbook/': 'workbook', '/focus-journey/': 'focus_journey', '/start-when-overwhelmed/': 'article_overwhelmed', '/stop-procrastinating-on-assignments/': 'article_student', '/perfectionism-at-work/': 'article_work', '/privacy-policy/': 'privacy', '/terms/': 'terms' };
  const knownSources = ['youtube', 'tiktok', 'instagram', 'facebook', 'whatsapp', 'linkedin', 'google', 'newsletter', 'test'];
  const tagged = new URLSearchParams(location.search).get('utm_source')?.toLowerCase();
  let source = 'direct_or_unknown';
  if (knownSources.includes(tagged)) {
    source = tagged;
  } else if (document.referrer) {
    const referrer = new URL(document.referrer);
    const host = referrer.hostname;
    const matches = (domain) => host === domain || host.endsWith('.' + domain);
    const domains = {
      youtube: ['youtube.com', 'youtu.be'],
      tiktok: ['tiktok.com'],
      instagram: ['instagram.com'],
      facebook: ['facebook.com', 'fb.com'],
      whatsapp: ['whatsapp.com', 'wa.me'],
      linkedin: ['linkedin.com'],
      google: ['google.com', 'google.com.gh'],
    };
    if (referrer.origin === location.origin) {
      // Preserve a recognized campaign on the next same-origin page without cookies,
      // storage, URL rewrites, or transmitting the referrer itself.
      const previousSource = referrer.searchParams.get('utm_source')?.toLowerCase();
      source = knownSources.includes(previousSource) ? previousSource : 'internal';
    } else {
      source = Object.keys(domains).find((key) => domains[key].some(matches)) || 'other';
    }
  }

  function send(name, placement) {
    const body = JSON.stringify({ name, placement, source });
    if (!navigator.sendBeacon?.('/api/site-event', body)) {
      fetch('/api/site-event', { method: 'POST', body, keepalive: true }).catch(() => {});
    }
  }

  const page = pageNames[location.pathname];
  if (page) send('page_view', page);
  document.addEventListener('focus-session-start', () => send('focus_start', 'hero'));
  document.addEventListener('focus-session-complete', () => send('focus_complete', 'hero'));
  document.addEventListener('focus-milestone', event => { if ([5, 10, 15, 20, 25].includes(event.detail)) send('focus_milestone', 'focus_' + event.detail); });
  document.addEventListener('focus-journey-complete', () => send('focus_journey_complete', 'hero'));
  document.addEventListener('focus-journey-resume', () => send('focus_journey_resume', 'hero'));

  function trackLink(event) {
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest('a[data-site-event]');
    if (link) send(link.dataset.siteEvent, link.dataset.sitePlacement);
  }
  document.addEventListener('click', trackLink);
  document.addEventListener('auxclick', (event) => {
    if (event.button === 1) trackLink(event);
  });
})();
