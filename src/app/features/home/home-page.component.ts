import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { Router } from '@angular/router';
import { DatasetService, isMeaningfulTopic } from '@app/features/datasets';
import { PageStateComponent } from '@app/shared/ui/page-state/page-state.component';
import { ButtonComponent, IconComponent, type IconName } from '@shared/ui';
import { SearchBarComponent } from '@shared/ui/search-bar/search-bar.component';

interface TopicLink {
  label: string;
  route: string;
}

interface PathwayCard {
  label: string;
  description: string;
  route: string;
  icon: IconName;
}

@Component({
  standalone: true,
  selector: 'app-home-page',
  imports: [
    SearchBarComponent,
    IconComponent,
    PageStateComponent,
    ButtonComponent,
  ],
  templateUrl: './home-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePageComponent {
  private readonly router = inject(Router);
  protected readonly datasetService = inject(DatasetService);

  constructor() {
    this.datasetService.ensureCatalogLoaded();
  }

  protected readonly pathways: PathwayCard[] = [
    {
      label: 'Browse datasets',
      description: 'Official catalogue with metadata, filters, and downloads.',
      route: '/datasets',
      icon: 'database',
    },
    {
      label: 'Explore indicators',
      description: 'Charts and regional comparisons without downloading files.',
      route: '/explore',
      icon: 'bar-chart',
    },
    {
      label: 'Build with API',
      description: 'Integrate statistics into your apps with the Open API.',
      route: '/developers',
      icon: 'code',
    },
  ];

  protected readonly topics = computed<TopicLink[]>(() => {
    return this.datasetService
      .topics()
      .filter(
        (topic) =>
          topic.datasetCount > 0 && isMeaningfulTopic(topic.name, topic.slug),
      )
      .sort((a, b) => b.datasetCount - a.datasetCount)
      .slice(0, 6)
      .map((topic) => ({
        label: topic.name,
        route: `/topics/${topic.slug}`,
      }));
  });

  protected readonly catalogErrorMessage = computed(() => {
    const state = this.datasetService.catalogLoadState();
    return state.status === 'error' ? state.message : null;
  });

  protected smartQuery = '';

  protected retryCatalog(): void {
    this.datasetService.refreshCatalog();
  }

  protected goTo(path: string): void {
    void this.router.navigate([path]);
  }

  protected onSearchSubmit(query: string): void {
    void this.router.navigate(query ? ['/search'] : ['/datasets'], {
      queryParams: query ? { q: query } : {},
    });
  }
}
