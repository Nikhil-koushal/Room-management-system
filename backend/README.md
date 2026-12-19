# Room Management System (Backend)

Spring Boot 3.5 / Java 17 / Maven / MySQL starter.

## Setup
1. Install JDK 17+, Maven and MySQL 8.
2. Run `database/room_management_db.sql` in MySQL Workbench (or let `createDatabaseIfNotExist=true` create the database).
3. Edit `src/main/resources/application.properties` and set your MySQL username/password.
4. From this folder run `mvn spring-boot:run`.

## Authentication note
This starter uses Spring Security HTTP Basic authentication with BCrypt-hashed passwords. It is suitable for local API development/testing; a production browser application should use HTTPS and preferably replace HTTP Basic with a properly implemented session or JWT flow. Never expose credentials over plain HTTP.

## API
- `POST /api/auth/register` (public)
- `GET /api/auth/me` (authenticated)
- `GET /api/rooms`
- `POST /api/rooms?copyLatest=true`
- `PUT /api/rooms/{id}`
- `DELETE /api/rooms/{id}`

For authenticated requests use HTTP Basic: email as username and the original password. Passwords are stored as BCrypt hashes.

### Register example
```json
{"name":"Amit Sharma","email":"amit@example.com","address":"Indore","password":"StrongPass123"}
```
### Create room example
```json
{"roomNo":"101","rent":5000,"description":"Single room; no smoking","status":"AVAILABLE"}
```
`copyLatest=true` copies rent/description/status from the owner's latest room as defaults. Values supplied in the request override copied values. Room number is always supplied separately. New room is an independent row.

## Scope of this starter
The domain entities for tenants, tenancies, charge configuration, meter readings, invoices, invoice items and payments are included. The first working API slice implements registration and owner-isolated room CRUD. Tenant/billing/payment controllers and dashboard aggregation should be implemented next, with service-level ownership checks on every related record.

## Important
- `ddl-auto=update` is for development. Use Flyway/Liquibase migrations for production.
- A room should not be hard-deleted if it has invoices/payment history. Prefer changing its status to INACTIVE or add soft deletion after billing modules are implemented.
- Never trust an owner/user ID supplied by the client; derive owner identity from the authenticated principal.
