import {
  isStaleChunkError,
  reloadStaleLazyChunk,
} from '@app/core/navigation/stale-chunk.util';

describe('stale lazy chunks', () => {
  const key = 'nbs_chunk_reload_at';

  beforeEach(() => {
    sessionStorage.removeItem(key);
  });

  it('recognizes a missing dynamic import', () => {
    expect(
      isStaleChunkError(
        new TypeError(
          'Failed to fetch dynamically imported module: http://localhost:4200/chunk-MOZZQYYF.js',
        ),
      ),
    ).toBeTrue();
    expect(isStaleChunkError(new Error('other'))).toBeFalse();
  });

  it('reloads once inside the guard window', () => {
    const assign = jasmine.createSpy('assign');

    expect(reloadStaleLazyChunk('/datasets/1', 1_000, assign)).toBeTrue();
    expect(reloadStaleLazyChunk('/datasets/1', 2_000, assign)).toBeFalse();
    expect(assign).toHaveBeenCalledOnceWith('/datasets/1');
  });
});
