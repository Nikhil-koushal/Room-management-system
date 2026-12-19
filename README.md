# RoomFlow — Multi-Owner Room Management System

A full-stack multi-owner property and room management application built with **Spring Boot 3.5.7 / Java 17 / MySQL 8** and **React 18 / Vite**.

## Project Structure

- `backend/` — Spring Boot REST API (HTTP Basic Auth, BCrypt, Spring Data JPA, owner-isolated services)
- `frontend/` — React + Vite responsive SaaS dashboard (light & dark themes)

## Prerequisites

- JDK 17+ (tested on JDK 26 targeting Java 17)
- Maven 3.9+
- MySQL 8.0+
- Node.js 20+ & npm

## Setup & Running

### 1. Database
Run `backend/database/room_management_db.sql` in MySQL (or create `room_management_db`) and configure credentials in `backend/src/main/resources/application.properties`.

### 2. Backend (`http://localhost:8080`)
```bash
cd backend
mvn spring-boot:run
```

### 3. Frontend (`http://localhost:5173`)
```bash
cd frontend
npm install
npm run dev
```

## Security & Authentication Notes

- Authentication uses Spring Security HTTP Basic (`Authorization: Basic base64(email:password)`) with BCrypt-hashed passwords.
- Owner identity is always derived from the authenticated `Principal` on the server; client requests never dictate `owner_id`.
- On the frontend, the encoded HTTP Basic header is held in memory and mirrored only in `sessionStorage` for the active browser tab (never `localStorage`), and cleared on logout or HTTP `401`. Production deployments must use HTTPS and consider upgrading to an HttpOnly session or token flow.

## Backend API Endpoints

- **Auth:** `POST /api/auth/register`, `GET /api/auth/me`
- **Rooms & Charges:** `GET /api/rooms`, `POST /api/rooms?copyLatest=true|false`, `PUT /api/rooms/{id}`, `DELETE /api/rooms/{id}`, `GET /api/rooms/{id}/charges`, `POST /api/rooms/{id}/charges`, `PUT /api/charges/{id}`
- **Tenants & Tenancies:** `GET /api/tenants`, `GET /api/tenants/{id}`, `GET /api/tenants/{id}/profile`, `POST /api/tenants` (supports inline room assignment), `PUT /api/tenants/{id}`, `GET /api/tenants/{id}/history`, `GET /api/tenants/{id}/payments`, `POST /api/tenants/{id}/charges`, `GET /api/tenancies`, `POST /api/tenancies`, `POST /api/tenancies/{id}/vacate`, `POST /api/tenancies/{id}/renew`
- **Utilities:** `GET /api/utilities/charge-types`, `POST /api/utilities/charge-types`, `GET /api/utilities/configs`, `POST /api/utilities/configs`, `POST /api/utilities/configs/bulk`, `GET /api/utilities/meter-readings`, `POST /api/utilities/meter-readings`
- **Invoices & Rent:** `GET /api/invoices`, `GET /api/invoices/{id}`, `POST /api/invoices/generate`
- **Payments:** `GET /api/payments`, `POST /api/payments`, `POST /api/payments/rent`, `POST /api/payments/additional`
- **Dashboard, Activities & Reports:** `GET /api/dashboard/summary`, `GET /api/dashboard/tenants`, `GET /api/activities`, `GET /api/reports`
