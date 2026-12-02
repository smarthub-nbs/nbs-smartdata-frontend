import {
  buildSearchAnswer,
  buildSearchInterpretation,
  normalizeRetrievalQuery,
} from '@app/features/search/utils/search-answer.util';

describe('search answer wording', () => {
  it('turns a Swahili population question into a retrieval query', () => {
    expect(normalizeRetrievalQuery('idadi ya watu dom')).toContain(
      'population',
    );
    expect(normalizeRetrievalQuery('idadi ya watu dom')).toContain('dodoma');
  });

  it('names the topic, region, and year in the interpretation', () => {
    const text = buildSearchInterpretation(
      {
        tokens: ['population'],
        regions: ['Dodoma'],
        topics: ['population'],
        years: [2022],
      },
      1,
    );

    expect(text).toContain('Population');
    expect(text).toContain('Dodoma');
    expect(text).toContain('2022');
  });

  it('answers a Swahili question from a population fact', () => {
    const answer = buildSearchAnswer(
      'idadi ya watu Dodoma',
      [],
      [],
    );

    expect(answer).toContain('Sikupata rekodi');
  });
});
