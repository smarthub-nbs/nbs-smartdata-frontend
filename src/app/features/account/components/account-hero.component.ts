import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AccountHubStore } from '@app/features/account/services/account-hub.store';

@Component({
  selector: 'app-account-hero',
  standalone: true,
  templateUrl: './account-hero.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountHeroComponent {
  protected readonly hub = inject(AccountHubStore);
}
