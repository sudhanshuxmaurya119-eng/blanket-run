# Interface refinement — December 19, 2026

## Audit before implementation

Reviewed all eight existing views, generated dispatch results, assignment history and access dialogs. Inspected rendered desktop (1440), tablet (768) and phone (390) layouts alongside the HTML, shared UI helpers and rendering modules.

The workflows already function. The design problem is repeated visual weight: six oversized rounded metrics delay the overview's useful charts; nearly every section is a white card; poetic headings compete with page titles; labels and supporting text often fall to 8–11px. Report and intake forms expose database terminology. Inventory numbers are not aligned for scanning. Status pills share a single color regardless of meaning. Desktop and mobile navigation lack clear groups, and the off-screen mobile links remain keyboard-accessible. The route result's implicit grid placement leaves empty space and separates the diagram from its explanation. Tablet map/detail columns are cramped. Phone filters and banners push the map too far down.

## Implementation direction

1. Replace the stylesheet with reusable surface, typography, spacing, control and status tokens. Warm cream canvas, navy navigation, restrained rust-orange actions, readable 14–16px body/form text, tabular numerals, small radii and almost no shadows or animation.
2. Retain every route, API call and permission check. Group navigation into operations and records, add a skip link and a dismissible mobile drawer with focus management. Keep demo assumptions visible without a large warning competing on every page.
3. Refine each page: compact overview metric strip; open chart/activity sections; map-led network with adjacent brief; explicit route/assignment columns; readable inventory ledger and intake form; calm report/profile workspaces; semantic status labels and focused empty/confirmation states.
4. Verify actual rendering at desktop, laptop, tablet and phone widths, including dark mode, keyboard navigation, filters, charts, dialogs, forms and existing dispatch behavior. Run the existing build/test checks and publish the finished frontend through the existing AWS stack.

Scope: frontend presentation and interaction only. No backend, IAM, database, authentication or dispatch algorithm changes; no additional product features or dependencies.

## Verification after refinement

- Reviewed all eight rendered desktop pages, generated route alternatives, assignment history and dialogs. Replaced the card-heavy dashboard with a metric strip and open data sections; kept distinct containers for editable forms and the map.
- Checked every route at 390×844, 768×1024 and 1280×900, plus visual review at 1440×1000. All 24 route/viewport checks showed one active view and no document horizontal overflow. Inventory intentionally scrolls within its named, keyboard-focusable table region on narrow phones. Raw checks: `DESIGN-RESPONSIVE.json`.
- Phone drawer: off-screen navigation is inert when closed; background is inert when open; focus cycles within the drawer; Escape closes and restores trigger focus. Route selection closes the drawer and focuses the workspace. The skip link preserves the current route.
- Exercised item/type/search filters, empty inventory search, chart value selection, appearance switching, access dialog open/close, report confirmation/back, route comparison, registered volunteer selection, reservation and release. A 20-item local QA reservation was released; stock and demand returned to their starting counts.
- Core light-theme text pairs checked mathematically: primary text/canvas 12.47:1; secondary text/canvas 5.08:1; placeholder/surface 5.02:1; links/canvas 5.88:1; primary button 5.59:1; navigation 8.65:1. Dark appearance was visually checked, including the access button. No complete WCAG certification or exhaustive assistive-technology audit is claimed.
- `npm run build` passed; all 10 existing tests passed. The Lambda adapter test now compares the returned HTML with the actual source document rather than asserting a retired marketing tagline. No backend test assertions were removed.
- No console errors were captured during the final route checks. Screenshots were saved under ignored `artifacts/design-review/`. Desktop/tablet/phone screenshots were reviewed and form padding, tablet stacking, dark control contrast and mobile refresh access were corrected.

Remaining boundaries are unchanged: fictional data, estimated travel and recorded receipts, memory-only sessions, unverified real email onboarding, and no measured beneficiary outcomes. Device checks use browser viewport emulation rather than physical phones/tablets.

The existing AWS stack completed its update. Live browser verification confirmed cloud inventory, ranked dispatch alternatives, route-to-map navigation, keyboard marker selection and the revised sign-in/signup/email-confirmation form states. The final access form received consistent field/help-text spacing and action-specific labels. No live stock was mutated during this visual release check. The original live tab was refreshed and left open; temporary QA tabs and viewport overrides were removed.
