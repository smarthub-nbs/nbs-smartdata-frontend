import { AdminActivityEntry } from '@app/features/admin/models/admin-analytics.model';

/** One row per actor, action, dataset, and minute. */
export function collapseActivityBursts(
  items: AdminActivityEntry[],
): AdminActivityEntry[] {
  const order: string[] = [];
  const groups = new Map<
    string,
    { entry: AdminActivityEntry; count: number }
  >();

  for (const item of items) {
    const minute = item.created_at.slice(0, 16);
    const key = [
      item.actor_email ?? '',
      item.action,
      item.dataset_slug ?? '',
      minute,
    ].join('|');
    const existing = groups.get(key);
    if (existing) {
      existing.count += 1;
      continue;
    }
    order.push(key);
    groups.set(key, { entry: item, count: 1 });
  }

  return order.map((key) => {
    const group = groups.get(key);
    if (!group || group.count === 1) {
      return group?.entry ?? items[0];
    }
    return {
      ...group.entry,
      summary: `${group.entry.summary} · ${group.count} times in the same minute`,
    };
  });
}
