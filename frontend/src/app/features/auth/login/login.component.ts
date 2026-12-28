import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="container d-flex justify-content-center align-items-center min-vh-100">
      <div class="card shadow-sm p-4" style="width: 400px; border-radius: 12px;">
        <div class="text-center mb-4">
          <h2 class="fw-bold text-primary">FlowBoard</h2>
          <p class="text-muted">Log in to continue to your boards</p>
        </div>

        <div *ngIf="errorMessage" class="alert alert-danger py-2" role="alert">
          {{ errorMessage }}
        </div>

        <form (ngSubmit)="onLogin()">
          <div class="mb-3">
            <label class="form-label fw-semibold">Email address</label>
            <input type="email" class="form-control" [(ngModel)]="email" name="email" required placeholder="demo@flowboard.com">
          </div>
          <div class="mb-3">
            <label class="form-label fw-semibold">Password</label>
            <input type="password" class="form-control" [(ngModel)]="password" name="password" required placeholder="••••••••">
          </div>
          <button type="submit" class="p-2 btn btn-primary w-100 mb-3 fw-semibold" [disabled]="loading">
            <span *ngIf="loading" class="spinner-border spinner-border-sm me-2"></span>
            Log In
          </button>
        </form>

        <div class="bg-light p-3 rounded mb-3 text-center border">
          <small class="text-muted d-block mb-1">Demo Account Credentials:</small>
          <small class="fw-bold text-dark">Email: demo&#64;flowboard.com</small><br>
          <small class="fw-bold text-dark">Password: Password123!</small>
          <button class="btn btn-outline-secondary btn-sm mt-2 w-100" type="button" (click)="fillDemo()">Fill Demo Credentials</button>
        </div>

        <div class="text-center">
          <small class="text-muted">Don't have an account? <a routerLink="/register" class="text-decoration-none">Sign up</a></small>
        </div>
      </div>
    </div>
  `
})
export class LoginComponent {
  email = '';
  password = '';
  errorMessage = '';
  loading = false;

  constructor(private authService: AuthService, private router: Router) {}

  fillDemo() {
    this.email = 'demo@flowboard.com';
    this.password = 'Password123!';
  }

  onLogin() {
    this.loading = true;
    this.errorMessage = '';
    this.authService.login(this.email, this.password).subscribe({
      next: () => {
        this.loading = false;
        this.router.navigate(['/boards']);
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage = err.error?.message || 'Login failed. Please check credentials.';
      }
    });
  }
}
