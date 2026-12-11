import { MINISTRY_NAMES, ministryName } from './ministries';

describe('ministry names', () => {
  it('gives the short display name for a known organization_id', () => {
    expect(ministryName('1-TG-6')).toEqual('JESUS Film Project');
    expect(ministryName('1-TH-8')).toEqual('FamilyLife');
    expect(ministryName('1-108-3')).toEqual('West Africa');
  });

  it('gives null for an unknown, empty or missing id', () => {
    expect(ministryName('1-XX-99')).toBeNull();
    expect(ministryName('cru')).toBeNull();
    expect(ministryName('')).toBeNull();
    expect(ministryName(undefined)).toBeNull();
    expect(ministryName(null)).toBeNull();
  });

  it.each([
    'constructor',
    'toString',
    'hasOwnProperty',
    'valueOf',
    '__proto__',
  ])('gives null for %p, not a built-in object property', (orgId) => {
    expect(ministryName(orgId)).toBeNull();
  });

  it('has a non-empty name for every id, and no id maps to null', () => {
    Object.entries(MINISTRY_NAMES).forEach(([orgId, name]) => {
      expect(typeof name).toEqual('string');
      expect(name.trim()).not.toEqual('');
      expect(ministryName(orgId)).toEqual(name);
    });
  });
});
