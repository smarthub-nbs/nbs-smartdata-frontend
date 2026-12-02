import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AccountHubStore } from '@app/features/account/services/account-hub.store';
import { ButtonComponent } from '@shared/ui';

@Component({
  selector: 'app-account-saved-panel',
  standalone: true,
  imports: [ButtonComponent],
  host: { class: 'block min-w-0' },
  templateUrl: './account-saved-panel.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountSavedPanelComponent {
  protected readonly hub = inject(AccountHubStore);
}
