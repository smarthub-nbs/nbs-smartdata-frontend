export interface ConnectedSource {
  id: string;
  name: string;
  call: string;
  detail: string;
  href: string;
  linkLabel: string;
}

export const CONNECTED_SOURCES: ConnectedSource[] = [
  {
    id: 'catalogue',
    name: 'Published dataset catalogue',
    call: 'GET /v1/dataset/',
    detail:
      'The dataset list, search, and Explore read published datasets from this catalogue.',
    href: '/datasets',
    linkLabel: 'Open the catalogue',
  },
  {
    id: 'tisp-cache',
    name: 'TISP census cache',
    call: 'POST /v1/search/tisp-cache/',
    detail:
      'Census search uses this backend cache. A census result links to the source address returned with that result.',
    href: '/search',
    linkLabel: 'Search the cache',
  },
  {
    id: 'files',
    name: 'Published dataset files',
    call: 'GET /v1/dataset/files/{id}/chart/ and /download/',
    detail: 'Explore charts a published file. Download uses that same file.',
    href: '/explore',
    linkLabel: 'Open Explore',
  },
];
