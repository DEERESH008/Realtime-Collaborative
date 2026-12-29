LIVE-CARD — Real-Time Collaborative Kanban & Task Management Platform

A full-stack, real-time collaborative Kanban workspace built with React 19, Node.js, Express, MongoDB, and Socket.io. Designed for fast team collaboration, LIVE-CARD combines smooth native drag-and-drop, role-based access control, hybrid authentication (Google OAuth + 6-Digit Email OTP), and an atomic Live Card Locking engine that prevents concurrent edit and move conflicts.

Key Features


Real-Time Collaboration & Concurrency Control

• Live Card Locking: Automatically locks a task card the moment a teammate opens its Edit Modal or starts dragging it across columns—broadcasting a real-time warning banner (🔒 [User] is editing... / moving...) and blocking conflicting edits until saved, cancelled, or disconnected.
• Instant Multi-User Sync: Card creations, edits, moves, deletions, and column updates sync immediately across all connected clients inside the same board room via Socket.io.
• Live Online Presence: Displays active teammates currently viewing a workspace in real time.
• Live Activity Log Drawer: Persists a board-level audit trail in MongoDB (created, moved, updated, deleted) with live streaming updates and an Admin Clear Log control.

Kanban Board & Task Management

• Native HTML5 Drag-and-Drop: Reorder cards within a column, move cards across columns, and rearrange columns horizontally with optimistic UI updates.
• Inline Column Renaming: Double-click any column title to rename it inline (Enter to save, Esc to cancel).
• Rich Task Metadata: Assign board members with avatar chips, set due dates with automated red Overdue badges, attach color-coded labels (Bug, Feature, UI, Urgent, Backend), and manage subtask checklists with live progress counters (2/4).
• Instant Search & Multi-Filter Toolbar: Filter cards in real time by keyword, priority (High, Medium, Low), assignee, or label, with keyboard shortcuts (/ to search, Esc to close modals/drawers).

Hybrid Authentication & Role-Based Access Control (RBAC)

• Continue with Google (OAuth 2.0): One-click sign-in and automatic account linking via verified Google ID tokens.
• 6-Digit Email OTP Verification: Password-based signups verify email ownership via a 10-minute OTP sent through Nodemailer before issuing a JWT.
• Per-Tab Session Isolation: Uses sessionStorage so multiple user accounts can be tested independently across separate browser tabs.
• Board-Level RBAC (Admin, Editor, Viewer): Board admins can invite verified users, assign or update member roles, and remove members, while Viewer members automatically receive a read-only interface.

Tech Stack


Layer	Technologies
Frontend
	React 19, Vite, React Router DOM, Axios, Socket.io Client, @react-oauth/google, Lucide React, CSS3 (Glassmorphism UI)
Backend
	Node.js, Express.js, Socket.io, Mongoose, JSON Web Tokens (JWT), bcryptjs, google-auth-library, Nodemailer
Database
	MongoDB / MongoDB Atlas

Tech StackExport to Sheets

Project Structure

Show Code
Download diagram SVG

Local Setup & Installation


1. Clone the Repository

bash
git clone https://github.com/<your-username>/LIVE-CARD.git
cd LIVE-CARD
Use code with caution.

## Project Structure

```text
LIVE-CARD/
├── client/                 # React + Vite frontend
│   ├── src/
│   │   ├── components/     # ProtectedRoute and shared UI components
│   │   ├── context/        # AuthContext (JWT + per-tab sessionStorage)
│   │   ├── pages/          # Login, Register (2-step OTP), Dashboard, BoardView
│   │   ├── services/       # Configured Axios instance with auth interceptors
│   │   └── styles/         # Glassmorphism stylesheets (auth, dashboard, board)
│   └── .env.example
└── server/                 # Node.js + Express + Socket.io backend
    ├── config/             # MongoDB connection setup
    ├── controllers/        # Auth, Board, Column, Task, and Activity controllers
    ├── middleware/         # REST JWT protection & Socket.io auth middleware
    ├── models/             # User, Board, Column, Task, and Activity schemas
    ├── routes/             # Express REST API routes
    ├── socket/             # Real-time rooms, presence, locking & activity events
    ├── utils/              # Nodemailer OTP email sender
    └── server.js
```


2. Configure Backend (server/.env)

bash
cd server
npm install
Use code with caution.
Create a server/.env file with the following variables:
env
PORT=5000
CLIENT_URL=http://localhost:5173
MONGO_URI=mongodb://127.0.0.1:27017/kanban
JWT_SECRET=your_super_secret_jwt_key
EMAIL_USER=your_gmail_address@gmail.com
EMAIL_PASS=your_16_char_google_app_password
GOOGLE_CLIENT_ID=your_google_oauth_client_id.apps.googleusercontent.com
Use code with caution.
Start the backend server:
bash
npm run dev
Use code with caution.

3. Configure Frontend (client/.env)

Open a second terminal:
bash
cd client
npm install
Use code with caution.
Create a client/.env file:
env
VITE_API_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
VITE_GOOGLE_CLIENT_ID=your_google_oauth_client_id.apps.googleusercontent.com
Use code with caution.
Start the frontend dev server:
bash
npm run dev
Use code with caution.
Open http://localhost:5173 in your browser.

Quick User Guide

1. Sign In or Register: Use Continue with Google for 1-click access, or sign up with any email address and enter the 6-digit OTP sent to your inbox.
2. Create a Workspace: On the Dashboard, enter a board title and click Create Board (automatically initializes To Do, In Progress, and Done columns). You can also click the pencil icon next to your name in the navbar to customize your display name.
3. Organize Tasks & Columns:
	• Click + Add Card inside any column to add a task with a priority level.
	• Click the Pencil icon on a card to add descriptions, assign teammates, set due dates, toggle color-coded labels, or manage subtask checklists.
	• Drag cards across columns or drag column headers horizontally to reorder your workflow.
	• Double-click any column title to rename it inline.
4. Collaborate in Real Time:
	• Click Invite (Admin only) to add verified teammates by email as an Admin, Editor, or Viewer.
	• Click Members to view roles, promote/demote teammates, or remove members.
	• Click Activity to open the live audit log drawer.
5. Filter & Shortcuts: Press / anywhere on a board to jump to the search bar, filter by priority/member/label, and press Esc to close any open modal or drawer.