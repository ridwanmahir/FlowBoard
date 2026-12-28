import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  { path: 'login', title: 'Log in · FlowBoard', loadComponent: () => import('./features/auth/login/login.component').then(m => m.LoginComponent) },
  { path: 'register', title: 'Create account · FlowBoard', loadComponent: () => import('./features/auth/register/register.component').then(m => m.RegisterComponent) },
  { path: 'boards', title: 'My Boards · FlowBoard', canActivate: [authGuard], loadComponent: () => import('./features/boards/board-list.component').then(m => m.BoardListComponent) },
  { path: 'boards/:id', title: 'Board · FlowBoard', canActivate: [authGuard], loadComponent: () => import('./features/board/board-detail.component').then(m => m.BoardDetailComponent) },
  { path: '', redirectTo: 'boards', pathMatch: 'full' },
  { path: '**', redirectTo: 'boards' }
];
