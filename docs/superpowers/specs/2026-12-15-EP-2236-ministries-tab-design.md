# EP-2236: Ministries tab

Ticket: [EP-2236](https://flightdeck.cru.org/cru/browse/EP-2236) (T14, Lane 3, owner developer). Branch: `search-redesign`. Written Dec 15, 2026.

## Why

The Ministries tab is where a donor picks a Cru ministry to give to. With no search it shows every ministry from the AEM list. With a search it shows the ministries that match. The ticket asks for Cru Greatest Needs first, then A to Z, so the main fund is always on top and the rest are easy to scan.

Most of the ticket is already built by earlier tickets:

| Ticket asks for                              | Already done by                                              |
| -------------------------------------------- | ------------------------------------------------------------ |
| No Missionary/Ministry label on this tab     | T13, EP-2326 (labels only on All)                            |
| Cru logo when a ministry has no photo        | T13, EP-2326                                                 |
| Summaries cut at three lines                 | T13, EP-2326                                                 |
| Summaries and photos joined onto search hits | T11, EP-2328 (the page passes `pagePath` to `productSearch`) |
| "XX results" after a search only             | T12, EP-2321                                                 |
| 48 cards per batch                           | T11, EP-2328 (`productSearch` asks for 48 by default)        |

What is left is the order of the list, and the Load more button on search results.

## Two parts, two PRs

The developer picked this so work doesn't wait on T26 (Tam's Load more, EP-2327, in progress).

- **Part 1 (this spec, now):** the order of the full ministries list.
- **Part 2 (after T26 merges):** Load more on the Ministries tab, the same way as every other list: 48 cards, then Load more. That covers search results and the full list. The full list pages in the same batches of 48, in the Part 1 order, so it stays consistent if it ever grows past 48. Part 2's acceptance criteria get written into this spec once T26's component is merged, since its shape is still changing (contracts.md section 4 still describes infinite scroll).

## Facts this is built on

- The live list on give.cru.org has 21 ministries (give-stage2 has 20). Both are already in this order by hand: Cru Greatest Needs first, the rest A to Z. The Dec 10 design shows the same order.
- Some names start with a space (" Jesus Film Project", " StoryRunners", " Unto®") and one starts with a small letter ("her.BIBLE"). A plain sort would put those in the wrong place.
- "Global Ministries Greatest Needs" (#0703618) is in the live list under G, not at the top.
- The full list is under 48 today, so Load more won't show on it yet. Searches need it now: on production, "campus" finds 180 ministries and "cru" finds 355.
- `ministriesList` returns the list in AEM order (contracts.md section 3, Tam's section). This ticket does not change it.

## In scope (Part 1)

- On the Ministries tab with no search, the cards show in this order:
  1. Cru Greatest Needs, found by its designation number `0763355`, first.
  2. Every other ministry A to Z by name. Leading and trailing spaces, upper and lower case, and marks like "®" don't change the order.
  3. Two ministries with the same name keep their AEM order. A ministry with no name goes last, in AEM order.
  4. If `0763355` isn't in the list, everything is A to Z.
- The sort lives in Lane 3 code under `src/app/searchResults/`, not in `designations.service.js`.
- The page's change stays in the ministries-list branch of `runSearch`, so it merges cleanly with T26's rewrite of the search code.

## Out of scope

| Not here                                                     | Where it lives                                                          |
| ------------------------------------------------------------ | ----------------------------------------------------------------------- |
| Load more, on search results and on the full list            | Part 2 of this ticket, after T26 (EP-2327, Tam)                         |
| The summary and photo fields in AEM                          | EP-2304 (Alex Bateman's team, not assigned yet)                         |
| Writing the ministry summaries                               | EP-2240                                                                 |
| Loading, error and no-results screens                        | T19, EP-2323 (Tam)                                                      |
| What the All tab shows and in what order                     | T16, EP-2331. The All tab keeps today's AEM order until then.           |
| The order of search results                                  | Not changed. Search results keep the best-match order the search gives. |
| "Do not launch before ministry summaries have been provided" | A release rule for Jacob and William (T28), not a build step            |

## Approaches

1. **Sort the list in Lane 3 code on the Ministries tab (picked).** A small function sorts the cards before the page shows them. Nothing in Tam's service or contract changes.
2. **Sort inside `ministriesList`.** Not picked. That is Tam's section, its contract says "in AEM list order", and it would also change the All tab, which belongs to T16.
3. **Trust the AEM authors' order and write no code.** Not picked. The list is in order today, but the ticket asks for the rule, and a ministry added at the end of the AEM list would break it.

## Acceptance criteria (Part 1)

Tested in unit tests:

1. Ministries tab, no search: Cru Greatest Needs (`0763355`) shows first, wherever it sits in the AEM list.
2. The rest show A to Z by name, ignoring leading spaces and case. AEM order `" Unto®"`, `"her.BIBLE"`, `"Athletes in Action"`, `" Jesus Film Project"` shows as Athletes in Action, her.BIBLE, Jesus Film Project, Unto®.
3. A ministry whose name contains "Greatest Needs" but whose number isn't `0763355` (for example "Global Ministries Greatest Needs") sorts by its name, under G.
4. With no `0763355` in the list, every ministry shows A to Z.
5. Two ministries with the same name keep their AEM order. A ministry with no name goes last.
6. Every ministry in the list shows exactly once. None are added or dropped, and each card's name shows exactly as AEM gives it.
7. Ministries tab with a search: results keep the order the search returned.
8. All tab with no search: the list keeps its AEM order.

Checked by eye on localhost at 390 and 1100px wide, with the live give.cru.org list:

9. The Ministries tab shows "Give to Ministries", no count, no labels, Cru Greatest Needs first and the rest A to Z, with Jesus Film Project, StoryRunners and Unto® in their A to Z places.

## Risky

No. Nothing here touches the one-way-door paths in CLAUDE.md. The change is a sort on the search page and a new helper under `src/app/searchResults/`.

## Questions for the BA

None. The order rule matches both the live list and the Dec 10 design.

## Calls made in the spec (check these)

- "Greatest Needs" means Cru Greatest Needs only, found by number `0763355`, not by name, since names can change. Other "Greatest Needs" funds sort A to Z, as in the live list.
- Search results are not sorted. A donor who searches sees the best match first.
- The All tab is left in AEM order for T16 to decide.
- Until Part 2, the full list shows every ministry at once. With 21 today, that looks the same as 48 then Load more.

## Left to the builder

- The helper's file name and place under `src/app/searchResults/`, following the repo's usual style.
- How the A to Z compare is done, as long as it meets criteria 2 to 5.
