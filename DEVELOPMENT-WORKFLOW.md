# Procrastination Fix development workflow

| Phase | Tool or owner | What to produce |
| --- | --- | --- |
| Audit the existing application | UI/UX Pro Max and Codex | Review the live site, source, and earlier decisions. Record observed issues on desktop and mobile. |
| Generate a design system | UI/UX Pro Max Python engine | Run the bundled engine with the product query. Keep its output distinct from recommendations made for this site. |
| Discover components | 21st MCP | Shortlist visual references that fit the design. Get approval before retrieving paid component code. |
| Create mockups | UI/UX Pro Max and 21st MCP with Codex | Show desktop and mobile concepts. Use side-by-side previews when comparing visual options. |
| Review and approve | Project owner | Confirm the design before implementation. |
| Implement and test | ChatGPT or Codex | Build the approved design and run `npm run verify`. Test desktop and mobile in light and dark mode. Verify the timer, guide, workbook, and affiliate walkthrough on the preview. |
| Deploy and verify | Codex after successful testing and deployment approval | Verify the public site, record the Cloudflare version, and compare the live assets with the committed build when syncing GitHub. |

## Timer-first redesign

The owner selected the teal-and-gold homepage palette after comparing it with the existing purple palette on the same timer-first layout. The redesign keeps the free guide and workbook accessible and makes **Plan your next three tasks** easier to find after a session. It leads to the on-site walkthrough, which contains one tracked button using the verified Todoist referral URL and its accompanying commission disclosure.

Cloudflare Worker version `cb904094-acda-4a68-8d89-a25786a2b4b9` was deployed on 21 December 2026. Live checks covered the desktop layout at 1280 px, the mobile layout at 390 px in both themes, the post-session path, and the referral redirect to Todoist. The palette comparison page was local to the preview.


## Source-first Cloudflare release workflow (2026-12-26)

Canonical source: `C:\Users\rizwe\Tawelba-Projects\Procrastination-Fix`; GitHub `Tawelba/procrastination-fix` (main); live domain `https://procrastination-fix.com/`.

1. Verify Git root, origin, status and the live Cloudflare Worker version. Read earlier workflow and deployment guides. Preserve user edits and existing brand decisions.
2. Develop only in the canonical checkout. Preview on loopback and verify both themes, desktop/mobile, timer and relevant guide/workbook journeys. Use synthetic analytics fixtures and never real mailing-list signups or purchases.
3. Run `npm run verify` and the local bundle rehearsal `pwsh -NoProfile -File scripts/Prepare-CloudflareRelease.ps1 -Rehearsal`. Inspect output pages and public assets; paid/private masters must not be exposed. A rehearsal may include uncommitted files and does not establish a committed release.
4. Review staged source and public assets, commit approved changes, push when authorized, and check actual origin/main with `git ls-remote origin refs/heads/main`. Rerun `pwsh -NoProfile -File scripts/Prepare-CloudflareRelease.ps1` on clean main. It verifies the remote-tracking ref, runs the full verify command and Wrangler dry-run, and records local hashes and commit identity in Release-Staging. No deploy occurs.
5. On explicit release approval, verify the Cloudflare account, Worker, domain, bindings, prior version and rollback readiness. Deploy with the existing `npm run deploy`. Keep analytics anonymous, preserve domain and current restrictions, and never modify payment providers, mailing lists or social media scheduling in this step.
6. Verify the real public site after deployment: root, guide, workbook anchor, five-page sample, privacy and terms, relevant headers, both themes/mobile, checkout link and affiliate disclosures. Check actual deployed Worker version and relevant asset hashes against the build; use non-mutating verification (no real purchases or analytics test traffic). If any check fails, stop and review the previous known-good Worker version; no rollback or binding changes without appropriate approval.
7. Write the verified version, exact source commit, test evidence, public link/asset results and any unresolved items into the tracked deployment history. Commit and push source-safe notes; documentation alone does not require a new deployment.

No watcher or automatic deployment on each commit. Approval to review or preview is not approval to publish.

## Social share cards and dedicated workbook landing page (2026-12-27)

- Owner approved three matching 1200 x 630 JPEG cards (homepage, free guide and premium workbook), then explicitly approved commit, push and deployment.
- Implementation commit: c98e1be68cbf9124ee196302a7a961cefe67cfa5; verified on origin/main. All 14 analytics tests, six HTML pages, 80 local links/assets, PDF allowlist, type check and Wrangler dry-run passed. Isolated 390px mobile and 1280px desktop light/dark browser checks passed, including measured minimum 4.5:1 sample-button text contrast. Private/paid PDFs are not included.
- Public routes: root, /7-day-procrastination-guide/, /workbook/. Each uses its own Open Graph/Twitter title, description and JPEG; the old image URL is updated; the original /#workbook link still works. New workbook route presents the sample button directly below the title and preserves the Payhip checkout, GH₵99 price, and anonymous campaign attribution.
- Deployed via npm run deploy at 2026-12-27 10:34 UTC: Cloudflare Worker version 6906f9d5-6e33-493e-8128-c44eec38259d at 100%; deployment be78ffe6-3cfd-474b-b63b-cad249e56b87. Previous known-good version before the campaign release: 4629caf8-49a0-415f-b133-62a133ad3ce4. An equivalent build was also activated after the source push (d80fe387-0b2d-47ed-b5de-0548e7e008f6).
- Live read-only checks: all three HTML pages matched the committed build after excluding identified Cloudflare edge-added scripts and their newline; three image SHA-256 hashes, legacy social image and site-events.js matched exactly. Both public PDFs, privacy and terms returned HEAD 200; old workbook anchor present; analytics HEAD returned 405 with Allow POST, CSP and no-store. No production analytics test writes, purchases, account changes, or social posts performed. WhatsApp app rendering/cache remains subject to the platform; use fresh URLs.


## Focus Journey and green/gold emblem (2026-12-27)

- Owner approved the interactive design, integrated preview, new header mark/favicon, and explicitly approved commit, push and deployment.
- Implementation commit: d25d512eb45b41afadafcee76710946ed04fe12c, verified on origin/main. Focus sessions now accumulate actual elapsed timer minutes toward a 25-minute journey in five 5-minute milestones. Pause/return preserves progress; reopening pauses the timer and does not credit closed time. Completed goals remain on the same browser; clear saved progress is available. Reflection and next step stay browser-local. No accounts, simulation button, identity tracking or additional database.
- Anonymous analytics now count five fixed focus_milestone placements (focus_5 through focus_25), focus_journey_complete, focus_journey_resume and workbook_journey_click; keep these distinct from session starts/completions, actual sample opens and checkout clicks. GPC/DNT, accepted fixed labels, origin checks, and the existing shared rate limit are retained. No individual journey or conversion attribution is possible from aggregate counts.
- Logo: approved teal/gold checkmark and mint ring as a compact vector. Header reused on homepage, guide and workbook. All pages reference the new /brand-mark.svg as favicon, and /favicon.svg returns the same image; browser cache can retain an old tab icon until refreshed.
- Tests: 24 timer/analytics tests passed; Astro check zero errors/warnings/hints, six pages, 85 local links/assets, CSP-safe scripts, PDF allowlist and protected analytics headers. Local desktop/mobile 390px light/dark and actual short timer pause/reload verified (04:56 remaining unchanged); workbook CTA opened the local workbook page. No production test events or purchase.
- Clean source release preparation passed; on 2026-12-27 21:48 UTC, npm run deploy deployed Cloudflare version 7ecbaed8-dd9a-4eaf-a322-9b660b391303 (deployment 51922add-f401-4506-94b2-b45221db4eab) 100% on existing custom domain. Confirmed prior rollback point d7277dc2-ba03-4041-8c51-e74fd1a220a4. No production DB migration.
- Public read-only verification: all five HTML routes contain the new favicon, three offer routes contain the brand mark, homepage contains journey progress and workbook CTA with no simulation control. Both icon SVGs, focus-session.js, site-events.js and three social card images match local build SHA256 exactly. Both PDF HEAD requests 200, analytics HEAD 405 with CSP and no-store. No test analytics, third-party changes, or social posts. Final logo-specific browser visual review was unavailable during the release; verified deployed SVG and rendered markup directly.

## Focus Journey visual fidelity refinement (2026-12-27)

- Owner confirmed that the established Inter Variable font family, heading size, weight and tracking must stay unchanged; approved clock badge, three-step explanation and shield/privacy notice, then explicitly requested live deployment without another review round.
- Implementation commit 82d20cf10e83d526e178b6d0caf69c72886e2eef verified on origin/main. Hero keeps 36/48/72px responsive size, weight 900 and -.055em tracking; step descriptions and complete privacy notice appear beside the focus card on desktop and below it on mobile, keeping the timer accessible. Decorative inline SVG icons are hidden from assistive technology. Timer, milestones, saved state, analytics, branding, free sample and pricing remain unchanged.
- UI/UX Pro Max icon search "decorative icon aria hidden" confirmed outline icon semantics. Actual local Brave visual/computed checks at 1536px and 390px in both themes passed; no horizontal overflow. Astro check 0 errors/warnings/hints, all 24 tests, six rendered pages, 84 links/assets, preview cue and heading invariants, PDF allowlist and clean release rehearsal/Wrangler dry-run passed.
- Deployed with npm run deploy at 22:13 UTC. Active Cloudflare version ac84b307-4f2a-4896-a40d-bb7896dce29a at 100% as of 22:13:26 UTC, prior known-good version ec9de44f-9390-4a3c-b351-5be7fd70d238. Public homepage HTTP 200 and all approved visual markers confirmed; stylesheet, brand SVG, focus-session and analytics JS match local SHA256. Workbook, guide, privacy and terms routes, both PDF HEAD requests, sample and checkout links confirmed. Live visual consistency established by local browser review and identical deployed CSS/HTML markers; no production test events or purchases. No paid materials or private records exposed.

## Competitor-informed wording refinement (2026-12-27)

- Owner approved the five copy improvements after reviewing the Dec 27 competitive research, and requested direct live deployment without another review. Original typography, palette, layout, privacy notice, focus state, analytics labels, offer destinations, GHc99 price and workbook assets retained.
- Implementation commit 6a44a2a4acdac8bcebe498a179fd3216ba0fbded synced with origin/main. Homepage now connects emotionally to starting barriers, asks visitors to try five minutes, explains prioritization, specifies when/where to start with a practical example, and invites reflection without an all-or-nothing promise. Workbook copy explains use and both 46-page editions; free sample link is next to checkout, with the standalone early preview button retained. Guide invitation is consistent and ungated; optional reminders remain separate.
- Astro check 0 errors/warnings/hints; 24 regression tests, six pages, 85 local links/assets, icon and type-scale invariants, public PDF allowlist, clean release preparation and Wrangler dry-run all passed. Local Brave desktop dark and mobile light checks showed both sample and checkout controls without horizontal overflow; standalone workbook desktop light verified.
- Normal npm run deploy returned version 265afe98-5cc9-437c-89a8-e995d4ea8d7b; Worker Builds also deployed the same source. At 22:24:11 UTC active version bd8dbc5b-f0f7-4cbf-8aff-2818bdc618b4 was 100%; previous known-good rollback version 04b725e9-8c53-4388-85a8-a22c0b0fe925. All three public changed HTML pages return HTTP 200 and the generated page content matches exactly before and after Cloudflare's injected analytics script, which is inserted before closing body. Both free PDFs return HTTP 200 on HEAD. No actual purchase or production test event.
