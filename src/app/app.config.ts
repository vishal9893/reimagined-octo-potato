import { ApplicationConfig } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { mockLayoutInterceptor } from './core/data/dtt-mock-layout.interceptor';
import { provideDttFilters } from './features/filters/dtt-filters.providers';
import { provideDttSqlLab } from './features/sql-lab/dtt-sql-lab.providers';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    provideHttpClient(withInterceptors([mockLayoutInterceptor])),
    provideDttFilters(),
    provideDttSqlLab(),
  ],
};
