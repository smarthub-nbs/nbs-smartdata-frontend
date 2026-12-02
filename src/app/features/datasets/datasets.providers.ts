import { Provider, inject } from '@angular/core';
import { environment } from '@env/environment';
import { DATASET_ADAPTER } from '@app/features/datasets/adapters/dataset.adapter';
import { HttpDatasetAdapter } from '@app/features/datasets/adapters/http-dataset.adapter';
import { MockDatasetAdapter } from '@app/features/datasets/adapters/mock-dataset.adapter';

export const datasetsProviders: Provider[] = [
  MockDatasetAdapter,
  HttpDatasetAdapter,
  {
    provide: DATASET_ADAPTER,
    useFactory: () =>
      environment.useMockApi
        ? inject(MockDatasetAdapter)
        : inject(HttpDatasetAdapter),
  },
];
