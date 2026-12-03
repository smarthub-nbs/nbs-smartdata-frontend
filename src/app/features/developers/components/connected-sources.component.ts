import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CONNECTED_SOURCES } from '@app/features/developers/data/connected-sources';

@Component({
  standalone: true,
  selector: 'app-connected-sources',
  imports: [RouterLink],
  templateUrl: './connected-sources.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConnectedSourcesComponent {
  protected readonly sources = CONNECTED_SOURCES;
}
