import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="container d-flex justify-content-center align-items-center min-vh-100">
      <div class="card shadow-sm p-4" style="width: 400px; border-radius: 12px;">
        <div class="text-center mb-4">
          <h2 class="fw-bold text-primary">FlowBoard</h2>
          <p class="text-muted">Create your account</p>
        </div>

        <div *ngIf="errorMessage" class="alert alert-danger py-2" role="alert">
          {{ errorMessage }}
        </div>

        <form (ngSubmit)="onRegister()">
          <div class="mb-3">
            <label class="form-label fw-semibold">Full Name</label>
            <input type="text" class="form-control" [(ngModel)]="fullName" name="fullName" required placeholder="John Doe">
          </div>
          <div class="mb-3">
            <label class="form-label fw-semibold">Email address</label>
            <input type="email" class="form-control" [(ngModel)]="email" name="email" required placeholder="john@example.com">
          </div>
          <div class="mb-3">
            <label class="form-label fw-semibold">Password</label>
            <input type="password" class="form-control" [(ngModel)]="password" name="password" required minlength="6" placeholder="••••••••">
          </div>
          <button type="submit" class="p-2 btn btn-primary w-100 mb-3 fw-semibold" [disabled]="loading">
            <span *ngIf="loading" class="spinner-border spinner-border-sm me-2"></span>
            Sign Up
          </button>
        </form>

        <div class="text-center">
          <small class="text-muted">Already have an account? <a routerLink="/login" class="text-decoration-none">Log in</a></small>
        </div>
      </div>
    </div>
  `
})
export class RegisterComponent {
  fullName = '';
  email = '';
  password = '';
  errorMessage = '';
  loading = false;

  constructor(private authService: AuthService, private router: Router) {}

  onRegister() {
    this.loading = true;
    this.errorMessage = '';
    this.authService.register(this.fullName, this.email, this.password).subscribe({
      next: () => {
        this.loading = false;
        this.router.navigate(['/boards']);
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage = err.error?.message || 'Registration failed. Please check inputs.';
      }
    });
  }
}
