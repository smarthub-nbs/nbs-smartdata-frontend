import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { APP_INITIALIZER, ApplicationConfig } from '@angular/core';
import { provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { csrfInterceptor } from '@app/core/interceptors/csrf.interceptor';
import { authInterceptor } from '@app/core/interceptors/auth.interceptor';
import { errorInterceptor } from '@app/core/interceptors/error.interceptor';
import { AuthService } from '@app/core/auth/auth.service';
import { datasetsProviders } from '@app/features/datasets/datasets.providers';
import { exploreProviders } from '@app/features/explore/explore.providers';

import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    provideHttpClient(
      withInterceptors([csrfInterceptor, authInterceptor, errorInterceptor]),
    ),
    {
      provide: APP_INITIALIZER,
      multi: true,
      deps: [AuthService],
      useFactory: (auth: AuthService) => () =>
        firstValueFrom(auth.loadCurrentUser()),
    },
    ...datasetsProviders,
    ...exploreProviders,
  ],
};
