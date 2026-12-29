# Procrastination Fix — system design and resilience review (29 December 2026)

Scope: canonical source baseline `4d17b8ff3f7118e96b9a290833790a06d1afed50`. All load and failure tests invoke the actual Worker handler locally with fictional analytics labels and mock bindings. No requests are made to the public site, payment providers, mailing lists, account records, or production analytics. This review does not authorize deployment.

## 1. Architecture and costs

- Astro generates seven static HTML pages. Cloudflare serves static assets; the Worker runs first only for `/api/site-event` and the public guide PDF. There is no application database or user account needed to use the timer, guide, sample, or checkout links.
- The timer uses browser-local progress storage; malformed data, unavailable storage, and conflicting changes in another tab are handled. Paused or closed time is not credited. The direct checkout links do not depend on the analytics API; the paid workbook is fulfilled by the selected marketplace.
- Analytics stores coarse fixed event categories and aggregate source/placement labels only, no IP or identity keys. Shared per-Cloudflare-location rate budget: 120 events/minute. The opt-out, same-origin, request-size, event allowlist, preview isolation, fail-closed budget and protective-header checks remain in place.
- The baseline built 33 public assets (2,661,103 total bytes, not per-page transfer). Homepage HTML is 28,705 bytes, guide PDF 203,574 bytes, five-page sample PDF 1,039,075 bytes, timer script 12,147 bytes and event script 2,841 bytes. Existing PDF allowlist protects paid originals. Redis, a separate load balancer, a job queue, SQL indexes or additional servers would add complexity and cost without addressing an identified bottleneck.

## 2. Measured bottleneck

The free guide previously awaited its optional rate-limit and analytics operation before returning the asset. Ordinary errors were caught, but a slow binding still delayed the PDF. The candidate passes that bounded promise to the existing Worker execution context (`ctx.waitUntil`) so the actual asset response is independent of the analytics latency. The analytics endpoint itself still awaits its decision and returns the same 204, 429 or 503 status. No payment, page, pricing, privacy, routing, rate-limit, analytics schema or timer changes.

Cloudflare official guidance: https://developers.cloudflare.com/workers/runtime-apis/context/ (use waitUntil for independent background work after a response; it is time bounded, and optional analytics may be lost during outages). No new binding or service is required.

## 3. Repeatable paired load test

Run `node scripts/resilience-benchmark.mjs` from the source checkout. These are median 95th-percentile local response-body completion times from three paired, alternating-order trials on the same real 203,574-byte public PDF with a deliberately injected 250 ms limiter delay. They include local mock/byte hashing overhead; they are not internet download timings or production throughput claims. Every served body was SHA-256 checked.

| Simulated concurrent requests | Baseline PDF p95 | Candidate PDF p95 | Recorded analytics |
| --- | ---: | ---: | ---: |
| 1 PDF | 258.8 ms | 2.4 ms | 1 |
| 50 PDFs | 312.8 ms | 56.3 ms | 50 |
| 100 PDFs | 357.0 ms | 111.0 ms | 100 |
| 100 PDFs + 100 analytics POSTs | 351.8 ms | 100.5 ms | 120 (shared maximum) |
| 100 PDFs, delayed limiter outage | 374.9 ms | 93.6 ms | 0 |

All 2,106 PDF bodies across baseline and candidate trials matched exactly. In the mixed batch, the observed 20 analytics POSTs returned 204 and 80 were rate limited, both before and after; 100 PDFs succeeded. Concurrent order is not a guaranteed quota allocation. The candidate still observes the same anonymous budget and never retries missing or failed analytics indefinitely.

## 4. Regression and release readiness

Baseline: full npm verification passed 26 tests, seven HTML pages, 103 local links/assets, PDF allowlist and Astro diagnostics. Two deterministic new regressions reproduced the slow-binding defect before the patch and passed afterward: the original PDF response is returned before the delayed decision, then permitted analytics completes; delayed denial, malformed decision, rejection and write failure do not interrupt delivery. Existing tests cover GPC/DNT, preview isolation, ranges/HEAD and analytics budget, browser fallback, anonymous marketplace attribution, focus progress and public sample navigation.

Before activation: local rehearsal with the complete suite and Wrangler dry-run; compare generated public assets to the baseline. Then, only after owner approval, commit/push reviewed source and verify clean main, re-prepare from the exact commit, check previous live version and rollback availability, deploy through the established release workflow and verify live assets without artificial production analytics or purchases. No changes to marketplace prices, social campaigns, or paid services.


Candidate rehearsal: all 28 regression tests passed, 7 HTML pages and 103 local links/assets verified; Astro reported no errors or warnings and Wrangler dry-run succeeded with only the same three existing bindings. Compared SHA-256 hashes of every generated public file before and after: all 33 files (2,661,103 bytes total) match; no added or removed public files. The interface and actual PDF contents are unchanged. No deployment was performed.
