import { DatePipe, DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import {
  Dataset,
  DatasetIndexingStatus,
  DatasetVersionNote,
} from '@app/features/datasets/models/dataset.model';
import { formatFileSize } from '@app/features/datasets/utils/file-size.util';

const REVISION_LABELS: Record<string, string> = {
  provisional: 'Provisional',
  revised: 'Revised',
  final: 'Final',
};

@Component({
  standalone: true,
  selector: 'app-dataset-metadata-panel',
  imports: [DatePipe, DecimalPipe],
  templateUrl: './dataset-metadata-panel.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DatasetMetadataPanelComponent {
  readonly dataset = input.required<Dataset>();
  readonly indexingStatus = input<DatasetIndexingStatus | null>(null);

  protected readonly unit = computed(() => this.dataset().unit?.trim() ?? '');
  protected readonly revision = computed(() => {
    const value = this.dataset().revision?.trim() ?? '';
    if (!value) {
      return '';
    }
    return REVISION_LABELS[value.toLowerCase()] ?? value;
  });
  protected readonly versionNotes = computed((): DatasetVersionNote[] =>
    (this.dataset().versions ?? []).filter((version) => version.note.trim()),
  );
  protected readonly fileSize = computed(() => {
    const size = this.dataset().fileSize;
    return size == null ? '' : formatFileSize(size);
  });
}
