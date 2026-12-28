# FlowBoard — Design Document

**Stack:** ASP.NET Core Web API (.NET 8) · EF Core · **PostgreSQL** · JWT · SignalR · Angular · Bootstrap 5 · RxJS · Angular CDK

## 1. Overview & Intent
FlowBoard is a Trello-style portfolio project demonstrating real-time collaboration, role-based authorization, clean full-stack architecture, and responsive UI using PostgreSQL as the relational database.

## 2. Goals & Non-Goals
- **Goals:**
  - JWT authentication and user registration/login.
  - Board creation, member invitation, and role management (Owner, Admin, Member, Viewer).
  - Lists and cards with decimal positioning for efficient drag-and-drop.
  - Card details: description, assignees, labels, due date, priority, checklists, comments, attachments.
  - Real-time updates via SignalR (`/hubs/board`) with group-based presence and notifications.
  - Search & filter, board activity log, and user notifications.
- **Non-Goals (Stretch):** Dark mode, board templates, calendar view, email invites, file preview, archived cards, keyboard shortcuts (deferred until MVP deployment).

## 3. Architecture & Tech Stack
- **Backend:** ASP.NET Core 8 Web API following Controllers → Services → Repositories pattern. EF Core with `Npgsql.EntityFrameworkCore.PostgreSQL`. FluentValidation, global exception handling, and Swagger.
- **Real-Time:** SignalR Hub (`BoardHub`) with JWT token authentication via query string / access token factory, joining per-board groups (`board-{id}`).
- **Frontend:** Angular SPA with Bootstrap 5, RxJS state management, Angular CDK drag-and-drop, and HTTP interceptors.

## 4. Database Schema (PostgreSQL)
- **Users**: Id, FullName, Email, PasswordHash, AvatarUrl, CreatedAt
- **Boards**: Id, Title, Description, OwnerId, BackgroundColor, CreatedAt
- **BoardMembers**: BoardId, UserId, Role, JoinedAt (Composite PK)
- **BoardLists**: Id, BoardId, Title, Position
- **Cards**: Id, ListId, Title, Description, Position, Priority, DueDate, CreatedById, CreatedAt, UpdatedAt
- **CardAssignees**: CardId, UserId (Composite PK)
- **Labels**: Id, BoardId, Name, Color
- **CardLabels**: CardId, LabelId (Composite PK)
- **ChecklistItems**: Id, CardId, Text, IsDone, Position
- **Comments**: Id, CardId, UserId, Text, CreatedAt
- **Attachments**: Id, CardId, FileName, FileUrl, UploadedById, CreatedAt
- **Activities**: Id, BoardId, UserId, Action, Details, CreatedAt
- **Notifications**: Id, UserId, Message, IsRead, CreatedAt

## 5. Approaches Considered
1. **SQLite (Local) + SQL Server (Prod):** Great for zero-config local tests, but dialect differences between SQLite and PostgreSQL can cause subtle migration or SQL function issues.
2. **PostgreSQL (Local Docker/Dev + Cloud Prod):** Consistent across local and production environments, robust relational features, fully compatible with EF Core Npgsql provider. **(Chosen)**

## 6. Verification Plan
- Backend unit/integration tests for auth, board permissions, and card movement.
- End-to-end API testing via Swagger.
- Multi-client real-time synchronization testing via SignalR.
