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
  -> designationsService in give-web (Lane 4) -> one Card object
  -> infinite scroll (Lane 4) loads batches of Cards -> card grid (Lane 3) draws them
  -> tabs and page shell (Lanes 2, 3, 4, 5) wire it together
```

Every list on every tab is made of the same **Card** object (section 2). The service builds it, the scroll loads it, and the grid draws it. Nobody else reshapes it.

---

## 1. Index fields (owner: William, T1 and T2)

Added to both CloudSearch domains, cru-search-uat first and then cru-search. Both are `int`, with filter and return turned on.

| Field             | Value                                                                                     | Source                                    |
| ----------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------- |
| `has_cover_photo` | `1` if the page has a `coverPhoto`, else `0`                                              | designation page property `coverPhoto`    |
| `body_length`     | characters in `paragraphText` after HTML is stripped and whitespace trimmed. `0` if empty | designation page property `paragraphText` |

- A page that hasn't been re-indexed yet has **neither field**. Readers must treat "missing" differently from `0` (see section 3).
- The existing `has_description` branch is not changed.

## 2. Card (owner: Tim for display, Katelyn for building it, T13 and T11)

The one object every card, grid, tab and scroll uses. `designationsService` builds it from a search hit or a ministries list item.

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

|                     | person                                                                                                          | ministry                                        | featured                                   |
| ------------------- | --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- | ------------------------------------------ |
| Image               | `hasCoverPhoto === false`: Cru logo on light gray. Otherwise: `desig-src` thumbnail, `loading="lazy"`           | `photo`, or the Cru logo on light gray          | `desig-src` thumbnail with `campaign-page` |
| Line under the name | `ministry`, left out if null                                                                                    | `summary`, clamped to 3 lines, left out if null | none                                       |
| Badge               | only when the grid's `showBadges` is true (All tab)                                                             | same                                            | same                                       |
| Number              | always                                                                                                          | always                                          | always                                     |
| Buttons             | Give (opens today's `<product-config>` modal with `designationNumber` and `campaignPage`), and a link to `path` | same                                            | same                                       |

**Components**

```html
<designation-card card="$ctrl.card" show-badge="true"></designation-card>

<designation-grid
  cards="$ctrl.cards"            <!-- Card[] -->
  show-badges="false"            <!-- true on All only -->
  skeleton-count="0">            <!-- > 0 shows that many skeleton cards (first load) -->
</designation-grid>
```

- The grid shows 4 per row on desktop and tablet, the mobile card under 768px, and one height per row with buttons pinned to the bottom.
- Featured grouping (by month or ministry) is the Featured tab's job. It renders one grid per group.
- The card has no outputs. It handles Give and the link itself.

## 3. Search service (owner: Katelyn, T11)

`src/common/services/api/designations.service.js`. Every method returns an Observable, as today.

### `productSearch(params)`

```js
params: {
  keyword: 'smith',              // optional
  type: 'people',                // 'people' | 'ministries' | 'featured' | undefined (All)
  first_name, last_name,         // old ?fName=&lName= links only, type 'people'
  start: 0,                      // new, default 0
  size: 24                       // new, default 24
}
// returns
{ hits: Card[], found: 1032, start: 0 }
```

- This now returns an object, not a bare array. Every caller changes in the same PR.
- Keep `cache: true` here, as today.
- Fix while here: today's code reads `hit.replacement_designation_number`, but the gateway sends `replacement_designation`.
- `hasCoverPhoto`: `has_cover_photo === 1` gives true, `0` gives false, and missing gives null.

### `randomMissionaries({ seed, start, size, poolVersion })`

```js
// first call: seed and poolVersion undefined, start 0
// returns
{ hits: Card[], found: 4820, start: 0, seed: '83920174', poolVersion: '20261208T15' }
```

- **No** `cache: true`.
- Throws if the answer isn't the expected JSON (for example the HTML 404 before the gateway ships). The caller then shows the old intro text.
- `found: 0` with empty `hits` means the random set is off, so the caller shows the old intro text.

### `ministriesList(pagePath)`

```js
// returns Card[] with facet 'ministry', in AEM list order
// adds: summary (item.summary || null), photo (item.photo || null)
```

- The property names `summary` and `photo` are assumed until Alex's team confirms them (EP-2304). If they differ, only this method changes.
- On Ministries search results and on All, a ministry hit takes `summary` and `photo` from this list, matched by `designationNumber`. Lane 4's service does this join, so the card never does.

### Ministry names

`src/common/constants/ministries.js`

```js
export const MINISTRY_NAMES = { '1-TG-7': 'Sightline' /* ... */ };
export function ministryName(orgId) {
  return MINISTRY_NAMES[orgId] || null;
}
```

## 4. Infinite scroll (owner: Katelyn, T26)

The infinite scroll does the paging and the parent tab draws the cards. It sits under the grid.

```html
<designation-grid cards="$ctrl.cards" show-badges="$ctrl.showBadges"></designation-grid>
<infinite-scroll
  load-page="$ctrl.loadPage(start, size)"   <!-- must return Observable or Promise of { hits: Card[], found } -->
  reset-key="$ctrl.resetKey"                <!-- change it (new tab, new search, new shuffle) to start over -->
  page-size="24"
  max-results="10000"
  on-change="$ctrl.onScroll(cards, found, done)">
</infinite-scroll>
```

- `onChange` fires after every batch. `cards` is the full list so far, with repeats (same `key`) removed. `found` is the total. `done` is true once `start + size >= found`, or at the 10,000 limit, or on an empty batch.
- `start` moves forward by `size` each time, not by how many cards came back.
- Prefetch: the next batch is fetched as soon as one renders, and added about two rows from the end.
- This component draws only its own parts: the skeleton row while waiting, the error message with Retry, the "showing first 10,000, try a more exact search" line, and a polite live region.
- The first page's skeleton and first-load errors belong to the tab, not this component. Lane 2's states (T19) supply the look of both.
- The random set uses the same component. Its `loadPage` keeps `seed` and `poolVersion` from the first answer and sends them back.

## 5. Random endpoint (owner: Daniel, T6)

`GET /search/random` on cortex_gateway.

**Request**

| Param          | Rule                                                   |
| -------------- | ------------------------------------------------------ |
| `seed`         | optional string. Leave it out on the first call.       |
| `start`        | integer, 0 or more. Default 0.                         |
| `size`         | integer, 1 to 24. Default 24.                          |
| `pool_version` | optional string. Send back what the first answer gave. |

**200 response.** `Cache-Control: no-store`

```json
{
  "seed": "83920174",
  "pool_version": "20261208T15",
  "found": 4820,
  "start": 0,
  "hits": [
    /* same objects as /search hits, in shuffle order */
  ]
}
```

- `hits` may be shorter than `size` when a picked person turned secure or inactive since the pool was built.
- `seed` and `pool_version` are opaque to give-web. Just send them back.
- Pool under the minimum, or empty: `200` with `found: 0` and `hits: []`.
- Bad params: `400` with `{"error": {"msg": "...", "code": 400}}`, the same shape as `/search`.
- Any other failure: a JSON error with a 5xx status.

**`/search` change.** Each hit also carries `has_cover_photo` (`0` or `1`) once the page is re-indexed. It is missing before that, and the serializer already drops nil fields.

**Search hit fields today** (from `SearchHitSerializer`): `id`, `facet`, `designation_type`, `secure`, `designation_number`, `description`, `replacement_designation`, `path`, `organization_id`, `customized`, `default_campaign`, `start_date`, `title`. Nil fields are left out.

---

## Change log

| Date       | Section | Change        | By      |
| ---------- | ------- | ------------- | ------- |
| 2026-12-08 | all     | First version | William |
