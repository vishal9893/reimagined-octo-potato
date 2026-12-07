import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { DttApp } from './app/app';

bootstrapApplication(DttApp, appConfig).catch((err) => console.error(err));
