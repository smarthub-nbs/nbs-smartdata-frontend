import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AccountHeroComponent } from '@app/features/account/components/account-hero.component';
import { AccountQuickActionsComponent } from '@app/features/account/components/account-quick-actions.component';
import { AccountSavedPanelComponent } from '@app/features/account/components/account-saved-panel.component';
import { AccountSettingsPanelComponent } from '@app/features/account/components/account-settings-panel.component';
import { AccountHubStore } from '@app/features/account/services/account-hub.store';
import { ButtonComponent, IconComponent } from '@shared/ui';

@Component({
  standalone: true,
  selector: 'app-account-page',
  imports: [
    ButtonComponent,
    IconComponent,
    AccountHeroComponent,
    AccountSavedPanelComponent,
    AccountQuickActionsComponent,
    AccountSettingsPanelComponent,
  ],
  providers: [AccountHubStore],
  templateUrl: './account-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountPageComponent {
  protected readonly hub = inject(AccountHubStore);
}
