import {
  DestroyRef,
  Injectable,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { UserRole } from '@app/core/models/user.model';
import { AccountService } from '@app/features/account/services/account.service';
import { SelectOption } from '@shared/ui';

export interface SavedDatasetRow {
  datasetId: string;
  title: string;
  topic: string;
  savedAt: string;
}

type StatIcon = 'dataset' | 'query' | 'role';
type QuickActionIcon = 'search' | 'dataset' | 'chart' | 'code' | 'shield';

export interface HubStat {
  icon: StatIcon;
  label: string;
  value: string;
}

export interface HubQuickAction {
  label: string;
  description: string;
  icon: QuickActionIcon;
  route: string;
  roles?: UserRole[];
}

export type HubSection = 'saved' | 'settings';

@Injectable()
export class AccountHubStore {
  readonly accountService = inject(AccountService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private profileSavedTimer: ReturnType<typeof setTimeout> | null = null;
  private preferenceSavedTimer: ReturnType<typeof setTimeout> | null = null;

  private readonly quickActionDefs: HubQuickAction[] = [
    {
      label: 'Search datasets',
      description: 'Find data by keyword or topic',
      icon: 'search',
      route: '/search',
    },
    {
      label: 'Browse catalog',
      description: 'Explore the full data catalog',
      icon: 'dataset',
      route: '/datasets',
    },
    {
      label: 'Explore dashboards',
      description: 'Visual insights and indicators',
      icon: 'chart',
      route: '/explore',
    },
    {
      label: 'Developer portal',
      description: 'API keys and integration docs',
      icon: 'code',
      route: '/developers',
      roles: ['developer', 'admin'],
    },
    {
      label: 'Admin console',
      description: 'Manage datasets and publishing',
      icon: 'shield',
      route: '/admin',
      roles: ['publisher', 'admin'],
    },
  ];

  readonly account = this.accountService.account;
  readonly hubSection = signal<HubSection>('saved');
  readonly savedQueries = computed(() => this.account()?.savedQueries ?? []);
  readonly savedDatasets = computed<SavedDatasetRow[]>(() =>
    (this.account()?.savedDatasets ?? []).map((item) => ({
      datasetId: item.datasetId,
      title: item.title,
      topic: item.topic,
      savedAt: item.savedAt,
    })),
  );

  readonly stats = computed<HubStat[]>(() => {
    const items: HubStat[] = [
      {
        icon: 'dataset',
        label: 'Saved datasets',
        value: String(this.accountService.savedDatasetCount()),
      },
      {
        icon: 'query',
        label: 'Saved queries',
        value: String(this.accountService.savedQueryCount()),
      },
    ];

    if (this.showRoleStat()) {
      items.push({
        icon: 'role',
        label: 'Account role',
        value: this.roleLabel(),
      });
    }

    return items;
  });

  readonly hasRoleSpecificQuickActions = computed(() =>
    this.quickActionDefs.some(
      (action) =>
        action.roles &&
        this.account()?.role &&
        action.roles.includes(this.account()!.role),
    ),
  );

  readonly showQuickActionsSidebar = computed(
    () => !this.account()?.isVerified || this.hasRoleSpecificQuickActions(),
  );

  readonly showRoleInHero = computed(() => this.showRoleStat());

  readonly showRoleStat = computed(() => {
    const role = this.account()?.role;
    return role === 'developer' || role === 'publisher' || role === 'admin';
  });

  readonly quickActions = computed(() => {
    const role = this.account()?.role;
    if (!role) {
      return [];
    }

    const allowed = this.quickActionDefs.filter(
      (action) => !action.roles || action.roles.includes(role),
    );

    if (role === 'member' || role === 'public') {
      return allowed.filter((action) => action.roles);
    }

    return allowed;
  });

  readonly greeting = computed(() => {
    const name = this.account()?.name?.trim();
    return name ? `Welcome back, ${name.split(' ')[0]}` : 'Welcome back';
  });

  readonly languageOptions: SelectOption[] = [
    { label: 'English', value: 'en' },
    { label: 'Kiswahili', value: 'sw' },
  ];

  profileName = this.account()?.name ?? '';
  profileEmail = this.account()?.email ?? '';
  language = this.account()?.preferences.language ?? 'en';
  readonly profileSaved = signal(false);
  readonly profileSaving = signal(false);
  readonly profileError = signal('');
  readonly profileFieldErrors = signal<Record<string, string>>({});
  readonly preferenceMessage = signal('');

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.profileSavedTimer) {
        clearTimeout(this.profileSavedTimer);
      }
      if (this.preferenceSavedTimer) {
        clearTimeout(this.preferenceSavedTimer);
      }
    });
  }

  profileDirty(): boolean {
    const account = this.account();
    if (!account) {
      return false;
    }
    return this.profileName.trim() !== account.name.trim();
  }

  profileFieldError(key: string): string {
    return this.profileFieldErrors()[key] ?? '';
  }

  onProfileFieldChange(): void {
    this.profileSaved.set(false);
    this.profileError.set('');
    this.profileFieldErrors.set({});
  }

  saveProfile(): void {
    const errors: Record<string, string> = {};
    const name = this.profileName.trim();

    if (!name) {
      errors['name'] = 'Name is required.';
    }

    this.profileFieldErrors.set(errors);
    this.profileError.set('');
    if (Object.keys(errors).length > 0 || !this.profileDirty()) {
      return;
    }

    this.profileSaving.set(true);
    this.accountService
      .updateProfile(name)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((error) => {
        this.profileSaving.set(false);
        if (error) {
          const fieldErrors = error.fieldErrors ?? {};
          this.profileFieldErrors.set(fieldErrors);
          if (Object.keys(fieldErrors).length === 0) {
            this.profileError.set(error.message);
          }
          return;
        }

        this.profileSaved.set(true);
        if (this.profileSavedTimer) {
          clearTimeout(this.profileSavedTimer);
        }
        this.profileSavedTimer = setTimeout(
          () => this.profileSaved.set(false),
          3000,
        );
      });
  }

  scrollToSection(id: string): void {
    this.hubSection.set('settings');
    queueMicrotask(() => {
      document.getElementById(id)?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    });
  }

  setHubSection(section: HubSection): void {
    this.hubSection.set(section);
  }

  onLanguageChange(value: string): void {
    if (value === 'en' || value === 'sw') {
      this.accountService.updatePreferences({ language: value });
      this.language = value;
      this.showPreferenceSaved('Language');
    }
  }

  goTo(path: string): void {
    void this.router.navigate([path]);
  }

  openDataset(row: SavedDatasetRow): void {
    void this.router.navigate(['/datasets', row.datasetId]);
  }

  runQuery(query: string): void {
    void this.router.navigate(['/search'], {
      queryParams: { q: query },
    });
  }

  removeQuery(id: string): void {
    this.accountService.removeSavedQuery(id);
  }

  roleLabel(): string {
    const role = this.account()?.role;
    if (!role) {
      return 'Guest';
    }
    switch (role) {
      case 'admin':
        return 'Admin';
      case 'publisher':
        return 'Publisher';
      case 'developer':
        return 'Developer';
      case 'member':
        return 'Member';
      default:
        return 'Public';
    }
  }

  private showPreferenceSaved(label: string): void {
    this.preferenceMessage.set(`${label} saved`);
    if (this.preferenceSavedTimer) {
      clearTimeout(this.preferenceSavedTimer);
    }
    this.preferenceSavedTimer = setTimeout(
      () => this.preferenceMessage.set(''),
      2500,
    );
  }
}
