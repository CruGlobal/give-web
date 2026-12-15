import { ministryOrder } from './ministryOrder';

// EP-2236 Part 1, Group A of the frozen test list. Cases are numbered as in
// the list. Cru Greatest Needs is found by number, written here as a literal.
const card = (name, designationNumber) => ({
  name,
  designationNumber,
  facet: 'ministry',
});
const cgn = () => card('Cru Greatest Needs', '0763355');
const names = (cards) => cards.map((c) => c.name);
const numbers = (cards) => cards.map((c) => c.designationNumber);

// The live give.cru.org list on Dec 15, 2026, in AEM order.
const LIVE = [
  ['Cru Greatest Needs', '0763355'],
  ['Athletes in Action', '2863856'],
  ['Bridges International', '2293153'],
  ['Campus Ministry', '2293580'],
  ['Christian Embassy - New York', '2277989'],
  ['Christian Embassy - Washington, D.C.', '2277786'],
  ['Embark', '0668163'],
  ['EveryStudent.com', '2787935'],
  ['Faculty Commons', '2271527'],
  ['FamilyLife', '2294554'],
  ['Global Ministries Greatest Needs', '0703618'],
  ['her.BIBLE', '0967201'],
  ['High School', '2290417'],
  ['Inner City', '2272458'],
  ['ISP', '2762704'],
  [' Jesus Film Project', '2592320'],
  ['Military Ministry', '2283732'],
  ['Neighbors', '0668245'],
  ['Sightline', '2579585'],
  [' StoryRunners', '2852450'],
  [' Unto®', '0901952'],
];
const live = () => LIVE.map(([name, number]) => card(name, number));

// The criterion 2 example, in AEM order.
const example = () => [
  card(' Unto®', '0901952'),
  card('her.BIBLE', '0967201'),
  card('Athletes in Action', '2863856'),
  card(' Jesus Film Project', '2592320'),
];

describe('ministryOrder', () => {
  it('A1: puts Cru Greatest Needs first when it is in the middle', () => {
    const out = ministryOrder([
      card('Athletes in Action', '2863856'),
      card('Bridges International', '2293153'),
      cgn(),
      card('Campus Ministry', '2293580'),
    ]);

    expect(names(out)).toEqual([
      'Cru Greatest Needs',
      'Athletes in Action',
      'Bridges International',
      'Campus Ministry',
    ]);
  });

  it('A2: puts Cru Greatest Needs first when it is last', () => {
    const out = ministryOrder([
      card('Sightline', '2579585'),
      card('Athletes in Action', '2863856'),
      card('Embark', '0668163'),
      cgn(),
    ]);

    expect(names(out)).toEqual([
      'Cru Greatest Needs',
      'Athletes in Action',
      'Embark',
      'Sightline',
    ]);
  });

  it('A3: keeps Cru Greatest Needs first and still sorts the rest', () => {
    const out = ministryOrder([
      cgn(),
      card('Sightline', '2579585'),
      card('Athletes in Action', '2863856'),
    ]);

    expect(names(out)).toEqual([
      'Cru Greatest Needs',
      'Athletes in Action',
      'Sightline',
    ]);
  });

  it('A4: finds Cru Greatest Needs by number, not name', () => {
    const out = ministryOrder([
      card('Athletes in Action', '2863856'),
      card('Wherever Needed Most', '0763355'),
      card('Sightline', '2579585'),
    ]);

    expect(names(out)).toEqual([
      'Wherever Needed Most',
      'Athletes in Action',
      'Sightline',
    ]);
  });

  it('A5: puts Cru Greatest Needs first even with no name', () => {
    const out = ministryOrder([
      card('Athletes in Action', '2863856'),
      card(null, '0763355'),
      card('Sightline', '2579585'),
    ]);

    expect(numbers(out)).toEqual(['0763355', '2863856', '2579585']);
  });

  it('A6: sorts Global Ministries Greatest Needs under G', () => {
    const out = ministryOrder([
      card('Inner City', '2272458'),
      card('Global Ministries Greatest Needs', '0703618'),
      card('FamilyLife', '2294554'),
      cgn(),
      card('Athletes in Action', '2863856'),
    ]);

    expect(names(out)).toEqual([
      'Cru Greatest Needs',
      'Athletes in Action',
      'FamilyLife',
      'Global Ministries Greatest Needs',
      'Inner City',
    ]);
  });

  it('A7: sorts a card named Cru Greatest Needs with another number under C', () => {
    const out = ministryOrder([
      card('Embark', '0668163'),
      card('Cru Greatest Needs', '1234567'),
      card('Athletes in Action', '2863856'),
      card('Cru Greatest Needs', '0763355'),
    ]);

    expect(numbers(out)).toEqual(['0763355', '2863856', '1234567', '0668163']);
  });

  it('A8: orders the criterion 2 example', () => {
    const out = ministryOrder(example());

    expect(names(out)).toEqual([
      'Athletes in Action',
      'her.BIBLE',
      ' Jesus Film Project',
      ' Unto®',
    ]);
  });

  it('A9: ignores upper and lower case', () => {
    const out = ministryOrder([
      card('ISP', '2762704'),
      card('High School', '2290417'),
      card('Inner City', '2272458'),
      card('her.BIBLE', '0967201'),
    ]);

    expect(names(out)).toEqual([
      'her.BIBLE',
      'High School',
      'Inner City',
      'ISP',
    ]);
  });

  it('A10: ignores trailing spaces, and a tie keeps AEM order', () => {
    const out = ministryOrder([
      card('Embark ', '0668163'),
      card('Athletes in Action ', '2863856'),
      card('Embark', '1234567'),
    ]);

    expect(numbers(out)).toEqual(['2863856', '0668163', '1234567']);
    expect(names(out)).toEqual(['Athletes in Action ', 'Embark ', 'Embark']);
  });

  it('A11: ignores the ® mark', () => {
    const out = ministryOrder([
      card('Untold', '5555555'),
      card(' Unto®', '0901952'),
      card('Sightline', '2579585'),
    ]);

    expect(names(out)).toEqual(['Sightline', ' Unto®', 'Untold']);
  });

  it('A12: treats names that differ only by ® as a tie in AEM order', () => {
    const out = ministryOrder([
      card('Unto®', '0901952'),
      card('Unto', '6666666'),
      card('Athletes in Action', '2863856'),
    ]);

    expect(numbers(out)).toEqual(['2863856', '0901952', '6666666']);
  });

  it('A13: keeps AEM order for two ministries with the same name', () => {
    const out = ministryOrder([
      card('Campus Ministry', '2000002'),
      card('Athletes in Action', '2863856'),
      card('Campus Ministry', '2000001'),
    ]);

    expect(numbers(out)).toEqual(['2863856', '2000002', '2000001']);
  });

  it('A14: keeps AEM order for names that differ only by case and spaces', () => {
    const out = ministryOrder([
      card('JESUS FILM PROJECT', '1111111'),
      card(' jesus film project', '2222222'),
      card('Jesus Film Project', '3333333'),
      card('Athletes in Action', '2863856'),
    ]);

    expect(numbers(out)).toEqual(['2863856', '1111111', '2222222', '3333333']);
  });

  it('A15: puts ministries with no name last, in AEM order', () => {
    const out = ministryOrder([
      card(null, '3000001'),
      card('Sightline', '2579585'),
      card('', '3000002'),
      cgn(),
      card('   ', '3000003'),
      { designationNumber: '3000004', facet: 'ministry' },
      card('Zion Outreach', '4000001'),
      card('Athletes in Action', '2863856'),
    ]);

    expect(numbers(out)).toEqual([
      '0763355',
      '2863856',
      '2579585',
      '4000001',
      '3000001',
      '3000002',
      '3000003',
      '3000004',
    ]);
  });

  it('A16: sorts everything A to Z when 0763355 is not in the list', () => {
    const out = ministryOrder([
      card('Sightline', '2579585'),
      card('Global Ministries Greatest Needs', '0703618'),
      card(' Unto®', '0901952'),
      card('Athletes in Action', '2863856'),
    ]);

    expect(names(out)).toEqual([
      'Athletes in Action',
      'Global Ministries Greatest Needs',
      'Sightline',
      ' Unto®',
    ]);
  });

  it('A17: returns every card exactly once, as the same object, unchanged', () => {
    const input = [...example(), cgn()].map((c) => ({
      ...c,
      key: c.designationNumber,
      path: `/content/give/us/en/designations/${c.designationNumber}.html`,
      summary: 'S',
      photo: null,
    }));
    const copies = input.map((c) => ({ ...c }));

    const out = ministryOrder(input);

    expect(out).toHaveLength(5);
    out.forEach((c) => expect(input).toContain(c));
    expect(new Set(out).size).toEqual(5);
    input.forEach((c) => expect(out).toContain(c));
    input.forEach((c, i) => expect(c).toEqual(copies[i]));
    expect(names(out)).toEqual(
      expect.arrayContaining([' Jesus Film Project', ' Unto®']),
    );
  });

  it('A18: does not reorder the input array', () => {
    const input = example();
    const before = [...input];

    ministryOrder(input);

    expect(input).toHaveLength(4);
    before.forEach((c, i) => expect(input[i]).toBe(c));
    expect(names(input)).toEqual([
      ' Unto®',
      'her.BIBLE',
      'Athletes in Action',
      ' Jesus Film Project',
    ]);
  });

  it('A19: returns an empty list for an empty list', () => {
    expect(ministryOrder([])).toEqual([]);
  });

  it('A20: keeps the live list in its current order', () => {
    const out = ministryOrder(live());

    expect(names(out)).toEqual(LIVE.map(([name]) => name));
  });

  it('A21: puts the live list back in order when it is reversed', () => {
    const out = ministryOrder(live().reverse());

    expect(names(out)).toEqual(LIVE.map(([name]) => name));
  });
});
