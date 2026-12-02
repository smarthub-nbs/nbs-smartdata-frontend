import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AccountSecurityComponent } from '@app/features/account/components/account-security.component';
import { AccountHubStore } from '@app/features/account/services/account-hub.store';
import { ButtonComponent, SelectInputComponent } from '@shared/ui';
import { TextInputComponent } from '@shared/ui/form/text-input.component';

@Component({
  standalone: true,
  selector: 'app-account-settings-panel',
  imports: [
    FormsModule,
    ButtonComponent,
    TextInputComponent,
    SelectInputComponent,
    AccountSecurityComponent,
  ],
  templateUrl: './account-settings-panel.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountSettingsPanelComponent {
  protected readonly hub = inject(AccountHubStore);
}
