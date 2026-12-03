import { Injectable } from '@angular/core';
import { Observable, throwError } from 'rxjs';
import { Dataset } from '@app/features/datasets';
import { DatasetExportFormat } from '@app/features/developers/models/export-format.model';

@Injectable({ providedIn: 'root' })
export class DatasetExportService {
  export(dataset: Dataset, format: DatasetExportFormat): Observable<never> {
    return throwError(
      () =>
        new Error(
          `${dataset.title} has no ${format.toUpperCase()} export. Download the published file.`,
        ),
    );
  }
}
