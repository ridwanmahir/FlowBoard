import { Injectable } from '@angular/core';
import * as signalR from '@microsoft/signalr';
import { AuthService } from './auth.service';
import { Subject } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class SignalRService {
  private hubConnection?: signalR.HubConnection;

  public boardUpdated$ = new Subject<void>();
  public listCreated$ = new Subject<any>();
  public listUpdated$ = new Subject<any>();
  public listDeleted$ = new Subject<string>();
  public memberJoined$ = new Subject<any>();
  public memberLeft$ = new Subject<string>();
  public userOnline$ = new Subject<string>();

  constructor(private authService: AuthService) {}

  startConnection(boardId: string): void {
    const token = this.authService.token();
    if (!token || this.hubConnection) return;

    this.hubConnection = new signalR.HubConnectionBuilder()
      .withUrl('http://localhost:5000/hubs/board', {
        accessTokenFactory: () => token
      })
      .withAutomaticReconnect()
      .build();

    this.hubConnection
      .start()
      .then(() => {
        this.hubConnection?.invoke('JoinBoard', boardId);
      })
      .catch(err => console.error('Error while starting SignalR connection: ', err));

    this.hubConnection.on('BoardUpdated', () => this.boardUpdated$.next());
    this.hubConnection.on('ListCreated', (list) => this.listCreated$.next(list));
    this.hubConnection.on('ListUpdated', (id, dto) => this.listUpdated$.next({ id, dto }));
    this.hubConnection.on('ListDeleted', (id) => this.listDeleted$.next(id));
    this.hubConnection.on('MemberJoined', (board) => this.memberJoined$.next(board));
    this.hubConnection.on('MemberLeft', (userId) => this.memberLeft$.next(userId));
    this.hubConnection.on('UserOnline', (userId) => this.userOnline$.next(userId));
  }

  stopConnection(boardId: string): void {
    const connection = this.hubConnection;
    this.hubConnection = undefined;
    if (connection) {
      connection.invoke('LeaveBoard', boardId)
        .catch(() => undefined)
        .finally(() => connection.stop());
    }
  }
}
