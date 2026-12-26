# Codex project instructions

## Working copy and change control

- Use the canonical source Git checkout, not archived previews, old paths, or live infrastructure. Verify Git root, origin and status before starting; preserve the owner's existing edits.
- Read the project release workflow and relevant deployment/history documents. Do not bypass established safeguards or create an alternative deployment system.
- Keep credentials, .env/.dev.vars, private records, backups, local Cloudflare state, generated build output and unapproved assets out of Git. Never force-add ignored files. Do not disclose credentials or private data in reports.
- Develop locally, use isolated synthetic fixtures and preview on loopback. Never test writes against production. Run appropriate regression tests and show the owner meaningful UI changes on desktop/mobile before deployment.
- Review the exact changes and staged paths. Commit approved source changes, push to the existing GitHub main when authorized, and verify the remote hash. No force pushes; no deployment on a review-only request or on every commit.
- Use scripts/Prepare-CloudflareRelease.ps1 for a local, non-deploying check of the candidate. A rehearsal using a dirty worktree is not proof of a committed candidate; rerun without -Rehearsal after commit/push. Keep immutable commit and Cloudflare version IDs distinct.
- Deploy only on the owner's explicit authorization (including "deploy after tests pass"), after confirming live target, tests, rollback readiness and any relevant data recovery. Execute the normal release procedure on the owner's behalf; never ask for routine commands to be run manually.
- Verify the real live entry point, version, functionality and security boundaries; investigate failures rather than bypassing them. Record accurate source-safe release notes, test evidence, live version and outstanding issues. Push verified notes without another deployment.

## Procrastination Fix

- Canonical repository: C:\Users\rizwe\Tawelba-Projects\Procrastination-Fix; origin Tawelba/procrastination-fix. Read DEVELOPMENT-WORKFLOW.md and ASTRO-CLOUDFLARE-DEPLOYMENT-GUIDE.md.
- Use npm run verify to check Astro source, generated pages, links, PDF and privacy-safe analytics tests. Use local preview for testing; do not emit test analytics or subscribe real visitors in production.
- Preserve the approved green/gold light/dark design, timer, free guide and five-page workbook sample, correct price and Payhip checkout, tracked offer-specific links, privacy disclosures, no visitor IDs, and existing affiliate disclosures. Keep private/fillable paid originals, drafts and review copies out of the public build unless expressly approved. Inspect dist before release.
- The approved live release command remains npm run deploy. Verify the intended custom domain, Cloudflare version, actual public pages/PDF assets, guide/workbook deep links and checkout destination without purchasing or changing third-party listings. Do not alter scheduled social media posts, publish KDP drafts, spend credits, or modify Payhip in a site release.
