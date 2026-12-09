import { ExploreIndicator } from '@app/features/explore/models/explore.model';

export function groupExploreIndicators(
  items: ExploreIndicator[],
): { label: string; items: ExploreIndicator[] }[] {
  const groups: { label: string; items: ExploreIndicator[] }[] = [];
  const indexByLabel = new Map<string, number>();
  for (const item of items) {
    const label = indicatorGroupLabel(item.name);
    const existing = indexByLabel.get(label);
    if (existing === undefined) {
      indexByLabel.set(label, groups.length);
      groups.push({ label, items: [item] });
    } else {
      groups[existing].items.push(item);
    }
  }
  return groups;
}

function indicatorGroupLabel(name: string): string {
  const dash = name.indexOf('—');
  if (dash > 0) {
    return name.slice(0, dash).trim();
  }
  return name.replace(/\s*\((?:19|20)\d{2}\)\s*$/, '').trim() || name;
}
