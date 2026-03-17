# PayrollPro - Payroll Management System

## Original Problem Statement
Create a new payroll system using MERN stack with payment processing and email notifications.

## User Choices
- **Roles**: Admin + Employee self-service portal
- **Features**: Employee management, salary/payslips, attendance/leave, tax deductions, reports
- **Auth**: JWT-based (email/password)
- **Theme**: Modern dark "Cyber-Professional" theme
- **Integrations**: Payment processing (MOCKED), Email notifications (MOCKED)

## Architecture
- **Frontend**: React 19 + Tailwind CSS + Shadcn/UI
- **Backend**: FastAPI (Python)
- **Database**: MongoDB (Motor async driver)
- **Auth**: JWT tokens with bcrypt password hashing

## User Personas
1. **Admin/HR Manager**: Full access to all features
2. **Manager**: Access to employees, payroll, attendance, leave, reports
3. **Employee**: Self-service access to view payslips, request leave

## Core Requirements (Static)
- [x] User authentication (register/login/logout)
- [x] Employee CRUD operations
- [x] Payroll management (create, process, pay)
- [x] Attendance tracking
- [x] Leave request & approval system
- [x] Dashboard with analytics
- [x] Reports with charts
- [x] Role-based access control

## What's Been Implemented (2026-03-17)
### Backend (FastAPI)
- Auth endpoints: /api/auth/register, /api/auth/login, /api/auth/me
- Employee CRUD: /api/employees
- Payroll: /api/payroll with status workflow (draft -> processed -> paid)
- Attendance: /api/attendance with hours calculation
- Leave: /api/leave with approval workflow
- Reports: /api/reports/dashboard, /api/reports/payroll-summary
- Tax config: /api/tax-config

### Frontend (React)
- Login/Register pages with dark theme
- Dashboard with stats cards, payroll trend chart, department pie chart
- Employee management with CRUD, search, status badges
- Payroll management with creation, processing, payment flow
- Attendance tracking with calendar integration
- Leave management with request/approval system
- Reports page with charts and monthly summary table
- Responsive sidebar navigation
- Sonner toast notifications

### Mocked Features
- Payment processing (logged to backend console)
- Email notifications (logged to backend console)

## Prioritized Backlog

### P0 (Critical) - Done
- All core features implemented

### P1 (High Priority) - Future
- Employee self-service portal (separate login/views)
- Payslip PDF generation
- Real Stripe payment integration
- Real email notifications (SendGrid/Resend)

### P2 (Medium Priority) - Future
- Bulk payroll processing
- Tax configuration per employee
- Benefits management
- Time-off balance tracking
- Export to CSV/Excel

### P3 (Low Priority) - Future
- Mobile app
- Multi-company support
- Custom report builder
- Integration with accounting software

## Next Tasks
1. Implement employee self-service portal with restricted views
2. Add Stripe payment integration (live/test mode)
3. Add email notifications with SendGrid
4. Implement payslip PDF generation
5. Add bulk payroll processing

## Tech Stack Summary
- Frontend: React 19, Tailwind CSS, Shadcn/UI, Recharts, Lucide Icons
- Backend: FastAPI, Motor (MongoDB), PyJWT, bcrypt
- Fonts: Manrope (headings), IBM Plex Sans (body), JetBrains Mono (numbers)
- Theme: Cyber-Professional dark theme with Electric Violet primary
