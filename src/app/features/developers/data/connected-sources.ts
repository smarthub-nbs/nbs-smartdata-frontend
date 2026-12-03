export interface ConnectedSource {
  id: string;
  name: string;
  kind: 'Internal SmartData endpoint' | 'Backend cache';
  call: string;
  detail: string;
  href: string;
  linkLabel: string;
}

export const CONNECTED_SOURCES: ConnectedSource[] = [
  {
    id: 'catalogue',
    name: 'Published dataset catalogue',
    kind: 'Internal SmartData endpoint',
    call: 'GET /v1/dataset/',
    detail:
      'The dataset list, search, and Explore read published datasets through this SmartData endpoint.',
    href: '/datasets',
    linkLabel: 'Open the catalogue',
  },
  {
    id: 'tisp-cache',
    name: 'TISP census cache',
    kind: 'Backend cache',
    call: 'POST /v1/search/tisp-cache/',
    detail:
      'Census search reads this SmartData cache. It is not a live connection to an external census system. A census result links to the source address returned with that result.',
    href: '/search',
    linkLabel: 'Search the cache',
  },
  {
    id: 'files',
    name: 'Published dataset files',
    kind: 'Internal SmartData endpoint',
    call: 'GET /v1/dataset/files/{id}/chart/ and /download/',
    detail:
      'Explore and download use these SmartData file endpoints for a published file.',
    href: '/explore',
    linkLabel: 'Open Explore',
  },
];
