import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { DatasetUpdateRecord } from '@app/features/datasets/models/dataset.model';

@Component({
  standalone: true,
  selector: 'app-dataset-update-history',
  imports: [DatePipe],
  templateUrl: './dataset-update-history.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DatasetUpdateHistoryComponent {
  readonly loading = input(false);
  readonly entries = input.required<DatasetUpdateRecord[]>();
}
