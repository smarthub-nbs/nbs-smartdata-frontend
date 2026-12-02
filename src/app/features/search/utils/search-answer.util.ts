import { SmartSearchResult } from '@app/features/search/models/smart-search.model';
import { ParsedQuery } from '@app/features/search/search-query.parser';

const SWAHILI_QUERY_MARKERS = [
  'idadi',
  'watu',
  'wakazi',
  'wangapi',
  'mkoa',
  'mwaka',
  'kilimo',
  'afya',
  'elimu',
  'uchumi',
  'sensa',
  'maji',
  'utalii',
  'wanawake',
  'wanaume',
];

export function normalizeRetrievalQuery(query: string): string {
  let normalized = query.toLowerCase().replace(/[^a-z0-9\s-]/g, ' ');

  normalized = normalized
    .replace(/\bidadi\s+ya\s+(?:watu|wakazi)\b/g, 'population')
    .replace(/\b(?:watu|wakazi)\s+wangapi\b/g, 'population')
    .replace(/\bwangapi\s+(?:watu|wakazi)\b/g, 'population')
    .replace(/\b(?:watu|wakazi)\b/g, 'population')
    .replace(/\bkilimo\b/g, 'agriculture')
    .replace(/\bafya\b/g, 'health')
    .replace(/\belimu\b/g, 'education')
    .replace(/\buchumi\b/g, 'economy')
    .replace(/\bsensa\b/g, 'census')
    .replace(/\bmaji\b/g, 'water')
    .replace(/\butalii\b/g, 'tourism')
    .replace(/\bmfumuko\s+wa\s+bei\b/g, 'inflation')
    .replace(/\bnumber\s+of\s+(?:people|persons|residents)\b/g, 'population')
    .replace(/\b(?:people|persons|residents)\b/g, 'population')
    .replace(/\bwanawake\b/g, 'female')
    .replace(/\bwanaume\b/g, 'male')
    .replace(/\bdom\b/g, 'dodoma')
    .replace(/\bdsm\b/g, 'dar es salaam')
    .replace(
      /\b(?:in|at|for|the|of|with|official|source|ya|wa|kwa|katika|ni|je|mkoa|mwaka|idadi|ngapi|wangapi|na|niambie|uniambie|uniambia|umetoa|wapi|hii|cha|taarifa|chanzo)\b/g,
      ' ',
    )
    .replace(/\s+/g, ' ')
    .trim();

  return normalized || query.trim();
}

export function buildSearchInterpretation(
  parsed: ParsedQuery,
  resultCount: number,
): string {
  const parts: string[] = [];

  if (parsed.topics.length) {
    parts.push(
      `topics: ${parsed.topics.map((topic) => topic.replace(/^\w/, (letter) => letter.toUpperCase())).join(', ')}`,
    );
  }
  if (parsed.regions.length) {
    parts.push(`regions: ${parsed.regions.join(', ')}`);
  }
  if (parsed.years.length) {
    const min = Math.min(...parsed.years);
    const max = Math.max(...parsed.years);
    parts.push(min === max ? `year: ${min}` : `period: ${min}–${max}`);
  }

  const focus =
    parts.length > 0
      ? `Looking for datasets related to ${parts.join('; ')}.`
      : 'Searching across all national statistics metadata.';

  return `${focus} Found ${resultCount} relevant dataset(s).`;
}

export function suggestSearchIndicators(parsed: ParsedQuery): string[] {
  const indicators: string[] = [];

  if (parsed.topics.includes('population')) {
    indicators.push(
      'Total population',
      'Population growth rate',
      'Median age',
    );
  }
  if (parsed.topics.includes('economy')) {
    indicators.push('GDP growth', 'Consumer price index', 'Inflation rate');
  }
  if (parsed.topics.includes('agriculture')) {
    indicators.push('Crop yield', 'Area harvested', 'Production volume');
  }
  if (parsed.regions.includes('Dodoma')) {
    indicators.push('Dodoma regional population', 'Dodoma district counts');
  }

  return indicators.slice(0, 4);
}

export function buildSearchAnswerFacts(results: SmartSearchResult[]): string[] {
  const dataFacts = results
    .map((result) => result.dataset.dataSummary)
    .filter((fact): fact is string => Boolean(fact))
    .filter((fact, index, facts) => facts.indexOf(fact) === index);

  if (dataFacts.length > 0) {
    return dataFacts.slice(0, 4);
  }

  return results
    .filter((result) => result.dataset.sourceUrl || result.dataset.dataSummary)
    .map((result) => {
      if (result.dataset.dataSummary) {
        return result.dataset.dataSummary;
      }
      return `${result.dataset.title}: ${result.dataset.description}`;
    })
    .filter((fact, index, facts) => facts.indexOf(fact) === index)
    .slice(0, 4);
}

export function buildSearchAnswer(
  query: string,
  results: SmartSearchResult[],
  facts: string[],
): string {
  const isSwahili = isSwahiliQuery(query);

  if (results.length === 0) {
    if (isSwahili) {
      return `Sikupata rekodi ya NBS/TISP inayolingana na “${query}”. Jaribu mada, eneo, au mwaka kwa maelezo zaidi.`;
    }
    return `I could not find a matching NBS/TISP data record for "${query}". Try a broader topic, area, or year.`;
  }

  const externalResults = results.filter((result) => result.dataset.sourceUrl);
  const primary = externalResults[0] ?? results[0];

  if (facts.length > 0) {
    const additionalFacts = facts.slice(1, 3);
    if (isSwahili) {
      const localizedFacts = facts.map((fact) => localizeFactForSwahili(fact));
      return [
        `Kulingana na data ya NBS/TISP, ${localizedFacts[0]}`,
        additionalFacts.length
          ? `Pia nimepata ${localizedFacts.slice(1, 3).join(' ')}`
          : '',
      ]
        .filter(Boolean)
        .join(' ');
    }
    return [
      `Based on the NBS/TISP data I found, ${facts[0]}`,
      additionalFacts.length ? `I also found ${additionalFacts.join(' ')}` : '',
    ]
      .filter(Boolean)
      .join(' ');
  }

  if (isSwahili) {
    return `Kulingana na vyanzo vya NBS/TISP, matokeo yanayokaribiana zaidi ni “${primary.dataset.title}”. ${primary.dataset.description}`;
  }
  return `Based on the NBS/TISP sources, the closest match is "${primary.dataset.title}". ${primary.dataset.description}`;
}

function isSwahiliQuery(query: string): boolean {
  const normalized = ` ${query.toLowerCase().replace(/[^a-z0-9\s]/g, ' ')} `;
  return SWAHILI_QUERY_MARKERS.some((marker) =>
    normalized.includes(` ${marker} `),
  );
}

function localizeFactForSwahili(fact: string): string {
  const populationMatch =
    /^Population size in (.+?) was ([\d,.]+) in (\d{4})\.?$/i.exec(fact.trim());
  if (populationMatch) {
    return `idadi ya watu katika ${populationMatch[1]} ilikuwa ${populationMatch[2]} mwaka ${populationMatch[3]}.`;
  }
  return fact;
}
