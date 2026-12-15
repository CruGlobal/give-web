# EP-2237 Featured tab (Part 1) Implementation Plan

> **For agentic workers:** this plan is built natively by the session (option B). A separate checker writes the graded unit tests afterward, from a test list it wrote from the spec before any code existed. The builder writes no graded tests and does not read that list.

**Goal:** On the Featured tab, a "By date | By ministry" switch that groups the cards under month or ministry headings, one card grid per group.

**Architecture:** A pure `featuredGroups(cards, groupBy)` function and a `featured-groups` component in Lane 3 code. The search page keeps the switch setting and shows `featured-groups` instead of the single grid on the Featured tab. The ministry name compare is shared with EP-2236's `ministryOrder`.

**Tech Stack:** AngularJS 1.8 components, moment, angular-translate, SCSS, Jest with angular-mocks (checker only).

**Spec:** `docs/superpowers/specs/2026-12-15-EP-2237-featured-tab-design.md`

## Global Constraints

- Groupings: `'date'` (default) and `'ministry'`. The choice lives on the page controller, survives searches and tab changes, and is never written to the address.
- Month heading: the month name only, from `startMonth`, the same in every time zone. No year.
- Ministry order: A to Z ignoring case, outer spaces and symbols like ®, the same compare as `ministryOrder`. "Other" (no ministry, or no month) is always the last group.
- Inside every group: newest `startDate` first, no date last, ties keep the search's order (stable sort).
- Card objects pass through unchanged, each exactly once. The input array is not reordered.
- Wording through `translate`: "By date", "By ministry", "Other".
- No edits to `designations.service.js`, contracts.md, or one-way-door paths.

## Review Focus

For the checker's review; the builder handles each in code as noted:

1. A new search on Featured while "By ministry" is picked: the new results come back grouped by ministry, not reset to date. Builder: the setting lives on the page, not in `featured-groups`.
2. Cards that share a `startMonth` but come from different years cannot merge, since the key is the full `YYYY-MM-01`. Builder: group on `startMonth`, label from it.
3. A viewer west of UTC: "2026-12-01" still reads "December". Builder: `moment.utc(startMonth).format('MMMM')`.
4. One-card groups and an "Other"-only list still render a heading and a grid. Builder: no special cases.
5. Switching from Featured to another tab and back: the other tab never shows the switch or groups. Builder: both are behind `type === 'featured'`.

---

### Task 1: Grouping function and component

**Files:**

- Create: `src/app/searchResults/featuredGroups/featuredGroups.component.js`, `featuredGroups.tpl.html`
- Modify: `src/app/searchResults/ministryOrder/ministryOrder.js` (export the name compare it already uses)
- Test (checker, later): `src/app/searchResults/featuredGroups/featuredGroups.component.spec.js`

**Interfaces:**

- Produces: `export function featuredGroups(cards: Card[], groupBy: 'date' | 'ministry'): { key: string, label: string | null, cards: Card[] }[]`. `label` is the month name or ministry name, or null for "Other".
- Produces: component `featured-groups` with bindings `cards: '<'`, `groupBy: '<'`. Each group renders an `h3` heading (label, or "Other" translated) and `<designation-grid cards="group.cards" show-badges="false">`.
- Produces: `export function compareNames(a: string, b: string): number` from `ministryOrder.js`.

- [ ] **Step 1:** Write `compareNames` in `ministryOrder.js` from its existing `sortName` and `localeCompare` options, and use it inside `ministryOrder`. Run `yarn test src/app/searchResults/ministryOrder`; expected PASS (EP-2236's 21 tests).
- [ ] **Step 2:** Write `featuredGroups` and the component. Group keys: `startMonth` (date) or `ministry` (ministry), with `'other'` for a missing value. Order groups, then sort each group's cards by `startDate` descending, nulls last, with a stable sort.
- [ ] **Step 3:** Commit `EP-2237 Group featured cards by month or ministry`.

### Task 2: The switch on the page

**Files:**

- Modify: `src/app/searchResults/searchPage/searchPage.component.js`, `searchPage.tpl.html`
- Modify: `src/assets/scss/_search-redesign.scss`

- [ ] **Step 1:** Controller: `this.featuredGroupBy = 'date'` in the constructor, `FEATURED_GROUPINGS` (`date` → "By date", `ministry` → "By ministry") and `setFeaturedGroupBy(value)`. Add the `featuredGroups` module.
- [ ] **Step 2:** Template: in the heading row, a labelled button group with `aria-pressed`, shown when `type === 'featured'` and there are results. In the results area, `featured-groups` on Featured, the single grid everywhere else.
- [ ] **Step 3:** Styles: the switch as a pill group matching the prototype (picked button uses `$search-pill`); group heading in Sora bold with a 1px line filling the rest of the row; spacing between groups.
- [ ] **Step 4:** `yarn test src/app/searchResults && yarn lint && yarn lint:ts && yarn lint:styles`; expected all pass, no new lint errors.
- [ ] **Step 5:** Commit `EP-2237 Add the By date and By ministry switch to the Featured tab`.

### Task 3: Check it by eye (criteria 14 and 15)

- [ ] **Step 1:** With `yarn start` running, open `https://localhost.cru.org:9000/search-results.html?type=featured` in Playwright at 390, 768, 1100 and 1440px, feeding the 34 live production featured hits through a route for `/search`.
- [ ] **Step 2:** Compare with the prototype in both settings: switch placement, headings and lines, grid per group, no sideways scroll; tab to both buttons and press Enter and Space. Save screenshots to the scratchpad.

### Task 4: Hand-off

- [ ] **Step 1:** The checker freezes its test list, then writes the tests from it. No expected value changes to fit the code.
- [ ] **Step 2:** Break the code on purpose to prove the tests catch it, then `yarn test` (full suite), PR into `search-redesign`, agent-review.
