import { ministryName } from 'common/constants/ministries';

// Test support for EP-2237 Part 1 (Featured tab grouping), used by the
// featuredGroups specs and the search page spec. Built from the frozen test
// list; case numbers there match the test names.

// Pass as a field value to leave that field off the card entirely.
export const OUT = Symbol('left out');

// A synthetic featured Card (frozen list, "Synthetic card defaults"). Fields
// the list doesn't give take the defaults below.
export const card = (
  name,
  designationNumber,
  startDate,
  startMonth,
  ministry,
) => {
  const built = {
    key: `${designationNumber}|c${designationNumber}`,
    facet: 'featured',
    name,
    designationNumber,
    campaignPage: `c${designationNumber}`,
    replacementDesignationNumber: null,
    path: `/c${designationNumber}`,
    type: 'Campaign',
    orgId: 'cru',
    ministry,
    startDate,
    startMonth,
    hasCoverPhoto: null,
    summary: null,
    photo: null,
  };
  Object.keys(built).forEach((field) => {
    if (built[field] === OUT) {
      delete built[field];
    }
  });
  return built;
};

const norm = (text) => (text || '').replace(/\s+/g, ' ').trim();
const all = (root, selector) => Array.from(root.querySelectorAll(selector));
const HEADING_LINK = 'h1 a, h2 a, h3 a, h4 a, h5 a, h6 a';

// A card's name, and its campaign code from the end of its name link.
export const nameOf = (cardEl) =>
  norm(cardEl.querySelector(HEADING_LINK).textContent);
export const codeOf = (cardEl) =>
  cardEl.querySelector(HEADING_LINK).getAttribute('href').split('/').pop();

// Group headings are h3s outside the cards (the spec's "Calls made"; card
// names are h3s too) and outside the trust section.
export const groupHeadings = (root) =>
  all(root, 'h3').filter(
    (h) => !h.closest('designation-card') && !h.closest('search-trust'),
  );

// Group headings and grids, in page order.
const headingsAndGrids = (root) =>
  [...groupHeadings(root), ...all(root, 'designation-grid')].sort((a, b) =>
    a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
  );

// Each heading's text with the cards of the grid after it, read by `read`.
// A grid with no heading before it shows as [null, cards].
export const groupsIn = (root, read = nameOf) => {
  const groups = [];
  headingsAndGrids(root).forEach((el) => {
    if (el.tagName === 'DESIGNATION-GRID') {
      const cards = all(el, 'designation-card').map(read);
      const last = groups[groups.length - 1];
      if (last && last[1] === undefined) {
        last[1] = cards;
      } else {
        groups.push([null, cards]);
      }
    } else {
      groups.push([norm(el.textContent), undefined]);
    }
  });
  return groups;
};

// The groups match, each heading has exactly one grid right after it, and
// every card on the page sits in one of those grids.
export const expectGroups = (root, expected, read = nameOf) => {
  expect(groupsIn(root, read)).toEqual(expected);
  expect(
    headingsAndGrids(root).map((el) =>
      el.tagName === 'DESIGNATION-GRID' ? 'grid' : 'heading',
    ),
  ).toEqual(expected.flatMap(() => ['heading', 'grid']));
  all(root, 'designation-card').forEach((el) =>
    expect(el.closest('designation-grid')).not.toBeNull(),
  );
};

// The 34 live featured search hits from production on Dec 15, 2026, in
// search order (frozen list, A16 and Appendix 1).
export const FEATURED_PROD_HITS = [
  {
    id: 'https://give.cru.org/content/give/us/en/campaigns/0/9/0/0/3/0900366/202606-refugeeday.html',
    facet: 'featured',
    designation_type: 'Campaign',
    secure: '0',
    designation_number: '0900366',
    replacement_designation: 'none',
    path: 'https://give.cru.org/202606-refugeeday',
    organization_id: '1-TH-9',
    customized: '1',
    default_campaign: 'PG6CR2',
    start_date: '2026-06-08T04:00:00Z',
    title: 'UNTO: Make an Impact on World Refugee Day',
  },
  {
    id: 'https://give.cru.org/content/give/us/en/campaigns/1/3/8/2/7/1382791/202608-colombiarelief.html',
    facet: 'featured',
    designation_type: 'Campaign',
    secure: '0',
    designation_number: '1382791',
    replacement_designation: 'none',
    path: 'https://give.cru.org/202608-colombiarelief',
    organization_id: '1-TH-9',
    customized: 'true',
    default_campaign: 'PGSP16',
    start_date: '2026-08-12T04:00:00Z',
    title: 'UNTO: CRITICAL NEED — Colombia Earthquake Relief',
  },
  {
    id: 'https://give.cru.org/content/give/us/en/campaigns/2/2/8/7/4/2287428/202608-reachfreshmen.html',
    facet: 'featured',
    designation_type: 'Campaign',
    secure: '0',
    designation_number: '2287428',
    replacement_designation: 'none',
    path: 'https://give.cru.org/202608-reachfreshmen',
    organization_id: '1-TH-1',
    customized: 'true',
    default_campaign: 'GG8WEB',
    start_date: '2026-08-01T04:00:00Z',
    title:
      '$300,000 Freshmen First Matching Challenge Share Jesus with 2x as many freshmen!',
  },
  {
    id: 'https://give.cru.org/content/give/us/en/campaigns/2/2/8/7/5/2287549/202607-freshmenreach.html',
    facet: 'featured',
    designation_type: 'Campaign',
    secure: '0',
    designation_number: '2287549',
    replacement_designation: 'none',
    path: 'https://give.cru.org/202607-freshmenreach',
    organization_id: '1-TH-1',
    customized: 'true',
    default_campaign: 'GG7WEB',
    start_date: '2026-07-01T04:00:00Z',
    title: 'Pivotal 30-Day Window ... How many freshmen will you reach?',
  },
  {
    id: 'https://give.cru.org/content/give/us/en/campaigns/2/5/7/0/2/2570262/202610-unreachedgroup.html',
    facet: 'featured',
    designation_type: 'Campaign',
    secure: '0',
    designation_number: '2570262',
    replacement_designation: 'none',
    path: 'https://give.cru.org/202610-unreachedgroup',
    organization_id: '1-TG-6',
    customized: 'true',
    default_campaign: 'YGA900',
    start_date: '2026-10-12T04:00:00Z',
    title: 'Reach an Unreached People Group with “JESUS”',
  },
  {
    id: 'https://give.cru.org/content/give/us/en/campaigns/2/7/3/2/4/2732480/202607-annualpowerpacks.html',
    facet: 'featured',
    designation_type: 'Campaign',
    secure: '0',
    designation_number: '2732480',
    replacement_designation: 'none',
    path: 'https://give.cru.org/202607-annualpowerpacks',
    organization_id: '1-TH-12',
    customized: 'true',
    default_campaign: 'TG7FOP',
    start_date: '2026-07-20T04:00:00Z',
    title:
      "Kids Need School … and Kids Need You Give to Cru® Inner City's Annual PowerPack® Outreach",
  },
  {
    id: 'https://give.cru.org/content/give/us/en/campaigns/2/7/6/9/1/2769182/202608-shipaid.html',
    facet: 'featured',
    designation_type: 'Campaign',
    secure: '0',
    designation_number: '2769182',
    replacement_designation: 'none',
    path: 'https://give.cru.org/202608-shipaid',
    organization_id: '1-TH-9',
    customized: 'true',
    default_campaign: 'PG8CR1',
    start_date: '2026-09-08T10:00:00Z',
    title: 'UNTO: Ship aid and share hope in the toughest places!',
  },
  {
    id: 'https://give.cru.org/content/give/us/en/campaigns/2/7/8/5/0/2785090/202607-reachseekers.html',
    facet: 'featured',
    designation_type: 'Campaign',
    secure: '0',
    designation_number: '2785090',
    replacement_designation: 'none',
    path: 'https://give.cru.org/202607-reachseekers',
    organization_id: '1-TG-6',
    customized: '1',
    default_campaign: 'YG7900',
    start_date: '2026-07-07T04:00:00Z',
    title: 'Reach Seekers with "JESUS" in Their Heart Language',
  },
  {
    id: 'https://give.cru.org/content/give/us/en/campaigns/2/8/5/6/1/2856114/202609-lifeline.html',
    facet: 'featured',
    designation_type: 'Campaign',
    secure: '0',
    designation_number: '2856114',
    replacement_designation: 'none',
    path: 'https://give.cru.org/202609-lifeline',
    organization_id: '1-103-1',
    customized: 'true',
    default_campaign: '9G9WEB',
    start_date: '2026-09-10T10:55:00Z',
    title: 'Be a Lifeline to Closed-Nation Seekers!',
  },
  {
    id: 'https://give.cru.org/content/give/us/en/campaigns/2/5/7/1/1/2571179/202612-reachingpeople.html',
    facet: 'featured',
    designation_type: 'Campaign',
    secure: '0',
    designation_number: '2571179',
    replacement_designation: 'none',
    path: 'https://give.cru.org/202612-reachingpeople',
    organization_id: '1-TG-6',
    customized: '1',
    default_campaign: 'YGC300',
    start_date: '2026-11-25T03:13:00Z',
    title: 'Reach People with “JESUS”',
  },
  {
    id: 'https://give.cru.org/content/give/us/en/campaigns/0/7/8/5/0/0785095/202612-gospelexpansion.html',
    facet: 'featured',
    designation_type: 'Campaign',
    secure: '0',
    designation_number: '0785095',
    replacement_designation: 'none',
    path: 'https://give.cru.org/202612-gospelexpansion',
    customized: 'true',
    default_campaign: 'GGCWEB',
    start_date: '2026-12-01T05:00:00Z',
    title: '$550,000 Gospel Expansion Matching Challenge',
  },
  {
    id: 'https://give.cru.org/content/give/us/en/campaigns/0/9/0/1/9/0901952/202608-revealhopeinplaces.html',
    facet: 'featured',
    designation_type: 'Campaign',
    secure: '0',
    designation_number: '0901952',
    replacement_designation: 'none',
    path: 'https://give.cru.org/202608-revealhopeinplaces',
    organization_id: '1-TH-9',
    customized: 'true',
    default_campaign: 'PG6CR3',
    start_date: '2026-08-17T04:00:00Z',
    title: 'UNTO: Reveal Hope in Tough Places',
  },
  {
    id: 'https://give.cru.org/content/give/us/en/campaigns/1/0/1/2/8/1012849/202610-wholecampussend.html',
    facet: 'featured',
    designation_type: 'Campaign',
    secure: '0',
    designation_number: '1012849',
    replacement_designation: 'none',
    path: 'https://give.cru.org/202610-wholecampussend',
    organization_id: '1-TH-1',
    customized: 'true',
    default_campaign: 'GGAWEB',
    start_date: '2026-10-01T04:00:00Z',
    title:
      'From the Whole Campus to the Whole World You make the miracle of "Win, Build, Send" possible!',
  },
  {
    id: 'https://give.cru.org/content/give/us/en/campaigns/1/2/8/8/5/1288510/202606-vzrelief.html',
    facet: 'featured',
    designation_type: 'Campaign',
    secure: '0',
    designation_number: '1288510',
    replacement_designation: 'none',
    path: 'https://give.cru.org/202606-vzrelief',
    organization_id: '1-TH-9',
    customized: 'true',
    default_campaign: 'PGSP03',
    start_date: '2026-06-27T21:18:00Z',
    title: 'UNTO: CRITICAL NEED — Venezuela Earthquake Relief',
  },
  {
    id: 'https://give.cru.org/content/give/us/en/campaigns/1/3/2/3/5/1323501/202609-brokenhearted.html',
    facet: 'featured',
    designation_type: 'Campaign',
    secure: '0',
    designation_number: '1323501',
    replacement_designation: 'none',
    path: 'https://give.cru.org/202609-brokenhearted',
    organization_id: '1-TH-9',
    customized: 'true',
    default_campaign: 'PG9CR4',
    start_date: '2026-10-30T20:49:00Z',
    title: 'UNTO: Ministry to the Brokenhearted',
  },
  {
    id: 'https://give.cru.org/content/give/us/en/campaigns/2/5/7/1/1/2571179/202608-sendfilm.html',
    facet: 'featured',
    designation_type: 'Campaign',
    secure: '0',
    designation_number: '2571179',
    replacement_designation: 'none',
    path: 'https://give.cru.org/202608-sendfilm',
    organization_id: '1-TG-6',
    customized: '1',
    default_campaign: 'YG8900',
    start_date: '2026-08-04T04:00:00Z',
    title: '$130k Challenge Grant: Help Send Film Teams with “JESUS”',
  },
  {
    id: 'https://give.cru.org/content/give/us/en/campaigns/2/7/8/9/5/2789555/202609-unreachedpeople.html',
    facet: 'featured',
    designation_type: 'Campaign',
    secure: '0',
    designation_number: '2789555',
    replacement_designation: 'none',
    path: 'https://give.cru.org/202609-unreachedpeople',
    organization_id: '1-TG-6',
    customized: 'true',
    default_campaign: 'YG9900',
    start_date: '2026-09-01T04:00:00Z',
    title: 'Reach Unreached People with "JESUS"',
  },
  {
    id: 'https://give.cru.org/content/give/us/en/campaigns/2/8/5/6/1/2856114/202608-lifeline2.html',
    facet: 'featured',
    designation_type: 'Campaign',
    secure: '0',
    designation_number: '2856114',
    replacement_designation: 'none',
    path: 'https://give.cru.org/202608-lifeline2',
    organization_id: '1-103-1',
    customized: 'true',
    default_campaign: '9G9MSE',
    start_date: '2026-09-10T10:55:00Z',
    title: 'Be a Lifeline to Closed-Nation Seekers!',
  },
  {
    id: 'https://give.cru.org/content/give/us/en/campaigns/2/8/5/7/2/2857262/202610-worldfoodday.html',
    facet: 'featured',
    designation_type: 'Campaign',
    secure: '0',
    designation_number: '2857262',
    replacement_designation: 'none',
    path: 'https://give.cru.org/202610-worldfoodday',
    organization_id: '1-TH-9',
    customized: 'true',
    default_campaign: 'PGACR1',
    start_date: '2026-10-12T04:00:00Z',
    title: 'UNTO: DOUBLE Your Impact on World Food Day',
  },
  {
    id: 'https://give.cru.org/content/give/us/en/campaigns/1/3/9/2/3/1392376/202609-biblesandaid.html',
    facet: 'featured',
    designation_type: 'Campaign',
    secure: '0',
    designation_number: '1392376',
    replacement_designation: 'none',
    path: 'https://give.cru.org/202609-biblesandaid',
    organization_id: '1-TH-9',
    customized: 'true',
    default_campaign: 'PG9CR3',
    start_date: '2026-09-30T04:00:00Z',
    title: 'UNTO: Give Critical Aid and Bibles',
  },
  {
    id: 'https://give.cru.org/content/give/us/en/campaigns/2/8/5/6/1/2856114/202608-ccevangelism.html',
    facet: 'featured',
    designation_type: 'Campaign',
    secure: '0',
    designation_number: '2856114',
    replacement_designation: 'none',
    path: 'https://give.cru.org/202608-ccevangelism',
    organization_id: '1-103-1',
    customized: 'true',
    start_date: '2026-08-24T12:50:00Z',
    title: 'A Lifeline for Closed Nation Seekers',
  },
  {
    id: 'https://give.cru.org/content/give/us/en/campaigns/2/8/5/7/2/2857262/202609-mealsandhope.html',
    facet: 'featured',
    designation_type: 'Campaign',
    secure: '0',
    designation_number: '2857262',
    replacement_designation: 'none',
    path: 'https://give.cru.org/202609-mealsandhope',
    organization_id: '1-TH-9',
    customized: 'true',
    default_campaign: 'PG9WB1',
    start_date: '2026-09-14T11:03:00Z',
    title: 'UNTO: Rush Lifesaving Meals to Hungry Families',
  },
  {
    id: 'https://give.cru.org/content/give/us/en/campaigns/0/7/8/5/0/0785095/202611-gospelexpansion.html',
    facet: 'featured',
    designation_type: 'Campaign',
    secure: '0',
    designation_number: '0785095',
    replacement_designation: 'none',
    path: 'https://give.cru.org/202611-gospelexpansion',
    customized: 'true',
    default_campaign: 'GGBWEB',
    start_date: '2026-11-01T18:58:00Z',
    title: 'Your impact DOUBLED to share Jesus on campus',
  },
  {
    id: 'https://give.cru.org/content/give/us/en/campaigns/1/0/7/1/9/1071922/202609-provideglasses.html',
    facet: 'featured',
    designation_type: 'Campaign',
    secure: '0',
    designation_number: '1071922',
    replacement_designation: 'none',
    path: 'https://give.cru.org/202609-provideglasses',
    organization_id: '1-TH-9',
    customized: 'true',
    default_campaign: 'PG9CR2',
    start_date: '2026-09-01T04:30:00Z',
    title: 'UNTO: Provide Eyeglasses in Tough Places',
  },
  {
    id: 'https://give.cru.org/content/give/us/en/campaigns/1/1/5/6/1/1156109/202608-impactwomen.html',
    facet: 'featured',
    designation_type: 'Campaign',
    secure: '0',
    designation_number: '1156109',
    replacement_designation: 'none',
    path: 'https://give.cru.org/202608-impactwomen',
    organization_id: '1-TH-9',
    customized: '1',
    default_campaign: 'PG8CR2',
    start_date: '2026-08-03T04:00:00Z',
    title: 'UNTO: Restore Dignity for Women in Tough Places',
  },
  {
    id: 'https://give.cru.org/content/give/us/en/campaigns/2/2/8/7/4/2287428/202609-freshmensept.html',
    facet: 'featured',
    designation_type: 'Campaign',
    secure: '0',
    designation_number: '2287428',
    replacement_designation: 'none',
    path: 'https://give.cru.org/202609-freshmensept',
    organization_id: '1-TH-1',
    customized: 'true',
    default_campaign: 'GG9WEB',
    start_date: '2026-09-01T04:00:00Z',
    title: 'DOUBLE Impact: Deadline 9/30/26',
  },
  {
    id: 'https://give.cru.org/content/give/us/en/campaigns/2/8/5/6/1/2856114/202608-lifeline1.html',
    facet: 'featured',
    designation_type: 'Campaign',
    secure: '0',
    designation_number: '2856114',
    replacement_designation: 'none',
    path: 'https://give.cru.org/202608-lifeline1',
    organization_id: '1-103-1',
    customized: 'true',
    default_campaign: '9G9GSE',
    start_date: '2026-09-10T10:55:00Z',
    title: 'Be a Lifeline to Closed-Nation Seekers!',
  },
  {
    id: 'https://give.cru.org/content/give/us/en/campaigns/2/8/8/1/2/2881231/202606-crusummermissions.html',
    facet: 'featured',
    designation_type: 'Campaign',
    secure: '0',
    designation_number: '2881231',
    replacement_designation: 'none',
    path: 'https://give.cru.org/202606-crusummermissions',
    organization_id: '1-TH-1',
    customized: 'true',
    default_campaign: 'GG6WEB',
    start_date: '2026-06-01T04:00:00Z',
    title: 'Cru® Summer Missions Win. Build. Send!',
  },
  {
    id: 'https://give.cru.org/content/give/us/en/campaigns/0/8/7/3/0/0873054/202606-criticalaid.html',
    facet: 'featured',
    designation_type: 'Campaign',
    secure: '0',
    designation_number: '0873054',
    replacement_designation: 'none',
    path: 'https://give.cru.org/202606-criticalaid',
    organization_id: '1-TH-9',
    customized: 'true',
    default_campaign: 'PG6CR1',
    start_date: '2026-06-23T16:00:00Z',
    title: 'UNTO: Provide Critical Aid for Unique Outreach',
  },
  {
    id: 'https://give.cru.org/content/give/us/en/campaigns/2/8/3/5/2/2835230/202607-cleanwatchermatch.html',
    facet: 'featured',
    designation_type: 'Campaign',
    secure: '0',
    designation_number: '2835230',
    replacement_designation: 'none',
    path: 'https://give.cru.org/202607-cleanwatchermatch',
    organization_id: '1-TH-9',
    customized: 'true',
    default_campaign: 'PG7CR1',
    start_date: '2026-07-01T04:00:00Z',
    title: 'Provide for clean water and hope',
  },
  {
    id: 'https://give.cru.org/content/give/us/en/campaigns/2/8/5/6/1/2856114/202608-ccevangelism-md.html',
    facet: 'featured',
    designation_type: 'Campaign',
    secure: '0',
    designation_number: '2856114',
    replacement_designation: 'none',
    path: 'https://give.cru.org/202608-ccevangelism-md',
    organization_id: '1-103-1',
    customized: 'true',
    start_date: '2026-08-24T12:50:00Z',
    title: 'A Lifeline for Closed Nation Seekers',
  },
  {
    id: 'https://give.cru.org/content/give/us/en/campaigns/2/8/6/7/0/2867089/202607-feedthehungry.html',
    facet: 'featured',
    designation_type: 'Campaign',
    secure: '0',
    designation_number: '2867089',
    replacement_designation: 'none',
    path: 'https://give.cru.org/202607-feedthehungry',
    organization_id: '1-103-1',
    customized: '1',
    default_campaign: '8G7WEB',
    start_date: '2026-07-30T10:03:00Z',
    title: 'Feed the Hungry & Share Jesus!',
  },
  {
    id: 'https://give.cru.org/content/give/us/en/campaigns/0/9/0/1/9/0901952/202612-helpandhope.html',
    facet: 'featured',
    designation_type: 'Campaign',
    secure: '0',
    designation_number: '0901952',
    replacement_designation: 'none',
    path: 'https://give.cru.org/202612-helpandhope',
    organization_id: '1-TH-9',
    customized: '1',
    default_campaign: 'PGCWB1',
    start_date: '2026-12-03T14:00:00Z',
    title: 'UNTO: MATCHING GIFT to Bring Help and Hope',
  },
  {
    id: 'https://give.cru.org/content/give/us/en/campaigns/0/9/0/1/9/0901952/202610-untogiftcatalog/202611-untogc-fop.html',
    facet: 'featured',
    designation_type: 'Campaign',
    secure: '0',
    designation_number: '0901952',
    replacement_designation: 'none',
    path: 'https://give.cru.org/202611-untogc-fop',
    organization_id: '1-TH-9',
    customized: '0',
    default_campaign: 'PGBCRU',
    start_date: '2026-12-08T21:04:00Z',
    title: 'Unto: Explore the 2026 Gift Catalog',
  },
];

// The hits as Cards, by the rule in frozen list A16: startDate is the UTC
// date of start_date and ministry comes from organization_id.
export const prodCards = () =>
  FEATURED_PROD_HITS.map((hit) => {
    const day = new Date(hit.start_date).toISOString().slice(0, 10);
    const campaignPage = hit.id.split('/').pop().replace('.html', '');
    return {
      key: `${hit.designation_number}|${campaignPage}`,
      facet: 'featured',
      name: hit.title,
      designationNumber: hit.designation_number,
      campaignPage,
      replacementDesignationNumber: null,
      path: hit.path,
      type: hit.designation_type,
      orgId: hit.organization_id || 'cru',
      ministry: ministryName(hit.organization_id),
      startDate: day,
      startMonth: `${day.slice(0, 7)}-01`,
      hasCoverPhoto: null,
      summary: null,
      photo: null,
    };
  });

// Frozen list Appendix 2: the expected groups, cards by campaign code.
export const PROD_BY_DATE = [
  [
    'December',
    ['202611-untogc-fop', '202612-helpandhope', '202612-gospelexpansion'],
  ],
  ['November', ['202612-reachingpeople', '202611-gospelexpansion']],
  [
    'October',
    [
      '202609-brokenhearted',
      '202610-unreachedgroup',
      '202610-worldfoodday',
      '202610-wholecampussend',
    ],
  ],
  [
    'September',
    [
      '202609-biblesandaid',
      '202609-mealsandhope',
      '202609-lifeline',
      '202608-lifeline2',
      '202608-lifeline1',
      '202608-shipaid',
      '202609-unreachedpeople',
      '202609-provideglasses',
      '202609-freshmensept',
    ],
  ],
  [
    'August',
    [
      '202608-ccevangelism',
      '202608-ccevangelism-md',
      '202608-revealhopeinplaces',
      '202608-colombiarelief',
      '202608-sendfilm',
      '202608-impactwomen',
      '202608-reachfreshmen',
    ],
  ],
  [
    'July',
    [
      '202607-feedthehungry',
      '202607-annualpowerpacks',
      '202607-reachseekers',
      '202607-freshmenreach',
      '202607-cleanwatchermatch',
    ],
  ],
  [
    'June',
    [
      '202606-vzrelief',
      '202606-criticalaid',
      '202606-refugeeday',
      '202606-crusummermissions',
    ],
  ],
];

export const PROD_BY_MINISTRY = [
  [
    'Campus Ministry',
    [
      '202610-wholecampussend',
      '202609-freshmensept',
      '202608-reachfreshmen',
      '202607-freshmenreach',
      '202606-crusummermissions',
    ],
  ],
  ['Cru Inner City', ['202607-annualpowerpacks']],
  [
    'JESUS Film Project',
    [
      '202612-reachingpeople',
      '202610-unreachedgroup',
      '202609-unreachedpeople',
      '202608-sendfilm',
      '202607-reachseekers',
    ],
  ],
  [
    'U.S. Ministries',
    [
      '202609-lifeline',
      '202608-lifeline2',
      '202608-lifeline1',
      '202608-ccevangelism',
      '202608-ccevangelism-md',
      '202607-feedthehungry',
    ],
  ],
  [
    'Unto®',
    [
      '202611-untogc-fop',
      '202612-helpandhope',
      '202609-brokenhearted',
      '202610-worldfoodday',
      '202609-biblesandaid',
      '202609-mealsandhope',
      '202608-shipaid',
      '202609-provideglasses',
      '202608-revealhopeinplaces',
      '202608-colombiarelief',
      '202608-impactwomen',
      '202607-cleanwatchermatch',
      '202606-vzrelief',
      '202606-criticalaid',
      '202606-refugeeday',
    ],
  ],
  ['Other', ['202612-gospelexpansion', '202611-gospelexpansion']],
];
