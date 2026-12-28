import { Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { ProfileService } from '../../core/services/profile.service';
import { ThemeService } from '../../core/services/theme.service';
import { ThemePreference, UpdateProfile, UserProfile } from '../../core/models/models';
import { AvatarComponent } from '../../shared/avatar.component';
import { UserMenuComponent } from '../../shared/user-menu.component';
import { ACCENT_COLORS, AVATAR_COLORS } from '../../shared/palette';
import { HasUnsavedChanges } from '../../core/guards/unsaved-changes.guard';

interface ProfileForm {
  fullName: string;
  bio: string;
  jobTitle: string;
  location: string;
  avatarColor: string;
  avatarImage: string | null;
  theme: ThemePreference;
  accentColor: string;
  emailNotifications: boolean;
  chatNotifications: boolean;
}

/**
 * My Profile & Customize: details, avatar photo/colour, theme + accent
 * (live preview, saved with the profile), notification preferences and
 * password change. Unsaved changes are guarded on route leave and
 * browser unload; leaving discards the theme/accent preview.
 */
@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, AvatarComponent, UserMenuComponent],
  styleUrl: './profile.component.scss',
  template: `
    <header class="app-header">
      <nav class="navbar px-3 px-md-4 py-2" aria-label="Main">
        <div class="container-fluid p-0">
          <a class="fb-logo" routerLink="/boards" aria-label="FlowBoard home">
            <span class="fb-logo-mark" aria-hidden="true"><i></i><i></i><i></i></span>FlowBoard
          </a>
          <div class="d-flex align-items-center gap-2">
            <a routerLink="/dashboard" class="btn btn-ghost-light btn-sm">Dashboard</a>
            <a routerLink="/boards" class="btn btn-ghost-light btn-sm">My Boards</a>
            <app-user-menu></app-user-menu>
          </div>
        </div>
      </nav>
    </header>

    <main class="container my-4 my-md-5 profile-page">
      <h1 class="h3 fw-bold mb-1">My Profile</h1>
      <p class="text-muted mb-4">Your details, avatar and preferences — how teammates see you across FlowBoard.</p>

      <div *ngIf="loading" class="text-center py-5" role="status" aria-label="Loading your profile">
        <div class="spinner-border text-primary"></div>
        <p class="text-muted mt-2">Loading your profile…</p>
      </div>

      <div *ngIf="loadError && !profile" class="alert alert-danger d-flex justify-content-between align-items-center" role="alert">
        <span>{{ loadError }}</span>
        <button class="btn btn-sm btn-outline-danger" (click)="load()">Retry</button>
      </div>

      <ng-container *ngIf="profile">
        <!-- Header card -->
        <section class="profile-card profile-hero" aria-label="Profile summary">
          <div class="profile-cover" aria-hidden="true"
               [style.background]="'linear-gradient(120deg, ' + form.accentColor + ', #0891b2)'"></div>
          <div class="profile-hero-body">
            <span class="profile-avatar">
              <app-avatar [name]="form.fullName" [avatarImage]="form.avatarImage"
                          [color]="form.avatarColor" [size]="96"></app-avatar>
            </span>
            <h2 class="h4 fw-bold mb-1 mt-2">{{ form.fullName || profile.fullName }}</h2>
            <p class="text-muted mb-0">
              <span *ngIf="form.jobTitle">{{ form.jobTitle }} · </span>{{ profile.email }}
              <span *ngIf="form.location"> · {{ form.location }}</span>
            </p>
            <p class="small text-muted mb-0">Member since {{ profile.memberSince | date:'MMMM yyyy' }}</p>
            <dl class="profile-stats">
              <div><dt>Boards</dt><dd>{{ profile.stats.boardsCount }}</dd></div>
              <div><dt>Assigned</dt><dd>{{ profile.stats.assignedTasks }}</dd></div>
              <div><dt>Approved done</dt><dd>{{ profile.stats.completedTasks }}</dd></div>
              <div><dt>Comments</dt><dd>{{ profile.stats.commentsCount }}</dd></div>
              <div><dt>Chat messages</dt><dd>{{ profile.stats.chatMessagesCount }}</dd></div>
              <div><dt>Evidence 📎</dt><dd>{{ profile.stats.attachmentsCount }}</dd></div>
            </dl>
          </div>
        </section>

        <!-- Edit details -->
        <section class="profile-card" aria-labelledby="edit-details-title">
          <h2 id="edit-details-title" class="h5 fw-bold mb-3">Edit details</h2>
          <div class="mb-3">
            <label class="form-label fw-semibold" for="profile-name">Full name <span class="text-danger" aria-hidden="true">*</span></label>
            <input id="profile-name" class="form-control" [(ngModel)]="form.fullName" name="fullName"
                   maxlength="100" autocomplete="name" [class.is-invalid]="nameError">
            <div class="invalid-feedback">Enter a name between 2 and 100 characters.</div>
          </div>
          <div class="mb-3">
            <label class="form-label fw-semibold" for="profile-bio">Bio</label>
            <textarea id="profile-bio" class="form-control" [(ngModel)]="form.bio" name="bio" rows="3"
                      maxlength="280" placeholder="A sentence or two about you and your work…"></textarea>
            <div class="form-text text-end">{{ form.bio.length }}/280</div>
          </div>
          <div class="row g-3">
            <div class="col-md-6">
              <label class="form-label fw-semibold" for="profile-title">Job title</label>
              <input id="profile-title" class="form-control" [(ngModel)]="form.jobTitle" name="jobTitle"
                     maxlength="80" placeholder="e.g. Product Designer" autocomplete="organization-title">
            </div>
            <div class="col-md-6">
              <label class="form-label fw-semibold" for="profile-location">Location</label>
              <input id="profile-location" class="form-control" [(ngModel)]="form.location" name="location"
                     maxlength="80" placeholder="e.g. Dhaka, Bangladesh">
            </div>
          </div>
        </section>

        <!-- Avatar -->
        <section class="profile-card" aria-labelledby="avatar-title">
          <h2 id="avatar-title" class="h5 fw-bold mb-3">Avatar</h2>
          <div class="d-flex flex-wrap align-items-center gap-3 mb-3">
            <app-avatar [name]="form.fullName" [avatarImage]="form.avatarImage"
                        [color]="form.avatarColor" [size]="72"></app-avatar>
            <div class="d-flex flex-wrap gap-2">
              <input id="avatar-file" type="file" class="visually-hidden" accept="image/png,image/jpeg,image/webp"
                     (change)="onAvatarFile($event)" aria-label="Upload a profile photo">
              <label class="btn btn-outline-primary mb-0 avatar-file-label" for="avatar-file">
                {{ form.avatarImage ? 'Change photo' : 'Upload photo' }}
              </label>
              <button *ngIf="form.avatarImage" type="button" class="btn btn-outline-secondary"
                      (click)="form.avatarImage = null">Remove photo</button>
            </div>
          </div>
          <p class="small text-muted">PNG, JPEG or WebP. The photo is cropped to a square and resized in your browser before saving.</p>
          <span class="form-label fw-semibold d-block" id="avatar-color-label">Initials colour</span>
          <div class="swatch-row" role="group" aria-labelledby="avatar-color-label">
            <button type="button" *ngFor="let color of avatarColors" class="swatch"
                    [style.background-color]="color.value"
                    [attr.aria-pressed]="form.avatarColor === color.value"
                    [attr.aria-label]="'Use ' + color.name + ' avatar colour'" [title]="color.name"
                    (click)="form.avatarColor = color.value">
              <span *ngIf="form.avatarColor === color.value" aria-hidden="true">✓</span>
            </button>
          </div>
          <p class="small text-muted mt-2 mb-0">Shown when you have no photo — in headers, boards, chat and comments.</p>
        </section>

        <!-- Preferences -->
        <section class="profile-card" id="preferences" aria-labelledby="preferences-title">
          <h2 id="preferences-title" class="h5 fw-bold mb-3" tabindex="-1">Preferences</h2>

          <span class="form-label fw-semibold d-block" id="theme-label">Theme</span>
          <div class="theme-segments" role="radiogroup" aria-labelledby="theme-label">
            <button type="button" *ngFor="let option of themeOptions" role="radio"
                    [attr.aria-checked]="form.theme === option.value"
                    (click)="setTheme(option.value)">{{ option.label }}</button>
          </div>
          <p class="small text-muted mt-2">Applies immediately so you can preview it. “System” follows your device setting.</p>

          <span class="form-label fw-semibold d-block mt-4" id="accent-label">Accent colour</span>
          <div class="swatch-row" role="group" aria-labelledby="accent-label">
            <button type="button" *ngFor="let color of accentColors" class="swatch"
                    [style.background-color]="color.value"
                    [attr.aria-pressed]="form.accentColor === color.value"
                    [attr.aria-label]="'Use ' + color.name + ' accent colour'" [title]="color.name"
                    (click)="setAccent(color.value)">
              <span *ngIf="form.accentColor === color.value" aria-hidden="true">✓</span>
            </button>
          </div>
          <p class="small text-muted mt-2">Buttons, links, headers and progress bars use your accent colour.</p>

          <div class="pref-row">
            <span>
              <label class="fw-semibold d-block" for="pref-email">Email notifications</label>
              <small class="text-muted">Board invites and important updates by email.</small>
            </span>
            <div class="form-check form-switch mb-0">
              <input id="pref-email" type="checkbox" class="form-check-input" role="switch"
                     [(ngModel)]="form.emailNotifications" name="emailNotifications">
            </div>
          </div>
          <div class="pref-row">
            <span>
              <label class="fw-semibold d-block" for="pref-chat">Chat notifications</label>
              <small class="text-muted">New board chat messages while you are away.</small>
            </span>
            <div class="form-check form-switch mb-0">
              <input id="pref-chat" type="checkbox" class="form-check-input" role="switch"
                     [(ngModel)]="form.chatNotifications" name="chatNotifications">
            </div>
          </div>
        </section>

        <!-- Sticky save bar -->
        <div *ngIf="dirty" class="save-bar" role="region" aria-label="Unsaved changes">
          <strong class="me-auto">You have unsaved changes</strong>
          <button type="button" class="btn btn-outline-secondary" (click)="discard()" [disabled]="saving">Discard</button>
          <button type="button" class="btn btn-primary" (click)="save()" [disabled]="saving">
            <span *ngIf="saving" class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
            {{ saving ? 'Saving…' : 'Save profile' }}
          </button>
        </div>
        <div *ngIf="!dirty" class="d-flex justify-content-end mb-4">
          <button type="button" class="btn btn-primary" (click)="save()" [disabled]="saving">
            <span *ngIf="saving" class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
            {{ saving ? 'Saving…' : 'Save profile' }}
          </button>
        </div>

        <!-- Security -->
        <section class="profile-card" aria-labelledby="security-title">
          <h2 id="security-title" class="h5 fw-bold mb-3">Security</h2>
          <div *ngIf="isDemoAccount" class="alert alert-warning" role="note">
            You are signed in with the shared demo account. Changing its password
            changes the demo login for everyone — please leave it as
            <strong>Password123!</strong> unless you know what you are doing.
          </div>
          <div *ngIf="passwordError" class="alert alert-danger py-2" role="alert">{{ passwordError }}</div>
          <div *ngIf="passwordSuccess" class="alert alert-success py-2" role="status">{{ passwordSuccess }}</div>
          <form (ngSubmit)="changePassword()" novalidate>
            <div class="mb-3">
              <label class="form-label fw-semibold" for="pw-current">Current password</label>
              <div class="input-group">
                <input id="pw-current" [type]="showCurrent ? 'text' : 'password'" class="form-control"
                       [(ngModel)]="currentPassword" name="currentPassword" autocomplete="current-password">
                <button type="button" class="btn btn-outline-secondary" (click)="showCurrent = !showCurrent"
                        [attr.aria-label]="showCurrent ? 'Hide current password' : 'Show current password'"
                        [attr.aria-pressed]="showCurrent">{{ showCurrent ? 'Hide' : 'Show' }}</button>
              </div>
            </div>
            <div class="mb-3">
              <label class="form-label fw-semibold" for="pw-new">New password</label>
              <div class="input-group">
                <input id="pw-new" [type]="showNew ? 'text' : 'password'" class="form-control"
                       [(ngModel)]="newPassword" name="newPassword" autocomplete="new-password"
                       placeholder="At least 8 characters, with a letter and a number">
                <button type="button" class="btn btn-outline-secondary" (click)="showNew = !showNew"
                        [attr.aria-label]="showNew ? 'Hide new password' : 'Show new password'"
                        [attr.aria-pressed]="showNew">{{ showNew ? 'Hide' : 'Show' }}</button>
              </div>
              <div *ngIf="newPassword" aria-live="polite">
                <div class="strength-track" aria-hidden="true">
                  <div class="strength-fill" [style.width.%]="strength.percent"
                       [style.background]="strength.color"></div>
                </div>
                <small class="text-muted">Password strength: <strong>{{ strength.label }}</strong></small>
              </div>
            </div>
            <div class="mb-3">
              <label class="form-label fw-semibold" for="pw-confirm">Confirm new password</label>
              <div class="input-group">
                <input id="pw-confirm" [type]="showConfirm ? 'text' : 'password'" class="form-control"
                       [(ngModel)]="confirmPassword" name="confirmPassword" autocomplete="new-password"
                       [class.is-invalid]="confirmPassword && confirmPassword !== newPassword">
                <button type="button" class="btn btn-outline-secondary" (click)="showConfirm = !showConfirm"
                        [attr.aria-label]="showConfirm ? 'Hide confirmation password' : 'Show confirmation password'"
                        [attr.aria-pressed]="showConfirm">{{ showConfirm ? 'Hide' : 'Show' }}</button>
                <div class="invalid-feedback">The passwords do not match.</div>
              </div>
            </div>
            <button type="submit" class="btn btn-primary" [disabled]="changingPassword">
              <span *ngIf="changingPassword" class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
              {{ changingPassword ? 'Changing…' : 'Change password' }}
            </button>
          </form>
        </section>
      </ng-container>
    </main>

    <div *ngIf="toast" class="fb-toast" [ngClass]="toast.kind === 'error' ? 'bg-danger text-white' : 'bg-success text-white'"
         [attr.role]="toast.kind === 'error' ? 'alert' : 'status'" aria-live="polite">
      <span>{{ toast.text }}</span>
      <button type="button" class="btn-close btn-close-white ms-auto" aria-label="Dismiss message" (click)="toast = null"></button>
    </div>
  `
})
export class ProfileComponent implements OnInit, OnDestroy, HasUnsavedChanges {
  profile: UserProfile | null = null;
  loading = true;
  loadError = '';
  saving = false;
  toast: { kind: 'success' | 'error'; text: string } | null = null;

  form: ProfileForm = {
    fullName: '', bio: '', jobTitle: '', location: '',
    avatarColor: '#4f46e5', avatarImage: null,
    theme: 'system', accentColor: '#4f46e5',
    emailNotifications: true, chatNotifications: true
  };
  private savedSnapshot = '';

  currentPassword = '';
  newPassword = '';
  confirmPassword = '';
  showCurrent = false;
  showNew = false;
  showConfirm = false;
  changingPassword = false;
  passwordError = '';
  passwordSuccess = '';

  readonly avatarColors = AVATAR_COLORS;
  readonly accentColors = ACCENT_COLORS;
  readonly themeOptions: { value: ThemePreference; label: string }[] = [
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
    { value: 'system', label: 'System' }
  ];

  private subs = new Subscription();
  private toastTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingFragment: string | null = null;

  constructor(
    public authService: AuthService,
    private profileService: ProfileService,
    private themeService: ThemeService,
    private route: ActivatedRoute
  ) {}

  ngOnInit(): void {
    this.subs.add(this.route.fragment.subscribe(fragment => {
      this.pendingFragment = fragment;
      this.scrollToFragment();
    }));
    this.load();
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
    if (this.toastTimer) clearTimeout(this.toastTimer);
  }

  load(): void {
    this.loading = true;
    this.loadError = '';
    this.profileService.getMe().subscribe({
      next: (profile) => {
        this.loading = false;
        this.applyProfile(profile);
        this.scrollToFragment();
      },
      error: (err) => {
        this.loading = false;
        this.loadError = err.status === 0
          ? 'Cannot reach the FlowBoard server. Check your connection and that the backend is running, then retry.'
          : 'Your profile could not be loaded. Please try again.';
      }
    });
  }

  private applyProfile(profile: UserProfile): void {
    this.profile = profile;
    this.form = {
      fullName: profile.fullName,
      bio: profile.bio ?? '',
      jobTitle: profile.jobTitle ?? '',
      location: profile.location ?? '',
      avatarColor: profile.avatarColor || '#4f46e5',
      avatarImage: profile.avatarImage ?? null,
      theme: profile.theme || 'system',
      accentColor: profile.accentColor || '#4f46e5',
      emailNotifications: profile.emailNotifications,
      chatNotifications: profile.chatNotifications
    };
    this.savedSnapshot = JSON.stringify(this.form);
    // Sync this device with the saved preferences.
    this.themeService.apply(this.form.theme, this.form.accentColor);
  }

  private scrollToFragment(): void {
    if (!this.pendingFragment || !this.profile) return;
    const id = this.pendingFragment;
    setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }

  get dirty(): boolean {
    return !!this.profile && JSON.stringify(this.form) !== this.savedSnapshot;
  }

  get nameError(): boolean {
    const name = this.form.fullName.trim();
    return name.length > 0 && (name.length < 2 || name.length > 100);
  }

  get isDemoAccount(): boolean {
    return this.profile?.email === 'demo@gmail.com';
  }

  setTheme(theme: ThemePreference): void {
    this.form.theme = theme;
    this.themeService.apply(theme, this.form.accentColor, false); // live preview
  }

  setAccent(accent: string): void {
    this.form.accentColor = accent;
    this.themeService.apply(this.form.theme, accent, false); // live preview
  }

  discard(): void {
    if (!this.savedSnapshot) return;
    this.form = JSON.parse(this.savedSnapshot) as ProfileForm;
    this.themeService.apply(this.form.theme, this.form.accentColor, false);
  }

  save(): void {
    if (this.saving) return;
    const name = this.form.fullName.trim();
    if (name.length < 2 || name.length > 100) {
      this.showToast('error', 'Enter a name between 2 and 100 characters.');
      document.getElementById('profile-name')?.focus();
      return;
    }
    const dto: UpdateProfile = {
      fullName: name,
      bio: this.form.bio.trim() || null,
      jobTitle: this.form.jobTitle.trim() || null,
      location: this.form.location.trim() || null,
      avatarColor: this.form.avatarColor,
      avatarImage: this.form.avatarImage,
      theme: this.form.theme,
      accentColor: this.form.accentColor,
      emailNotifications: this.form.emailNotifications,
      chatNotifications: this.form.chatNotifications
    };
    this.saving = true;
    this.profileService.updateMe(dto).subscribe({
      next: (profile) => {
        this.saving = false;
        this.applyProfile(profile);
        this.authService.updateCurrentUser({
          fullName: profile.fullName,
          avatarColor: profile.avatarColor,
          avatarImage: profile.avatarImage,
          avatarUrl: profile.avatarUrl ?? undefined,
          bio: profile.bio,
          jobTitle: profile.jobTitle,
          location: profile.location,
          theme: profile.theme,
          accentColor: profile.accentColor
        });
        this.showToast('success', 'Profile saved.');
      },
      error: (err) => {
        this.saving = false;
        this.showToast('error', err.status === 0
          ? 'Cannot reach the FlowBoard server. Your changes were not saved.'
          : (err.error?.message || 'Your profile could not be saved. Please try again.'));
      }
    });
  }

  /** Route-leave guard: confirm, and revert the theme/accent preview. */
  canDeactivate(): boolean {
    if (!this.dirty) return true;
    const leave = confirm('You have unsaved profile changes. Leave without saving?');
    if (leave) this.discard();
    return leave;
  }

  @HostListener('window:beforeunload', ['$event'])
  onBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.dirty) {
      event.preventDefault();
      event.returnValue = '';
    }
  }

  // --- Avatar upload: centre-crop to a square, resize to 256px ---

  async onAvatarFile(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      this.showToast('error', 'Choose a PNG, JPEG or WebP image.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      this.showToast('error', 'That image is too large. Choose one under 8 MB.');
      return;
    }
    try {
      this.form.avatarImage = await resizeAvatar(file);
    } catch {
      this.showToast('error', 'That image could not be read. Try a different file.');
    }
  }

  // --- Password ---

  get strength(): { percent: number; label: string; color: string } {
    const pw = this.newPassword;
    let score = 0;
    if (pw.length >= 8) score++;
    if (pw.length >= 12) score++;
    if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
    if (/\d/.test(pw)) score++;
    if (/[^A-Za-z0-9]/.test(pw)) score++;
    const levels = [
      { percent: 20, label: 'Weak', color: '#dc2626' },
      { percent: 40, label: 'Weak', color: '#dc2626' },
      { percent: 60, label: 'Fair', color: '#f59e0b' },
      { percent: 80, label: 'Good', color: '#65a30d' },
      { percent: 100, label: 'Strong', color: '#16a34a' },
      { percent: 100, label: 'Strong', color: '#16a34a' }
    ];
    return levels[Math.min(score, levels.length - 1)];
  }

  changePassword(): void {
    this.passwordError = '';
    this.passwordSuccess = '';
    if (!this.currentPassword) {
      this.passwordError = 'Enter your current password.';
      return;
    }
    if (this.newPassword.length < 8 || !/[A-Za-z]/.test(this.newPassword) || !/\d/.test(this.newPassword)) {
      this.passwordError = 'New password must be at least 8 characters and include a letter and a number.';
      return;
    }
    if (this.newPassword === this.currentPassword) {
      this.passwordError = 'New password must be different from your current password.';
      return;
    }
    if (this.confirmPassword !== this.newPassword) {
      this.passwordError = 'The new passwords do not match.';
      return;
    }
    this.changingPassword = true;
    this.profileService.changePassword(this.currentPassword, this.newPassword).subscribe({
      next: (res) => {
        this.changingPassword = false;
        this.passwordSuccess = res.message || 'Password changed successfully.';
        this.currentPassword = '';
        this.newPassword = '';
        this.confirmPassword = '';
      },
      error: (err) => {
        this.changingPassword = false;
        this.passwordError = err.status === 0
          ? 'Cannot reach the FlowBoard server. Your password was not changed.'
          : (err.error?.message || 'Your password could not be changed. Please try again.');
      }
    });
  }

  private showToast(kind: 'success' | 'error', text: string): void {
    this.toast = { kind, text };
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => { this.toast = null; }, 6000);
  }
}

/**
 * Centre-crop to a square and resize to 256px, returning a WebP (or
 * JPEG fallback) data URL small enough for the API's 200 KB limit.
 */
async function resizeAvatar(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  try {
    const side = Math.min(bitmap.width, bitmap.height);
    const sx = (bitmap.width - side) / 2;
    const sy = (bitmap.height - side) / 2;
    for (const [size, quality] of [[256, 0.85], [256, 0.7], [192, 0.65], [160, 0.6]] as const) {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');
      ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, size, size);
      let dataUrl = canvas.toDataURL('image/webp', quality);
      if (!dataUrl.startsWith('data:image/webp')) {
        dataUrl = canvas.toDataURL('image/jpeg', quality);
      }
      // ~150 KB of base64 stays comfortably under the server limit.
      if (dataUrl.length <= 200_000) return dataUrl;
    }
    throw new Error('Image too detailed');
  } finally {
    bitmap.close();
  }
}
