# EP-2326: Shared card and grid

Ticket: [EP-2326](https://flightdeck.cru.org/cru/browse/EP-2326) (T13, Lane 3, owner developer). Branch: `search-redesign`. Written Dec 11, 2026.

## Why

Every tab on the new search page shows its results as cards: All Giving Opportunities, Missionaries, Ministries and Featured. This ticket builds that card, and the grid that lays the cards out, once, so every tab looks the same and the later tickets can plug in. Seven tickets wait on it (T14 to T19 and T26), and it is the first link in the project's longest chain of work.

The card only draws what it is given. Building the data (T11) and paging through it (T26) belong to other tickets.

## Where the design comes from

Newest wins when these disagree:

1. Joanna's Dec 10 comment on [EP-2295](https://flightdeck.cru.org/cru/browse/EP-2295), approved by Jacob the same day, and the prototype at https://scroll-foam-59282920.figma.site/ ([Figma file](https://www.figma.com/design/2IKO8sfb67ccLuFIeb7cDF/Give-Site?node-id=323-2838)).
2. `docs/search-redesign/contracts.md`, section 2 (Card). This ticket updates it to match item 1.
3. Earlier decisions on EP-2295 (Dec 4 and Dec 7) and EP DEC-45. The Dec 10 design replaces the "Cru logo for every missing photo" part of DEC-45.

Where the ticket text says otherwise (4 per row on tablets, Cru logo on missionary cards, badge on the image, mobile card not picked), the Dec 10 design wins.

## In scope

- A `designation-card` component and a `designation-grid` component, used as in contracts.md section 2:
  ```html
  <designation-card card="$ctrl.card" show-badge="true"></designation-card>
  <designation-grid
    cards="$ctrl.cards"
    show-badges="false"
    skeleton-count="0"
  ></designation-grid>
  ```
- Their styles, in `src/assets/scss/_search-redesign.scss`, nested under `.give-search` like the rest of that file.
- Swapping the search page's plain result list for the grid. The page template marks this spot: "T13 swaps the list for the card grid". The page passes `show-badges` as true on the All tab only.
- Updating contracts.md section 2 to match this spec (developer owns that section). After it merges, developer comments on EP-2335 with what changed and the commit link.

## Out of scope

| Not here                                                                              | Where it lives                                                                                                |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Building Card objects, summary and photo from AEM, the photo flag, ministry names     | T11, EP-2328 (Tam)                                                                                            |
| Infinite scroll, the "Load more" button, the 48-card first page                       | T26, EP-2327 (Tam)                                                                                            |
| Loading, error and no-results screens, and showing skeletons on the page's first load | T19, EP-2323 (Tam). The grid only supports `skeleton-count`; the page keeps its current loading text for now. |
| Search header, pills and "Displaying X of Y" or "XX results"                          | T12, EP-2321 (Tam)                                                                                            |
| Each tab's own content, Featured month headings, the random missionary set            | T14 to T18 (developer, later tickets)                                                                         |
| New analytics events                                                                  | T24, EP-2325                                                                                                  |
| The full accessibility pass across the page                                           | T21, EP-2324                                                                                                  |
| How couples and people with more than one designation number show                     | Open with Jacob. Until then, one card per Card object.                                                        |

## Approaches

1. **One card, with the layout set by screen width (picked).** Two AngularJS components in the repo's usual folder style. The card has one set of markup, and CSS media queries change the layout per width. On phones the stylesheet moves the photo to the left, hides the buttons and the summary, joins the ministry line and number, and stretches the name link over the whole card. Nothing watches the window size, one set of tests covers the card, and it matches the page shell that T10 built. The phone CSS is the trickier half.
2. **Two card templates switched by width.** Simpler markup per layout, but it has to listen for resizes, can flicker at the switch, and gives two templates to test and keep in sync. Not picked.
3. **React components through react2angular.** Newer tools, but everything else in the search redesign is Angular, and the bridge adds friction for every tab that hosts the card. Not picked.

## The Card object

The card reads the Card object from contracts.md section 2 and never changes it. Today's search service only fills some fields (`name`, `designationNumber`, `campaignPage`, `path`, `facet`, `type`, `orgId`, `ministry`), and the ministries list fills even fewer. So the card treats a missing or `undefined` field the same as `null`. It must never show the words "null" or "undefined".

`facet` is set on today's data: the live ministries list on give.cru.org and give-stage2 marks every item `"facet": "ministry"`, and search hits carry the gateway's facet. As a safety net, a card whose `facet` is missing or is not one of the three values shows no label, the designation thumbnail through `desig-src`, no line under the name, and still shows its name, number and buttons.

## What each card shows

|                         | Missionary (`facet: 'person'`)                                                                                                          | Ministry (`facet: 'ministry'`)                                    | Featured (`facet: 'featured'`)                                      |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------- |
| Image                   | `hasCoverPhoto === false`: person icon on light gray. Otherwise (true, null or missing): the designation thumbnail through `desig-src`. | `photo` if set. Otherwise the Cru logo on light gray.             | The designation thumbnail through `desig-src` with `campaign-page`. |
| Label above the name    | "Missionary", only when `show-badge` is true                                                                                            | "Ministry", only when `show-badge` is true                        | Never. The design shows no label on featured cards.                 |
| Name                    | Always. Wraps; never cut off.                                                                                                           | Same                                                              | Same                                                                |
| Line under the name     | `ministry`, left out if missing                                                                                                         | `summary`, at most 3 lines then cut with "…", left out if missing | None                                                                |
| Number                  | `#` + `designationNumber`, always                                                                                                       | Same                                                              | Same                                                                |
| Buttons (not on phones) | Give a gift, Learn more                                                                                                                 | Same                                                              | Same                                                                |

- The person icon is the Material "person" icon (the one MUI uses), drawn as an inline SVG so it doesn't depend on a font.
- The Cru logo is `src/assets/img/cru-logo.png`.
- Images are decorative, so they get empty alt text, because the name sits right next to them. Photos and thumbnails load lazily (`loading="lazy"`).
- Wording goes through `translate`, like the page shell: "Give a gift", "Learn more", "Ministry", "Missionary". Labels and button text are shown in capitals by CSS, not typed in capitals.

## What the parts do

- **Give a gift** is today's `<product-config>` element with `product-code` set to `designationNumber`, `campaign-page` set to `campaignPage` (empty when null), and `button-label` "Give a gift". It is described by the card's name. It opens today's Give modal. Nothing in product-config changes; the card only restyles its button.
- **The name and Learn more** both link to the page's short address. The rule is today's `buildVanity`: a path like `/designations/0/1/2/3/4/0123456.html` becomes `/0123456`, and any other path is used as it is.
- **The details analytics event** (`analyticsFactory.productViewDetailsEvent(card)`) fires when someone clicks Learn more, as it does today.
- The card has no outputs. It handles Give and its links itself.
- **The grid** draws one card per item in `cards`, in order, as a list. When `skeleton-count` is above 0, it shows that many placeholder cards: plain light gray blocks in the card's shape that gently pulse, hidden from screen readers.

## Layout rules

The look comes from the prototype: Sora bold names, Inter text, the Cru gold Give button (`$colorCru-gold`), an outlined Learn more button with a gold border, rounded corners and a soft shadow. Use the prototype's sizes as the target: name about 21px, buttons 40px tall with 11px bold capitals, and about 20px of padding inside the card.

**Grid**

- Under 768px: 1 card per row (the phone card).
- From 768px to 1049px: 2 per row.
- From 1050px up: 4 per row.
- Cards in a row share the width equally.
- Cards in the same row are the same height. Each card's buttons sit at its bottom, so buttons line up across the row.
- No sideways scrolling at any width from 320px up.
- These widths are the screen width (CSS media queries). That works because `<search-results>` sits on its own full-width page; it isn't placed in a narrower column anywhere.

**Card from 768px up**

- Photo on top, 16:9, filling the box and cropped, never stretched.
- Below it, in order: the label, then the name, then the line, then the number, then the buttons.
- The two buttons sit side by side, take equal widths and fill the row. Their labels never wrap and are never cut off, down to the narrowest 4-across card at 1050px.

**Phone card (under 768px)**

- Horizontal: a fixed-width photo on the left at 4:3, and the text on the right.
- In order: the label, then the name, then one small line.
  - Missionary: "ministry | #number", with the divider drawn by CSS. With no ministry, it's just "#number".
  - Ministry and featured: "#number" only.
- No buttons and no summary. They are hidden with `display: none`, so they are out of the tab order and hidden from screen readers.
- The whole card is one tap target that opens the page. Do this by stretching the name link over the card.

**Fallback image box**

- Light gray, with the person icon or the Cru logo centered at a modest size, never stretched.

## Accessibility

- The grid is a list, and each card is a list item.
- The card's name is a heading with a link inside.
- From 768px up, the tab order inside a card is: name, Give a gift, Learn more. On phones each card is one tab stop.
- Every link and button shows a visible focus ring. On phones the ring goes around the whole card.
- Give a gift and Learn more are described by the card's name (`aria-describedby`), as today, so a screen reader hears which one they belong to.

## Acceptance criteria

Tested in unit tests (Angular components with angular-mocks):

1. The grid shows one card per item in `cards`, in the same order, as items of a list.
2. With `skeleton-count` set to N above 0, the grid shows N placeholder cards that are hidden from screen readers. With 0 or no value, it shows none.
3. Every card shows its name as a link to the short address. `/designations/0/1/2/3/4/0123456.html` becomes `/0123456`; any other path is used as given.
4. Every card shows `#` followed by its designation number, for all three types.
5. With `show-badge` true, a missionary card shows "Missionary" and a ministry card shows "Ministry" before the name. A featured card shows no label. With `show-badge` false or missing, no card shows a label.
6. A missionary card shows its `ministry` under the name, and leaves the line out when `ministry` is missing. A ministry card shows its `summary`, and leaves it out when missing. A featured card shows no line.
7. Images:
   - A missionary with `hasCoverPhoto === false` shows the person icon and requests no image.
   - A missionary with `hasCoverPhoto` true, null or missing shows the designation thumbnail (`desig-src` with its number), loaded lazily.
   - A ministry with `photo` shows that image, loaded lazily.
   - A ministry without `photo` shows the Cru logo.
   - A featured card shows the designation thumbnail with its `campaign-page`.
8. Give a gift is a product-config element with `product-code` set to the designation number and `campaign-page` set to `campaignPage` (empty when null), and it is described by the card's name.
9. Learn more links to the same short address as the name. Clicking it sends one details analytics event with the card.
10. A card with only `name`, `designationNumber`, `path` and `facet` renders without errors and follows the "left out" rules above. It never shows the words "null" or "undefined". A card with no `facet`, or an unknown one, shows no label, the designation thumbnail and no line, plus its name, number and buttons.
11. On the search page, results show in the grid instead of the old list. Labels are on for the All tab and off for the other tabs.

Checked by eye in a local walk-through at 390, 768, 1024, 1100 and 1440px wide, compared with the prototype:

12. 1 card per row under 768px, 2 per row from 768 to 1049px, 4 per row from 1050px.
13. Cards in a row are the same height, and their buttons line up at the bottom.
14. Phones get the horizontal card: no buttons and no summary, the missionary line and number share one line, and tapping anywhere on a card opens its page.
15. Long names wrap, ministry summaries stop at 3 lines, button labels never wrap or get cut off, and nothing scrolls sideways.
16. Fonts, colors, corners, shadow and image shapes (16:9 from 768px up, 4:3 on phones) match the prototype.
17. Using only the keyboard, every link and button can be reached and shows a focus ring. On phones each card is one tab stop.

## Risky

No. Nothing here touches the one-way-door paths in CLAUDE.md. The card uses `<product-config>` as it is (`src/app/productConfig/productConfig.component.js`, which is not on the list), restyles its button from the search stylesheet, and changes nothing under `productConfigForm/`, payment, sign-in, `src/money-invariants/` or the guardrail files. contracts.md is a docs file, not a guardrail file.

## Questions for the BA

None.

## Calls made in the spec (check these)

- The switch points: 768px and 1050px, read from the prototype.
- Skeleton look: plain light gray, gently pulsing (developer agreed).
- The person icon is an inline SVG of the Material "person" icon.
- The card's name is a heading. The builder picks the level to fit the page's headings.
- The details analytics event fires on Learn more only, as today.
- A card with a missing or unknown `facet` falls back to: no label, the designation thumbnail, no line.
- Layout switches on screen width (media queries), since the search page is full width.

## Left to the builder

- Folder and file names for the two components, following the repo's usual style (`name.component.js`, `name.tpl.html`, `name.component.spec.js` side by side).
- Where the short-address rule lives, as long as the search page and the card give the same result. Remove what the list swap leaves unused in the page, along with the tests for it.
- Exact spacing, gaps and shadow values, matched to the prototype.
