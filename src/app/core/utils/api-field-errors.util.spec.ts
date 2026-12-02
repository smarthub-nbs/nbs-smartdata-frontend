import { ApiError } from '@app/core/models/api-error.model';
import { fieldErrorsFromApi } from '@app/core/utils/api-field-errors.util';

describe('fieldErrorsFromApi', () => {
  it('returns an empty map when the error is not an API error', () => {
    expect(fieldErrorsFromApi(new Error('nope'))).toEqual({});
    expect(fieldErrorsFromApi(null)).toEqual({});
  });

  it('returns an empty map when the body has no field details', () => {
    expect(fieldErrorsFromApi(new ApiError('bad', 400, null))).toEqual({});
    expect(
      fieldErrorsFromApi(new ApiError('bad', 400, { message: 'no' })),
    ).toEqual({});
    expect(
      fieldErrorsFromApi(new ApiError('bad', 400, { error: { details: {} } })),
    ).toEqual({});
  });

  it('maps snake_case keys and skips blank messages', () => {
    const error = new ApiError('bad', 400, {
      error: {
        details: {
          fields: {
            first_name: ['  ', 'Enter a name.'],
            email: ['Use a valid email.'],
            note: ['   '],
          },
        },
      },
    });

    expect(fieldErrorsFromApi(error, { first_name: 'name' })).toEqual({
      name: 'Enter a name.',
      email: 'Use a valid email.',
    });
  });
});
