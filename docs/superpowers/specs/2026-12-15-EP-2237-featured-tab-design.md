# EP-2237: Featured tab

Ticket: [EP-2237](https://flightdeck.cru.org/cru/browse/EP-2237) (T15, Lane 3, owner developer). Branch: `search-redesign`. Written Dec 15, 2026.

## Why

The Featured tab shows Cru's time-limited giving campaigns (34 live on Dec 15). Donors can see them by month or by ministry. Today's live page already does this; this ticket rebuilds it in the new look.

Already built by earlier tickets:

| Ticket asks for                                  | Already done by                                                           |
| ------------------------------------------------ | ------------------------------------------------------------------------- |
| Titles wrap in full, no description, no label    | T13, EP-2326 (featured cards never show a label or a line under the name) |
| The campaign's image and Give button             | T13, EP-2326 (`desig-src` with `campaign-page`)                           |
| Start date, month and ministry name on each card | T11, EP-2328 (`startDate`, `startMonth`, `ministry` in the Card)          |
| No count on Featured                             | T12, EP-2321                                                              |

What is left: the switch, the grouping and the headings. Load more comes in Part 2.

## Where the design comes from

Joanna's Dec 10 design on [EP-2295](https://flightdeck.cru.org/cru/browse/EP-2295), approved by Jacob, and the prototype at https://scroll-foam-59282920.figma.site/ (Featured tab, both switch settings). The prototype is clickable at every width, so it stands in for a throwaway mockup. Today's live page (`origin/master`, `searchResults.tpl.html`) shows the current grouping this ticket keeps.

## Two parts, two PRs

Same as EP-2236, so work doesn't wait on T26 (Tam's Load more, EP-2327).

- **Part 1 (this spec, now):** the switch, the grouping and the headings.
- **Part 2 (after T26 merges):** 48 cards, then Load more. Built to the Load more shape proposed on EP-2327 (contracts section 4). The groups are rebuilt from the full list after every batch. Part 2's criteria get written once T26 merges.

## Facts this is built on

- Production has 34 featured campaigns, from June to December 2026, so Load more won't show yet. Staging's data is from about 2022 and has none, so checks use the production list.
- Every live campaign has a ministry name except 2.
- The prototype shows: the switch "By date | By ministry" on the right of the "Featured Giving Opportunities" heading, "By date" picked first; month headings with no year ("December"), each with a thin line running to the right edge; ministry headings A to Z; newest campaign first inside each group.
- On phones the prototype shows the switch on its own line, under the heading.

## In scope (Part 1)

- **The switch:** two buttons, "By date" and "By ministry", in the heading row on the Featured tab only. "By date" is picked when the page loads. Clicking the other button regroups at once, with no new request. The choice stays until the page reloads, including across searches and tab changes, as today. It is not kept in the address. The switch is hidden when there are no results.
- **By date:**
  - One group per month (`startMonth`), newest month first.
  - The heading is the month name only, no year ("December").
  - Inside a month, newest `startDate` first. Same date keeps the search's order.
  - Cards with no `startMonth` go in a last group headed "Other".
- **By ministry:**
  - One group per `ministry` name, A to Z. Case, outer spaces and marks like ® don't change the order, the same as EP-2236.
  - Cards with no `ministry` go in a last group headed "Other".
  - Inside a group, newest `startDate` first, then any with no date. Same date keeps the search's order.
- **Each group** is a heading plus one `designation-grid` (contracts section 2: "It renders one grid per group").
- **The Featured tab groups its search results too**, as today.
- **Wording** goes through `translate`: "By date", "By ministry", "Other".
- The grouping lives in Lane 3 code under `src/app/searchResults/`. The page's changes are small hooks in its template and controller.

## Out of scope

| Not here                                                  | Where it lives                                  |
| --------------------------------------------------------- | ----------------------------------------------- |
| 48 cards, then Load more                                  | Part 2 of this ticket, after T26 (EP-2327, Tam) |
| Loading, error and no-results screens                     | T19, EP-2323 (Tam)                              |
| Featured cards on the All tab                             | T16, EP-2331. They stay ungrouped.              |
| The card's own heading level under the new group headings | T21, EP-2324 (accessibility pass)               |
| Spanish wording                                           | Not now (developer's call on EP-2326)           |

## Approaches

1. **A Lane 3 component that groups the cards and draws one grid per group (picked).** The page passes it the cards and the switch setting. The grid and the card stay simple, and other tabs never carry Featured logic.
2. **Teach `designation-grid` to group.** Not picked. Every tab would carry Featured-only code, and the contract says grouping is the tab's job.
3. **Group in the search service.** Not picked. That is Tam's section.

## Acceptance criteria (Part 1)

Tested in unit tests:

1. On the Featured tab with results, the heading row shows "By date" and "By ministry" buttons, with "By date" pressed (`aria-pressed`). Other tabs show no switch, and the Featured tab with no results shows none.
2. By date: one heading and one grid per month, newest month first. The heading is the month name only: `startMonth` `2026-12-01` shows "December".
3. The month heading doesn't shift with the viewer's time zone: `2026-12-01` shows "December" for a viewer west of UTC too.
4. By date, inside a month: newest `startDate` first; same date keeps the search's order.
5. By date: cards with no `startMonth` go in a last group headed "Other".
6. Two months with the same name in different years (`2026-06-01`, `2027-06-01`) stay two groups, newest first.
7. By ministry: one heading and one grid per ministry, A to Z ignoring case, outer spaces and ®; cards with no `ministry` go in a last group headed "Other".
8. By ministry, inside a group: newest `startDate` first, then cards with no date; same date keeps the search's order.
9. Clicking "By ministry" regroups with no new search request, and the pressed state moves. Clicking "By date" goes back.
10. The choice stays after a new search and after switching tabs and back.
11. Every card shows exactly once, in one group. None are added or dropped, and the card objects are unchanged.
12. The Featured tab with a search groups its results the same way.
13. The All tab shows featured cards ungrouped, as today.

Checked by eye on localhost at 390, 768, 1100 and 1440px wide, with the live production list, compared with the prototype:

14. The switch sits at the right of the heading from 768px up, and on its own line under the heading on phones. Headings are bold with a thin line to the right edge. Each group's cards follow the grid's usual 1, 2 and 4 per row.
15. Using only the keyboard, both switch buttons can be reached, show a focus ring, and work with Enter and Space.

## Risky

No. Nothing here touches the one-way-door paths in CLAUDE.md. The change is a new component under `src/app/searchResults/`, small hooks in the search page, and styles in `_search-redesign.scss`.

## Questions for the BA

None. The grouping rules come from the ticket, the prototype and today's live page.

## Calls made in the spec (check these)

- Cards with no start date go in a last "Other" group when grouped by date. The ticket only names "Other" for ministries; no live campaign lacks a date today.
- The switch keeps its choice until the page reloads, as today, and isn't kept in the address.
- The switch is hidden when there are no results.
- Group headings are `h3`, under the page's `h2`. The card names are `h3` too (from EP-2326); T21 can revisit that.
- The month name never shows a year, even in the rare case of the same month in two years, since the design shows none.

## Left to the builder

- The component's name and files, following the repo's usual style, and where the switch's state lives on the page.
- Whether the ministry name compare reuses the EP-2236 helper's rules through a shared function.
- Exact sizes and spacing of the switch and headings, matched to the prototype.
