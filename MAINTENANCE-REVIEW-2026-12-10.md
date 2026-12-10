# Maintenance changes for review

Branch: `maintenance/audit-2026-12-10`, based on GitHub main `a9feea9`. Production has not been changed. The preserved source backup remains in ignored `.local-audit/source-before-fixes-2026-12-10/`.

Follow-up on 10 December: authenticated PartnerStack verification confirmed that the original referral link belongs to the account but targets the affiliate programme page. Activated the programme-recommended customer-homepage link `https://get.todoist.io/4ho427mf6tge-H`, confirmed its customer destination in a browser, and observed its click counter increase after the test visit. Both site links now share this URL through `src/config/affiliate.ts`, with visible affiliate disclosures and `sponsored` link attributes. Privacy/terms copy is aligned. This supersedes the temporary non-affiliate homepage change described below. Commission conversion/payment has not been tested; no purchase, signup, push or deployment was performed. Account-specific commercial details are retained only in the ignored local verification receipt.

## Dependencies

Updated installed Astro 7.1.3 → 7.4.14, MDX 7.0.2 → 7.0.8, Tailwind and its Vite plugin 4.3.2 → 4.3.5, Astro check 0.9.9 → 0.9.12, Wrangler 4.110.0 → 4.172.1, and transitive dependencies including Vite 8.4.2. TypeScript remains 6.0.3; no unrelated major migration was attempted. Removed stale fast-uri/sharp overrides; patched transitive versions are resolved in the lockfile. Raised manifest minimums to the selected patched direct versions. Added locally served variable Inter 5.3.1. Node is pinned to 24.18.0, matching the validation environment and satisfying Astro's >=22.23.4 requirement.

Final npm audit: **0 critical, 0 high, 5 moderate**, down from the initial 1 critical, 16 high, 2 moderate package entries. The remaining entries are Astro, MDX, SVGO, css-select and css-what, representing an inherited SVG parser/selector chain. Current SVGO 4.1.0 still declares css-what ^7; patched css-what is 8.1+. npm proposes downgrading Astro to 5.15.9. Neither that framework downgrade nor a cross-major parser override was applied. No user-supplied SVG optimization flow was found in this static site. The dependency risk remains and should be revisited when upstream releases a compatible patch. Audit JSON is saved under ignored `.local-audit/`.

## Visitor-facing changes

- Both guide buttons download the existing PDF directly; no email or Google Form step. Footer contact uses the email already published in the privacy policy.
- Todoist buttons use the authenticated, account-issued customer-homepage referral link. The previous referral URL resolved to an affiliate-program page. Nearby affiliate disclosures, sponsored attributes and legal copy identify the referral relationship.
- The focus card is explicitly an example with a suggested 25-minute session. It tells visitors to use their own timer and invite a friend; no connected partner or working onsite timer is implied.
- Mobile/tablet navigation stays visible. Additional hero spacing prevents crowding below the header. A keyboard skip link reaches main content.
- Theme-aware links and status labels replace the low-contrast colors. The light hero gradient is darker for text legibility. Inter is bundled rather than relying on installation on the visitor's device.
- Added favicon, sitemap and robots.txt sitemap reference. Error page robots metadata is `noindex, follow`; the 404 page is excluded from the sitemap.

## Operations and tests

The old deployment guide is marked historical, the current guide uses `npm ci` and `npm run verify`, and the Node guidance is updated. Backup files are ignored by Git; deployment still publishes only `dist/`.

Validation completed:

- `npm run verify`: Astro diagnostics over 22 files, zero errors/warnings/hints; static build passed; four HTML pages and sitemap generated.
- Build verification passed for 33 local links/assets, anchor targets, PDF signature, sitemap entries, robots declaration, CSP-compatible external scripts and 404 indexing metadata.
- Local HTTP smoke checks: homepage, privacy, terms, PDF, favicon, sitemap, robots and theme scripts return 200; nonexistent path returns 404.
- Browser review in Brave: desktop, 320px, 375px and 768px layouts; no horizontal overflow at measured narrow widths; visible mobile navigation; light/dark switching; dark preference survives navigation/reload; Inter reported loaded; first keyboard Tab reveals Skip to content; section navigation reaches the intended section. Screenshots were inspected in chat.
- Wrangler 4.172.1 deployment dry run completed with 23 assets read from `dist/`, no bindings, and no deployment. Initial default log output hit sandbox restrictions; rerun with a workspace log path passed.
- Final npm audit: 5 moderate, no high/critical. `git diff --check` passed.

## Outstanding items before production

Review the changed PDF/contact journeys and verified Todoist referral destination. Confirm Cloudflare uses Node 24.18.0. Existing historical Google Form responses, deletion/retention practices and marketing consent records still require owner verification; the code changes cannot establish those operational facts. No customer signup or purchase was performed. The only partner-account change was activation of the programme-recommended customer-homepage referral link. This was a focused regression review, not a full WCAG certification, penetration test, or Core Web Vitals measurement. A real timer and HTML guide remain optional enhancements, not included fixes.

Preview: http://127.0.0.1:4321/ while the local preview process is running. Deployment requires the owner's review and approval.
