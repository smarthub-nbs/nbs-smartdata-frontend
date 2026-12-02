export type TaxonomyKind = 'category' | 'tag' | 'region';

export interface TaxonomyNamedItem {
  id: string;
  name: string;
}

export interface TaxonomyKindCopy {
  tab: string;
  title: string;
  hint: string;
  placeholder: string;
  addLabel: string;
  searchLabel: string;
  emptyTitle: string;
  emptySearchTitle: string;
  created: string;
  renamed: string;
  deleted: string;
  duplicate: string;
}

export const TAXONOMY_KINDS: readonly TaxonomyKind[] = [
  'category',
  'tag',
  'region',
];

export const TAXONOMY_KIND_COPY: Record<TaxonomyKind, TaxonomyKindCopy> = {
  category: {
    tab: 'Topics',
    title: 'Topics',
    hint: 'Each dataset has one topic. People use this to browse the catalog.',
    placeholder: 'e.g. Population',
    addLabel: 'Add topic',
    searchLabel: 'Find a topic',
    emptyTitle: 'No topics yet',
    emptySearchTitle: 'No topics match',
    created: 'Topic added.',
    renamed: 'Topic renamed.',
    deleted: 'Topic deleted.',
    duplicate: 'A topic with this name already exists.',
  },
  tag: {
    tab: 'Tags',
    title: 'Tags',
    hint: 'Optional keywords. A dataset can have several tags.',
    placeholder: 'e.g. Census 2022',
    addLabel: 'Add tag',
    searchLabel: 'Find a tag',
    emptyTitle: 'No tags yet',
    emptySearchTitle: 'No tags match',
    created: 'Tag added.',
    renamed: 'Tag renamed.',
    deleted: 'Tag deleted.',
    duplicate: 'A tag with this name already exists.',
  },
  region: {
    tab: 'Places',
    title: 'Places',
    hint: 'Where the data covers, such as National, Mainland, or a region.',
    placeholder: 'e.g. Dodoma',
    addLabel: 'Add place',
    searchLabel: 'Find a place',
    emptyTitle: 'No places yet',
    emptySearchTitle: 'No places match',
    created: 'Place added.',
    renamed: 'Place renamed.',
    deleted: 'Place deleted.',
    duplicate: 'A place with this name already exists.',
  },
};

export function filterNamedItems<T extends TaxonomyNamedItem>(
  items: T[],
  query: string,
): T[] {
  const needle = query.trim().toLowerCase();
  if (!needle) {
    return items;
  }
  return items.filter((item) => item.name.toLowerCase().includes(needle));
}

export function hasDuplicateName(
  items: TaxonomyNamedItem[],
  name: string,
  exceptId = '',
): boolean {
  const needle = name.trim().toLowerCase();
  if (!needle) {
    return false;
  }
  return items.some(
    (item) =>
      item.id !== exceptId && item.name.trim().toLowerCase() === needle,
  );
}
