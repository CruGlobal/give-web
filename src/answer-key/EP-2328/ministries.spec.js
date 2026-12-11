// Answer-key tests for EP-2328 (T11), AC21: the ministry names file.
// Written from docs/superpowers/specs/2026-12-11-EP-2328-search-service-design.md
// before any app code. Kept in its own file because
// src/common/constants/ministries.js does not exist yet, and a missing import
// fails every test in the file that imports it.
import { MINISTRY_NAMES, ministryName } from 'common/constants/ministries';

// Today's 60 entries from inside productSearch, copied as they are.
const TODAYS_NAMES = {
  '1-TF-1': 'Cru',
  '1-TG-1': 'Athletes In Action',
  '1-TG-2': 'World Priorities',
  '1-TG-3': 'Global Ministries',
  '1-TG-4': 'Global Media',
  '1-TG-5': 'World Headquarters at Lake Hart',
  '1-TG-6': 'JESUS Film Project',
  '1-TG-7': 'Josh McDowell Ministry',
  '1-TG-8': 'Keynote',
  '1-TG-9': 'Global',
  '1-TG-10': "President's Office",
  '1-TG-11': 'Staff Giving',
  '1-TG-12': 'StoryRunners',
  '1-TG-13': 'Worldwide Challenge',
  '1-TH-1': 'Campus Ministry',
  '1-TH-2': 'Donation Services',
  '1-TH-3': 'Faculty Commons',
  '1-TH-4': 'Cities in America',
  '1-TH-5': 'CityConnect',
  '1-TH-6': 'Christian Embassy - Washington, D.C.',
  '1-TH-7': 'Christian Embassy - New York',
  '1-TH-8': 'FamilyLife',
  '1-TH-9': 'Unto®',
  '1-TH-10': 'Gift and Estate Design',
  '1-TH-11': 'Global Executive Ministries',
  '1-TH-12': 'Cru Inner City',
  '1-TH-13': 'ISP',
  '1-TH-14': 'Andre Kole Ministries',
  '1-TH-15': 'Military Ministry',
  '1-TH-16': 'Missionary Kids',
  '1-TH-17': 'Ney Bailey',
  '1-TH-18': 'New Life Resources',
  '1-TH-19': 'Cru High School',
  '1-TH-20': "Women's Ministry",
  '1-TH-21': 'Crossroads',
  '1-TI-1': 'Intl Leadership Foundation',
  '1-TI-2': 'Intl Leadership University',
  '1-TI-3': 'Africa, Central Asia and Middle East (AFRICAME)',
  '1-TI-4': 'Asia',
  '1-TI-5': 'Europe and Russia',
  '1-TI-6': 'Leader Led Movements',
  '1-TI-7': 'Memorials',
  '1-TI-8': 'Priority Associates',
  '1-TJ-1': 'Canada',
  '1-TJ-2': 'Compassionate Evangelism/Responding to Needs',
  '1-TJ-3': 'North Africa / Middle East',
  '1-TJ-4': 'Australia, New Zealand, Pacific (Oceania)',
  '1-TJ-5': 'Pakistan, Central Asia, Turkey',
  '1-TJ-6': 'Central America, South America, Caribbean',
  '1-TJ-7': 'International Ministries',
  '1-TJ-9': "The King's College",
  '1-TJ-10': 'U.S. Ministries',
  '1-TK-1': 'Global Regions',
  '1-TK-2': 'Macedonia Project',
  '1-TX-1': 'Bridges',
  '1-102-1': 'Misc Ministries',
  '1-103-1': 'U.S. Ministries',
  '1-108-1': 'East / Southern Africa',
  '1-108-2': 'Francophone Africa',
  '1-108-3': 'West Africa',
};

describe('EP-2328 answer key: ministry names', () => {
  it("AC21: ministryName('1-TG-6') gives 'JESUS Film Project'", () => {
    expect(ministryName('1-TG-6')).toEqual('JESUS Film Project');
  });

  it('AC21: ministryName gives null for an unknown or missing id', () => {
    expect(ministryName('1-XX-99')).toBeNull();
    expect(ministryName('cru')).toBeNull();
    expect(ministryName(undefined)).toBeNull();
    expect(ministryName(null)).toBeNull();
    expect(ministryName('')).toBeNull();
  });

  it("AC21: MINISTRY_NAMES holds today's 60 entries with the same names", () => {
    expect(Object.keys(MINISTRY_NAMES)).toHaveLength(60);
    expect(MINISTRY_NAMES).toEqual(TODAYS_NAMES);
  });

  it('AC21: ministryName gives the name for every id in MINISTRY_NAMES', () => {
    Object.entries(TODAYS_NAMES).forEach(([orgId, name]) => {
      expect(ministryName(orgId)).toEqual(name);
    });
  });
});
