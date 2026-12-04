import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatasetFilters } from '@app/features/datasets/models/dataset.model';
import { DatasetService } from '@app/features/datasets/services/dataset.service';
import { ButtonComponent, IconComponent } from '@shared/ui';

@Component({
  standalone: true,
  selector: 'app-dataset-filter-bar',
  imports: [FormsModule, ButtonComponent, IconComponent],
  templateUrl: './dataset-filter-bar.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DatasetFilterBarComponent {
  protected readonly datasetService = inject(DatasetService);

  readonly clear = output<void>();

  protected filters = this.datasetService.activeFilters;

  protected readonly showAdvanced = signal(false);

  protected readonly activeFilterCount = computed(() => {
    const f = this.filters();
    return [
      f.query,
      f.topicSlug,
      f.format,
      f.frequency,
      f.region,
      f.tag,
      f.license,
      f.publisher,
      f.year,
    ].filter((value) => !!value).length;
  });

  protected onFilterChange(key: keyof DatasetFilters, value: string): void {
    this.datasetService.setFilters({ [key]: value });
  }

  protected toggleAdvanced(): void {
    this.showAdvanced.update((open) => !open);
  }

  protected onClear(): void {
    this.clear.emit();
  }

  protected clearChip(key: keyof DatasetFilters): void {
    this.datasetService.setFilters({ [key]: '' });
  }

  protected readonly activeChips = computed(() => {
    const filters = this.filters();
    const chips: { key: keyof DatasetFilters; label: string }[] = [];
    if (filters.query) {
      chips.push({ key: 'query', label: filters.query });
    }
    if (filters.topicSlug) {
      const topic = this.datasetService
        .topics()
        .find((item) => item.slug === filters.topicSlug);
      chips.push({
        key: 'topicSlug',
        label: topic?.name ?? filters.topicSlug,
      });
    }
    this.addChip(chips, 'format', filters.format);
    this.addChip(chips, 'frequency', filters.frequency);
    this.addChip(chips, 'region', filters.region);
    if (filters.tag) {
      const tag = this.datasetService
        .tags()
        .find((item) => item.slug === filters.tag);
      chips.push({ key: 'tag', label: tag?.name ?? filters.tag });
    }
    this.addChip(chips, 'license', filters.license);
    this.addChip(chips, 'publisher', filters.publisher);
    this.addChip(chips, 'year', filters.year);
    return chips;
  });

  private addChip(
    chips: { key: keyof DatasetFilters; label: string }[],
    key: keyof DatasetFilters,
    value: string,
  ): void {
    if (value) {
      chips.push({ key, label: value });
    }
  }
}
