# Ecosphere Server

Ecosphere Server is a production-grade Node.js + Express backend designed to handle ESG (Environmental, Social, and Governance) data. It utilizes PostgreSQL with Prisma ORM and includes comprehensive error handling and type-validation capabilities.

## Features
- **Prisma ORM**: Strongly-typed schema mapped to PostgreSQL.
- **Robust Error Handling**: Centralized Express middleware catching custom, standard, and Prisma-specific database errors (e.g., unique constraints).
- **TypeScript Support**: Full TypeScript configuration.
- **Automated Seeding**: Populate the database with realistic interconnected sample data using Faker (departments, roles, carbon factors, badges, challenges, etc.).

## Setup Instructions

### 1. Prerequisites
- Node.js (v18+)
- PostgreSQL (v14+) running locally or via Docker

### 2. Environment Variables
Copy the `.env.example` file to create a local `.env`:
```bash
cp .env.example .env
```
Ensure the `DATABASE_URL` matches your local PostgreSQL setup.

### 3. Install Dependencies
```bash
npm install
```

### 4. Database Setup & Migrations
Run the Prisma migrations to sync the schema with your database and generate the Prisma Client:
```bash
npx prisma migrate dev --name init
```

### 5. Seeding the Database
Populate the database with dummy data using the seed script. The seeder respects relational integrity by inserting categories and emission factors before generating departments, employees, and transactional data:
```bash
npx prisma db seed
```

### 6. Start the Server
Start the development server with live reload:
```bash
npm run dev
```

The server will be available at `http://localhost:3000`. You can test it by visiting `http://localhost:3000/health`.

## Project Structure
- `prisma/schema.prisma`: The database schema definition.
- `src/config/`: Environment configuration and DB client setup.
- `src/middleware/`: Centralized error handlers.
- `src/utils/`: Common helpers like the standardized JSON response formatter.
- `src/seed.ts`: The data generation script.
