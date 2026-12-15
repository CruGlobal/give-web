# EP-2236 Ministries tab (Part 1) Implementation Plan

> **For agentic workers:** this plan is built natively by the session (option B). A separate checker writes the graded unit tests afterward, from a test list it wrote from the spec before any code existed. The builder writes no graded tests and does not read that list.

**Goal:** On the Ministries tab with no search, show Cru Greatest Needs first and every other ministry A to Z.

**Architecture:** One plain function in Lane 3 code sorts the Card array. The search page calls it in the ministries-list branch of `runSearch`, on the Ministries tab only. `designationsService.ministriesList` (Tam's) is not changed.

**Tech Stack:** plain ES module, AngularJS 1.8 page controller, Jest with angular-mocks (checker only).

**Spec:** `docs/superpowers/specs/2026-12-15-EP-2236-ministries-tab-design.md`

## Global Constraints

- Greatest Needs is matched by designation number `0763355` only, never by name.
- A to Z ignores leading and trailing spaces, case, and marks like "®". Same names keep AEM order. No name goes last.
- Card objects pass through unchanged (same objects, names as AEM gives them). The input array is not reordered in place.
- Search results and the All tab keep their current order.
- No edits to `src/common/services/api/designations.service.js`, contracts.md, or any one-way-door path.
- The page change stays inside the ministries-list branch of `runSearch`, so T26's rewrite merges cleanly.

## Review Focus

For the checker's review; the builder handles each in code as noted:

1. A name that is only spaces, or an empty string: treated as no name, so it goes last. Builder: trim, then test for empty.
2. Two cards with number `0763355` (the list repeats it): both go first, in AEM order. Builder: a stable sort with a rank, not "pull out one item".
3. An empty list: returns an empty array, and the page shows the no-results text as today. Builder: no special case needed.
4. A first letter with an accent ("Éxito"): sorts with E. Builder: `localeCompare` with `sensitivity: 'base'`.
5. A list in perfect order already (the live list today): comes out the same. Builder: stable sort.

---

### Task 1: The order helper and the page hook

**Files:**

- Create: `src/app/searchResults/ministryOrder/ministryOrder.js`
- Modify: `src/app/searchResults/searchPage/searchPage.component.js` (the `ministriesList` subscribe in `runSearch`)
- Test (checker, later): `src/app/searchResults/ministryOrder/ministryOrder.spec.js` and `searchPage.component.spec.js`

**Interfaces:**

- Produces: `export function ministryOrder(cards: Card[]): Card[]`, a new array in display order. Also `export const GREATEST_NEEDS = '0763355'`.
- Consumes: Card objects from `ministriesList` (contracts.md section 2). Only `name` and `designationNumber` are read.

- [ ] **Step 1: Write `ministryOrder(cards)`.** Copy the array, then a stable sort: rank 0 for `designationNumber === GREATEST_NEEDS`, rank 2 for no name (missing, or empty after trim), rank 1 for the rest; within rank 1 compare trimmed names with `localeCompare(other, 'en', { sensitivity: 'base', ignorePunctuation: true })`. Check by hand in node that "Unto®" lands under U and "her.BIBLE" under H; if `ignorePunctuation` doesn't handle "®", strip symbols from the compare key only.
- [ ] **Step 2: Hook it into the page.** In `runSearch`, the `ministriesList` subscribe shows `ministryOrder(results)` when `type === 'ministries'`, and `results` as today when `type` is undefined (All).
- [ ] **Step 3: Run the existing tests.** `yarn test src/app/searchResults`. Expected: all pass (the page's ministries test uses one card, so its order can't change).
- [ ] **Step 4: Lint and types.** `yarn lint && yarn lint:ts`. Expected: no new errors.
- [ ] **Step 5: Commit** `EP-2236 Show Cru Greatest Needs first, then ministries A to Z`.

### Task 2: Check it by eye (criterion 9)

- [ ] **Step 1:** With `yarn start` running, open `https://localhost.cru.org:9000/search-results.html?type=ministries` in Playwright at 390 and 1100px, feeding the live give.cru.org list through a route (staging's list differs).
- [ ] **Step 2:** Confirm: "Give to Ministries", no count, no labels, Cru Greatest Needs first, then A to Z with Jesus Film Project, StoryRunners and Unto® in their places. Save screenshots to the scratchpad.

### Task 3: Hand-off

- [ ] **Step 1:** The checker freezes its test list (sha256), then writes the tests from it into the two spec files above. No expected value changes to fit the code.
- [ ] **Step 2:** `yarn test` (full suite), then PR into `search-redesign`, agent-review, merge.
