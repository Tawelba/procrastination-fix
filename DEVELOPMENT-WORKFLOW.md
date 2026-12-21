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
