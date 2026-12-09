import { Provider } from '@angular/core';
import { DATASET_ADAPTER } from '@app/features/datasets/adapters/dataset.adapter';
import { HttpDatasetAdapter } from '@app/features/datasets/adapters/http-dataset.adapter';

export const datasetsProviders: Provider[] = [
  HttpDatasetAdapter,
  { provide: DATASET_ADAPTER, useExisting: HttpDatasetAdapter },
];
