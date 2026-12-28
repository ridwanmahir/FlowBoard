import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { BoardService } from '../../core/services/board.service';
import { SignalRService } from '../../core/services/signalr.service';
import { Dashboard } from '../../core/models/models';
import { relativeTime } from '../../shared/format';
import { AvatarComponent } from '../../shared/avatar.component';
import { UserMenuComponent } from '../../shared/user-menu.component';
import {
  MemberProfileFallback, MemberProfileModalComponent
} from '../../shared/member-profile-modal.component';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, AvatarComponent, UserMenuComponent, MemberProfileModalComponent],
  styleUrl: './dashboard.component.scss',
  template: `
    <header class="app-header">
      <nav class="navbar px-3 px-md-4 py-2" aria-label="Main">
        <div class="container-fluid p-0">
          <a class="fb-logo" routerLink="/boards" aria-label="FlowBoard home">
            <span class="fb-logo-mark" aria-hidden="true"><i></i><i></i><i></i></span>FlowBoard
          </a>
          <div class="d-flex align-items-center gap-2">
            <a routerLink="/dashboard" class="btn btn-glass btn-sm" aria-current="page">Dashboard</a>
            <a routerLink="/boards" class="btn btn-ghost-light btn-sm">My Boards</a>
            <app-user-menu></app-user-menu>
          </div>
        </div>
      </nav>
    </header>

    <main class="container my-4 my-md-5">
      <div class="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-4">
        <div>
          <h1 class="h3 fw-bold mb-1">Dashboard</h1>
          <p class="text-muted mb-0">
            Live progress across every board you belong to.
            A task counts as <strong>completed</strong> when it sits in a
            Done, Complete or Finished list.
          </p>
        </div>
        <div class="d-flex align-items-center gap-2" aria-live="polite">
          <span class="live-badge" [class.live-off]="!live">
            <span class="live-dot" aria-hidden="true"></span>{{ live ? 'Live' : 'Reconnecting…' }}
          </span>
          <span *ngIf="lastUpdated" class="small text-muted">Updated {{ lastUpdated | date:'mediumTime' }}</span>
          <button class="btn btn-outline-secondary btn-sm" (click)="load()" [disabled]="loading">Refresh</button>
        </div>
      </div>

      <div *ngIf="errorMessage" class="alert alert-danger d-flex justify-content-between align-items-center" role="alert">
        <span>{{ errorMessage }}</span>
        <button class="btn btn-sm btn-outline-danger" (click)="load()">Retry</button>
      </div>

      <div *ngIf="loading && !data" class="text-center py-5" role="status" aria-label="Loading dashboard">
        <div class="spinner-border text-primary"></div>
        <p class="text-muted mt-2">Loading your progress…</p>
      </div>

      <ng-container *ngIf="data">
        <div *ngIf="data.totalBoards === 0" class="text-center py-5 fb-surface rounded-4 shadow-sm">
          <h2 class="h5 fw-bold">No boards yet</h2>
          <p class="text-muted">Create your first board and your progress will appear here, live.</p>
          <a routerLink="/boards" class="btn btn-primary mt-1">Go to My Boards</a>
        </div>

        <ng-container *ngIf="data.totalBoards > 0">
          <!-- Stat cards -->
          <div class="row g-3 mb-4">
            <div class="col-6 col-md-4 col-lg-2" *ngFor="let stat of stats">
              <div class="stat-card" [ngClass]="stat.kind">
                <div class="stat-value">{{ stat.value }}</div>
                <div class="stat-label">{{ stat.label }}</div>
                <div class="stat-hint">{{ stat.hint }}</div>
              </div>
            </div>
            <div class="col-12 col-md-4 col-lg-2">
              <div class="stat-card stat-donut">
                <div class="donut-wrap">
                <svg viewBox="0 0 80 80" class="donut" role="img"
                     [attr.aria-label]="'Overall completion ' + data.completionPercent + ' percent'">
                  <circle cx="40" cy="40" r="34" class="donut-track"></circle>
                  <circle cx="40" cy="40" r="34" class="donut-value"
                          [style.stroke-dasharray]="donutDash"></circle>
                </svg>
                <div class="donut-center">{{ data.completionPercent }}%</div>
                </div>
                <div class="stat-label">Completed</div>
                <div class="stat-hint">{{ data.completedTasks }} of {{ data.totalTasks }} tasks</div>
              </div>
            </div>
          </div>

          <div class="row g-4">
            <!-- Per-board progress -->
            <section class="col-lg-7" aria-labelledby="board-progress-title">
              <div class="dash-panel">
                <h2 id="board-progress-title" class="h5 fw-bold mb-3">Project progress by board</h2>
                <div *ngFor="let board of data.boards" class="board-progress">
                  <div class="d-flex justify-content-between align-items-center gap-2">
                    <a [routerLink]="['/boards', board.id]" class="board-progress-title">
                      <span class="board-swatch" [style.background]="board.backgroundColor" aria-hidden="true"></span>
                      {{ board.title }}
                    </a>
                    <span class="small text-muted">
                      {{ board.completedTasks }}/{{ board.totalTasks }} done
                      <span *ngIf="board.overdueTasks" class="text-danger fw-semibold">· {{ board.overdueTasks }} overdue</span>
                      · {{ board.memberCount }} {{ board.memberCount === 1 ? 'member' : 'members' }}
                    </span>
                  </div>
                  <div class="progress fb-progress" role="progressbar"
                       [attr.aria-valuenow]="board.completionPercent" aria-valuemin="0" aria-valuemax="100"
                       [attr.aria-label]="board.title + ' is ' + board.completionPercent + ' percent complete'">
                    <div class="progress-bar" [style.width.%]="board.completionPercent"></div>
                  </div>
                  <div class="small text-muted">{{ board.completionPercent }}% complete · your role: {{ roleName(board.role) }}</div>
                </div>
                <p *ngIf="data.boards.length === 0" class="empty-note mb-0">No boards to show yet.</p>
              </div>

              <!-- Upcoming deadlines -->
              <div class="dash-panel mt-4">
                <h2 class="h5 fw-bold mb-3">Upcoming deadlines</h2>
                <p *ngIf="data.upcoming.length === 0" class="empty-note mb-0">
                  Nothing due soon. Cards with due dates will appear here, soonest first.
                </p>
                <ul class="dash-list" *ngIf="data.upcoming.length">
                  <li *ngFor="let task of data.upcoming">
                    <span class="chip flex-none" [ngClass]="priorityClass(task.priority)">{{ priorityName(task.priority) }}</span>
                    <span class="flex-grow-1 dash-flex-min">
                      <a [routerLink]="['/boards', task.boardId]" class="fw-semibold text-decoration-none">{{ task.title }}</a>
                      <span class="small text-muted d-block">
                        {{ task.boardTitle }} · {{ task.listTitle }}
                        <span *ngIf="task.assignees.length">· {{ task.assignees.join(', ') }}</span>
                      </span>
                    </span>
                    <span class="chip chip-due flex-none" [class.overdue]="task.isOverdue"
                          [title]="'Due ' + (task.dueDate | date:'fullDate')">
                      {{ task.isOverdue ? 'Overdue · ' : '' }}{{ task.dueDate | date:'MMM d' }}
                    </span>
                  </li>
                </ul>
              </div>
            </section>

            <section class="col-lg-5">
              <!-- By status -->
              <div class="dash-panel">
                <h2 class="h5 fw-bold mb-3">Tasks by status</h2>
                <div *ngFor="let row of data.byStatus" class="bar-row">
                  <span class="bar-label" [title]="row.label">{{ row.label }}</span>
                  <div class="bar-track"><div class="bar-fill bar-status" [style.width.%]="barWidth(row.count, maxStatus)"></div></div>
                  <span class="bar-count">{{ row.count }} <small class="text-muted">({{ percentOf(row.count) }}%)</small></span>
                </div>
                <p *ngIf="data.byStatus.length === 0" class="empty-note mb-0">No lists yet.</p>

                <h2 class="h5 fw-bold mt-4 mb-3">Tasks by priority</h2>
                <div *ngFor="let row of data.byPriority" class="bar-row">
                  <span class="bar-label">{{ row.label }}</span>
                  <div class="bar-track"><div class="bar-fill" [ngClass]="'bar-' + row.label.toLowerCase()" [style.width.%]="barWidth(row.count, maxPriority)"></div></div>
                  <span class="bar-count">{{ row.count }} <small class="text-muted">({{ percentOf(row.count) }}%)</small></span>
                </div>
              </div>

              <!-- Workload -->
              <div class="dash-panel mt-4">
                <h2 class="h5 fw-bold mb-3">Team workload</h2>
                <p *ngIf="data.workload.length === 0" class="empty-note mb-0">
                  No assigned tasks yet. Assign a card to a teammate and their workload will show here.
                </p>
                <ul class="dash-list" *ngIf="data.workload.length">
                  <li *ngFor="let person of data.workload">
                    <button type="button" class="avatar-btn" (click)="openProfile(person.userId, person)"
                            [attr.aria-label]="'View profile of ' + person.fullName"
                            [title]="'View profile of ' + person.fullName">
                      <app-avatar [name]="person.fullName" [avatarImage]="person.avatarImage"
                                  [avatarUrl]="person.avatarUrl" [color]="person.avatarColor" [size]="30"></app-avatar>
                    </button>
                    <span class="flex-grow-1 dash-flex-min">
                      <button type="button" class="name-btn fw-semibold d-block"
                              (click)="openProfile(person.userId, person)">{{ person.fullName }}</button>
                      <span class="small text-muted">
                        {{ person.openTasks }} open · {{ person.completedTasks }} done
                        <span *ngIf="person.overdueTasks" class="text-danger fw-semibold">· {{ person.overdueTasks }} overdue</span>
                      </span>
                    </span>
                    <span class="chip chip-due flex-none">{{ person.openTasks + person.completedTasks }} total</span>
                  </li>
                </ul>
              </div>

              <!-- Recent activity -->
              <div class="dash-panel mt-4">
                <h2 class="h5 fw-bold mb-3">Recent activity</h2>
                <p *ngIf="data.recentActivity.length === 0" class="empty-note mb-0">
                  No activity yet. Changes across your boards will appear here.
                </p>
                <ul class="dash-list" *ngIf="data.recentActivity.length">
                  <li *ngFor="let act of data.recentActivity">
                    <button type="button" class="avatar-btn" (click)="openActivityProfile(act)"
                            [attr.aria-label]="'View profile of ' + act.userFullName"
                            [title]="'View profile of ' + act.userFullName">
                      <app-avatar [name]="act.userFullName" [avatarImage]="act.userAvatarImage"
                                  [avatarUrl]="act.userAvatarUrl" [color]="act.userAvatarColor" [size]="30"></app-avatar>
                    </button>
                    <span class="flex-grow-1 dash-flex-min">
                      <span class="small">
                        <button type="button" class="name-btn fw-bold" (click)="openActivityProfile(act)">{{ act.userFullName }}</button>
                        {{ act.details }}
                      </span>
                      <span class="small text-muted d-block">
                        {{ act.boardTitle }} · <span [title]="act.createdAt | date:'medium'">{{ relativeTime(act.createdAt) }}</span>
                      </span>
                    </span>
                  </li>
                </ul>
              </div>
            </section>
          </div>
        </ng-container>
      </ng-container>
    </main>

    <app-member-profile-modal *ngIf="selectedProfile"
      [userId]="selectedProfile.userId" [fallback]="selectedProfile.fallback"
      (closed)="selectedProfile = null"></app-member-profile-modal>
  `
})
export class DashboardComponent implements OnInit, OnDestroy {
  data: Dashboard | null = null;
  loading = true;
  live = false;
  lastUpdated: Date | null = null;
  errorMessage = '';
  selectedProfile: { userId: string; fallback: MemberProfileFallback } | null = null;
  private subs = new Subscription();
  private refreshTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private boardService: BoardService,
    private signalRService: SignalRService
  ) {}

  ngOnInit(): void {
    this.load();
    this.signalRService.startDashboardConnection();
    this.subs.add(this.signalRService.connected$.subscribe(connected => {
      this.live = connected;
      if (connected) this.scheduleRefresh();
    }));
    // Any board change by any member pings our personal group.
    this.subs.add(this.signalRService.dashboardChanged$.subscribe(() => this.scheduleRefresh()));
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
    if (this.refreshTimer) clearTimeout(this.refreshTimer);
  }

  private scheduleRefresh(): void {
    if (this.refreshTimer) clearTimeout(this.refreshTimer);
    this.refreshTimer = setTimeout(() => this.load(true), 300);
  }

  load(silent = false): void {
    if (!silent) this.loading = true;
    this.boardService.getDashboard().subscribe({
      next: (data) => {
        this.data = data;
        this.loading = false;
        this.errorMessage = '';
        this.lastUpdated = new Date();
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage = err.status === 0
          ? 'Cannot reach the FlowBoard server. Check your connection and that the backend is running, then retry.'
          : 'Your dashboard could not be loaded. Please try again.';
      }
    });
  }

  get stats(): { value: number; label: string; hint: string; kind: string }[] {
    if (!this.data) return [];
    return [
      { value: this.data.totalBoards, label: 'Boards', hint: 'you belong to', kind: '' },
      { value: this.data.totalTasks, label: 'Total tasks', hint: 'across all boards', kind: '' },
      { value: this.data.openTasks, label: 'Open tasks', hint: 'not in a Done list', kind: '' },
      { value: this.data.overdueTasks, label: 'Overdue', hint: 'past due, still open', kind: this.data.overdueTasks ? 'stat-danger' : '' },
      { value: this.data.dueSoonTasks, label: 'Due in 7 days', hint: 'coming up soon', kind: this.data.dueSoonTasks ? 'stat-warning' : '' }
    ];
  }

  get donutDash(): string {
    const circumference = 2 * Math.PI * 34;
    const filled = circumference * (this.data?.completionPercent ?? 0) / 100;
    return filled + ' ' + circumference;
  }

  get maxStatus(): number {
    return Math.max(1, ...(this.data?.byStatus.map(r => r.count) ?? [1]));
  }

  get maxPriority(): number {
    return Math.max(1, ...(this.data?.byPriority.map(r => r.count) ?? [1]));
  }

  percentOf(count: number): number {
    const total = this.data?.totalTasks ?? 0;
    return total === 0 ? 0 : Math.round(100 * count / total);
  }

  barWidth(count: number, max: number): number {
    return count === 0 ? 0 : Math.max(6, Math.round(100 * count / max));
  }

  roleName(role: number): string {
    return ['Owner', 'Admin', 'Member', 'Viewer'][role] ?? 'Member';
  }

  priorityName(p: number): string {
    return ['Low', 'Medium', 'High', 'Urgent'][p] ?? 'Medium';
  }

  priorityClass(p: number): string {
    return ['bg-secondary text-white', 'bg-info text-dark', 'bg-warning text-dark', 'bg-danger text-white'][p]
      ?? 'bg-secondary text-white';
  }

  relativeTime(iso: string): string { return relativeTime(iso); }

  openProfile(userId: string, person: {
    fullName: string; avatarColor?: string; avatarImage?: string | null;
    avatarUrl?: string; jobTitle?: string | null;
  }): void {
    this.selectedProfile = {
      userId,
      fallback: {
        fullName: person.fullName, avatarColor: person.avatarColor,
        avatarImage: person.avatarImage, avatarUrl: person.avatarUrl,
        jobTitle: person.jobTitle
      }
    };
  }

  openActivityProfile(act: {
    userId: string; userFullName: string; userAvatarColor?: string;
    userAvatarImage?: string | null; userAvatarUrl?: string;
  }): void {
    this.selectedProfile = {
      userId: act.userId,
      fallback: {
        fullName: act.userFullName, avatarColor: act.userAvatarColor,
        avatarImage: act.userAvatarImage, avatarUrl: act.userAvatarUrl
      }
    };
  }
}
