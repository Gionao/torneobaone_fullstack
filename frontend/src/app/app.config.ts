import { ApplicationConfig, inject, provideAppInitializer } from '@angular/core';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { routes } from './app.routes';
import { apiBaseInterceptor } from '@core/interceptors/api-base.interceptor';
import { credentialsInterceptor } from '@core/interceptors/credentials.interceptor';
import { authTokenInterceptor } from '@core/interceptors/auth-token.interceptor';
import { unauthorizedInterceptor } from '@core/interceptors/unauthorized.interceptor';
import { errorInterceptor } from '@core/interceptors/error.interceptor';
import { AuthService } from '@core/auth/services/auth.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes, withComponentInputBinding(), withInMemoryScrolling({ scrollPositionRestoration: 'top' })),
    provideHttpClient(withInterceptors([
      apiBaseInterceptor, credentialsInterceptor, unauthorizedInterceptor, authTokenInterceptor, errorInterceptor,
    ])),
    provideAppInitializer(() => inject(AuthService).initializeSession()),
  ],
};
