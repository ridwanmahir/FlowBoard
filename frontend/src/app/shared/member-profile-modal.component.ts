import {
  Component, ElementRef, EventEmitter, HostListener, Input,
  OnChanges, OnDestroy, Output, SimpleChanges, ViewChild
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ProfileService } from '../core/services/profile.service';
import { AuthService } from '../core/services/auth.service';
import { MemberProgress, UserProfile } from '../core/models/models';
import { BoardService } from '../core/services/board.service';
import { relativeTime } from './format';
import { AvatarComponent } from './avatar.component';

/** What the caller already knows about the member (shown while loading). */
export interface MemberProfileFallback {
  fullName: string;
  avatarColor?: string | null;
  avatarImage?: string | null;
  avatarUrl?: string | null;
  bio?: string | null;
  jobTitle?: string | null;
  location?: string | null;
  email?: string | null;
}

/**
 * Read-only profile card for a teammate, opened by clicking their
 * avatar/name. Fetches the full profile (bio, stats, member since);
 * the fallback data renders immediately so it never opens blank.
 */
@Component({
  selector: 'app-member-profile-modal',
  standalone: true,
  imports: [CommonModule, RouterLink, AvatarComponent],
  template: `
    <div class="member-backdrop" (click)="onBackdrop($event)">
      <div class="member-dialog" role="dialog" aria-modal="true" aria-labelledby="member-profile-name">
        <div class="member-cover" aria-hidden="true"></div>
        <button #closeBtn type="button" class="btn-close member-close"
                aria-label="Close profile" (click)="closed.emit()"></button>

        <div class="member-body">
          <app-avatar class="member-avatar" [name]="displayName"
                      [avatarImage]="avatarImage" [avatarUrl]="fallback?.avatarUrl"
                      [color]="avatarColor" [size]="84" [online]="online"></app-avatar>
          <h2 id="member-profile-name" class="h4 fw-bold mb-1 mt-2">{{ displayName }}</h2>
          <div class="d-flex flex-wrap justify-content-center gap-2 mb-2">
            <span *ngIf="roleLabel" class="badge member-role">{{ roleLabel }}</span>
            <span *ngIf="online !== null && online !== undefined" class="badge"
                  [ngClass]="online ? 'bg-success' : 'bg-secondary'">
              {{ online ? '● Online now' : '○ Offline' }}
            </span>
          </div>
          <p *ngIf="jobTitle || location" class="text-muted mb-1">
            <span *ngIf="jobTitle">{{ jobTitle }}</span>
            <span *ngIf="jobTitle && location"> · </span>
            <span *ngIf="location">{{ location }}</span>
          </p>
          <p *ngIf="email" class="text-muted small mb-1">{{ email }}</p>
          <p *ngIf="bio" class="member-bio">{{ bio }}</p>
          <p *ngIf="profile" class="small text-muted mb-0">
            Member since {{ profile.memberSince | date:'MMMM yyyy' }}
          </p>

          <div *ngIf="loading" class="py-3" role="status" aria-label="Loading profile">
            <div class="spinner-border spinner-border-sm text-primary"></div>
            <span class="text-muted small ms-2">Loading profile…</span>
          </div>
          <div *ngIf="error && !loading" class="alert alert-warning py-2 mt-3 mb-0" role="alert">
            {{ error }}
            <button type="button" class="btn btn-sm btn-outline-secondary ms-2" (click)="load()">Retry</button>
          </div>

          <dl *ngIf="profile" class="member-stats">
            <div><dt>Boards</dt><dd>{{ profile.stats.boardsCount }}</dd></div>
            <div><dt>Assigned</dt><dd>{{ profile.stats.assignedTasks }}</dd></div>
            <div><dt>Completed</dt><dd>{{ profile.stats.completedTasks }}</dd></div>
            <div><dt>Comments</dt><dd>{{ profile.stats.commentsCount }}</dd></div>
            <div><dt>Chat</dt><dd>{{ profile.stats.chatMessagesCount }}</dd></div>
            <div><dt>Evidence 📎</dt><dd>{{ profile.stats.attachmentsCount }}</dd></div>
          </dl>

          <div *ngIf="progress" class="member-progress">
            <div class="d-flex justify-content-between align-items-baseline">
              <strong class="small">Work progress</strong>
              <span class="member-progress-percent">{{ progress.completionPercent }}%</span>
            </div>
            <div class="progress member-progress-bar" role="progressbar"
                 [attr.aria-valuenow]="progress.completionPercent" aria-valuemin="0" aria-valuemax="100"
                 [attr.aria-label]="displayName + ' has completed ' + progress.completionPercent + ' percent of assigned tasks (approved)'">
              <div class="progress-bar" [style.width.%]="progress.completionPercent"></div>
            </div>
            <p class="small text-muted mb-2">
              ✓ {{ progress.doneTasks }} approved done
              <span *ngIf="progress.pendingApprovalTasks">· ⏳ {{ progress.pendingApprovalTasks }} awaiting approval</span>
              <span *ngIf="progress.rejectedTasks">· ↩ {{ progress.rejectedTasks }} sent back</span>
              · {{ progress.inProgressTasks }} in progress · {{ progress.notStartedTasks }} not started
              <span *ngIf="progress.overdueTasks" class="text-danger fw-semibold">· {{ progress.overdueTasks }} overdue</span>
              <br>📎 {{ progress.attachmentsCount }} evidence files
              <span *ngIf="progress.checklistTotal">· ☑ {{ progress.checklistDone }}/{{ progress.checklistTotal }} checklist</span>
              <span *ngIf="progress.lastActivityAt">· active {{ relativeTime(progress.lastActivityAt) }}</span>
            </p>
            <p class="small text-muted mb-2">Done counts only after the owner/manager approves.</p>
            <ul class="member-tasks" *ngIf="progress.tasks.length">
              <li *ngFor="let task of progress.tasks.slice(0, 8)">
                <span class="chip flex-none" [ngClass]="statusClass(task.status)">{{ statusLabel(task.status) }}</span>
                <span class="flex-grow-1 member-task-meta">
                  <a [routerLink]="['/boards', task.boardId]" (click)="closed.emit()" class="fw-semibold text-decoration-none">{{ task.title }}</a>
                  <span class="small text-muted d-block">
                    {{ task.boardTitle }} · {{ task.listTitle }}
                    <span *ngIf="task.attachmentsCount">· 📎 {{ task.attachmentsCount }}</span>
                    <span *ngIf="task.dueDate">· due {{ task.dueDate | date:'MMM d' }}</span>
                    <span *ngIf="task.isOverdue" class="text-danger fw-semibold">· overdue</span>
                  </span>
                </span>
              </li>
            </ul>
            <p *ngIf="progress.assignedTasks === 0" class="small text-muted mb-0">No assigned tasks yet — assign a card to track their progress.</p>
          </div>

          <a *ngIf="isSelf" routerLink="/profile" class="btn btn-primary mt-3" (click)="closed.emit()">
            View my profile
          </a>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .member-backdrop {
      position: fixed; inset: 0; z-index: 1080; overflow-y: auto;
      background: rgba(2, 6, 23, .55); backdrop-filter: blur(2px);
      display: flex; align-items: flex-start; justify-content: center;
      padding: 4vh 1rem 1rem;
    }
    .member-dialog {
      position: relative; width: min(440px, 100%);
      background: var(--fb-surface); color: var(--fb-ink);
      border: 1px solid var(--fb-border); border-radius: 20px;
      box-shadow: var(--fb-shadow); overflow: hidden;
    }
    .member-cover {
      height: 84px;
      background: linear-gradient(120deg, var(--fb-accent), var(--fb-brand-2));
    }
    .member-close {
      position: absolute; top: .7rem; right: .7rem; z-index: 2;
      background-color: rgba(255, 255, 255, .9); border-radius: 50%;
      padding: .45rem; opacity: 1;
    }
    .member-body { text-align: center; padding: 0 1.5rem 1.6rem; }
    .member-avatar { margin-top: -42px; position: relative; }
    .member-role { background: var(--fb-accent); color: var(--fb-on-accent, #fff); }
    .member-bio { white-space: pre-wrap; overflow-wrap: anywhere; margin: .6rem 0 .4rem; }
    .member-stats {
      display: grid; grid-template-columns: repeat(5, 1fr); gap: .5rem;
      margin: 1.1rem 0 0; padding-top: 1rem; border-top: 1px solid var(--fb-border);
    }
    .member-stats dt {
      font-size: .68rem; font-weight: 800; letter-spacing: .06em;
      text-transform: uppercase; color: var(--fb-muted); order: 2;
    }
    .member-stats dd { font-size: 1.35rem; font-weight: 800; margin: 0; order: 1; }
    .member-stats > div { display: flex; flex-direction: column; }
    .member-progress { text-align: left; margin-top: 1rem; padding-top: 1rem; border-top: 1px solid var(--fb-border); }
    .member-progress-percent { font-size: 1.2rem; font-weight: 800; color: var(--fb-accent-text); }
    .member-progress-bar { height: 10px; border-radius: 999px; background: var(--fb-surface-3); margin: .4rem 0 .6rem; overflow: hidden; }
    .member-progress-bar .progress-bar { background: linear-gradient(90deg, var(--fb-accent), var(--fb-brand-2)); border-radius: 999px; }
    .member-tasks { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: .45rem; }
    .member-tasks li { display: flex; align-items: center; gap: .55rem; }
    .member-task-meta { min-width: 0; overflow-wrap: anywhere; }
    @media (max-width: 420px) {
      .member-stats { grid-template-columns: repeat(3, 1fr); }
    }
  `]
})
export class MemberProfileModalComponent implements OnChanges, OnDestroy {
  @Input() userId = '';
  @Input() fallback: MemberProfileFallback | null = null;
  /** Board role number (0 Owner … 3 Viewer) or a ready-made label. */
  @Input() role: number | string | null = null;
  @Input() online: boolean | null = null;
  @Output() closed = new EventEmitter<void>();

  @ViewChild('closeBtn') private closeBtn?: ElementRef<HTMLButtonElement>;

  profile: UserProfile | null = null;
  progress: MemberProgress | null = null;
  loading = false;
  error = '';
  private previouslyFocused: HTMLElement | null = null;

  constructor(
    private profileService: ProfileService,
    private authService: AuthService,
    private boardService: BoardService
  ) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['userId'] && this.userId) {
      this.profile = null;
      this.progress = null;
      this.load();
      this.boardService.getMemberProgress().subscribe({
        next: (report) => {
          this.progress = report.members.find(m => m.userId === this.userId) ?? null;
        },
        error: () => undefined
      });
      this.previouslyFocused = document.activeElement as HTMLElement | null;
      setTimeout(() => this.closeBtn?.nativeElement.focus());
    }
  }

  ngOnDestroy(): void {
    this.previouslyFocused?.focus?.();
  }

  load(): void {
    if (!this.userId) return;
    this.loading = true;
    this.error = '';
    this.profileService.getProfile(this.userId).subscribe({
      next: (profile) => { this.profile = profile; this.loading = false; },
      error: (err) => {
        this.loading = false;
        this.error = err.status === 404
          ? 'This profile is not available.'
          : 'The full profile could not be loaded.';
      }
    });
  }

  onBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.closed.emit();
  }

  @HostListener('document:keydown.escape')
  onEscape(): void { this.closed.emit(); }

  /** Keep Tab focus inside the dialog while it is open. */
  @HostListener('document:keydown.tab', ['$event'])
  onTab(rawEvent: Event): void {
    const event = rawEvent as KeyboardEvent;
    const dialog = document.querySelector('.member-dialog');
    if (!dialog) return;
    const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(
      'button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])'))
      .filter(el => !el.hasAttribute('disabled'));
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault(); last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault(); first.focus();
    }
  }

  relativeTime(iso: string): string { return relativeTime(iso); }
  statusLabel(status: string): string {
    return { 'done': '✓ Done', 'pending-approval': '⏳ Pending', 'rejected': '↩ Rejected',
             'in-progress': 'In progress', 'not-started': 'Not started' }[status] ?? status;
  }
  statusClass(status: string): string {
    return { 'done': 'bg-success text-white', 'pending-approval': 'bg-warning text-dark',
             'rejected': 'bg-danger text-white' }[status] ?? 'chip-due';
  }
  get isSelf(): boolean {
    return !!this.userId && this.authService.currentUser()?.id === this.userId;
  }
  get displayName(): string {
    return this.profile?.fullName || this.fallback?.fullName || 'Teammate';
  }
  get avatarImage(): string | null | undefined {
    return this.profile?.avatarImage ?? this.fallback?.avatarImage;
  }
  get avatarColor(): string | null | undefined {
    return this.profile?.avatarColor ?? this.fallback?.avatarColor;
  }
  get bio(): string | null | undefined {
    return this.profile?.bio ?? this.fallback?.bio;
  }
  get jobTitle(): string | null | undefined {
    return this.profile?.jobTitle ?? this.fallback?.jobTitle;
  }
  get location(): string | null | undefined {
    return this.profile?.location ?? this.fallback?.location;
  }
  get email(): string | null | undefined {
    // Only ever shown for yourself; the API returns null for others.
    return this.profile?.email ?? (this.isSelf ? this.fallback?.email : null);
  }
  get roleLabel(): string {
    if (typeof this.role === 'string') return this.role;
    if (typeof this.role === 'number') {
      return ['Owner', 'Admin', 'Member', 'Viewer'][this.role] ?? 'Member';
    }
    return '';
  }
}
