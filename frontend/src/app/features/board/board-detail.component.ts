import { Component, ElementRef, OnInit, OnDestroy, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DragDropModule, CdkDragDrop, transferArrayItem, moveItemInArray } from '@angular/cdk/drag-drop';
import { BoardService } from '../../core/services/board.service';
import { AuthService } from '../../core/services/auth.service';
import { SignalRService } from '../../core/services/signalr.service';
import { Board, BoardList, Card, Comment, Activity, BoardMessage, BoardMember } from '../../core/models/models';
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
