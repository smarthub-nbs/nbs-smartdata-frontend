import { eligiblePrimaryFile } from '@app/shared/utils/eligible-primary-file';

const safePrimary = { id: 'safe-primary', is_primary: true, is_safe: true };
const safeExtra = { id: 'safe-extra', is_primary: false, is_safe: true };
const unmarked = { id: 'unmarked', is_primary: true };
const unsafePrimary = {
  id: 'unsafe-primary',
  is_primary: true,
  is_safe: false,
};

describe('eligiblePrimaryFile', () => {
  it('keeps a file whose safety flag is omitted', () => {
    expect(eligiblePrimaryFile([unmarked])?.id).toBe('unmarked');
  });

  it('prefers the safe primary file', () => {
    expect(eligiblePrimaryFile([safeExtra, safePrimary])?.id).toBe(
      'safe-primary',
    );
  });

  it('uses another safe file when the primary file is unsafe', () => {
    expect(eligiblePrimaryFile([unsafePrimary, safeExtra])?.id).toBe(
      'safe-extra',
    );
  });

  it('returns no file when every file is unsafe', () => {
    expect(eligiblePrimaryFile([unsafePrimary])).toBeNull();
    expect(eligiblePrimaryFile([])).toBeNull();
    expect(eligiblePrimaryFile(undefined)).toBeNull();
  });
});
