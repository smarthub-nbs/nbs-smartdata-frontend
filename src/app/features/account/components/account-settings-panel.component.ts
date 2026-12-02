import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AccountSecurityComponent } from '@app/features/account/components/account-security.component';
import { AccountHubStore } from '@app/features/account/services/account-hub.store';
import {
  ButtonComponent,
  SelectInputComponent,
  TextInputComponent,
} from '@shared/ui';

@Component({
  selector: 'app-account-settings-panel',
  standalone: true,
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
