import {
  AdminActivityEntry,
} from '@app/features/admin/models/admin-analytics.model';
import { collapseActivityBursts } from '@app/features/admin/services/admin-analytics.service';

function entry(
  id: string,
  createdAt: string,
): AdminActivityEntry {
  return {
    id,
    activity_type: 'dataset_audit',
    action: 'file_chart_accessed',
    created_at: createdAt,
    actor_email: 'admin@example.com',
    dataset_id: 'ds-1',
    dataset_slug: 'population-size-2022',
    target_model: null,
    target_id: null,
    endpoint: null,
    method: null,
    status_code: null,
    summary: 'file_chart_accessed on population-size-2022',
    details: null,
  };
}

describe('collapseActivityBursts', () => {
  it('keeps one row when the same person repeats an action in one minute', () => {
    const collapsed = collapseActivityBursts([
      entry('a', '2026-12-02T11:36:13.100Z'),
      entry('b', '2026-12-02T11:36:13.800Z'),
      entry('c', '2026-12-02T11:36:48.000Z'),
    ]);

    expect(collapsed.length).toBe(1);
    expect(collapsed[0].summary).toContain('3 times');
  });

  it('keeps a later minute as its own row', () => {
    const collapsed = collapseActivityBursts([
      entry('a', '2026-12-02T11:36:13.100Z'),
      entry('b', '2026-12-02T11:37:01.000Z'),
    ]);

    expect(collapsed.length).toBe(2);
  });
});
