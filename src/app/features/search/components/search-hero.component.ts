import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-search-hero',
  standalone: true,
  templateUrl: './search-hero.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchHeroComponent {}
