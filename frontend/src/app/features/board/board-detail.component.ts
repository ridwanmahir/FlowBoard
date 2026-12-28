import { Component, ElementRef, OnInit, OnDestroy, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DragDropModule, CdkDragDrop, transferArrayItem, moveItemInArray } from '@angular/cdk/drag-drop';
import { BoardService } from '../../core/services/board.service';
import { AuthService } from '../../core/services/auth.service';
import { SignalRService } from '../../core/services/signalr.service';
import { Board, BoardList, Card, Comment, Activity, BoardMessage, BoardMember, CardAttachment } from '../../core/models/models';
import { HttpEventType } from '@angular/common/http';
import { relativeTime, dayLabel, clockTime } from '../../shared/format';
import { AvatarComponent } from '../../shared/avatar.component';
import { UserMenuComponent } from '../../shared/user-menu.component';
import {
  MemberProfileFallback, MemberProfileModalComponent
} from '../../shared/member-profile-modal.component';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-board-detail',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, DragDropModule, AvatarComponent, UserMenuComponent, MemberProfileModalComponent],
  styleUrl: './board-detail.component.scss',
  template: `
    <div *ngIf="loading" class="text-center py-5 mt-5" role="status" aria-label="Loading board">
      <div class="spinner-border text-primary"></div>
      <p class="text-muted mt-2">Loading board…</p>
    </div>

    <div *ngIf="!loading && loadError && !board" class="container my-5">
      <div class="alert alert-danger" role="alert">{{ loadError }}</div>
      <div class="d-flex gap-2">
        <button class="btn btn-primary" (click)="loadBoard()">Retry</button>
        <a routerLink="/boards" class="btn btn-outline-secondary">Back to My Boards</a>
      </div>
    </div>

    <div *ngIf="!loading && board" class="board-shell" [style.background]="'linear-gradient(160deg, ' + (board.backgroundColor || '#4f46e5') + ' 0%, rgba(2,6,23,.72) 130%)'">
      <!-- Navbar / Header -->
      <header class="board-header d-flex flex-wrap justify-content-between align-items-center gap-2">
        <div class="d-flex flex-wrap align-items-center gap-2 gap-md-3 board-header-left">
          <a routerLink="/boards" class="btn btn-sm btn-glass" aria-label="Back to My Boards">&larr; My Boards</a>
          <a routerLink="/dashboard" class="btn btn-sm btn-ghost-light">Dashboard</a>
          <h1 class="h5 text-white fw-bold mb-0 text-truncate board-title" [title]="board.title">{{ board.title }}</h1>
          <span class="badge badge-glass">{{ board.lists.length }} {{ board.lists.length === 1 ? 'list' : 'lists' }}</span>
          <span *ngIf="!canEdit" class="badge bg-warning text-dark" title="You have view-only access to this board">View only</span>
          <span class="badge" [ngClass]="live ? 'bg-success' : 'bg-warning text-dark'"
                [title]="live ? 'Connected — changes appear in real time' : 'Reconnecting to the live updates service'">
            {{ live ? '● Live' : '● Reconnecting…' }}
          </span>
        </div>
        <div class="d-flex flex-wrap align-items-center gap-2 gap-md-3">
          <!-- Members avatars -->
          <div class="d-flex align-items-center">
            <button *ngFor="let m of visibleMembers" type="button" class="avatar-btn me-1"
                    (click)="openMemberProfile(m)"
                    [title]="m.fullName + ' — ' + roleName(m.role) + (isOnline(m.userId) ? ' · online now' : ' · offline') + '. View profile'"
                    [attr.aria-label]="'View profile of ' + m.fullName + ', ' + roleName(m.role) + (isOnline(m.userId) ? ', online now' : ', offline')">
              <app-avatar [name]="m.fullName" [avatarImage]="m.avatarImage" [avatarUrl]="m.avatarUrl"
                          [color]="m.avatarColor" [size]="34" [online]="isOnline(m.userId)"></app-avatar>
            </button>
            <button *ngIf="hiddenMemberCount > 0" type="button" class="avatar avatar-more avatar-btn"
                    (click)="showAllMembers = true" [title]="'Show all members: ' + hiddenMemberNames"
                    [attr.aria-label]="'Show ' + hiddenMemberCount + ' more members: ' + hiddenMemberNames">+{{ hiddenMemberCount }}</button>
            <button *ngIf="showAllMembers && board.members.length > 5" type="button" class="avatar avatar-more avatar-btn"
                    (click)="showAllMembers = false" title="Show fewer members"
                    aria-label="Show fewer members">−</button>
            <button *ngIf="canEdit" class="btn btn-sm btn-glass ms-2" data-bs-toggle="modal" data-bs-target="#inviteModal" [disabled]="!bootstrapReady" [disabled]="!bootstrapReady">+ Invite member</button>
          </div>
          <button class="btn btn-sm btn-glass position-relative" data-bs-toggle="offcanvas" data-bs-target="#chatOffcanvas" data-bs-backdrop="false" data-bs-scroll="true" [disabled]="!bootstrapReady" data-bs-backdrop="false" data-bs-scroll="true" [disabled]="!bootstrapReady"
                  (click)="openChat()" aria-label="Open board chat">
            💬 Chat
            <span *ngIf="unreadChat > 0" class="chat-unread-badge" [attr.aria-label]="unreadChat + ' unread messages'">{{ unreadChat > 99 ? '99+' : unreadChat }}</span>
          </button>
          <button *ngIf="canReview && pendingCards.length" class="btn btn-sm btn-warning fw-semibold position-relative"
                  data-bs-toggle="modal" data-bs-target="#pendingModal" [disabled]="!bootstrapReady"
                  [attr.aria-label]="'Review ' + pendingCards.length + ' tasks awaiting approval'">
            ⏳ Approvals
            <span class="chat-unread-badge">{{ pendingCards.length }}</span>
          </button>
          <button class="btn btn-sm btn-glass" data-bs-toggle="offcanvas" data-bs-target="#activityOffcanvas" data-bs-backdrop="false" data-bs-scroll="true" [disabled]="!bootstrapReady" data-bs-backdrop="false" data-bs-scroll="true" [disabled]="!bootstrapReady" (click)="loadActivities()">Board activity</button>
          <app-user-menu></app-user-menu>
        </div>
      </header>

      <!-- Board Lists Area -->
      <main class="board-canvas" aria-label="Board lists">
        <div *ngIf="board.lists.length === 0" class="empty-board">
          <h2 class="h5 fw-bold">No lists yet</h2>
          <p class="mb-0">{{ canEdit ? 'Create your first list — for example “To Do”, “Doing” and “Done” — to start organising cards.' : 'This board has no lists yet. You have view-only access, so ask an editor to add the first list.' }}</p>
        </div>
        <section *ngFor="let list of board.lists" class="list-column" [attr.aria-label]="'List: ' + list.title">
          <div class="list-head">
            <h2 class="h6 fw-bold mb-0 text-truncate" [title]="list.title">{{ list.title }}</h2>
            <span class="list-count" [attr.aria-label]="list.cards.length + ' cards'">{{ list.cards.length }}</span>
            <div class="dropdown ms-auto" *ngIf="canEdit">
              <button class="btn btn-sm btn-outline-secondary" data-bs-toggle="dropdown" aria-expanded="false" [disabled]="!bootstrapReady" [disabled]="!bootstrapReady"
                      [attr.aria-label]="'Options for list ' + list.title" [title]="'Options for list ' + list.title">⋯</button>
              <ul class="dropdown-menu dropdown-menu-end">
                <li><button class="dropdown-item text-danger small" (click)="deleteList(list)">Delete list “{{ list.title }}”</button></li>
              </ul>
            </div>
          </div>

          <!-- Cards Container with CDK Drag and Drop -->
          <div class="card-list-body"
               cdkDropList
               [cdkDropListData]="list.cards"
               [cdkDropListConnectedTo]="connectedDropLists"
               (cdkDropListDropped)="dropCard($event, list.id)">
            <article *ngFor="let card of list.cards" class="card-item" cdkDrag [cdkDragDisabled]="!canEdit"
                     tabindex="0" role="button" [attr.aria-label]="'Open card ' + card.title"
                     (click)="openCardDetail(card)" (keydown.enter)="openCardDetail(card)" (keydown.space)="$event.preventDefault(); openCardDetail(card)">
              <img *ngIf="card.coverAttachmentId && coverUrls.get(card.coverAttachmentId)"
                   [src]="coverUrls.get(card.coverAttachmentId)" alt=""
                   class="card-cover" loading="lazy">
              <div class="d-flex justify-content-between align-items-start mb-1">
                <span class="fw-semibold small">{{ card.title }}</span>
                <span class="chip flex-none" [ngClass]="{
                  'bg-danger text-white': card.priority === 3,
                  'bg-warning text-dark': card.priority === 2,
                  'bg-info text-dark': card.priority === 1,
                  'bg-secondary text-white': card.priority === 0
                }" [title]="'Priority: ' + getPriorityName(card.priority)">{{ getPriorityName(card.priority) }}</span>
              </div>
              <p *ngIf="card.description" class="text-muted small text-truncate mb-2" [title]="card.description">{{ card.description }}</p>
              <div class="d-flex flex-wrap justify-content-between align-items-center gap-1 mt-1">
                <div class="d-flex flex-wrap gap-1">
                  <span *ngFor="let lbl of card.labels" class="chip chip-label text-white" [style.background-color]="lbl.color" [title]="lbl.name">{{ lbl.name }}</span>
                </div>
                <div class="d-flex align-items-center gap-2">
                  <span *ngIf="card.checklistTotalCount > 0" class="chip chip-due" title="Checklist progress">☑ {{ card.checklistCompletedCount }}/{{ card.checklistTotalCount }}</span>
                  <span *ngIf="card.commentsCount > 0" class="chip chip-due" [title]="card.commentsCount + ' comments'">💬 {{ card.commentsCount }}</span>
                  <span *ngIf="card.attachmentsCount > 0" class="chip chip-due" [title]="card.attachmentsCount + ' attachment(s) — proof of progress'">📎 {{ card.attachmentsCount }}</span>
                  <span *ngIf="card.approvalStatus === 1" class="chip bg-warning text-dark" title="Submitted — waiting for owner/manager approval. Not counted as done yet.">⏳ Pending approval</span>
                  <span *ngIf="card.approvalStatus === 2" class="chip bg-success text-white" title="Approved by the owner/manager — counts as done.">✓ Approved</span>
                  <span *ngIf="card.approvalStatus === 3" class="chip bg-danger text-white" [title]="'Sent back for changes' + (card.reviewNote ? ': ' + card.reviewNote : '')">↩ Rejected</span>
                  <span *ngIf="card.dueDate" class="chip chip-due flex-none" [ngClass]="dueClass(card.dueDate)"
                        [title]="'Due ' + (card.dueDate | date:'fullDate')">📅 {{ dueLabel(card.dueDate) }}</span>
                  <app-avatar *ngFor="let a of card.assignees.slice(0, 3)" [name]="a.fullName"
                              [avatarImage]="a.avatarImage" [avatarUrl]="a.avatarUrl" [color]="a.avatarColor"
                              [size]="26" [title]="'Assigned to ' + a.fullName"></app-avatar>
                  <span *ngIf="card.assignees.length > 3" class="avatar avatar-sm avatar-more" aria-hidden="true">+{{ card.assignees.length - 3 }}</span>
                </div>
              </div>
            </article>
            <div *ngIf="list.cards.length === 0" class="empty-note">No cards in this list yet.{{ canEdit ? ' Add the first card below.' : '' }}</div>
          </div>

          <!-- Add Card Footer -->
          <div class="p-2 pt-0" *ngIf="canEdit">
            <button *ngIf="addingCardListId !== list.id" class="btn btn-sm btn-outline-secondary w-100 text-start fw-semibold"
                    (click)="addingCardListId = list.id">+ Add a card to {{ list.title }}</button>
            <div *ngIf="addingCardListId === list.id">
              <label class="visually-hidden" [for]="'new-card-' + list.id">New card title for {{ list.title }}</label>
              <textarea [id]="'new-card-' + list.id" class="form-control form-control-sm mb-2" [(ngModel)]="newCardTitle"
                        placeholder="Card title, e.g. Design login page" rows="2" autofocus
                        (keydown.enter)="$event.preventDefault(); createCard(list.id)"></textarea>
              <div class="d-flex gap-2">
                <button class="btn btn-sm btn-primary" (click)="createCard(list.id)" [disabled]="!newCardTitle.trim() || busy">Add card</button>
                <button class="btn btn-sm btn-outline-secondary" (click)="addingCardListId = null; newCardTitle = ''">Cancel</button>
              </div>
            </div>
          </div>
        </section>

        <!-- Add List Column -->
        <ng-container *ngIf="canEdit">
          <button *ngIf="!addingList" type="button" class="add-list-btn" (click)="addingList = true">+ Add another list</button>
          <div *ngIf="addingList" class="add-list-form">
            <label class="form-label fw-semibold small" for="new-list-title">New list name</label>
            <input id="new-list-title" type="text" class="form-control form-control-sm mb-2" [(ngModel)]="newListTitle"
                   placeholder="e.g. In Review" autofocus (keydown.enter)="createList()">
            <div class="d-flex gap-2">
              <button class="btn btn-sm btn-primary" (click)="createList()" [disabled]="!newListTitle.trim() || busy">Add list</button>
              <button class="btn btn-sm btn-outline-secondary" (click)="addingList = false; newListTitle = ''">Cancel</button>
            </div>
          </div>
        </ng-container>
      </main>
    </div>

    <div *ngIf="toast" class="fb-toast" [ngClass]="toast.kind === 'error' ? 'bg-danger text-white' : 'bg-success text-white'"
         [attr.role]="toast.kind === 'error' ? 'alert' : 'status'" aria-live="polite"
         (mouseenter)="pauseToast()" (mouseleave)="resumeToast()" (focusin)="pauseToast()" (focusout)="resumeToast()">
      <span>{{ toast.text }}</span>
      <button type="button" class="btn-close btn-close-white ms-auto" aria-label="Dismiss message" (click)="toast = null"></button>
    </div>

    <!-- Card Detail Modal -->
    <div class="modal fade" id="cardDetailModal" tabindex="-1" aria-labelledby="card-title" *ngIf="selectedCard">
      <div class="modal-dialog modal-lg modal-dialog-scrollable">
        <div class="modal-content">
          <div class="modal-header">
            <div class="flex-grow-1 me-3">
            <label class="visually-hidden" for="card-title">Card title</label>
            <input id="card-title" class="form-control fw-bold" [(ngModel)]="selectedCard.title" [disabled]="!canEdit"
                   (change)="updateCardDetails()" aria-label="Card title">
          </div>
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
          </div>
          <div class="modal-body">
            <div class="row">
              <div class="col-md-8">
                <div class="mb-3">
                  <label class="form-label fw-semibold small text-muted" for="card-desc">Description</label>
                  <textarea id="card-desc" class="form-control" [(ngModel)]="selectedCard.description" rows="3" [disabled]="!canEdit"
                            placeholder="Add more detail about this card… (saves when you click away)" (change)="updateCardDetails()"></textarea>
                  <div class="d-flex align-items-center gap-2 mt-2">
                    <button *ngIf="canEdit" class="btn btn-sm btn-primary" (click)="updateCardDetails()">Save description</button>
                    <small *ngIf="cardSavedNote" class="text-success fw-semibold" aria-live="polite">{{ cardSavedNote }}</small>
                  </div>
                </div>


                <!-- Attachments: proof of progress for this task -->
                <div class="mt-4" (paste)="onAttachmentPaste($event)">
                  <h3 class="h6 fw-bold">Attachments
                    <span class="text-muted fw-normal small">— screenshots &amp; files as proof of progress</span>
                  </h3>
                  <div *ngIf="canEdit" class="attach-drop" [class.dragging]="draggingFiles"
                       (dragover)="$event.preventDefault(); draggingFiles = true"
                       (dragleave)="draggingFiles = false"
                       (drop)="onAttachmentDrop($event)">
                    <p class="mb-1 fw-semibold">Drag &amp; drop files here, paste a screenshot (Ctrl+V), or</p>
                    <label class="btn btn-sm btn-outline-primary mb-1">
                      Browse files
                      <input type="file" class="visually-hidden" multiple
                             accept=".png,.jpg,.jpeg,.gif,.webp,.pdf,.txt,.md,.csv,.docx,.xlsx,.pptx,.zip"
                             (change)="onAttachmentPick($event)">
                    </label>
                    <div class="form-text">Images, PDF, text/CSV, Office docs or ZIP · max 5 MB each · up to 20 per task</div>
                    <label class="visually-hidden" for="attach-caption">Caption for the next upload (optional)</label>
                    <input id="attach-caption" class="form-control form-control-sm mt-2" [(ngModel)]="attachmentCaption"
                           maxlength="200" placeholder="Caption for next upload (optional), e.g. Login page working">
                  </div>
                  <p *ngIf="!canEdit" class="small text-muted">You have view-only access: you can view and download attachments, but not upload.</p>
                  <div *ngFor="let up of uploads" class="attach-upload" role="status">
                    <span class="small fw-semibold text-truncate">{{ up.name }}</span>
                    <div class="progress flex-grow-1" role="progressbar" [attr.aria-valuenow]="up.percent" aria-valuemin="0" aria-valuemax="100">
                      <div class="progress-bar" [style.width.%]="up.percent"></div>
                    </div>
                    <span class="small text-muted">{{ up.error ? 'Failed' : up.percent + '%' }}</span>
                    <span *ngIf="up.error" class="small text-danger w-100">{{ up.error }}</span>
                  </div>
                  <div *ngIf="attachmentsLoading" class="text-center py-3" role="status">
                    <div class="spinner-border spinner-border-sm text-primary"></div>
                    <p class="text-muted small mt-2 mb-0">Loading attachments…</p>
                  </div>
                  <div *ngIf="attachmentsError" class="alert alert-danger py-2" role="alert">
                    {{ attachmentsError }}
                    <button class="btn btn-sm btn-outline-danger ms-2" (click)="loadAttachments()">Retry</button>
                  </div>
                  <div *ngIf="!attachmentsLoading && !attachmentsError && attachments.length === 0" class="empty-note mb-3">
                    No attachments yet. Add a screenshot or file to show progress on this task before submitting it for approval.
                  </div>
                  <div class="attach-gallery" *ngIf="imageAttachments.length">
                    <figure *ngFor="let att of imageAttachments; let i = index" class="attach-thumb">
                      <button type="button" class="attach-thumb-btn" (click)="openLightbox(i)"
                              [attr.aria-label]="'View ' + att.fileName + ' full size'"
                              [title]="att.fileName + ' — uploaded by ' + att.uploadedByName">
                        <img *ngIf="thumbUrls.get(att.id)" [src]="thumbUrls.get(att.id)" [alt]="att.caption || att.fileName" loading="lazy">
                        <span *ngIf="!thumbUrls.get(att.id)" class="attach-thumb-loading">🖼</span>
                      </button>
                      <figcaption class="small text-truncate" [title]="att.caption || att.fileName">{{ att.caption || att.fileName }}</figcaption>
                    </figure>
                  </div>
                  <ul class="attach-list" *ngIf="attachments.length">
                    <li *ngFor="let att of attachments">
                      <span class="attach-icon" aria-hidden="true">{{ fileIcon(att) }}</span>
                      <span class="flex-grow-1 attach-meta">
                        <span class="fw-semibold small d-block text-truncate" [title]="att.fileName">{{ att.fileName }}</span>
                        <span class="small text-muted">
                          {{ formatSize(att.sizeBytes) }} · {{ att.uploadedByName }} ·
                          <span [title]="att.createdAt | date:'medium'">{{ relativeTime(att.createdAt) }}</span>
                          <span *ngIf="att.caption"> · “{{ att.caption }}”</span>
                        </span>
                      </span>
                      <button type="button" class="btn btn-sm btn-outline-secondary" (click)="downloadAttachment(att)"
                              [attr.aria-label]="'Download ' + att.fileName">Download</button>
                      <button *ngIf="canDeleteAttachment(att)" type="button" class="btn btn-sm btn-outline-danger"
                              (click)="deleteAttachment(att)"
                              [attr.aria-label]="'Delete ' + att.fileName">Delete</button>
                    </li>
                  </ul>
                </div>

                <!-- Comments Section -->
                <div class="mt-4">
                  <h3 class="h6 fw-bold">Comments</h3>
                  <div *ngIf="commentsLoading" class="text-center py-3" role="status">
                    <div class="spinner-border spinner-border-sm text-primary"></div>
                    <p class="text-muted small mt-2 mb-0">Loading comments…</p>
                  </div>
                  <div *ngIf="commentsError" class="alert alert-danger py-2" role="alert">
                    {{ commentsError }}
                    <button class="btn btn-sm btn-outline-danger ms-2" (click)="retryComments()">Retry</button>
                  </div>
                  <div *ngIf="!commentsLoading && !commentsError && cardComments.length === 0" class="empty-note mb-3">No comments yet. Start the conversation below.</div>
                  <div class="comment-list chat-scroll">
                    <div *ngFor="let comment of cardComments" class="chat-row" [class.own]="isOwn(comment.userId)">
                      <button type="button" class="avatar-btn" (click)="openAuthorProfile(comment.userId, comment.userFullName, comment.userAvatarColor, comment.userAvatarImage, comment.userAvatarUrl)"
                              [attr.aria-label]="'View profile of ' + comment.userFullName"
                              [title]="'View profile of ' + comment.userFullName">
                        <app-avatar [name]="comment.userFullName" [avatarImage]="comment.userAvatarImage"
                                    [avatarUrl]="comment.userAvatarUrl" [color]="comment.userAvatarColor" [size]="28"></app-avatar>
                      </button>
                      <div class="chat-bubble-wrap">
                        <div class="chat-meta">
                          <button type="button" class="name-btn fw-bold"
                                  (click)="openAuthorProfile(comment.userId, comment.userFullName, comment.userAvatarColor, comment.userAvatarImage, comment.userAvatarUrl)">{{ isOwn(comment.userId) ? 'You' : comment.userFullName }}</button>
                          <span [title]="comment.createdAt | date:'medium'">{{ relativeTime(comment.createdAt) }}</span>
                        </div>
                        <div class="chat-bubble">{{ comment.text }}</div>
                      </div>
                    </div>
                  </div>
                  <div *ngIf="canEdit" class="mt-3">
                    <label class="visually-hidden" for="new-comment">Write a comment</label>
                    <textarea id="new-comment" class="form-control form-control-sm mb-2" [(ngModel)]="newCommentText"
                              placeholder="Write a comment… (Enter to post, Shift+Enter for a new line)" rows="2" maxlength="1000"
                              (keydown)="onCommentKeydown($event)"></textarea>
                    <div class="d-flex justify-content-between align-items-center">
                      <small class="text-muted">{{ newCommentText.length }}/1000</small>
                      <button class="btn btn-sm btn-primary" (click)="addComment()" [disabled]="!newCommentText.trim() || busy">Post comment</button>
                    </div>
                  </div>
                  <p *ngIf="!canEdit" class="small text-muted mt-2 mb-0">You have view-only access, so you can read comments but not post.</p>
                </div>
              </div>

              <div class="col-md-4 card-sidebar">
                <div class="approval-box mb-3" [ngClass]="'approval-' + selectedCard.approvalStatus">
                  <span class="form-label fw-semibold small text-muted d-block">Manager approval</span>
                  <p class="small mb-2" *ngIf="selectedCard.approvalStatus === 0">
                    Not submitted. When the work is ready, attach proof above and submit it —
                    it only counts as <strong>done</strong> after the owner/manager approves.
                  </p>
                  <p class="small mb-2" *ngIf="selectedCard.approvalStatus === 1">
                    ⏳ <strong>Awaiting approval</strong>
                    <span *ngIf="selectedCard.submittedById">from {{ memberName(selectedCard.submittedById) }}</span>
                    <span *ngIf="selectedCard.submittedAt"> · {{ relativeTime(selectedCard.submittedAt) }}</span>.
                    Not counted as done yet.
                  </p>
                  <p class="small mb-2" *ngIf="selectedCard.approvalStatus === 2">
                    ✓ <strong>Approved</strong>
                    <span *ngIf="selectedCard.reviewedById">by {{ memberName(selectedCard.reviewedById) }}</span>
                    <span *ngIf="selectedCard.reviewedAt"> · {{ relativeTime(selectedCard.reviewedAt) }}</span>.
                    This task counts as done.
                    <span *ngIf="selectedCard.reviewNote" class="d-block mt-1">“{{ selectedCard.reviewNote }}”</span>
                  </p>
                  <p class="small mb-2" *ngIf="selectedCard.approvalStatus === 3">
                    ↩ <strong>Sent back for changes</strong>
                    <span *ngIf="selectedCard.reviewedById">by {{ memberName(selectedCard.reviewedById) }}</span>.
                    <span *ngIf="selectedCard.reviewNote" class="d-block mt-1">“{{ selectedCard.reviewNote }}”</span>
                    Fix it, add fresh proof, and resubmit.
                  </p>
                  <button *ngIf="canEdit && (selectedCard.approvalStatus === 0 || selectedCard.approvalStatus === 3)"
                          class="btn btn-sm btn-primary w-100" (click)="submitForApproval()" [disabled]="busy">
                    {{ selectedCard.approvalStatus === 3 ? 'Resubmit for approval' : 'Submit for approval' }}
                  </button>
                  <ng-container *ngIf="selectedCard.approvalStatus === 1">
                    <ng-container *ngIf="canReviewSelected">
                      <label class="visually-hidden" for="review-note">Review note (required to reject)</label>
                      <textarea id="review-note" class="form-control form-control-sm mb-2" rows="2" maxlength="500"
                                [(ngModel)]="reviewNote" placeholder="Review note — required if rejecting"></textarea>
                      <div class="d-flex gap-2">
                        <button class="btn btn-sm btn-success flex-grow-1" (click)="reviewSelected(true)" [disabled]="busy">✓ Approve</button>
                        <button class="btn btn-sm btn-outline-danger flex-grow-1" (click)="reviewSelected(false)" [disabled]="busy">↩ Reject</button>
                      </div>
                    </ng-container>
                    <p *ngIf="!canReviewSelected" class="small text-muted mb-0">{{ reviewBlockedReason }}</p>
                  </ng-container>
                </div>

                <div class="mb-3" *ngIf="canEdit">
                  <label class="form-label fw-semibold small text-muted" for="card-move">Move card to list</label>
                  <select id="card-move" class="form-select form-select-sm" (change)="moveSelectedCard($any($event.target).value)">
                    <option value="">Choose a list…</option>
                    <option *ngFor="let l of board!.lists" [value]="l.id">{{ l.title }}</option>
                  </select>
                </div>
                <div class="mb-3">
                  <label class="form-label fw-semibold small text-muted" for="card-priority">Priority</label>
                  <select id="card-priority" class="form-select form-select-sm" [(ngModel)]="selectedCard.priority" [disabled]="!canEdit" (change)="updateCardDetails()">
                    <option [value]="0">Low</option>
                    <option [value]="1">Medium</option>
                    <option [value]="2">High</option>
                    <option [value]="3">Urgent</option>
                  </select>
                </div>

                <div class="mb-3">
                  <label class="form-label fw-semibold small text-muted" for="card-due">Due date</label>
                  <input id="card-due" type="date" class="form-control form-control-sm" [disabled]="!canEdit" [ngModel]="selectedCard.dueDate | date:'yyyy-MM-dd'" (ngModelChange)="selectedCard.dueDate = $event || undefined; updateCardDetails()">
                </div>

                <div class="mb-3">
                  <label class="form-label fw-semibold small text-muted">Assignees</label>
                  <div class="d-flex flex-column gap-1 assignee-list">
                    <div *ngFor="let m of board!.members" class="form-check d-flex align-items-center gap-2">
                      <input class="form-check-input flex-none" type="checkbox" [id]="'assignee-' + m.userId" [disabled]="!canEdit" [checked]="isAssigned(m.userId)" (change)="toggleAssignee(m.userId)">
                      <button type="button" class="avatar-btn" (click)="openMemberProfile(m)"
                              [attr.aria-label]="'View profile of ' + m.fullName" [title]="'View profile of ' + m.fullName">
                        <app-avatar [name]="m.fullName" [avatarImage]="m.avatarImage" [avatarUrl]="m.avatarUrl"
                                    [color]="m.avatarColor" [size]="24"></app-avatar>
                      </button>
                      <label class="form-check-label small" [for]="'assignee-' + m.userId">{{ m.fullName }} <span class="text-muted">({{ roleName(m.role) }})</span></label>
                    </div>
                  </div>
                </div>

                <div *ngIf="selectedCard.labels.length" class="mb-3">
                  <span class="form-label fw-semibold small text-muted d-block">Labels</span>
                  <span *ngFor="let lbl of selectedCard.labels" class="chip text-white me-1" [style.background-color]="lbl.color">{{ lbl.name }}</span>
                </div>
                <button *ngIf="canEdit" class="btn btn-outline-danger btn-sm w-100 mt-3" (click)="deleteCard(selectedCard)">Delete this card</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>


    <!-- Attachment lightbox -->
    <div *ngIf="lightboxIndex !== null && imageAttachments[lightboxIndex]" class="lightbox"
         role="dialog" aria-modal="true" [attr.aria-label]="'Viewing ' + imageAttachments[lightboxIndex].fileName"
         (click)="lightboxIndex = null">
      <button type="button" class="btn-close btn-close-white lightbox-close" aria-label="Close image viewer"
              (click)="lightboxIndex = null"></button>
      <button *ngIf="imageAttachments.length > 1" type="button" class="lightbox-nav lightbox-prev"
              aria-label="Previous image" (click)="$event.stopPropagation(); stepLightbox(-1)">‹</button>
      <figure class="lightbox-figure" (click)="$event.stopPropagation()">
        <img [src]="thumbUrls.get(imageAttachments[lightboxIndex].id)"
             [alt]="imageAttachments[lightboxIndex].caption || imageAttachments[lightboxIndex].fileName">
        <figcaption>
          <strong>{{ imageAttachments[lightboxIndex].caption || imageAttachments[lightboxIndex].fileName }}</strong>
          <span> · {{ imageAttachments[lightboxIndex].uploadedByName }} ·
            {{ relativeTime(imageAttachments[lightboxIndex].createdAt) }} ·
            {{ lightboxIndex + 1 }} of {{ imageAttachments.length }}</span>
        </figcaption>
      </figure>
      <button *ngIf="imageAttachments.length > 1" type="button" class="lightbox-nav lightbox-next"
              aria-label="Next image" (click)="$event.stopPropagation(); stepLightbox(1)">›</button>
    </div>

    <!-- Pending approvals queue (owner/admin) -->
    <div class="modal fade" id="pendingModal" tabindex="-1" aria-labelledby="pendingTitle">
      <div class="modal-dialog modal-lg modal-dialog-scrollable">
        <div class="modal-content">
          <div class="modal-header">
            <h2 class="modal-title h5 fw-bold" id="pendingTitle">⏳ Awaiting your approval ({{ pendingCards.length }})</h2>
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
          </div>
          <div class="modal-body">
            <p class="small text-muted">Submitted work does not count as done until you approve it. Open a card to see its attachments (proof of progress) before deciding.</p>
            <p *ngIf="pendingCards.length === 0" class="empty-note mb-0">Nothing awaiting approval. 🎉</p>
            <ul class="attach-list" *ngIf="pendingCards.length">
              <li *ngFor="let card of pendingCards">
                <span class="flex-grow-1 attach-meta">
                  <button type="button" class="name-btn fw-semibold text-start" data-bs-dismiss="modal"
                          (click)="openCardDetail(card)">{{ card.title }}</button>
                  <span class="small text-muted d-block">
                    Submitted<span *ngIf="card.submittedById"> by {{ memberName(card.submittedById) }}</span>
                    <span *ngIf="card.submittedAt"> · {{ relativeTime(card.submittedAt) }}</span>
                    · 📎 {{ card.attachmentsCount }} attachment{{ card.attachmentsCount === 1 ? '' : 's' }}
                  </span>
                </span>
                <button type="button" class="btn btn-sm btn-success" (click)="quickReview(card, true)" [disabled]="busy">✓ Approve</button>
                <button type="button" class="btn btn-sm btn-outline-danger" (click)="quickReview(card, false)" [disabled]="busy">↩ Reject</button>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>

    <!-- Invite Modal -->
    <div class="modal fade" id="inviteModal" tabindex="-1" aria-labelledby="inviteTitle">
      <div class="modal-dialog">
        <div class="modal-content">
          <div class="modal-header">
            <h2 class="modal-title h5 fw-bold" id="inviteTitle">Invite a member to this board</h2>
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
          </div>
          <div class="modal-body">
            <div class="mb-3">
              <label class="form-label fw-semibold" for="invite-email">Teammate's email address</label>
              <input id="invite-email" type="email" class="form-control" [(ngModel)]="inviteEmail" placeholder="teammate@gmail.com" autocomplete="email" (keydown.enter)="inviteMember()">
              <div class="form-text">They must already have a FlowBoard account with this email.</div>
              <div *ngIf="inviteError" class="alert alert-danger py-2 mt-2" role="alert">{{ inviteError }}</div>
            </div>
            <div class="mb-3">
              <label class="form-label fw-semibold" for="invite-role">Their role on this board</label>
              <select id="invite-role" class="form-select" [(ngModel)]="inviteRole">
                <option [value]="1">Admin — can edit and invite</option>
                <option [value]="2">Member — can edit cards</option>
                <option [value]="3">Viewer — can only look</option>
              </select>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal" id="closeInviteModal">Cancel</button>
            <button type="button" class="btn btn-primary" (click)="inviteMember()" [disabled]="!inviteEmail.trim() || busy">{{ busy ? 'Inviting…' : 'Invite member' }}</button>
          </div>
        </div>
      </div>
    </div>

    <!-- Board Chat Offcanvas -->
    <div class="offcanvas offcanvas-end chat-offcanvas" tabindex="-1" id="chatOffcanvas" aria-labelledby="chatTitle">
      <div class="offcanvas-header chat-header">
        <div>
          <h2 class="offcanvas-title h5 fw-bold mb-0" id="chatTitle">Board chat</h2>
          <small class="text-muted">{{ onlineCount }} of {{ board?.members?.length || 0 }} members online</small>
        </div>
        <button type="button" class="btn-close" data-bs-dismiss="offcanvas" aria-label="Close board chat" (click)="chatOpen = false"></button>
      </div>
      <div class="chat-members" *ngIf="board" aria-label="Board members and presence">
        <button *ngFor="let m of board.members" type="button" class="chat-member"
                (click)="openMemberProfile(m)"
                [title]="m.fullName + ' — ' + roleName(m.role) + '. View profile'"
                [attr.aria-label]="'View profile of ' + m.fullName + ', ' + roleName(m.role) + (isOnline(m.userId) ? ', online now' : ', offline')">
          <app-avatar [name]="m.fullName" [avatarImage]="m.avatarImage" [avatarUrl]="m.avatarUrl"
                      [color]="m.avatarColor" [size]="28" [online]="isOnline(m.userId)"></app-avatar>
          <span class="small">{{ isOwn(m.userId) ? 'You' : m.fullName }}</span>
        </button>
      </div>
      <div class="chat-body">
        <div #chatScroll class="chat-messages" (scroll)="onChatScroll()" aria-live="polite" aria-label="Board chat messages">
          <div *ngIf="chatLoading" class="text-center py-4" role="status">
            <div class="spinner-border spinner-border-sm text-primary"></div>
            <p class="text-muted small mt-2 mb-0">Loading messages…</p>
          </div>
          <div *ngIf="!chatLoading && chatMessages.length === 0 && !chatError" class="empty-note">
            No messages yet. Say hello to your team below 👋
          </div>
          <div *ngIf="chatError" class="alert alert-danger py-2" role="alert">
            {{ chatError }}
            <button class="btn btn-sm btn-outline-danger ms-2" (click)="loadChat()">Retry</button>
          </div>
          <ng-container *ngFor="let message of chatMessages; let i = index">
            <div *ngIf="showDayDivider(i)" class="chat-day-divider"><span>{{ dayLabel(message.createdAt) }}</span></div>
            <div class="chat-row" [class.own]="isOwn(message.userId)">
              <button type="button" class="avatar-btn" (click)="openAuthorProfile(message.userId, message.userFullName, message.userAvatarColor, message.userAvatarImage, message.userAvatarUrl)"
                      [attr.aria-label]="'View profile of ' + message.userFullName"
                      [title]="'View profile of ' + message.userFullName">
                <app-avatar [name]="message.userFullName" [avatarImage]="message.userAvatarImage"
                            [avatarUrl]="message.userAvatarUrl" [color]="message.userAvatarColor" [size]="28"></app-avatar>
              </button>
              <div class="chat-bubble-wrap">
                <div class="chat-meta">
                  <button type="button" class="name-btn fw-bold"
                          (click)="openAuthorProfile(message.userId, message.userFullName, message.userAvatarColor, message.userAvatarImage, message.userAvatarUrl)">{{ isOwn(message.userId) ? 'You' : message.userFullName }}</button>
                  <span [title]="message.createdAt | date:'medium'">{{ relativeTime(message.createdAt) }} · {{ clockTime(message.createdAt) }}</span>
                </div>
                <div class="chat-bubble">{{ message.text }}</div>
              </div>
            </div>
          </ng-container>
          <div *ngIf="failedMessage" class="chat-row own">
            <div class="chat-bubble-wrap">
              <div class="chat-bubble chat-bubble-failed">{{ failedMessage }}</div>
              <div class="small text-danger mt-1">
                Could not send.
                <button class="btn btn-link btn-sm p-0 align-baseline" (click)="retryChat()">Retry</button>
                ·
                <button class="btn btn-link btn-sm p-0 align-baseline text-muted" (click)="failedMessage = ''">Discard</button>
              </div>
            </div>
          </div>
        </div>
        <button *ngIf="showScrollDown" type="button" class="chat-scroll-down" (click)="scrollChatToBottom(true)"
                aria-label="Scroll to latest messages">↓ Latest</button>
      </div>
      <div class="chat-typing" aria-live="polite">
        <span *ngIf="typingText">{{ typingText }}</span>
      </div>
      <div class="chat-composer">
        <ng-container *ngIf="canEdit">
          <label class="visually-hidden" for="chat-input">Message the board</label>
          <textarea id="chat-input" class="form-control" rows="2" maxlength="1000"
                    [(ngModel)]="chatDraft" (ngModelChange)="onChatDraftChange()"
                    (keydown)="onChatKeydown($event)"
                    placeholder="Message the board… (Enter to send, Shift+Enter for a new line)"></textarea>
          <div class="d-flex justify-content-between align-items-center mt-2">
            <small class="text-muted">{{ chatDraft.length }}/1000</small>
            <button class="btn btn-primary btn-sm" (click)="sendChat()"
                    [disabled]="!chatDraft.trim() || chatSending">
              {{ chatSending ? 'Sending…' : 'Send' }}
            </button>
          </div>
        </ng-container>
        <p *ngIf="!canEdit" class="small text-muted mb-0">
          You have view-only access: you can read the chat, but only Owners, Admins and Members can post.
        </p>
      </div>
    </div>

    <!-- Activity Offcanvas -->
    <div class="offcanvas offcanvas-end activity-offcanvas" tabindex="-1" id="activityOffcanvas" aria-labelledby="activityTitle">
      <div class="offcanvas-header">
        <h2 class="offcanvas-title h5 fw-bold" id="activityTitle">Board activity</h2>
        <button type="button" class="btn-close" data-bs-dismiss="offcanvas" aria-label="Close"></button>
      </div>
      <div class="offcanvas-body">
          <div *ngIf="activitiesLoading" class="text-center py-4" role="status">
            <div class="spinner-border spinner-border-sm text-primary"></div>
            <p class="text-muted small mt-2 mb-0">Loading activity…</p>
          </div>
          <div *ngIf="activitiesError" class="alert alert-danger py-2" role="alert">
            {{ activitiesError }}
            <button class="btn btn-sm btn-outline-danger ms-2" (click)="loadActivities()">Retry</button>
          </div>
          <div *ngIf="!activitiesLoading && !activitiesError && activities.length === 0" class="empty-note">No activity recorded yet. Changes to this board will appear here.</div>
        <div *ngFor="let act of activities" class="d-flex gap-2 mb-3 border-bottom pb-2">
          <button type="button" class="avatar-btn" (click)="openAuthorProfile(act.userId, act.userFullName, act.userAvatarColor, act.userAvatarImage, act.userAvatarUrl)"
                  [attr.aria-label]="'View profile of ' + act.userFullName"
                  [title]="'View profile of ' + act.userFullName">
            <app-avatar [name]="act.userFullName" [avatarImage]="act.userAvatarImage"
                        [avatarUrl]="act.userAvatarUrl" [color]="act.userAvatarColor" [size]="28"></app-avatar>
          </button>
          <div>
            <button type="button" class="name-btn fw-semibold small"
                    (click)="openAuthorProfile(act.userId, act.userFullName, act.userAvatarColor, act.userAvatarImage, act.userAvatarUrl)">{{ act.userFullName }}</button>
            <p class="small text-muted mb-0">{{ act.details }}</p>
            <small class="text-muted" style="font-size: 12px;" [title]="act.createdAt | date:'medium'">{{ relativeTime(act.createdAt) }}</small>
          </div>
        </div>
      </div>
    </div>

    <app-member-profile-modal *ngIf="selectedProfile"
      [userId]="selectedProfile.userId" [fallback]="selectedProfile.fallback"
      [role]="selectedProfile.role" [online]="selectedProfile.online"
      (closed)="selectedProfile = null"></app-member-profile-modal>
  `,
})
export class BoardDetailComponent implements OnInit, OnDestroy {
  boardId = '';
  board: Board | null = null;
  loading = true;
  loadError = '';
  busy = false;
  toast: { kind: 'success' | 'error'; text: string } | null = null;
  inviteError = '';

  addingList = false;
  newListTitle = '';
  addingCardListId: string | null = null;
  newCardTitle = '';

  selectedCard: Card | null = null;
  cardComments: Comment[] = [];
  attachments: CardAttachment[] = [];
  attachmentsLoading = false;
  attachmentsError = '';
  attachmentCaption = '';
  draggingFiles = false;
  uploads: { name: string; percent: number; error?: string }[] = [];
  thumbUrls = new Map<string, string>();
  coverUrls = new Map<string, string>();
  lightboxIndex: number | null = null;
  reviewNote = '';
  newCommentText = '';

  inviteEmail = '';
  inviteRole = 2; // Member

  activities: Activity[] = [];
  showAllMembers = false;
  selectedProfile: {
    userId: string; fallback: MemberProfileFallback;
    role: number | null; online: boolean;
  } | null = null;

  // Board chat
  chatMessages: BoardMessage[] = [];
  chatDraft = '';
  chatLoading = false;
  chatLoaded = false;
  chatSending = false;
  chatError = '';
  chatOpen = false;
  unreadChat = 0;
  failedMessage = '';
  showScrollDown = false;
  onlineUserIds = new Set<string>();
  private typingUsers = new Map<string, string>();
  private typingTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private lastTypingSent = 0;
  @ViewChild('chatScroll') private chatScroll?: ElementRef<HTMLDivElement>;
  connectedDropLists: string[] = [];
  private subs = new Subscription();

  constructor(
    private route: ActivatedRoute,
    private boardService: BoardService,
    public authService: AuthService,
    private signalRService: SignalRService
  ) {}

  bootstrapReady = false;
  live = false;
  commentsLoading = false;
  commentsError = '';
  activitiesLoading = false;
  activitiesError = '';
  cardSavedNote = '';

  ngOnInit(): void {
    loadBootstrap()
      .then(() => this.bootstrapReady = true)
      .catch(() => this.showToast('error', 'Some board panels could not load. Refresh the page to try again.'));
    this.subs.add(this.signalRService.connected$.subscribe(c => this.live = c));
    this.boardId = this.route.snapshot.paramMap.get('id') || '';
    if (this.boardId) {
      this.loadBoard();
      this.signalRService.startConnection(this.boardId);
      this.subs.add(this.signalRService.boardUpdated$.subscribe(() => this.loadBoard()));
      this.subs.add(this.signalRService.listCreated$.subscribe(() => this.loadBoard()));
      this.subs.add(this.signalRService.listUpdated$.subscribe(() => this.loadBoard()));
      this.subs.add(this.signalRService.listDeleted$.subscribe(() => this.loadBoard()));
      this.subs.add(this.signalRService.memberJoined$.subscribe(() => this.loadBoard()));
      this.subs.add(this.signalRService.memberLeft$.subscribe(() => this.loadBoard()));
      this.subs.add(this.signalRService.cardChanged$.subscribe(() => this.loadBoard()));
      this.subs.add(this.signalRService.presenceUpdated$.subscribe(ids => {
        this.onlineUserIds = new Set(ids);
      }));
      this.subs.add(this.signalRService.chatMessage$.subscribe(message => {
        if (message.boardId !== this.boardId) return;
        if (!this.chatMessages.some(m => m.id === message.id)) {
          this.chatMessages = [...this.chatMessages, message];
        }
        this.typingUsers.delete(message.userId);
        if (this.chatOpen) {
          this.scrollChatToBottom();
        } else if (!this.isOwn(message.userId)) {
          this.unreadChat++;
        }
      }));
      this.subs.add(this.signalRService.chatTyping$.subscribe(event => {
        if (event.boardId !== this.boardId || this.isOwn(event.userId)) return;
        if (event.isTyping) {
          this.typingUsers.set(event.userId, event.userName);
          const existing = this.typingTimers.get(event.userId);
          if (existing) clearTimeout(existing);
          this.typingTimers.set(event.userId, setTimeout(() => this.typingUsers.delete(event.userId), 3500));
        } else {
          this.typingUsers.delete(event.userId);
        }
      }));
      this.subs.add(this.signalRService.commentAdded$.subscribe(comment => {
        this.loadBoard();
        if (this.selectedCard && comment.cardId === this.selectedCard.id
            && !this.cardComments.some(c => c.id === comment.id)) {
          this.cardComments = [...this.cardComments, comment];
        }
      }));
      this.subs.add(this.signalRService.attachmentChanged$.subscribe(() => {
        this.loadBoard();
        if (this.selectedCard) this.loadAttachments();
      }));
      this.subs.add(this.signalRService.approvalChanged$.subscribe(() => {
        this.loadBoard();
        if (this.selectedCard) {
          const id = this.selectedCard.id;
          this.boardService.getCard(id).subscribe({
            next: (card) => { if (this.selectedCard?.id === id) this.selectedCard = card; },
            error: () => undefined
          });
        }
      }));
      // Preload chat so the unread badge is accurate before first open.
      this.loadChat();
    }
  }

  ngOnDestroy(): void {
    if (this.boardId) {
      this.signalRService.stopConnection(this.boardId);
    }
    this.subs.unsubscribe();
  }

  /** Header shows at most 5 avatars; +N expands to everyone. */
  get visibleMembers() {
    const members = this.board?.members ?? [];
    return this.showAllMembers ? members : members.slice(0, 5);
  }
  get hiddenMemberCount(): number { return Math.max(0, (this.board?.members.length ?? 0) - 5); }
  get hiddenMemberNames(): string {
    return (this.board?.members ?? []).slice(5).map(m => m.fullName).join(', ');
  }

  get canEdit(): boolean {
    const me = this.authService.currentUser();
    const member = this.board?.members.find(m => m.userId === me?.id);
    return !!member && member.role <= 2; // Owner/Admin/Member can edit; Viewer is read-only
  }

  roleName(role: number): string {
    return ['Owner', 'Admin', 'Member', 'Viewer'][role] ?? 'Member';
  }

  relativeTime(iso: string): string { return relativeTime(iso); }

  openMemberProfile(member: BoardMember): void {
    this.selectedProfile = {
      userId: member.userId,
      fallback: {
        fullName: member.fullName, avatarColor: member.avatarColor,
        avatarImage: member.avatarImage, avatarUrl: member.avatarUrl,
        bio: member.bio, jobTitle: member.jobTitle, location: member.location,
        email: member.email
      },
      role: member.role,
      online: this.isOnline(member.userId)
    };
  }

  /** Profile for a comment/chat/activity author (role from membership). */
  openAuthorProfile(userId: string, fullName: string,
                    avatarColor?: string, avatarImage?: string | null,
                    avatarUrl?: string): void {
    const member = this.board?.members.find(m => m.userId === userId);
    if (member) {
      this.openMemberProfile(member);
      return;
    }
    this.selectedProfile = {
      userId,
      fallback: { fullName, avatarColor, avatarImage, avatarUrl },
      role: null,
      online: this.isOnline(userId)
    };
  }
  dayLabel(iso: string): string { return dayLabel(iso); }
  clockTime(iso: string): string { return clockTime(iso); }

  isOwn(userId: string): boolean {
    return this.authService.currentUser()?.id === userId;
  }

  isOnline(userId: string): boolean {
    return this.isOwn(userId) || this.onlineUserIds.has(userId);
  }

  get onlineCount(): number {
    return (this.board?.members ?? []).filter(m => this.isOnline(m.userId)).length;
  }

  get typingText(): string {
    const names = [...this.typingUsers.values()];
    if (names.length === 0) return '';
    if (names.length === 1) return names[0] + ' is typing…';
    if (names.length === 2) return names[0] + ' and ' + names[1] + ' are typing…';
    return names.length + ' people are typing…';
  }

  showDayDivider(index: number): boolean {
    if (index === 0) return true;
    return dayLabel(this.chatMessages[index].createdAt)
      !== dayLabel(this.chatMessages[index - 1].createdAt);
  }

  openChat(): void {
    this.chatOpen = true;
    this.unreadChat = 0;
    if (!this.chatLoaded) this.loadChat();
    setTimeout(() => {
      this.scrollChatToBottom(true);
      if (window.matchMedia('(pointer: fine)').matches) document.getElementById('chat-input')?.focus();
    }, 350);
    const panel = document.getElementById('chatOffcanvas');
    panel?.addEventListener('hidden.bs.offcanvas', () => { this.chatOpen = false; }, { once: true });
  }

  loadChat(): void {
    this.chatLoading = true;
    this.chatError = '';
    this.boardService.getBoardMessages(this.boardId).subscribe({
      next: (messages) => {
        this.chatMessages = messages;
        this.chatLoading = false;
        this.chatLoaded = true;
        if (this.chatOpen) this.scrollChatToBottom(true);
      },
      error: (err) => {
        this.chatLoading = false;
        this.chatError = err.status === 403
          ? 'You are not a member of this board, so its chat cannot be loaded.'
          : 'Chat messages could not be loaded.';
      }
    });
  }

  onChatDraftChange(): void {
    const now = Date.now();
    if (this.chatDraft.trim() && now - this.lastTypingSent > 2000) {
      this.lastTypingSent = now;
      this.signalRService.sendTyping(this.boardId, true);
    }
  }

  onChatKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.sendChat();
    }
  }

  onCommentKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.addComment();
    }
  }

  sendChat(): void {
    const text = this.chatDraft.trim();
    if (!text || this.chatSending) return;
    this.chatSending = true;
    this.boardService.postBoardMessage(this.boardId, text).subscribe({
      next: (message) => {
        this.chatSending = false;
        this.chatDraft = '';
        this.failedMessage = '';
        this.signalRService.sendTyping(this.boardId, false);
        if (!this.chatMessages.some(m => m.id === message.id)) {
          this.chatMessages = [...this.chatMessages, message];
        }
        this.scrollChatToBottom(true);
      },
      error: () => {
        this.chatSending = false;
        this.failedMessage = text;
        this.scrollChatToBottom(true);
      }
    });
  }

  retryChat(): void {
    if (!this.failedMessage) return;
    this.chatDraft = this.failedMessage;
    this.failedMessage = '';
    this.sendChat();
  }

  onChatScroll(): void {
    const el = this.chatScroll?.nativeElement;
    if (!el) return;
    this.showScrollDown = el.scrollHeight - el.scrollTop - el.clientHeight > 160;
  }

  scrollChatToBottom(force = false): void {
    setTimeout(() => {
      const el = this.chatScroll?.nativeElement;
      if (!el) return;
      const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 220;
      if (force || nearBottom) {
        el.scrollTop = el.scrollHeight;
        this.showScrollDown = false;
      } else {
        this.showScrollDown = true;
      }
    });
  }

  dueLabel(dueDate: string): string {
    const due = new Date(dueDate);
    const sameYear = due.getFullYear() === new Date().getFullYear();
    const text = due.toLocaleDateString(undefined,
      sameYear ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' });
    const cls = this.dueClass(dueDate);
    return cls === 'overdue' ? 'Overdue · ' + text : cls === 'soon' ? 'Due soon · ' + text : text;
  }

  dueClass(dueDate: string): string {
    const due = new Date(dueDate).getTime();
    const now = Date.now();
    if (due < now) return 'overdue';
    if (due - now < 48 * 3600 * 1000) return 'soon';
    return '';
  }

  private toastTimer: ReturnType<typeof setTimeout> | null = null;

  private showToast(kind: 'success' | 'error', text: string) {
    this.toast = { kind, text };
    this.resumeToast();
  }

  pauseToast(): void {
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = null;
  }

  resumeToast(): void {
    this.pauseToast();
    const text = this.toast?.text;
    if (!text) return;
    this.toastTimer = setTimeout(() => { if (this.toast?.text === text) this.toast = null; }, 6000);
  }

  private fail(action: string) {
    return (err: any) => {
      this.busy = false;
      this.showToast('error', err.status === 403
        ? 'You do not have permission to ' + action + ' on this board.'
        : err.status === 0
          ? 'Cannot reach the FlowBoard server. Check your connection and that the backend is running.'
          : (err.error?.message || 'Could not ' + action + '. Please try again.'));
      this.loadBoard();
    };
  }

  loadBoard() {
    this.loadError = '';
    this.boardService.getBoard(this.boardId).subscribe({
      next: (data) => {
        data.lists = (data.lists || []).sort((a, b) => a.position - b.position);
        data.lists.forEach(l => l.cards = (l.cards || []).sort((a, b) => a.position - b.position));
        this.board = data;
        this.loading = false;
        this.connectedDropLists = data.lists.map(l => l.id);
        this.loadCovers(data);
      },
      error: (err) => {
        this.loading = false;
        if (this.board) {
          // Background refresh failed: keep the board, tell the user once.
          this.showToast('error', 'Live refresh failed — showing the last loaded board.');
          return;
        }
        this.loadError = err.status === 403
          ? 'You are not a member of this board, so it cannot be opened.'
          : err.status === 0
            ? 'Cannot reach the FlowBoard server. Check your connection and that the backend is running, then retry.'
            : 'This board could not be loaded. It may have been deleted.';
      }
    });
  }

  createList() {
    const title = this.newListTitle.trim();
    if (!title || this.busy) return;
    this.busy = true;
    const position = (this.board?.lists.length ?? 0) * 1000 + 1000;
    this.boardService.createList(this.boardId, title, position).subscribe({
      next: () => {
        this.busy = false; this.newListTitle = ''; this.addingList = false;
        this.showToast('success', 'List “' + title + '” added.');
        this.loadBoard();
      },
      error: this.fail('add a list')
    });
  }

  deleteList(list: BoardList) {
    if (confirm('Delete the list “' + list.title + '” and all ' + list.cards.length + ' card(s) in it? This cannot be undone.')) {
      this.boardService.deleteList(this.boardId, list.id).subscribe({
        next: () => { this.showToast('success', 'List “' + list.title + '” deleted.'); this.loadBoard(); },
        error: this.fail('delete this list')
      });
    }
  }

  createCard(listId: string) {
    const title = this.newCardTitle.trim();
    if (!title || this.busy) return;
    this.busy = true;
    const list = this.board?.lists.find(l => l.id === listId);
    const position = (list?.cards.length ?? 0) * 1000 + 1000;
    this.boardService.createCard({ listId, title, position }).subscribe({
      next: () => {
        this.busy = false; this.newCardTitle = ''; this.addingCardListId = null;
        this.showToast('success', 'Card “' + title + '” added.');
        this.loadBoard();
      },
      error: this.fail('add a card')
    });
  }

  dropCard(event: CdkDragDrop<Card[]>, targetListId: string) {
    if (event.previousContainer === event.container) {
      moveItemInArray(event.container.data, event.previousIndex, event.currentIndex);
    } else {
      transferArrayItem(
        event.previousContainer.data,
        event.container.data,
        event.previousIndex,
        event.currentIndex
      );
    }

    const card = event.container.data[event.currentIndex];
    const newPos = (event.currentIndex + 1) * 1000;
    this.boardService.moveCard(card.id, targetListId, newPos).subscribe({
      next: () => this.loadBoard(),
      error: this.fail('move this card')
    });
  }

  openCardDetail(card: Card) {
    this.selectedCard = { ...card };
    this.cardComments = [];
    this.commentsError = '';
    this.commentsLoading = true;
    this.cardSavedNote = '';
    this.reviewNote = '';
    this.attachments = [];
    this.uploads = [];
    this.loadAttachments();
    this.boardService.getComments(card.id).subscribe({
      next: (comments) => { this.cardComments = comments; this.commentsLoading = false; },
      error: () => {
        this.commentsLoading = false;
        this.commentsError = 'Comments could not be loaded.';
      }
    });
    loadBootstrap().then(() => {
      this.bootstrapReady = true;
      // Wait a tick so *ngIf renders the modal element before Bootstrap shows it.
      setTimeout(() => {
        const modalEl = document.getElementById('cardDetailModal');
        if (modalEl) {
          // @ts-ignore - Bootstrap JS bundle loaded lazily above
          bootstrap.Modal.getOrCreateInstance(modalEl).show();
        }
      });
    }).catch(() => this.showToast('error', 'The card panel could not load. Refresh the page to try again.'));
  }

  retryComments(): void {
    if (this.selectedCard) this.openCardDetail(this.selectedCard);
  }

  /** Keyboard-friendly alternative to drag-and-drop. */
  moveSelectedCard(targetListId: string): void {
    if (!this.selectedCard || !targetListId) return;
    const list = this.board?.lists.find(l => l.id === targetListId);
    const position = (list?.cards.length ?? 0) * 1000 + 1000;
    this.boardService.moveCard(this.selectedCard.id, targetListId, position).subscribe({
      next: () => {
        this.cardSavedNote = 'Moved to “' + (list?.title ?? 'list') + '” ✓';
        this.loadBoard();
      },
      error: this.fail('move this card')
    });
  }

  updateCardDetails() {
    if (!this.selectedCard) return;
    this.boardService.updateCard(this.selectedCard.id, {
      title: this.selectedCard.title,
      description: this.selectedCard.description,
      priority: Number(this.selectedCard.priority),
      dueDate: this.selectedCard.dueDate
    }).subscribe({
      next: () => { this.cardSavedNote = 'Saved ✓'; this.loadBoard(); },
      error: this.fail('save this card')
    });
  }

  deleteCard(card: Card) {
    if (!confirm('Delete the card “' + card.title + '”? This cannot be undone.')) return;
    this.boardService.deleteCard(card.id).subscribe({
      next: () => {
        const modalEl = document.getElementById('cardDetailModal');
        // @ts-ignore - Bootstrap JS bundle is loaded in main.ts
        if (modalEl) bootstrap.Modal.getInstance(modalEl)?.hide();
        this.selectedCard = null;
        this.showToast('success', 'Card deleted.');
        this.loadBoard();
      },
      error: this.fail('delete this card')
    });
  }

  isAssigned(userId: string): boolean {
    return !!this.selectedCard?.assignees?.some(a => a.id === userId);
  }

  toggleAssignee(userId: string) {
    if (!this.selectedCard) return;
    if (this.isAssigned(userId)) {
      this.boardService.removeAssignee(this.selectedCard.id, userId).subscribe({
        next: (card) => { this.selectedCard = card; this.loadBoard(); },
        error: this.fail('change assignees')
      });
    } else {
      this.boardService.addAssignee(this.selectedCard.id, userId).subscribe({
        next: (card) => { this.selectedCard = card; this.loadBoard(); },
        error: this.fail('change assignees')
      });
    }
  }

  addComment() {
    if (!this.selectedCard || !this.newCommentText.trim()) return;
    this.busy = true;
    this.boardService.addComment(this.selectedCard.id, this.newCommentText.trim()).subscribe({
      next: (comment) => {
        this.busy = false;
        this.cardComments.push(comment);
        this.newCommentText = '';
        this.loadBoard();
      },
      error: this.fail('post a comment')
    });
  }


  // ---- Attachments & approval ----

  get myRole(): number | null {
    const me = this.authService.currentUser();
    return this.board?.members.find(m => m.userId === me?.id)?.role ?? null;
  }
  get canReview(): boolean { return this.myRole !== null && this.myRole <= 1; }
  get pendingCards(): Card[] {
    return (this.board?.lists ?? []).flatMap(l => l.cards)
      .filter(c => c.approvalStatus === 1)
      .sort((a, b) => (a.submittedAt ?? '').localeCompare(b.submittedAt ?? ''));
  }
  get canReviewSelected(): boolean {
    if (!this.canReview || !this.selectedCard) return false;
    // Admins cannot approve their own submission; the owner can.
    return !(this.selectedCard.submittedById === this.authService.currentUser()?.id && this.myRole !== 0);
  }
  get reviewBlockedReason(): string {
    if (this.selectedCard?.submittedById === this.authService.currentUser()?.id && this.myRole === 1) {
      return 'You submitted this work — another manager must review it (admins cannot approve their own submissions).';
    }
    return 'Only the board owner or an admin (manager) can approve or reject this work.';
  }
  memberName(userId: string): string {
    return this.board?.members.find(m => m.userId === userId)?.fullName ?? 'a teammate';
  }
  get imageAttachments(): CardAttachment[] {
    return this.attachments.filter(a => a.isImage);
  }

  private loadCovers(board: Board): void {
    for (const list of board.lists) {
      for (const card of list.cards) {
        const coverId = card.coverAttachmentId;
        if (coverId && !this.coverUrls.has(coverId)) {
          this.boardService.downloadAttachment(coverId, true).subscribe({
            next: (blob) => this.coverUrls.set(coverId, URL.createObjectURL(blob)),
            error: () => undefined
          });
        }
      }
    }
  }

  loadAttachments(): void {
    if (!this.selectedCard) return;
    const cardId = this.selectedCard.id;
    this.attachmentsLoading = true;
    this.attachmentsError = '';
    this.boardService.getAttachments(cardId).subscribe({
      next: (attachments) => {
        if (this.selectedCard?.id !== cardId) return;
        this.attachments = attachments;
        this.attachmentsLoading = false;
        for (const att of attachments.filter(a => a.isImage)) {
          if (!this.thumbUrls.has(att.id)) {
            this.boardService.downloadAttachment(att.id, true).subscribe({
              next: (blob) => this.thumbUrls.set(att.id, URL.createObjectURL(blob)),
              error: () => undefined
            });
          }
        }
      },
      error: () => {
        this.attachmentsLoading = false;
        this.attachmentsError = 'Attachments could not be loaded.';
      }
    });
  }

  onAttachmentPick(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files?.length) this.uploadFiles(Array.from(input.files));
    input.value = '';
  }

  onAttachmentDrop(event: DragEvent): void {
    event.preventDefault();
    this.draggingFiles = false;
    const files = Array.from(event.dataTransfer?.files ?? []);
    if (files.length) this.uploadFiles(files);
  }

  onAttachmentPaste(event: ClipboardEvent): void {
    if (!this.canEdit) return;
    const files = Array.from(event.clipboardData?.files ?? []);
    if (files.length) {
      event.preventDefault();
      this.uploadFiles(files.map((f, i) =>
        f.name && f.name !== 'image.png' ? f
          : new File([f], `screenshot-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}${i ? '-' + i : ''}.png`, { type: f.type })));
    }
  }

  private uploadFiles(files: File[]): void {
    if (!this.selectedCard || !this.canEdit) return;
    const cardId = this.selectedCard.id;
    for (const file of files) {
      const entry = { name: file.name, percent: 0, error: undefined as string | undefined };
      this.uploads = [...this.uploads, entry];
      this.boardService.uploadAttachment(cardId, file, this.attachmentCaption.trim() || undefined).subscribe({
        next: (event) => {
          if (event.type === HttpEventType.UploadProgress && event.total) {
            entry.percent = Math.round(100 * event.loaded / event.total);
          } else if (event.type === HttpEventType.Response) {
            entry.percent = 100;
            this.attachmentCaption = '';
            setTimeout(() => { this.uploads = this.uploads.filter(u => u !== entry); }, 1500);
            this.loadAttachments();
            this.loadBoard();
          }
        },
        error: (err) => {
          entry.error = err.error?.message
            || (err.status === 403 ? 'You do not have permission to upload to this board.'
              : 'Upload failed. Check the file type/size and try again.');
        }
      });
    }
  }

  downloadAttachment(att: CardAttachment): void {
    this.boardService.downloadAttachment(att.id).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = att.fileName;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      },
      error: () => this.showToast('error', 'That attachment could not be downloaded.')
    });
  }

  canDeleteAttachment(att: CardAttachment): boolean {
    return this.canEdit && (att.uploadedById === this.authService.currentUser()?.id || this.canReview);
  }

  deleteAttachment(att: CardAttachment): void {
    if (!confirm(`Delete the attachment “${att.fileName}”? This cannot be undone.`)) return;
    this.boardService.deleteAttachment(att.id).subscribe({
      next: () => {
        this.showToast('success', 'Attachment deleted.');
        this.loadAttachments();
        this.loadBoard();
      },
      error: this.fail('delete this attachment')
    });
  }

  openLightbox(index: number): void { this.lightboxIndex = index; }
  stepLightbox(delta: number): void {
    if (this.lightboxIndex === null) return;
    const count = this.imageAttachments.length;
    this.lightboxIndex = (this.lightboxIndex + delta + count) % count;
  }

  fileIcon(att: CardAttachment): string {
    if (att.isImage) return '🖼';
    if (att.contentType === 'application/pdf') return '📕';
    if (att.contentType === 'application/zip') return '🗜';
    if (att.contentType.startsWith('text/')) return '📄';
    return '📎';
  }

  formatSize(bytes: number): string {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  submitForApproval(): void {
    if (!this.selectedCard || this.busy) return;
    if (this.attachments.length === 0 &&
        !confirm('No attachments yet. Screenshots/files are the proof of progress your manager reviews. Submit without proof anyway?')) {
      return;
    }
    this.busy = true;
    this.boardService.submitForApproval(this.selectedCard.id).subscribe({
      next: (card) => {
        this.busy = false;
        this.selectedCard = card;
        this.showToast('success', 'Submitted ⏳ — the owner/manager will approve or send it back. It counts as done only after approval.');
        this.loadBoard();
      },
      error: this.fail('submit this task')
    });
  }

  reviewSelected(approve: boolean): void {
    if (!this.selectedCard || this.busy) return;
    if (!approve && !this.reviewNote.trim()) {
      this.showToast('error', 'Add a note explaining what needs to change before rejecting.');
      document.getElementById('review-note')?.focus();
      return;
    }
    this.busy = true;
    this.boardService.reviewCard(this.selectedCard.id, approve, this.reviewNote.trim() || undefined).subscribe({
      next: (card) => {
        this.busy = false;
        this.selectedCard = card;
        this.reviewNote = '';
        this.showToast('success', approve ? 'Approved ✓ — this task now counts as done.' : 'Sent back for changes ↩ with your note.');
        this.loadBoard();
      },
      error: this.fail(approve ? 'approve this task' : 'reject this task')
    });
  }

  quickReview(card: Card, approve: boolean): void {
    if (this.busy) return;
    let note: string | undefined;
    if (!approve) {
      note = prompt(`Why is “${card.title}” being sent back? (required)`)?.trim() || undefined;
      if (!note) return;
    }
    this.busy = true;
    this.boardService.reviewCard(card.id, approve, note).subscribe({
      next: () => {
        this.busy = false;
        this.showToast('success', approve ? `Approved ✓ “${card.title}” counts as done.` : `Sent back ↩ “${card.title}”.`);
        this.loadBoard();
      },
      error: this.fail(approve ? 'approve this task' : 'reject this task')
    });
  }

  inviteMember() {
    const email = this.inviteEmail.trim();
    if (!email || this.busy) return;
    this.busy = true; this.inviteError = '';
    this.boardService.addMember(this.boardId, email, Number(this.inviteRole)).subscribe({
      next: () => {
        this.busy = false; this.inviteEmail = '';
        document.getElementById('closeInviteModal')?.click();
        this.showToast('success', email + ' was added to this board as ' + this.roleName(Number(this.inviteRole)) + '.');
        this.loadBoard();
      },
      error: (err) => {
        this.busy = false;
        this.inviteError = err.status === 404
          ? 'No FlowBoard account uses ' + email + ' yet. Ask them to register first, then invite again.'
          : err.status === 403
            ? 'Only board owners and admins can invite members.'
            : (err.error?.message || 'That member could not be added. Check the email and try again.');
      }
    });
  }

  loadActivities() {
    this.activitiesLoading = true;
    this.activitiesError = '';
    this.boardService.getActivities(this.boardId).subscribe({
      next: (acts) => { this.activities = acts; this.activitiesLoading = false; },
      error: () => {
        this.activitiesLoading = false;
        this.activitiesError = 'Board activity could not be loaded.';
      }
    });
  }

  getPriorityName(p: number): string {
    switch (p) {
      case 3: return 'Urgent';
      case 2: return 'High';
      case 1: return 'Medium';
      default: return 'Low';
    }
  }

}

// Bootstrap's data-bs-* behaviours (modals, offcanvas, dropdowns) are only
// needed on board screens, so load the library lazily with those routes and
// expose it as a global for the card-detail modal.
async function loadBootstrap(): Promise<void> {
  if ((window as any).bootstrap) return;
  // @ts-ignore - Bootstrap ships no bundled types for this entry point
  const bootstrap = await import('bootstrap/dist/js/bootstrap.bundle.min.js');
  (window as any).bootstrap = (bootstrap as any).default ?? bootstrap;
}
