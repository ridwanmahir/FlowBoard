import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { AuthResponse, User } from '../models/models';
import { ThemeService } from './theme.service';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private apiUrl = `${environment.apiBaseUrl}/api/auth`;

  currentUser = signal<User | null>(this.getStoredUser());
  token = signal<string | null>(localStorage.getItem('flowboard_token'));

  constructor(private http: HttpClient, private themeService: ThemeService) {
    // Restore the signed-in user's saved theme/accent on page load.
    const user = this.currentUser();
    if (user && (user.theme || user.accentColor)) {
      this.themeService.apply(user.theme, user.accentColor);
    }
  }

  private getStoredUser(): User | null {
    try {
      const u = localStorage.getItem('flowboard_user');
      return u ? JSON.parse(u) : null;
    } catch {
      return null;
    }
  }

  private storeSession(res: AuthResponse): void {
    localStorage.setItem('flowboard_token', res.token);
    localStorage.setItem('flowboard_user', JSON.stringify(res.user));
    this.token.set(res.token);
    this.currentUser.set(res.user);
    // Header avatar + theme/accent apply immediately at login.
    this.themeService.apply(res.user.theme, res.user.accentColor);
  }

  login(email: string, password: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/login`, { email, password }).pipe(
      tap(res => this.storeSession(res))
    );
  }

  register(fullName: string, email: string, password: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/register`, { fullName, email, password }).pipe(
      tap(res => this.storeSession(res))
    );
  }

  /** Merge profile changes into the stored user so the header updates. */
  updateCurrentUser(partial: Partial<User>): void {
    const current = this.currentUser();
    if (!current) return;
    const updated = { ...current, ...partial };
    this.currentUser.set(updated);
    try {
      localStorage.setItem('flowboard_user', JSON.stringify(updated));
    } catch {
      // Storage unavailable: in-memory user is still updated.
    }
    if (partial.theme || partial.accentColor) {
      this.themeService.apply(updated.theme, updated.accentColor);
    }
  }

  logout(): void {
    localStorage.removeItem('flowboard_token');
    localStorage.removeItem('flowboard_user');
    this.token.set(null);
    this.currentUser.set(null);
    // Theme/accent stay as a device preference for the login screen.
  }

  isLoggedIn(): boolean {
    return !!this.token();
  }
}
