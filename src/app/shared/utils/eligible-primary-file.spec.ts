import { eligiblePrimaryFile } from '@app/shared/utils/eligible-primary-file';

const validated = { is_safe: true, validation_status: 'validated' };
const safePrimary = { id: 'safe-primary', is_primary: true, ...validated };
const safeExtra = { id: 'safe-extra', is_primary: false, ...validated };

describe('eligiblePrimaryFile', () => {
  it('rejects a file whose safety flag is omitted', () => {
    expect(
      eligiblePrimaryFile([
        { id: 'unmarked', is_primary: true, validation_status: 'validated' },
      ]),
    ).toBeNull();
  });

  it('rejects a rejected file even when it is marked safe', () => {
    expect(
      eligiblePrimaryFile([
        {
          id: 'rejected',
          is_primary: true,
          is_safe: true,
          validation_status: 'rejected',
        },
      ]),
    ).toBeNull();
  });

  it('rejects a validated file marked unsafe', () => {
    expect(
      eligiblePrimaryFile([
        {
          id: 'unsafe',
          is_primary: true,
          is_safe: false,
          validation_status: 'validated',
        },
      ]),
    ).toBeNull();
  });

  it('prefers the eligible primary file', () => {
    expect(eligiblePrimaryFile([safeExtra, safePrimary])?.id).toBe(
      'safe-primary',
    );
  });

  it('uses another eligible file when the primary file is not eligible', () => {
    expect(
      eligiblePrimaryFile([
        {
          id: 'unsafe-primary',
          is_primary: true,
          is_safe: false,
          validation_status: 'validated',
        },
        safeExtra,
      ])?.id,
    ).toBe('safe-extra');
  });

  it('returns no file when nothing is eligible', () => {
    expect(eligiblePrimaryFile([])).toBeNull();
    expect(eligiblePrimaryFile(undefined)).toBeNull();
  });
});
