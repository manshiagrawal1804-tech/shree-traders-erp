# Shree Traders – Mini ERP

A web-based Sales and Inventory Management System built using the MERN stack (MongoDB, Express.js, React.js, Node.js) for managing customers, products, sales orders, inventory and invoices.

## Live Application

- **Frontend:** [Add your Vercel frontend URL]
- **Backend API:** [Add your deployed backend URL]
- **GitHub Repository:** https://github.com/manshiagrawal1804-tech/shree-traders-erp

## Features

### 1. Authentication and Role-Based Access
- JWT-based authentication.
- Two roles: Admin and Sales User.
- Protected frontend routes and backend APIs.
- Admin has full access.
- Sales Users can create and confirm orders but cannot delete customers or products or cancel confirmed orders.

### 2. Customer Management
- Create, view, update and delete customers.
- Store customer name, phone, email, billing address, state and GSTIN.
- Search and pagination support.
- GSTIN validation.

### 3. Product Management
- Create, view and update products.
- Unique SKU validation.
- Product name, unit, selling price, GST rate, opening stock and reorder level.
- Current stock tracking.
- Role-based product deletion.

### 4. Sales Order Management
- Create orders with multiple products.
- Automatic calculation of item totals, GST and grand total.
- Automatic order number generation.
- Order status workflow:
  - Draft
  - Confirmed
  - Invoiced
  - Cancelled
- Stock availability validation before confirmation.
- Stock deduction when an order is confirmed.
- Admin-only cancellation of confirmed orders, with stock restoration.
- Invoiced orders cannot be edited or cancelled.

### 5. Inventory Management
- Inventory movement ledger.
- Opening stock, sales deductions and cancellation reversals.
- Reference order number and movement details.
- Running stock balance.

### 6. Invoice Management
- Invoice generation from confirmed sales orders.
- Automatic invoice number generation.
- Seller and buyer details.
- Item-wise tax breakdown.
- CGST and SGST for intra-state transactions.
- IGST for inter-state transactions.
- Total amount in words.
- Printable invoice page.

### 7. Dashboard
- Current month's total sales.
- Order count by status.
- Top five products by quantity sold.
- Low-stock product alerts.

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React.js, TypeScript, Vite |
| Styling | Tailwind CSS |
| Backend | Node.js, Express.js, TypeScript |
| Database | MongoDB Atlas, Mongoose |
| Authentication | JWT, bcryptjs |
| Validation | Zod |
| Version Control | Git, GitHub |
| Deployment | Vercel |

## Project Structure

```text
shree-traders-erp/
│
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── constants/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── scripts/
│   │   ├── services/
│   │   ├── types/
│   │   ├── utils/
│   │   ├── validators/
│   │   ├── app.ts
│   │   └── server.ts
│   ├── .env.example
│   └── package.json
│
├── frontend/
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── .env.example
│
└── README.md
```

## Prerequisites

Install the following before running the project:

- Node.js 20 or later
- npm
- MongoDB Atlas account or a MongoDB instance
- Git

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/manshiagrawal1804-tech/shree-traders-erp.git

cd shree-traders-erp
```

### 2. Backend Setup

Open a terminal:

```bash
cd backend
npm install
```

Create a `.env` file inside the `backend` directory using `.env.example` as a reference.

Configure the required environment variables:

| Variable | Description |
|---|---|
| NODE_ENV | Application environment: development, test or production |
| PORT | Backend server port |
| MONGO_URI | MongoDB connection string |
| JWT_SECRET | Secret key used for signing JWT tokens; use a secure random value |
| JWT_EXPIRES_IN | JWT token expiration duration |
| CORS_ORIGIN | Frontend origin allowed to access the API |
| SELLER_NAME | Seller/business name displayed on invoices |
| SELLER_ADDRESS | Seller's registered/business address |
| SELLER_GSTIN | Valid Madhya Pradesh GSTIN used on invoices |
| SELLER_PHONE | Seller contact number (optional) |
| SELLER_EMAIL | Seller email address (optional) |

Example configuration:

```env
NODE_ENV=development
PORT=5000
MONGO_URI=mongodb+srv://<username>:<password>@<cluster-url>/<database-name>
JWT_SECRET=replace_with_a_secure_secret_at_least_16_characters
JWT_EXPIRES_IN=7d
CORS_ORIGIN=http://localhost:5173

SELLER_NAME=Shree Traders
SELLER_ADDRESS=Your Business Address, Madhya Pradesh
SELLER_GSTIN=<VALID_MP_GSTIN>
SELLER_PHONE=
SELLER_EMAIL=
```

**Important:** Replace the placeholder values with your own configuration. Do not commit `.env` files or database credentials to GitHub.

### 3. Seed the Database

After configuring MongoDB and the backend environment variables, run:

```bash
npm run seed
```

The seed script creates:

- 1 Admin user
- 1 Sales User
- 5 sample customers
- 10 sample products

### 4. Start the Backend

```bash
npm run dev
```

Backend API:

```text
http://localhost:5000
```

Health check:

```text
http://localhost:5000/api/health
```

### 5. Frontend Setup

Open a second terminal from the project root:

```bash
cd frontend
npm install
```

Create a `.env` file inside the `frontend` directory.

Configure the API URL:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

Start the frontend:

```bash
npm run dev
```

Open the application:

```text
http://localhost:5173
```

## Seed Login Credentials

The seed script creates the following demo accounts:

| Role | Email | Password |
|---|---|---|
| Admin | admin@shreetraders.local | Admin@12345 |
| Sales User | sales@shreetraders.local | Sales@12345 |

These are development/demo credentials. Change them before using the application in a real environment.

## GST Calculation

The application supports the following GST rates:

- 0%
- 5%
- 12%
- 18%
- 28%

Tax calculation is based on the seller's and customer's states:

- **Intra-state transaction:** GST is split into CGST and SGST.
- **Inter-state transaction:** IGST is applied.

The seller's configured state is Madhya Pradesh.

## Business Rules and Assumptions

1. The seller is based in Madhya Pradesh.
2. GST calculations are performed on the backend to maintain consistency.
3. Order numbers and invoice numbers are generated by the backend.
4. Product stock is not directly editable through normal product updates; inventory changes are tracked through stock movements.
5. Stock is deducted only when a draft order is confirmed.
6. An order cannot be confirmed if sufficient stock is unavailable.
7. Only Admin users can cancel confirmed orders.
8. Cancelling a confirmed order restores the deducted stock.
9. Invoiced orders are treated as final and cannot be modified or cancelled.
10. Demo seller details and seed records are provided for testing purposes and should be replaced with official business information before production use.

## Security and Validation

- JWT-based authentication.
- Role-based authorization on backend APIs.
- Password hashing using bcryptjs.
- Request validation using Zod.
- Centralized error-handling middleware.
- Unique database constraints for identifiers such as SKU and order numbers.
- Server-side search, pagination and filtering where supported.

## Future Improvements

Given additional development time, I would focus on:

1. Add automated unit and integration tests for GST calculations, order confirmation and inventory updates.
2. Implement downloadable PDF invoices.
3. Add Excel export for sales orders and inventory reports.
4. Introduce more detailed audit logs for important business operations.
5. Improve mobile responsiveness and overall user experience.
6. Add API documentation using Swagger.
7. Add advanced reporting, sales analytics and date-range filters.
