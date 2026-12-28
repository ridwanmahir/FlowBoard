# FlowBoard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and deploy FlowBoard — a Trello-style team task manager with ASP.NET Core Web API, PostgreSQL, EF Core, JWT auth, SignalR real-time collaboration, and Angular frontend with Bootstrap 5 and drag-and-drop.

**Architecture:** ASP.NET Core Web API backend structured into Controllers, Services, and Repositories with EF Core and PostgreSQL. Angular frontend with core services (JWT interceptor, SignalR service), shared components, and feature views (auth, boards, board detail).

**Tech Stack:** ASP.NET Core 8 Web API, Entity Framework Core, Npgsql (PostgreSQL), SignalR, Angular 17+, Bootstrap 5, RxJS, Angular CDK Drag-Drop.

**Spec:** `FlowBoard/docs/superpowers/specs/2026-12-27-flowboard-design.md`

## Global Constraints
- Target .NET 8 for the backend API.
- PostgreSQL database via EF Core.
- JWT authentication for REST and SignalR.
- Role-based authorization: Owner, Admin, Member, Viewer.
- Decimal positioning for lists and cards to support efficient drag-and-drop.

## Review Focus
1. **Unauthorized Board Access:** Attempting to access or mutate a board where the user is not a member (or as a Viewer mutating data) must return 403 Forbidden.
2. **SignalR Reconnect & Resync:** Reconnecting after disconnection must automatically rejoin the board group and refresh board state.
3. **Card Position Updates:** Drag-and-drop must correctly update decimal positions without renumbering all cards.
4. **Member Role Validation:** Only Owners and Admins can invite/remove members or change roles.
5. **Concurrent Updates:** SignalR broadcast must trigger after successful database persistence.

---

### Task 1: Backend Solution Setup & EF Core Models

**Files:**
- Create: `FlowBoard/backend/FlowBoard.Api/FlowBoard.Api.csproj`
- Create: `FlowBoard/backend/FlowBoard.Api/Data/FlowBoardDbContext.cs`
- Create: `FlowBoard/backend/FlowBoard.Api/Models/*.cs` (Entities)

**Interfaces:**
- Consumes: PostgreSQL connection string from configuration.
- Produces: `FlowBoardDbContext` and entity models (`User`, `Board`, `BoardMember`, `BoardList`, `Card`, `CardAssignee`, `Label`, `CardLabel`, `ChecklistItem`, `Comment`, `Attachment`, `Activity`, `Notification`).

- [ ] **Step 1: Initialize ASP.NET Core Web API project and add NuGet packages**

Run: `dotnet new webapi -n FlowBoard.Api -o FlowBoard/backend/FlowBoard.Api` and add Npgsql.EntityFrameworkCore.PostgreSQL, Microsoft.AspNetCore.Authentication.JwtBearer, Microsoft.AspNetCore.SignalR.Protocols.Json.

- [ ] **Step 2: Create entity models in `FlowBoard/backend/FlowBoard.Api/Models/`**

Define User, Board, BoardMember, BoardList, Card, CardAssignee, Label, CardLabel, ChecklistItem, Comment, Attachment, Activity, Notification.

- [ ] **Step 3: Create `FlowBoardDbContext` in `FlowBoard/backend/FlowBoard.Api/Data/FlowBoardDbContext.cs`**

Configure entity relationships, composite keys (BoardMembers, CardAssignees, CardLabels), and decimal precision for positions.

- [ ] **Step 4: Verify build**

Run: `dotnet build FlowBoard/backend/FlowBoard.Api`
Expected: Build succeeded with zero errors.

- [ ] **Step 5: Commit**

```bash
git add FlowBoard/backend
git commit -m "feat: initialize backend project and EF Core models"
```

---

### Task 2: Authentication & Authorization (JWT)

**Files:**
- Create: `FlowBoard/backend/FlowBoard.Api/Controllers/AuthController.cs`
- Create: `FlowBoard/backend/FlowBoard.Api/Services/AuthService.cs`
- Create: `FlowBoard/backend/FlowBoard.Api/DTOs/AuthDtos.cs`

**Interfaces:**
- Consumes: User login/register credentials.
- Produces: JWT token and user profile responses.

- [ ] **Step 1: Create DTOs and AuthService for registration, login, and `/api/auth/me`**
- [ ] **Step 2: Implement AuthController with JWT generation**
- [ ] **Step 3: Configure Program.cs with JWT authentication and PostgreSQL connection**
- [ ] **Step 4: Commit**

```bash
git add FlowBoard/backend
git commit -m "feat: add JWT auth and user registration/login endpoints"
```

---

### Task 3: Boards & Members API

**Files:**
- Create: `FlowBoard/backend/FlowBoard.Api/Controllers/BoardsController.cs`
- Create: `FlowBoard/backend/FlowBoard.Api/Services/BoardService.cs`

**Interfaces:**
- Consumes: Authenticated user ID, board data, member invitations.
- Produces: Board CRUD operations, member role checks.

- [ ] **Step 1: Implement BoardService and BoardsController (CRUD + membership checks)**
- [ ] **Step 2: Implement member management (add/remove members, roles)**
- [ ] **Step 3: Commit**

```bash
git add FlowBoard/backend
git commit -m "feat: add boards CRUD and membership authorization"
```

---

### Task 4: Lists, Cards, & Real-Time SignalR Hub

**Files:**
- Create: `FlowBoard/backend/FlowBoard.Api/Hubs/BoardHub.cs`
- Create: `FlowBoard/backend/FlowBoard.Api/Controllers/ListsController.cs`
- Create: `FlowBoard/backend/FlowBoard.Api/Controllers/CardsController.cs`

**Interfaces:**
- Consumes: Board operations, card movements, SignalR group connections.
- Produces: REST mutations broadcasting events via `IHubContext<BoardHub>`.

- [ ] **Step 1: Implement BoardHub with JWT authentication and group joining (`board-{id}`)**
- [ ] **Step 2: Implement Lists and Cards controllers and services with decimal positioning and activity logging**
- [ ] **Step 3: Integrate SignalR broadcasting on card create, update, move, delete, comment**
- [ ] **Step 4: Commit**

```bash
git add FlowBoard/backend
git commit -m "feat: add lists, cards, move/positioning, and SignalR hub"
```

---

### Task 5: Angular Frontend Shell & Core Services

**Files:**
- Create: `FlowBoard/frontend/` (Angular CLI project)
- Create: `FlowBoard/frontend/src/app/core/` (auth service, JWT interceptor, SignalR service)

**Interfaces:**
- Consumes: Backend API endpoints and SignalR hub.
- Produces: Angular application shell, authentication state, and real-time client socket connection.

- [ ] **Step 1: Initialize Angular workspace with Bootstrap 5 and CDK**

Run: `npx @angular/cli new flowboard-frontend --routing --style=scss` in `FlowBoard/frontend` and install bootstrap, @angular/cdk, @microsoft/signalr.

- [ ] **Step 2: Implement Core Auth Service, JWT Interceptor, and SignalR Service**
- [ ] **Step 3: Commit**

```bash
git add FlowBoard/frontend
git commit -m "feat: initialize Angular frontend with core services and SignalR"
```

---

### Task 6: Frontend Features (Auth, Boards, Board View with Drag-and-Drop)

**Files:**
- Create: `FlowBoard/frontend/src/app/features/auth/`
- Create: `FlowBoard/frontend/src/app/features/boards/`
- Create: `FlowBoard/frontend/src/app/features/board/`

**Interfaces:**
- Consumes: Core services and API.
- Produces: Complete Trello-style UI with drag-and-drop, card detail modals, activity log, and real-time updates.

- [ ] **Step 1: Implement Login / Register components**
- [ ] **Step 2: Implement Board List dashboard and Create Board modal**
- [ ] **Step 3: Implement Board View with lists, cards, Angular CDK drag-and-drop, and card detail modal**
- [ ] **Step 4: Wire up SignalR real-time event subscriptions in Angular board view**
- [ ] **Step 5: Commit**

```bash
git add FlowBoard/frontend
git commit -m "feat: implement Angular frontend features and real-time board UI"
```
