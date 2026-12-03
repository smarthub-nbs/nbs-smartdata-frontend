import { formatFileSize } from '@app/features/datasets/utils/file-size.util';

describe('formatFileSize', () => {
  it('formats the stored byte count', () => {
    expect(formatFileSize(0)).toBe('0 B');
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(1536)).toBe('1.5 KB');
    expect(formatFileSize(1048576)).toBe('1.0 MB');
  });
});
