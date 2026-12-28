import { Injectable } from '@angular/core';
import * as signalR from '@microsoft/signalr';
import { BehaviorSubject, Subject } from 'rxjs';
import { AuthService } from './auth.service';
import { BoardMessage, Comment } from '../models/models';
import { environment } from '../../../environments/environment';

export interface ChatTypingEvent {
  boardId: string;
  userId: string;
  userName: string;
  isTyping: boolean;
}

/**
 * One shared SignalR connection for the whole session. Board screens join
 * their board group; the dashboard just listens for DashboardChanged, which
 * the server pushes to each member's personal group on any board change.
 */
@Injectable({ providedIn: 'root' })
export class SignalRService {
  private hubConnection?: signalR.HubConnection;
  private connectionToken: string | null = null;
  private joinedBoards = new Set<string>();

  public boardUpdated$ = new Subject<void>();
  public listCreated$ = new Subject<any>();
  public listUpdated$ = new Subject<any>();
  public listDeleted$ = new Subject<string>();
  public memberJoined$ = new Subject<any>();
  public memberLeft$ = new Subject<string>();
  public userOnline$ = new Subject<string>();
  public presenceUpdated$ = new Subject<string[]>();
  public cardChanged$ = new Subject<void>();
  public commentAdded$ = new Subject<Comment>();
  public chatMessage$ = new Subject<BoardMessage>();
  public chatTyping$ = new Subject<ChatTypingEvent>();
  public dashboardChanged$ = new Subject<void>();
  public attachmentChanged$ = new Subject<void>();
  public approvalChanged$ = new Subject<void>();
  public connected$ = new BehaviorSubject<boolean>(false);

  constructor(private authService: AuthService) {}

  private ensureConnection(): Promise<void> {
    const token = this.authService.token();
    if (!token) return Promise.reject(new Error('Not signed in'));
    if (this.hubConnection && this.connectionToken === token) {
      if (this.hubConnection.state === signalR.HubConnectionState.Connected) {
        this.connected$.next(true);
        return Promise.resolve();
      }
      return this.hubConnection.start()
        .then(() => this.connected$.next(true))
        .catch(() => undefined);
    }
    if (this.hubConnection) {
      void this.hubConnection.stop().catch(() => undefined);
      this.joinedBoards.clear();
    }
    this.connectionToken = token;
    const connection = new signalR.HubConnectionBuilder()
      .withUrl(`${environment.apiBaseUrl}/hubs/board`, { accessTokenFactory: () => token })
      .withAutomaticReconnect()
      .build();
    this.hubConnection = connection;

    connection.on('BoardUpdated', () => this.boardUpdated$.next());
    connection.on('BoardDeleted', () => this.boardUpdated$.next());
    connection.on('ListCreated', (list) => this.listCreated$.next(list));
    connection.on('ListUpdated', (payload) => this.listUpdated$.next(payload));
    connection.on('ListDeleted', (id) => this.listDeleted$.next(id));
    connection.on('MemberJoined', (board) => this.memberJoined$.next(board));
    connection.on('MemberLeft', (userId) => this.memberLeft$.next(userId));
    connection.on('UserOnline', (userId) => this.userOnline$.next(userId));
    connection.on('PresenceUpdated', (ids: string[]) => this.presenceUpdated$.next(ids));
    connection.on('CardCreated', () => this.cardChanged$.next());
    connection.on('CardUpdated', () => this.cardChanged$.next());
    connection.on('CardDeleted', () => this.cardChanged$.next());
    connection.on('CommentAdded', (comment: Comment) => this.commentAdded$.next(comment));
    connection.on('ChatMessage', (message: BoardMessage) => this.chatMessage$.next(message));
    connection.on('ChatTyping', (event: ChatTypingEvent) => this.chatTyping$.next(event));
    connection.on('DashboardChanged', () => this.dashboardChanged$.next());
    connection.on('AttachmentAdded', () => this.attachmentChanged$.next());
    connection.on('AttachmentRemoved', () => this.attachmentChanged$.next());
    connection.on('CardSubmitted', () => this.approvalChanged$.next());
    connection.on('CardApproved', () => this.approvalChanged$.next());
    connection.on('CardRejected', () => this.approvalChanged$.next());
    connection.onreconnecting(() => this.connected$.next(false));
    connection.onreconnected(() => {
      this.connected$.next(true);
      this.joinedBoards.forEach(id => void connection.invoke('JoinBoard', id).catch(() => undefined));
      this.dashboardChanged$.next();
    });
    connection.onclose(() => this.connected$.next(false));

    return connection.start()
      .then(() => this.connected$.next(true))
      .catch(err => {
        this.connected$.next(false);
        console.error('Error while starting SignalR connection: ', err);
      });
  }

  /** Dashboard: connection only — updates arrive via the personal group. */
  startDashboardConnection(): void {
    void this.ensureConnection().catch(() => undefined);
  }

  startConnection(boardId: string): void {
    this.joinedBoards.add(boardId);
    void this.ensureConnection()
      .then(() => this.hubConnection?.invoke('JoinBoard', boardId))
      .catch(() => undefined);
  }

  stopConnection(boardId: string): void {
    this.joinedBoards.delete(boardId);
    // Keep the shared connection alive for the dashboard; just leave the board.
    void this.hubConnection?.invoke('LeaveBoard', boardId).catch(() => undefined);
  }

  sendTyping(boardId: string, isTyping: boolean): void {
    if (this.hubConnection?.state === signalR.HubConnectionState.Connected) {
      void this.hubConnection.invoke('Typing', boardId, isTyping).catch(() => undefined);
    }
  }

  disconnect(): void {
    const connection = this.hubConnection;
    this.hubConnection = undefined;
    this.connectionToken = null;
    this.joinedBoards.clear();
    if (connection) void connection.stop().catch(() => undefined);
  }
}
