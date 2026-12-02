import { Injectable } from '@angular/core';
import { Observable, of, throwError } from 'rxjs';
import { DatasetAdapter } from '@app/features/datasets/adapters/dataset-adapter.interface';
import {
  MOCK_DATASETS,
  MOCK_TOPICS,
} from '@app/features/datasets/data/mock-datasets';
import {
  Dataset,
  DatasetFilters,
  DatasetTopic,
} from '@app/features/datasets/models/dataset.model';

@Injectable()
export class MockDatasetAdapter implements DatasetAdapter {
  private datasets: Dataset[] = structuredClone(MOCK_DATASETS);
  private topics: DatasetTopic[] = structuredClone(MOCK_TOPICS);

  list(filters?: DatasetFilters): Observable<Dataset[]> {
    return of(
      this.applyFilters(structuredClone(this.datasets), filters).map(
        (dataset) => ({
          ...dataset,
          status: dataset.status ?? 'published',
        }),
      ),
    );
  }

  getById(id: string): Observable<Dataset> {
    const dataset = this.datasets.find((item) => item.id === id);
    if (!dataset) {
      return throwError(() => new Error(`Dataset not found: ${id}`));
    }
    return of({
      ...structuredClone(dataset),
      status: dataset.status ?? 'published',
    });
  }

  listTopics(): Observable<DatasetTopic[]> {
    return of(structuredClone(this.topics));
  }

  private applyFilters(
    datasets: Dataset[],
    filters?: DatasetFilters,
  ): Dataset[] {
    if (!filters) {
      return datasets;
    }

    const query = filters.query.trim().toLowerCase();

    return datasets.filter((dataset) => {
      if (filters.topicSlug && dataset.topicSlug !== filters.topicSlug) {
        return false;
      }
      if (filters.format && dataset.format !== filters.format) {
        return false;
      }
      if (filters.frequency && dataset.frequency !== filters.frequency) {
        return false;
      }
      if (filters.region && dataset.region !== filters.region) {
        return false;
      }
      if (filters.tag) {
        const tag = filters.tag.toLowerCase();
        const hasTag = dataset.keywords.some(
          (keyword) =>
            keyword.toLowerCase() === tag ||
            keyword.toLowerCase().replace(/\s+/g, '-') === tag,
        );
        if (!hasTag) {
          return false;
        }
      }
      if (filters.license && dataset.license !== filters.license) {
        return false;
      }
      if (
        filters.publisher &&
        !dataset.publisher
          .toLowerCase()
          .includes(filters.publisher.toLowerCase())
      ) {
        return false;
      }
      if (filters.year && String(dataset.year ?? '') !== filters.year) {
        return false;
      }
      if (query) {
        const haystack = [
          dataset.title,
          dataset.description,
          dataset.topicName,
          dataset.region,
          dataset.publisher,
          dataset.license,
          ...dataset.keywords,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) {
          return false;
        }
      }
      return true;
    });
  }
}
