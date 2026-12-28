# FlowBoard — Team Task Manager with SignalR

FlowBoard is a Trello-style portfolio project built with **ASP.NET Core 11 Web API** (requires the .NET 11 SDK), **Entity Framework Core**, **PostgreSQL**, **JWT Authentication**, **SignalR WebSockets**, **Angular**, **Bootstrap 5**, and **RxJS**.

## Features

- **Authentication:** JWT registration, login, and `/api/auth/me` with secure password hashing.
- **Boards & Roles:** Create boards, invite members by email, and manage roles (Owner, Admin, Member, Viewer).
- **Lists & Cards:** CRUD operations for lists and cards with decimal positioning for drag-and-drop.
- **Card Details:** Descriptions, assignees, labels, due dates, priorities, checklists, comments, and file attachments.
- **Real-Time Collaboration:** Instant updates across clients via SignalR (`/hubs/board`) with group presence.
- **Activity Log & Notifications:** Board activity history and user notifications.
- **UI / UX:** Responsive Bootstrap 5 layout with loading/empty states and modals.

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
Open `http://localhost:4200` in your browser.

## Demo Credentials

- **Email:** `demo@flowboard.com`
- **Password:** `Password123!`
