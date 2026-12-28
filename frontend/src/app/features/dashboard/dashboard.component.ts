import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { BoardService } from '../../core/services/board.service';
import { SignalRService } from '../../core/services/signalr.service';
import { Dashboard, MemberProgress, MemberProgressReport, MemberTask } from '../../core/models/models';
import { relativeTime } from '../../shared/format';
import { AvatarComponent } from '../../shared/avatar.component';
import { UserMenuComponent } from '../../shared/user-menu.component';
import {
  MemberProfileFallback, MemberProfileModalComponent
} from '../../shared/member-profile-modal.component';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, AvatarComponent, UserMenuComponent, MemberProfileModalComponent],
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
            A task counts as <strong>done only after the owner/manager approves it</strong> —
            work sitting in Done awaiting review is shown as pending approval.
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
                      {{ board.completedTasks }}/{{ board.totalTasks }} approved done
                      <span *ngIf="board.pendingApprovalTasks" class="text-warning-emphasis fw-semibold">· ⏳ {{ board.pendingApprovalTasks }} awaiting approval</span>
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
                        {{ person.openTasks }} open · {{ person.completedTasks }} approved done
                        <span *ngIf="person.pendingApprovalTasks" class="fw-semibold">· ⏳ {{ person.pendingApprovalTasks }} awaiting approval</span>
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

          <!-- Pending approvals queue -->
          <section *ngIf="pendingQueue.length" class="dash-panel mt-4 pending-panel" aria-labelledby="pending-title">
            <h2 id="pending-title" class="h5 fw-bold mb-1">⏳ Awaiting approval ({{ pendingQueue.length }})</h2>
            <p class="small text-muted">Submitted work does not count as done until the owner/manager approves it. Open the board card to check its attachments (proof of progress) first.</p>
            <ul class="dash-list">
              <li *ngFor="let item of pendingQueue">
                <span class="flex-grow-1 dash-flex-min">
                  <a [routerLink]="['/boards', item.task.boardId]" class="fw-semibold text-decoration-none">{{ item.task.title }}</a>
                  <span class="small text-muted d-block">
                    {{ item.task.boardTitle }} · submitted by {{ item.memberName }}
                    · 📎 {{ item.task.attachmentsCount }} attachment{{ item.task.attachmentsCount === 1 ? '' : 's' }}
                  </span>
                </span>
                <ng-container *ngIf="canReviewBoard(item.task.boardId)">
                  <button class="btn btn-sm btn-success" (click)="quickReview(item.task, true)" [disabled]="reviewBusy">✓ Approve</button>
                  <button class="btn btn-sm btn-outline-danger" (click)="quickReview(item.task, false)" [disabled]="reviewBusy">↩ Reject</button>
                </ng-container>
                <span *ngIf="!canReviewBoard(item.task.boardId)" class="chip chip-due">Waiting for manager</span>
              </li>
            </ul>
          </section>

          <!-- Member progress -->
          <section class="dash-panel mt-4" aria-labelledby="member-progress-title">
            <div class="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-2">
              <div>
                <h2 id="member-progress-title" class="h5 fw-bold mb-1">Member progress</h2>
                <p class="small text-muted mb-0">
                  How much work each member has done. <strong>Done = approved by the owner/manager</strong>;
                  pending approval is not done yet, rejected counts as in progress.
                  Unassigned tasks ({{ memberReport?.unassignedTasks ?? 0 }}) count toward nobody — assign cards to track people.
                  Task counts are current state; comments/chat/📎 evidence follow the period filter.
                </p>
              </div>
              <div class="d-flex flex-wrap gap-2 member-filters">
                <div>
                  <label class="form-label small fw-semibold mb-1" for="mp-board">Board</label>
                  <select id="mp-board" class="form-select form-select-sm" [(ngModel)]="memberBoardId" (change)="loadMemberProgress()">
                    <option [ngValue]="null">All my boards</option>
                    <option *ngFor="let b of data.boards" [ngValue]="b.id">{{ b.title }}</option>
                  </select>
                </div>
                <div>
                  <label class="form-label small fw-semibold mb-1" for="mp-period">Period</label>
                  <select id="mp-period" class="form-select form-select-sm" [(ngModel)]="memberDays" (change)="loadMemberProgress()">
                    <option [ngValue]="null">All time</option>
                    <option [ngValue]="7">Last 7 days</option>
                    <option [ngValue]="30">Last 30 days</option>
                  </select>
                </div>
                <div>
                  <label class="form-label small fw-semibold mb-1" for="mp-sort">Sort by</label>
                  <select id="mp-sort" class="form-select form-select-sm" [(ngModel)]="memberSort">
                    <option value="percent">Completion %</option>
                    <option value="done">Approved done</option>
                    <option value="assigned">Assigned</option>
                    <option value="evidence">Evidence 📎</option>
                    <option value="name">Name</option>
                  </select>
                </div>
              </div>
            </div>
            <div *ngIf="memberLoading && !memberReport" class="text-center py-4" role="status">
              <div class="spinner-border spinner-border-sm text-primary"></div>
              <p class="text-muted small mt-2 mb-0">Loading member progress…</p>
            </div>
            <div *ngIf="memberError" class="alert alert-danger py-2" role="alert">
              {{ memberError }}
              <button class="btn btn-sm btn-outline-danger ms-2" (click)="loadMemberProgress()">Retry</button>
            </div>
            <p *ngIf="memberReport && memberReport.members.length === 0" class="empty-note mb-0">No members to show for this filter.</p>
            <div class="member-grid" *ngIf="memberReport">
              <article *ngFor="let m of sortedMembers" class="member-card">
                <div class="d-flex align-items-center gap-2 mb-2">
                  <button type="button" class="avatar-btn" (click)="openProfile(m.userId, m)"
                          [attr.aria-label]="'View profile of ' + m.fullName" [title]="'View profile of ' + m.fullName">
                    <app-avatar [name]="m.fullName" [avatarImage]="m.avatarImage" [avatarUrl]="m.avatarUrl"
                                [color]="m.avatarColor" [size]="38"></app-avatar>
                  </button>
                  <span class="flex-grow-1 dash-flex-min">
                    <button type="button" class="name-btn fw-bold d-block text-start" (click)="openProfile(m.userId, m)">{{ m.fullName }}</button>
                    <span class="small text-muted">
                      <span *ngIf="m.jobTitle">{{ m.jobTitle }} · </span>
                      <span *ngIf="m.role !== null && m.role !== undefined">{{ roleName(m.role) }} · </span>
                      {{ m.boardsCount }} {{ m.boardsCount === 1 ? 'board' : 'boards' }}
                    </span>
                  </span>
                  <span class="member-percent" [title]="m.doneTasks + ' approved of ' + m.assignedTasks + ' assigned'">{{ m.completionPercent }}%</span>
                </div>
                <div class="progress fb-progress" role="progressbar" [attr.aria-valuenow]="m.completionPercent"
                     aria-valuemin="0" aria-valuemax="100"
                     [attr.aria-label]="m.fullName + ' has completed ' + m.completionPercent + ' percent of assigned tasks (approved)'">
                  <div class="progress-bar" [style.width.%]="m.completionPercent"></div>
                </div>
                <p *ngIf="m.assignedTasks === 0" class="small text-muted mb-2">No assigned tasks yet — assign a card to start tracking {{ m.fullName }}.</p>
                <div class="d-flex flex-wrap gap-1 mb-2" *ngIf="m.assignedTasks > 0">
                  <span class="chip bg-success text-white" title="Approved by owner/manager">✓ {{ m.doneTasks }} done</span>
                  <span class="chip bg-warning text-dark" *ngIf="m.pendingApprovalTasks" title="Submitted, waiting for manager approval — not done yet">⏳ {{ m.pendingApprovalTasks }} pending</span>
                  <span class="chip bg-danger text-white" *ngIf="m.rejectedTasks" title="Sent back for changes">↩ {{ m.rejectedTasks }} rejected</span>
                  <span class="chip chip-due">{{ m.inProgressTasks }} in progress</span>
                  <span class="chip chip-due">{{ m.notStartedTasks }} not started</span>
                  <span class="chip bg-danger text-white" *ngIf="m.overdueTasks">{{ m.overdueTasks }} overdue</span>
                  <span class="chip chip-due" *ngIf="m.dueSoonTasks">{{ m.dueSoonTasks }} due soon</span>
                </div>
                <div class="small text-muted member-evidence">
                  <span title="Files/screenshots uploaded as proof of progress">📎 {{ m.attachmentsCount }} evidence</span>
                  <span title="Card comments in the selected period">💬 {{ m.commentsCount }}</span>
                  <span title="Board chat messages in the selected period">🗨 {{ m.chatMessagesCount }}</span>
                  <span *ngIf="m.checklistTotal" title="Checklist items on assigned tasks">☑ {{ m.checklistDone }}/{{ m.checklistTotal }}</span>
                  <span *ngIf="m.lastActivityAt" [title]="'Last activity ' + (m.lastActivityAt | date:'medium')">Active {{ relativeTime(m.lastActivityAt) }}</span>
                </div>
              </article>
            </div>
          </section>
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
  memberReport: MemberProgressReport | null = null;
  memberLoading = false;
  memberError = '';
  memberBoardId: string | null = null;
  memberDays: number | null = null;
  memberSort = 'percent';
  reviewBusy = false;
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
    this.loadMemberProgress();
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


  loadMemberProgress(): void {
    this.memberLoading = true;
    this.boardService.getMemberProgress(this.memberBoardId, this.memberDays).subscribe({
      next: (report) => {
        this.memberReport = report;
        this.memberLoading = false;
        this.memberError = '';
      },
      error: () => {
        this.memberLoading = false;
        this.memberError = 'Member progress could not be loaded.';
      }
    });
  }

  get sortedMembers(): MemberProgress[] {
    const members = [...(this.memberReport?.members ?? [])];
    switch (this.memberSort) {
      case 'done': return members.sort((a, b) => b.doneTasks - a.doneTasks || b.completionPercent - a.completionPercent);
      case 'assigned': return members.sort((a, b) => b.assignedTasks - a.assignedTasks);
      case 'evidence': return members.sort((a, b) => b.attachmentsCount - a.attachmentsCount);
      case 'name': return members.sort((a, b) => a.fullName.localeCompare(b.fullName));
      default: return members.sort((a, b) => b.completionPercent - a.completionPercent || b.doneTasks - a.doneTasks);
    }
  }

  get pendingQueue(): { task: MemberTask; memberName: string }[] {
    const seen = new Set<string>();
    const queue: { task: MemberTask; memberName: string }[] = [];
    for (const member of this.memberReport?.members ?? []) {
      for (const task of member.tasks) {
        if (task.status === 'pending-approval' && !seen.has(task.cardId)) {
          seen.add(task.cardId);
          queue.push({ task, memberName: member.fullName });
        }
      }
    }
    return queue;
  }

  canReviewBoard(boardId: string): boolean {
    const role = this.data?.boards.find(b => b.id === boardId)?.role;
    return role !== undefined && role <= 1;
  }

  quickReview(task: MemberTask, approve: boolean): void {
    if (this.reviewBusy) return;
    let note: string | undefined;
    if (!approve) {
      note = prompt(`Why is “${task.title}” being sent back? (required)`)?.trim() || undefined;
      if (!note) return;
    }
    this.reviewBusy = true;
    this.boardService.reviewCard(task.cardId, approve, note).subscribe({
      next: () => { this.reviewBusy = false; this.load(true); },
      error: (err) => {
        this.reviewBusy = false;
        this.errorMessage = err.error?.message || 'That review could not be saved. Please try again.';
      }
    });
  }

  get stats(): { value: number; label: string; hint: string; kind: string }[] {
    if (!this.data) return [];
    return [
      { value: this.data.totalBoards, label: 'Boards', hint: 'you belong to', kind: '' },
      { value: this.data.totalTasks, label: 'Total tasks', hint: 'across all boards', kind: '' },
      { value: this.data.pendingApprovalTasks, label: 'Awaiting approval', hint: 'submitted, not done yet', kind: this.data.pendingApprovalTasks ? 'stat-warning' : '' },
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
