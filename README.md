# CineWave — Movie Booking App

CineWave is a React + TypeScript frontend connected to a Spring Boot REST API and PostgreSQL database.

## Project structure

```text
MovieBookingApp/
├── backend/       Spring Boot API, JPA entities, security and Flyway migrations
└── frontend/      React + TypeScript + Vite application
```

## Requirements

- Java 21
- Node.js 20.19+ (Node 22 recommended)
- PostgreSQL

## 1. Configure PostgreSQL

Create a PostgreSQL database named `BMS`. Copy `backend/.env.example` to `backend/.env` and enter your local PostgreSQL password. Spring Boot loads this local file when you start the backend from the `backend/` directory. It supports these settings:

- `SPRING_DATASOURCE_URL`
- `SPRING_DATASOURCE_USERNAME`
- `SPRING_DATASOURCE_PASSWORD`
- `APP_JWT_SECRET` (use a private, long random value)
- `CORS_ALLOWED_ORIGINS`

Do not commit local credentials or production secrets. The real `.env` is excluded by `.gitignore`.

## 2. Start the backend

Windows PowerShell:

```powershell
cd backend
Copy-Item .env.example .env
# Edit .env and enter your PostgreSQL password and a private JWT secret.
.\mvnw.cmd spring-boot:run
```

macOS/Linux:

```bash
cd backend
cp .env.example .env
# Edit .env and enter your PostgreSQL password and a private JWT secret.
./mvnw spring-boot:run
```

The API runs at `http://localhost:8080`. Flyway applies the SQL migrations on startup.

## 3. Start the frontend

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies API calls from `/api` to the backend at `http://127.0.0.1:8080`.

## Authentication

- Sign up: `POST /api/users/register`
- Sign in: `POST /api/users/login`
- Successful login stores the JWT and basic user details in browser local storage.
- After registration, the frontend attempts automatic sign-in. If that step is unavailable, the account remains created and the user is directed to the sign-in page.

## Production build and quality checks

```bash
cd frontend
npm run lint
npm run build
```

Keep `.env` files, database credentials, generated build folders, `node_modules`, and IDE settings out of version control. The legacy static HTML UI was removed; the maintained user interface is the React application in `frontend/`.
