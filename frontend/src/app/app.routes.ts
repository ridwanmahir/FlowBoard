import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { unsavedChangesGuard } from './core/guards/unsaved-changes.guard';

const info = (page: string, title: string) => ({
  path: page,
  title,
  data: { page },
  loadComponent: () => import('./features/info/info.component').then(m => m.InfoComponent)
});

export const routes: Routes = [
  { path: 'login', title: 'Log in · FlowBoard', loadComponent: () => import('./features/auth/login/login.component').then(m => m.LoginComponent) },
  { path: 'register', title: 'Create account · FlowBoard', loadComponent: () => import('./features/auth/register/register.component').then(m => m.RegisterComponent) },
  { path: 'dashboard', title: 'Dashboard · FlowBoard', canActivate: [authGuard], loadComponent: () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent) },
  { path: 'boards', title: 'My Boards · FlowBoard', canActivate: [authGuard], loadComponent: () => import('./features/boards/board-list.component').then(m => m.BoardListComponent) },
  { path: 'profile', title: 'My Profile · FlowBoard', canActivate: [authGuard], canDeactivate: [unsavedChangesGuard], loadComponent: () => import('./features/profile/profile.component').then(m => m.ProfileComponent) },
  { path: 'boards/:id', title: 'Board · FlowBoard', canActivate: [authGuard], loadComponent: () => import('./features/board/board-detail.component').then(m => m.BoardDetailComponent) },
  info('about', 'About · FlowBoard'),
  info('contact', 'Contact · FlowBoard'),
  info('privacy', 'Privacy Policy · FlowBoard'),
  info('terms', 'Terms of Service · FlowBoard'),
  info('cookies', 'Cookie Policy · FlowBoard'),
  { path: '', redirectTo: 'boards', pathMatch: 'full' },
  { path: '**', title: 'Page not found · FlowBoard', loadComponent: () => import('./features/not-found/not-found.component').then(m => m.NotFoundComponent) }
];
