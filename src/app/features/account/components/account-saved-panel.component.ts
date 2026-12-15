import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AccountHubStore } from '@app/features/account/services/account-hub.store';
import { ButtonComponent } from '@shared/ui';

@Component({
  standalone: true,
  selector: 'app-account-saved-panel',
  imports: [ButtonComponent],
  host: { class: 'block min-w-0' },
  templateUrl: './account-saved-panel.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountSavedPanelComponent {
  protected readonly hub = inject(AccountHubStore);
}
