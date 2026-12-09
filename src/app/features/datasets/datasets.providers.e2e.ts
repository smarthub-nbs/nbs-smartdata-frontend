import { Provider } from '@angular/core';
import { DATASET_ADAPTER } from '@app/features/datasets/adapters/dataset.adapter';
import { MockDatasetAdapter } from '@app/features/datasets/adapters/mock-dataset.adapter';

export const datasetsProviders: Provider[] = [
  MockDatasetAdapter,
  { provide: DATASET_ADAPTER, useExisting: MockDatasetAdapter },
];
