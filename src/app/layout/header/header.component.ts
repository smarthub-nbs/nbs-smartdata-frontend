import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  NavigationEnd,
  Router,
  RouterLink,
  RouterLinkActive,
} from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { AuthService } from '@app/core/auth/auth.service';
import { HEADER_NAV_ITEMS } from '@app/layout/header-nav.config';
import { MobileNavService } from '@app/layout/mobile-nav.service';
import { HeaderNavItem } from '@app/layout/models/nav-item.model';
import { ProfileMenuComponent } from '@app/layout/profile-menu/profile-menu.component';
import { ButtonComponent, IconComponent, SearchBarComponent } from '@shared/ui';
import { filter, map, startWith } from 'rxjs';

@Component({
  standalone: true,
  selector: 'app-header',
  imports: [
    FormsModule,
    RouterLink,
    RouterLinkActive,
    ButtonComponent,
    IconComponent,
    SearchBarComponent,
    ProfileMenuComponent,
  ],
  templateUrl: './header.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'closeMobileNav()',
  },
})
export class HeaderComponent {
  protected readonly auth = inject(AuthService);
  protected readonly mobileNav = inject(MobileNavService);
  private readonly router = inject(Router);

  protected searchQuery = '';

  protected readonly visibleNavItems = computed(() =>
    HEADER_NAV_ITEMS.filter((item) => this.canSeeNavItem(item)),
  );

  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
      startWith(this.router.url),
    ),
    { initialValue: this.router.url },
  );

  protected readonly showHeaderSearch = computed(() => {
    const [path] = this.currentUrl().split(/[?#]/, 1);
    return path !== '/';
  });

  protected roleLabel(): string {
    const role = this.auth.user()?.role;
    switch (role) {
      case 'admin':
        return 'Administrator';
      case 'publisher':
        return 'Publisher';
      case 'developer':
        return 'Developer';
      case 'member':
        return 'Member';
      default:
        return 'Guest';
    }
  }

  private canSeeNavItem(item: HeaderNavItem): boolean {
    if (!item.roles?.length) {
      return true;
    }
    if (!this.auth.isAuthenticated()) {
      return false;
    }
    const user = this.auth.user();
    return user !== null && item.roles.includes(user.role);
  }

  protected onSearchSubmit(query: string): void {
    void this.router.navigate(query ? ['/search'] : ['/datasets'], {
      queryParams: query ? { q: query } : {},
    });
    this.mobileNav.close();
  }

  protected closeMobileNav(): void {
    this.mobileNav.close();
  }

  protected goToLogin(): void {
    void this.router.navigate(['/login'], {
      queryParams: { returnUrl: this.router.url },
    });
    this.mobileNav.close();
  }
}
