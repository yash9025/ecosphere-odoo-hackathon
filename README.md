<div align="center">
  <img src="https://raw.githubusercontent.com/lucide-icons/lucide/main/icons/globe-2.svg" alt="EcoSphere Logo" width="80" height="80">
  <h1>🌍 EcoSphere</h1>
  <p><strong>Enterprise ESG Management & Gamification Platform</strong></p>
  <p><em>Turning Corporate Sustainability from a Compliance Burden into a Competitive Advantage.</em></p>
  <p>🚀 <strong>Live Demo:</strong> <a href="https://ecosphere-odoo-hackathon-frontend.onrender.com">https://ecosphere-odoo-hackathon-frontend.onrender.com</a></p>
</div>

---

## 🛑 The Problem Statement

In today's corporate landscape, **Environmental, Social, and Governance (ESG)** tracking is broken. It is often treated as a tedious, once-a-year compliance burden managed in isolated spreadsheets by a siloed sustainability team. 

- **Low Employee Engagement:** Employees feel disconnected from the company's sustainability goals and see ESG as "someone else's job."
- **Siloed & Stale Data:** Carbon emissions, CSR activities, and governance policies live in fragmented systems. Data is outdated by the time it's reported.
- **Manual, Painful Reporting:** Generating ESG reports is incredibly time-consuming, pulling resources away from actual sustainability efforts.
- **Lack of Actionable Insights:** Data is collected solely for compliance, missing the opportunity to drive behavioral change and operational efficiency.

## 💡 Our Solution

**EcoSphere** is a centralized, AI-driven ESG Management and Gamification platform that transforms sustainability tracking into an engaging, company-wide mission. We integrate carbon tracking, policy compliance, and employee participation into a single, beautifully designed application.

By gamifying the ESG experience, EcoSphere encourages employees at all levels to actively participate in Corporate Social Responsibility (CSR) events, complete sustainability challenges, and earn an evolving **"ESG Passport"** — while giving the organization the real-time, audit-ready data it needs for reporting.

---

## ✨ Comprehensive Feature Suite

### 🎮 Gamified Employee Experience
* **The ESG Passport:** A visually rich profile card featuring an evolving avatar (a tree that grows from a seedling to a flourishing canopy as the user levels up). 
* **Shareable Achievements:** Employees can generate a clean, shareable card image of their passport to post on LinkedIn or internal networks (built with `html2canvas`).
* **XP & Leveling System:** Employees earn Experience Points (XP) for completing challenges and CSR activities, fueling a company-wide culture of sustainability.
* **Dynamic Badges:** Auto-awarded badges (e.g., *Green Pioneer*, *Carbon Buster*) when employees hit specific milestones.

### 🏆 Engagement & Rewards
* **Leaderboards:** Healthy competition driven by transparent departmental and company-wide rankings.
* **Challenges & CSR Volunteering:** A marketplace of green initiatives (e.g., *Zero Paper Week*, *Bike to Work*). Employees can register, submit proof/evidence of completion, and await manager approval.
* **Reward Redemption:** A built-in storefront where employees can spend their earned Points on sustainable rewards (e.g., Organic Tote Bags, Tree Planting Certificates).

### 📊 Real-Time Carbon & Environmental Tracking
* **Automated Carbon Accounting:** Integration with DEFRA 2025 emission factors to automatically calculate CO2e across Scope 1, 2, and 3 activities.
* **Anomaly Detection:** Intelligent flagging of unusual carbon spikes (e.g., sudden massive manufacturing emissions or travel expenses).
* **Departmental Scorecards:** Real-time Environmental, Social, and Governance scoring charts showing month-over-month progress and tracking against predefined environmental budgets.

### 🤖 AI-Generated Executive Summaries
* **Instant Board-Ready Narratives:** One-click AI narrative generation using the **Google Gemini API**. 
* **Data-Driven Insights:** The AI ingests the last 30 days of complex ESG data (emissions, compliance issues, CSR participation) and synthesizes a professional 150-200 word summary highlighting positive trends, risks, and recommendations.
* **Performance Optimized:** Intelligent 24-hour caching to ensure lightning-fast dashboard loads and cost optimization.

### 🏛️ Comprehensive Governance Management
* **Policy Acknowledgments:** Ensuring that every employee is up to date on critical internal frameworks (Data Privacy, DEI, Supplier Conduct).
* **Audit & Compliance Tracking:** Full management of ESG Audits, tracking high-severity issues, assignees, and flagging overdue compliance tasks.

### 🔒 Enterprise-Grade Architecture
* **Role-Based Access Control (RBAC):** Distinct dashboards and capabilities for Admins, Department Heads, and Employees.
* **Type-Safe Ecosystem:** End-to-end TypeScript leveraging Prisma ORM for absolute data integrity.

---

## 🛠️ Tech Stack: What, How, & Why

### Frontend: React + TypeScript + Vite + TailwindCSS
- **What:** The user interface is built with React, styled via TailwindCSS, and packaged with Vite.
- **Why:** Vite provides lightning-fast HMR (Hot Module Replacement), which accelerates development. TailwindCSS allows us to rapidly implement our sleek, "glassmorphism" inspired design system without bloated CSS files.
- **How:** We use **Recharts** for beautiful, responsive data visualization and **Lucide React** for crisp, consistent iconography.

### Backend: Node.js + Express + TypeScript
- **What:** A robust REST API serving the frontend.
- **Why:** Node.js offers fantastic non-blocking I/O for handling multiple concurrent reporting streams and heavy data aggregation. Express provides a lightweight, unopinionated framework.
- **How:** The backend uses modular controllers and routes, and is fully Dockerized for seamless deployment.

### Database: PostgreSQL + Prisma ORM
- **What:** Relational database managed via Prisma.
- **Why:** Relational data is crucial for interconnected ESG metrics (Users -> Departments -> Transactions -> Goals). Prisma gives us absolute type-safety from database to frontend, eliminating entire classes of runtime errors.
- **How:** Hosted on **NeonDB** for serverless scale and branching capabilities.

### AI Integration: Google Gemini 1.5 Flash
- **What:** LLM for generating narrative reports and insights.
- **Why:** Extremely fast inference, high context window, and cost-effective generation.
- **How:** The backend aggregates raw statistical data (JSON format) and pushes it to Gemini with a highly specific system prompt to return a structured ESG summary.

---

## 📐 Architecture Diagrams

### Low-Level Design (LLD)
The backend architecture is highly modular, strictly separating routing logic, business controllers, and database access layers.

![LLD Architecture](./lld_architecture.png)

### Entity Relationship Diagram (ERD)
Our database schema is highly relational, linking Users, Departments, Policies, Carbon Transactions, Audits, and Gamification metrics.

![ERD Diagram](./erd_detailed.png)

---

## 🚀 Getting Started

### Prerequisites
- Node.js (v20+)
- PostgreSQL Database
- Google Gemini API Key

### Running Locally

1. **Clone the repository:**
   ```bash
   git clone <repository-url>
   ```

2. **Backend Setup:**
   ```bash
   cd ecosphere-server
   npm install
   
   # Create a .env file and add your DATABASE_URL and GEMINI_API_KEY
   # Example:
   # DATABASE_URL="postgresql://user:pass@host:5432/db"
   # GEMINI_API_KEY="your_api_key_here"
   
   npx prisma generate
   npm run seed # (Populates the DB with rich test data across all features)
   npm run dev
   ```

3. **Frontend Setup:**
   ```bash
   cd ../ecosphere-web
   npm install
   
   # The .env file must include the backend URL:
   # VITE_API_URL=http://localhost:3000/api
   
   npm run dev
   ```

4. **Docker (Backend Only):**
   ```bash
   cd ecosphere-server
   docker build -t ecosphere-backend .
   docker run -p 3000:3000 --env-file .env ecosphere-backend
   ```
