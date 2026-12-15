import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AccountHubStore } from '@app/features/account/services/account-hub.store';

@Component({
  selector: 'app-account-quick-actions',
  standalone: true,
  host: { class: 'block' },
  templateUrl: './account-quick-actions.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountQuickActionsComponent {
  protected readonly hub = inject(AccountHubStore);
}
