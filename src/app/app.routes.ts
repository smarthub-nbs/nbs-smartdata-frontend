import { Routes } from '@angular/router';
import { adminGuard } from '@app/core/guards/admin.guard';
import { authGuard } from '@app/core/guards/auth.guard';
import { userAdminGuard } from '@app/core/guards/user-admin.guard';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('@app/layout/site-layout/site-layout.component').then(
        (m) => m.SiteLayoutComponent,
      ),
    children: [
      {
        path: '',
        loadComponent: () =>
          import('@app/features/home/home-page.component').then(
            (m) => m.HomePageComponent,
          ),
      },
      {
        path: 'login',
        loadComponent: () =>
          import('@app/features/auth/login-page.component').then(
            (m) => m.LoginPageComponent,
          ),
      },
      {
        path: 'auth/github/callback',
        loadComponent: () =>
          import('@app/features/auth/github-callback-page.component').then(
            (m) => m.GitHubCallbackPageComponent,
          ),
      },
      {
        path: 'register',
        loadComponent: () =>
          import('@app/features/auth/register-page.component').then(
            (m) => m.RegisterPageComponent,
          ),
      },
      {
        path: 'forgot-password',
        loadComponent: () =>
          import('@app/features/auth/forgot-password-page.component').then(
            (m) => m.ForgotPasswordPageComponent,
          ),
      },
      {
        path: 'reset-password',
        loadComponent: () =>
          import('@app/features/auth/reset-password-page.component').then(
            (m) => m.ResetPasswordPageComponent,
          ),
      },
      {
        path: 'verify-email',
        loadComponent: () =>
          import('@app/features/auth/verify-email-page.component').then(
            (m) => m.VerifyEmailPageComponent,
          ),
      },
      {
        path: 'datasets',
        loadComponent: () =>
          import('@app/features/datasets/datasets-page.component').then(
            (m) => m.DatasetsPageComponent,
          ),
      },
      {
        path: 'datasets/:id',
        loadComponent: () =>
          import('@app/features/datasets/dataset-detail-page.component').then(
            (m) => m.DatasetDetailPageComponent,
          ),
      },
      {
        path: 'topics/:slug',
        loadComponent: () =>
          import('@app/features/datasets/topic-page.component').then(
            (m) => m.TopicPageComponent,
          ),
      },
      {
        path: 'explore',
        loadComponent: () =>
          import('@app/features/explore/explore-page.component').then(
            (m) => m.ExplorePageComponent,
          ),
      },
      {
        path: 'search',
        loadComponent: () =>
          import('@app/features/search/search-page.component').then(
            (m) => m.SearchPageComponent,
          ),
      },
      {
        path: 'about',
        loadComponent: () =>
          import('@app/features/about/about-page.component').then(
            (m) => m.AboutPageComponent,
          ),
      },
      {
        path: 'contact',
        loadComponent: () =>
          import('@app/features/contact/contact-page.component').then(
            (m) => m.ContactPageComponent,
          ),
      },
      {
        path: 'developers',
        loadComponent: () =>
          import('@app/features/developers/developers-page.component').then(
            (m) => m.DevelopersPageComponent,
          ),
      },
      {
        path: 'account',
        canActivate: [authGuard],
        loadComponent: () =>
          import('@app/features/account/account-page.component').then(
            (m) => m.AccountPageComponent,
          ),
      },
      {
        path: 'admin',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('@app/features/admin/admin-page.component').then(
            (m) => m.AdminPageComponent,
          ),
      },
      {
        path: 'users',
        canActivate: [userAdminGuard],
        loadComponent: () =>
          import('@app/features/users/users-page.component').then(
            (m) => m.UsersPageComponent,
          ),
      },
      { path: 'dashboard', redirectTo: '', pathMatch: 'full' },
      { path: 'data', redirectTo: 'datasets', pathMatch: 'full' },
      { path: 'settings', redirectTo: 'account', pathMatch: 'full' },
      {
        path: '**',
        loadComponent: () =>
          import('@app/features/not-found/not-found-page.component').then(
            (m) => m.NotFoundPageComponent,
          ),
      },
    ],
  },
];
