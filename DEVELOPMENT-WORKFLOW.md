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
