# FlowBoard — Team Task Manager with SignalR

FlowBoard is a Trello-style portfolio project built with **ASP.NET Core 11 Web API** (requires the .NET 11 SDK), **Entity Framework Core**, **PostgreSQL**, **JWT Authentication**, **SignalR WebSockets**, **Angular**, **Bootstrap 5**, and **RxJS**.

## Features

- **Authentication:** JWT registration, login, and `/api/auth/me` with secure password hashing.
- **Boards & Roles:** Create boards, invite members by email, and manage roles (Owner, Admin, Member, Viewer).
- **Lists & Cards:** CRUD operations for lists and cards with decimal positioning for drag-and-drop.
- **Card Details:** Descriptions, assignees, labels, due dates, priorities, and comments.
- **Real-Time Collaboration:** Instant updates across clients via SignalR (`/hubs/board`) with group presence.
- **Realtime Dashboard:** `/dashboard` tracks progress across all your boards — completion, overdue and due-soon tasks, per-board progress bars, tasks by status/priority, team workload, upcoming deadlines and recent activity. It refreshes live over SignalR whenever any member changes a board. A task counts as completed when it is in a Done/Complete/Finished list.
- **Board Chat:** A friendly chat panel on every board with message bubbles, presence dots, typing indicators, unread badges and day grouping. Viewers can read but not post. Card comments use the same chat-style bubbles.
- **Footer & Policy Pages:** A site footer on every page links to About (`/about`), Contact (`/contact`), Privacy Policy (`/privacy`), Terms of Service (`/terms`) and Cookie Policy (`/cookies`).
- **Activity Log:** Board activity history in a slide-out panel.
- **UI / UX:** Polished responsive Bootstrap 5 layout with loading, empty, and error states, toasts, and modals.

## Tech Stack

- **Backend:** ASP.NET Core 11 Web API, EF Core, Npgsql (PostgreSQL), SignalR, JWT.
- **Frontend:** Angular, Bootstrap 5, RxJS, Angular CDK Drag & Drop.

## Getting Started

### 1. Database Setup
Ensure PostgreSQL is running locally and update the connection string in `backend/FlowBoard.Api/appsettings.json`:
```json
"ConnectionStrings": {
  "DefaultConnection": "Host=localhost;Database=flowboard;Username=postgres;Password=postgres"
},
"Jwt": {
  "Secret": "replace-with-a-long-random-secret-at-least-32-characters",
  "Issuer": "FlowBoardApi",
  "Audience": "FlowBoardClient"
}
```
`appsettings.json` is git-ignored; never commit real secrets.

### 2. Run Backend
```bash
cd backend/FlowBoard.Api
dotnet run
```
The API listens on `http://localhost:5000` (Swagger at `/swagger` in Development). The frontend is configured to call this address, so keep the backend on port 5000.

### 3. Run Frontend
```bash
cd frontend
npm install
npm start
```
Open `http://localhost:4200` in your browser (the app also runs on `4201` when 4200 is taken; both origins are allowed by CORS). After logging in, open `/dashboard` for live progress or `/boards` for your boards.

## Demo Credentials

- **Email:** `demo@gmail.com`
- **Password:** `Password123!`
