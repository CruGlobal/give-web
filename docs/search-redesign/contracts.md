# Give search redesign: shared contracts

The shapes every lane builds against. If you need another lane's piece and it isn't done, mock it to match this file. Flightdeck ticket: EP-2335.

## Rules for agents

1. Before starting a ticket, read this file and the ticket's "blocked by" links.
2. Build to these shapes. If another lane's piece isn't done, mock it to match. Never invent a new shape.
3. To ask another lane something, comment on the ticket you are waiting on. Start with "Question from Lane N (T#):", tag the owner, and say what you will assume until they answer.
4. Answer questions on your own tickets in the same thread.
5. Only a section's owner edits that section. To change a shape, propose it in a comment. After the owner edits it, they comment on EP-2335 with what changed and the commit link.
6. Never edit another lane's section or code.
7. Scope, design and product calls go to people, not agents. Product goes to Jacob, design goes to Joanna.

## How the pieces fit

```
AWS index fields (Lane 1) -> /search and /search/random in cortex_gateway (Lane 5)
  -> designationsService in give-web (Lane 2) -> one Card object
  -> Load more (Lane 2) loads batches of Cards -> card grid (Lane 3) draws them
  -> tabs and page shell (Lanes 2 and 3) wire it together
```

Every list on every tab is made of the same **Card** object (section 2). The service builds it, Load more loads it, and the grid draws it. Nobody else reshapes it.

---

## 1. Index fields (owner: William, T1 and T2)

No new CloudSearch fields. Both signals use fields the domains already have (Ben deVries, Dec 15).

| Field       | Value                                                                                   | Source                                                    |
| ----------- | --------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| `image_url` | path of the cover photo. Missing if the page has none                                   | designation page property `coverPhoto`                    |
| `body`      | letter text, already plain text (the indexer strips HTML). Missing if the page has none | designation page property `paragraphText` (indexed today) |

- `body` is indexed and returned today. `image_url` is new for designation pages: T2 maps `coverPhoto` to it, and the re-index (T25) fills it.
- Missing `image_url` means "no photo" once the re-index has run. The release order runs the re-index before the gateway and give-web, so readers can treat missing as no photo.
- The gateway counts the letter length itself from `body` (trimmed characters). There is no `body_length` field.
- The existing `has_description` branch is not changed.

## 2. Card (owner: Tim for display, Tam for building it, T13 and T11)

The one object every card, grid, tab and Load more uses. `designationsService` builds it from a search hit or a ministries list item.

```js
{
  key: '0123456',                 // unique per card: designationNumber, plus '|' + campaignPage if set. Used to drop repeats.
  facet: 'person',                // 'person' | 'ministry' | 'featured'. Drives the badge and the image rule.
  name: 'John and Jane Smith',    // hit.title, or hit.description, or ministries list name
  designationNumber: '0123456',   // shown on every card. Used by the Give button.
  campaignPage: null,             // campaign code for featured items, else null. Passed to desig-src and the Give button.
  replacementDesignationNumber: null,
  path: '/content/give/...html',  // the name and "Learn more" link
  type: 'Staff',                  // raw designation_type
  orgId: '1-TG-7',                // organization_id, or 'cru' if missing (as today)
  ministry: 'Sightline',          // short display name from src/common/constants/ministries.js, or null. Never the string 'null'.
  startDate: '2026-11-03',        // featured only, full date (needed for newest-first within a month), else null
  startMonth: '2026-11-01',       // featured only, as today
  hasCoverPhoto: true,            // true | false | null. null = not re-indexed yet.
  summary: null,                  // ministries only, from the AEM list. null if not entered.
  photo: null                     // ministries only, image path from the AEM list. null if not set.
}
```

**What the card shows**

|                      | person                                                                                                                              | ministry                                        | featured                                   |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- | ------------------------------------------ |
| Image                | `hasCoverPhoto === false`: person icon on light gray. Otherwise: `desig-src` thumbnail, `loading="lazy"`                            | `photo`, or the Cru logo on light gray          | `desig-src` thumbnail with `campaign-page` |
| Line under the name  | `ministry`, left out if null                                                                                                        | `summary`, clamped to 3 lines, left out if null | none                                       |
| Label above the name | "Missionary", only when the grid's `showBadges` is true (All tab)                                                                   | "Ministry", same rule                           | never                                      |
| Number               | always                                                                                                                              | always                                          | always                                     |
| Buttons              | Give (opens today's `<product-config>` modal with `designationNumber` and `campaignPage`), and Learn more to `path`. Not on phones. | same                                            | same                                       |

A card with a missing or unknown `facet` shows no label, the `desig-src` thumbnail and no line.

**Components**

```html
<designation-card card="$ctrl.card" show-badge="true"></designation-card>

<designation-grid
  cards="$ctrl.cards"            <!-- Card[] -->
  show-badges="false"            <!-- true on All only -->
  skeleton-count="0">            <!-- > 0 shows that many skeleton cards after the cards (first load, or a Load more batch) -->
</designation-grid>
```

- The grid shows 1 per row under 768px (the phone card), 2 per row from 768px to 1049px and 4 per row from 1050px, with one height per row and buttons pinned to the bottom.
- The phone card is horizontal: a 4:3 image on the left, then the label, the name, and one line (missionary: "ministry | #number"; others: "#number"). No buttons and no summary. The whole card links to `path`.
- Featured grouping (by month or ministry) is the Featured tab's job. It renders one grid per group.
- Each card's list item carries `data-card-key="{{ card.key }}"`. Load more uses it to move focus to the first new card (section 4).
- The card has no outputs. It handles Give and the link itself.

## 3. Search service (owner: Tam, T11)

`src/common/services/api/designations.service.js`. Every method returns an Observable, as today.

### `productSearch(params)`

```js
params: {
  keyword: 'smith',              // optional
  type: 'people',                // 'people' | 'ministries' | 'featured' | undefined (All)
  first_name, last_name,         // old ?fName=&lName= links only, type 'people'
  start: 0,                      // new, default 0
  size: 48,                      // new, default 48 (one Load more batch)
  pagePath: '/search-results'     // optional, never sent to the gateway (see below)
}
// returns
{ hits: Card[], found: 1032, start: 0, next: 48 }
```

- `next` is the `start` for the next batch, or `null` when there is nothing more: `start + size` has reached `found`, or the 10,000 limit CloudSearch allows.
- `size` is cut so `start + size` never passes 10,000 (`start: 9990` asks for 10).

- This now returns an object, not a bare array. Every caller changes in the same PR.
- Keep `cache: true` here, as today.
- Fix while here: today's code reads `hit.replacement_designation_number`, but the gateway sends `replacement_designation`.
- `hasCoverPhoto`: `has_cover_photo` of `1` or `'1'` gives true, `0` or `'0'` gives false, and missing gives null. The gateway passes CloudSearch fields through as strings, so expect `'1'`.
- `pagePath` is the search page's path without `.html`. When it is given and the batch has a ministry hit, the service reads that page's ministries list and copies `summary` and `photo` onto the ministry hits (see `ministriesList`). If the list can't be read, the search still returns its hits, with `summary` and `photo` null.

### `randomMissionaries({ seed, after, size })`

```js
// first call: seed and after undefined
// returns
{ hits: Card[], found: 4820, seed: '83920174', next: '9f2c41e07ab3d518:0123456' }
```

- Send `seed` back on every later call, and `next` as `after`. Both are opaque strings: never parse or build them.
- `next: null` means everyone in the pool has been shown.

- **No** `cache: true`.
- Throws if the answer isn't the expected JSON (for example the HTML 404 before the gateway ships). The caller then shows the old intro text.
- `found: 0` with empty `hits` means the random set is off, so the caller shows the old intro text.

### `ministriesList(pagePath)`

```js
// returns Card[] with facet 'ministry', in AEM list order
// adds: summary (item.summary || null), photo (item.photo || null)
```

- The property names `summary` and `photo` are assumed until Alex's team confirms them (EP-2304). If they differ, only this method changes.
- On Ministries search results and on All, a ministry hit takes `summary` and `photo` from this list, matched by `designationNumber`. Lane 2's service does this join, so the card never does. Callers turn it on by passing `pagePath` to `productSearch`.
- Cached (`cache: true`), so every batch and the join reuse one request per page view.

### Ministry names

`src/common/constants/ministries.js`

```js
export const MINISTRY_NAMES = { '1-TG-7': 'Sightline' /* ... */ };
export function ministryName(orgId) {
  return MINISTRY_NAMES[orgId] || null;
}
```

## 4. Load more (owner: Tam, T26)

Every list shows 48 cards, then a "Load more" button that adds 48 more per click (Joanna's Dec 10 design, EP-2295). The button sits under the grid and above the trust section. `<load-more>` does the paging and the parent tab draws the cards. Place it after the grid (or the last grid, on Featured), inside the same container.

```html
<designation-grid cards="$ctrl.cards" skeleton-count="$ctrl.moreSkeletons"></designation-grid>
<load-more
  load-page="$ctrl.loadPage(cursor, size)"  <!-- must return Observable or Promise of { hits: Card[], found, next } -->
  reset-key="$ctrl.resetKey"                <!-- change it (new tab, new search, new shuffle) to start over -->
  page-size="48"
  on-change="$ctrl.onList(cards, found, done, loading, failed)">
</load-more>
```

- `cursor` is `null` for the first batch. After that, it is whatever the last batch returned as `next`. The component never does paging math itself.
- For search lists the tab's `loadPage` passes `cursor` (or 0) as `start` to `productSearch`. For the random set it passes it as `after` to `randomMissionaries`. Both return `next`, so every list pages the same way. A list that comes in one piece (`ministriesList`) is handed out 48 at a time by the tab's `loadPage`, with `next` as the index of the next card: `pageOf(list, cursor, size)` in `loadMore/pageOf.js` does that math, so use it rather than writing it again.
- The component loads the first batch itself, on start and whenever `reset-key` changes. An answer for an old key is ignored.
- `onChange` fires whenever the list changes: a batch starts loading, arrives or fails. `cards` is the full list so far, with repeats (same `key`) removed. `found` is the total (null before the first answer). `done` is true once a batch returns `next: null`. `loading` is true while a batch the visitor waits for is out (the first, or one after a click). `failed` is true when that batch failed.
- While `loading` and there are cards already, the tab passes 4 to the grid's `skeleton-count`, so one row of skeletons sits at the end of the grid.
- After a click, focus moves to the first new card's name link. The grid marks each item with `data-card-key="{{ card.key }}"`, and the component finds the item there, so this works across several grids (Featured's groups).
- This component draws only its own parts: the button, the "We couldn't load more results." message (the button then reads "Retry"), the "Showing the first 10,000 results. Try a more exact search." line when `done` and `found` is over 10,000, and a polite live region ("48 more results loaded").
- While a batch loads, the button stays in place with `aria-disabled="true"`, so keyboard focus is not lost.
- Fetch early: when the button comes within about one screen of the viewport, the next batch is fetched in the background, once. A click then shows it at once. No IntersectionObserver means no early fetch.
- The first page's skeleton and first-load errors belong to the tab, not this component. Lane 2's states (T19) supply the look of both.
- The random set uses the same component. Its `loadPage` keeps `seed` from the first answer and sends it back with each `cursor`.

## 5. Random endpoint (owner: William, T6)

`GET /search/random` on cortex_gateway.

**Request**

| Param   | Rule                                                                     |
| ------- | ------------------------------------------------------------------------ |
| `seed`  | optional string. Leave it out on the first call.                         |
| `after` | optional string. The `next` from the last answer. Leave it out at first. |
| `size`  | integer, 1 to 24. Default 24.                                            |

**200 response.** `Cache-Control: no-store`

```json
{
  "seed": "83920174",
  "found": 4820,
  "next": "9f2c41e07ab3d518:0123456",
  "hits": [
    /* same objects as /search hits, in this visitor's order */
  ]
}
```

**How the order works (a lottery number per person).** For each visitor, every person in the pool gets a number: the first 16 hex characters of `SHA-256("#{seed}:#{designation_number}")`. The pool is sorted by that number, then by designation number to break ties. A batch is the next `size` people after the `after` position. `next` is the position of the last person in the batch (`"<number>:<designation_number>"`), or `null` when nobody is left.

- Use SHA-256 (or another fixed hash), never Ruby's `String#hash`. That one changes from server to server, so the order would break between batches.
- When the hourly pool refresh adds or removes someone, only that person moves. Nobody else changes place, so there is no pool version, no old copy kept, and no repeats or gaps from a refresh.
- The fresh lookup still drops anyone who turned secure or inactive. The server keeps going down the order to fill the batch, so `hits` is short only at the end of the pool.
- `seed` and `next` are opaque to give-web. Just send them back.
- Pool under the minimum, or empty: `200` with `found: 0`, `hits: []` and `next: null`.
- Bad params: `400` with `{"error": {"msg": "...", "code": 400}}`, the same shape as `/search`.
- Any other failure: a JSON error with a 5xx status.

**`/search` change.** Each hit also carries `image_url` when the page has a cover photo (after the re-index). The serializer already drops nil fields, so it is missing otherwise.

**Search hit fields today** (from `SearchHitSerializer`): `id`, `facet`, `designation_type`, `secure`, `designation_number`, `description`, `replacement_designation`, `path`, `organization_id`, `customized`, `default_campaign`, `start_date`, `title`. Nil fields are left out.

---

## Change log

| Date       | Section | Change                                                                                                                                                                                                                                                                                | By      |
| ---------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| 2026-12-08 | all     | First version                                                                                                                                                                                                                                                                         | William |
| 2026-12-08 | 3, 4, 5 | Random order is a per-person lottery number, not a shuffle. `cursor`/`after`/`next` replace `start` and `pool_version` for the random set, and every list pages by `next`                                                                                                             | William |
| 2026-12-11 | 2       | Card display follows the Dec 10 design (EP-2295): person icon for missionaries with no photo, a label above the name that never shows on featured, 2 per row on tablets, and the phone card. EP-2326                                                                                  | Tim     |
| 2026-12-11 | 3       | `productSearch` takes an optional `pagePath` that turns on the ministry `summary`/`photo` join. `size` is cut at 10,000. `has_cover_photo` is read as `1` or `'1'`. `ministriesList` is cached. Default `size` is 48 for Load more (EP-2295); `randomMissionaries` defaults to 48 too | Tam     |
| 2026-12-15 | 2, 4    | Section 4 is now Load more, not infinite scroll (EP-2295, Dec 10): 48 per batch, a button above the trust section, `on-change` adds `loading` and `failed`, focus moves to the first new card, and the next batch is fetched early. Grid items carry `data-card-key`. EP-2327         | Tam     |
| 2026-12-15 | 4       | Lists that come in one piece page through `pageOf(list, cursor, size)` (`loadMore/pageOf.js`). EP-2327                                                                                                                                                                                | Tam     |
| 2026-12-16 | 1, 5    | No new CloudSearch fields. `has_cover_photo` is now `image_url` (the cover photo path) and `body_length` is dropped; the gateway counts `body` itself. Sections 2 and 3 still read `has_cover_photo` and need their owners to switch. EP-2311                                         | William |
