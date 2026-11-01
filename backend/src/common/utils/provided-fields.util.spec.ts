import { providedFields } from './provided-fields.util';

describe('providedFields', () => {
  it('drops undefined and null, so stored values are not erased', () => {
    expect(providedFields({ a: 'kept', b: undefined, c: null })).toEqual({ a: 'kept' });
  });

  it('keeps falsy values that were really sent', () => {
    expect(providedFields({ a: 0, b: false, c: '', d: [] })).toEqual({ a: 0, b: false, c: '', d: [] });
  });
});
