import { Provider } from '@angular/core';
import { INDICATOR_ADAPTER } from '@app/features/explore/adapters/indicator.adapter';
import { MockIndicatorAdapter } from '@app/features/explore/adapters/mock-indicator.adapter';

export const exploreProviders: Provider[] = [
  MockIndicatorAdapter,
  { provide: INDICATOR_ADAPTER, useExisting: MockIndicatorAdapter },
];
