# CineWave frontend

React 19 + TypeScript + Vite frontend for the CineWave movie-booking application.

## Run locally

1. Start the Spring Boot backend on port `8080`.
2. From this folder, install dependencies and start Vite:

   ```bash
   npm install
   npm run dev
   ```

3. Open `http://localhost:5173`.

Vite proxies `/api` requests to `http://127.0.0.1:8080`. The default API base is `/api`; set `VITE_API_BASE_URL` only when using a different backend URL. See `.env.example` for the local setting.

## Checks

```bash
npm run lint
npm run build
```
