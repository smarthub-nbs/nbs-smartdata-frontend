import { Provider } from '@angular/core';
import { INDICATOR_ADAPTER } from '@app/features/explore/adapters/indicator.adapter';
import { HttpIndicatorAdapter } from '@app/features/explore/adapters/http-indicator.adapter';

export const exploreProviders: Provider[] = [
  HttpIndicatorAdapter,
  { provide: INDICATOR_ADAPTER, useExisting: HttpIndicatorAdapter },
];
