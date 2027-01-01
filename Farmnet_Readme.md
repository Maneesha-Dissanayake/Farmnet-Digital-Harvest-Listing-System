# 🌾 FarmNet — Digital Harvest Listing System

> **Connecting Sri Lankan Greenhouse & Local Farmers Directly with Trusted Buyers.**
>
> *2026 Mini Project — Group 03 | Department of Information and Communication Technology, Faculty of Technology, University of Colombo.*

## 📖 Table of Contents

 1. [Executive Summary](#-executive-summary)

 2. [Problem Statement & Solution](#-problem-statement--solution)

 3. [Deep System Analysis & Architecture](#-deep-system-analysis--architecture)

 4. [Core Modules & Features](#-core-modules--features)

 5. [Role-Based Access Control (RBAC)](#-role-based-access-control-rbac)

 6. [Technology Stack](#-technology-stack)

 7. [API Architecture Overview](#-api-architecture-overview)

 8. [System Testing & Verification](#-system-testing--verification)

 9. [Local Setup & Installation](#-local-setup--installation)

10. [Team & Module Ownership](#-team--module-ownership)

## 📌 Executive Summary

**FarmNet (Digital Harvest Listing System)** is a full-stack agricultural marketplace engineered to modernize produce trading in Sri Lanka. By directly linking greenhouse and local farmers with commercial buyers—including supermarkets, wholesalers, retailers, and individual consumers—FarmNet eliminates traditional middlemen, improves farmer profit margins, and brings transparent pricing to the agricultural supply chain.

Built on the **MERN stack (MongoDB Atlas, Express.js, React 19, Node.js)**, the platform integrates **Socket.io** for persistent real-time buyer–seller negotiations, **Multer + Cloudinary** for cloud-optimized media management, **Chart.js** for administrative analytics, and **JWT + bcrypt** for enterprise-grade Role-Based Access Control (RBAC).

## 🎯 Problem Statement & Solution

### The Challenge

Across Sri Lanka, farmers traditionally depend on intermediaries to move their harvest to market. This creates three major bottlenecks:

* **Reduced Farmer Income:** Middlemen capture a significant share of the final retail price.

* **Inflated Buyer Costs:** Commercial and retail buyers pay marked-up prices without visibility into farm-gate rates.

* **Zero Direct Negotiation:** Buyers and farmers have no structured digital channel to negotiate quantities, harvest dates, or bulk pricing directly.

### The FarmNet Solution

FarmNet provides an end-to-end digital trading ecosystem:

* **For Farmers (Sellers):** A dedicated Seller Dashboard to publish, edit, and track harvest advertisements with up to 5 photos, dynamic crop categories/varieties, quantities, price ranges, districts, and expected harvest dates.

* **For Buyers:** An interactive marketplace with keyword search, multi-criteria filtering (category, district, price range, organic flags), direct real-time chat, seller ratings, and fraud reporting.

* **For Administrators:** A centralized moderation panel to approve/reject listings before publication, manage dynamic crop taxonomies, block/unblock accounts with automated email notifications, resolve user complaints, and monitor platform analytics.

## 🧠 Deep System Analysis & Architecture

FarmNet follows a **decoupled client–server architecture** with three synchronized communication channels: RESTful HTTP APIs (Axios), full-duplex WebSockets (Socket.io), and cloud object storage (Cloudinary).

```
┌──────────────────────────────────────────────────────────────────────┐
│                       React 19 Frontend (SPA)                        │
│  React Router v7 │ Tailwind CSS v3 │ Formik + Yup │ Chart.js │ PDF   │
└───────────────┬───────────────────────────────────┬──────────────────┘
                │ REST API (Axios + JWT)            │ WebSocket (WSS)
                ▼                                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│                  Node.js + Express.js Backend API                    │
│  RBAC Middleware │ Multer Upload │ Nodemailer │ Socket.io Server     │
└───────────────┬───────────────────────────────────┬──────────────────┘
                │ Mongoose ODM                      │ Cloudinary SDK
                ▼                                   ▼
┌───────────────────────────────┐   ┌──────────────────────────────────┐
│      MongoDB Atlas Cloud      │   │        Cloudinary Media CDN      │
│  Users │ Ads │ Chats │ Reports│   │  Auto-optimized Harvest Photos   │
└───────────────────────────────┘   └──────────────────────────────────┘

```

### Key Architectural Deep Dives

1. **Dynamic Category & Variety Cascading (Zero Hardcoding)**

   * Administrators create and update crop categories alongside their nested variety arrays in MongoDB (e.g., `Vegetables` → `["Bell Pepper - Green", "Cherry Tomato", "English Cucumber"]`).

   * When a seller opens the **Post Advertisement** form, React fetches active categories via Axios. Selecting a category dynamically filters the **Variety** dropdown in real time without code changes or redeployment.

2. **Synchronized Cloud Media Lifecycle (Multer + Cloudinary)**

   * Harvest listings support up to **5 images (max 5 MB each)**, automatically resized and optimized via Cloudinary transformations.

   * **Edit & Delete Sync:** When a seller removes an image during an edit—or deletes an entire advertisement—the backend extracts each image's Cloudinary `public_id` and purges the asset via `cloudinary.uploader.destroy()`, preventing orphaned cloud storage bloat.

   * Editing an approved listing automatically resets its status to `Pending` for admin re-verification.

3. **Persistent Real-Time Negotiation Engine**

   * Powered by **Socket.io**, buyer–seller chat supports 100+ concurrent connections with instant delivery and online presence tracking.

   * Every message is persisted to MongoDB so offline users receive full conversation history upon reconnecting, while administrators can monitor flagged threads for spam or fraud.

4. **Security & Data Privacy**

   * Passwords are salted and hashed with **bcryptjs** (10+ rounds) inside Mongoose `pre('save')` hooks.

   * **JWT Bearer Tokens** authenticate every protected endpoint; **RBAC Middleware** enforces strict route and data isolation (e.g., sellers can only fetch, edit, or delete advertisements matching their own `seller_id`).

   * Sensitive seller data (such as NIC numbers) and buyer personal details are never exposed on public profiles.

## ✨ Core Modules & Features

| Module | Key Capabilities | 
| ----- | ----- | 
| **🔐 User Management** | Role-specific registration (Seller / Buyer), JWT login, password reset flow, profile management, and account blocking/unblocking with email alerts (`farmnet.support@gmail.com`). | 
| **🌾 Advertisement Management** | Seller Dashboard with ad isolation, Post/Edit/Delete harvest listings, multi-image Cloudinary uploads, and dynamic category/variety cascading. | 
| **🛒 Interactive Marketplace** | Public & authenticated browsing, keyword search, multi-criteria filtering (category, district, max price, organic certified), and rich product detail pages. | 
| **💬 Real-Time Chat System** | Instant bidirectional messaging between buyers and sellers via Socket.io, unread badges, and MongoDB conversation persistence. | 
| **⭐ Public Profiles & Ratings** | Public seller storefronts displaying verified details, active listings, buyer star ratings, and review comments. | 
| **🛡️ Admin Moderation & Analytics** | Pre-publication ad approval/rejection, user management, dynamic category CRUD, reports & complaints resolution (with evidence uploads), and Chart.js analytics dashboards. | 
| **📄 Documents & Notifications** | Client-side PDF/invoice generation (`react-pdf`, `react-to-print`), SweetAlert2 confirmations, React-Toastify alerts, and EmailJS / Nodemailer notifications. | 

## 🛡️ Role-Based Access Control (RBAC)

| Role | Access Scope & Permissions | 
| ----- | ----- | 
| **Anonymous Visitor** | View Landing Page, About Us, and Marketplace previews. Clicking listing details redirects to `/login`. | 
| **Buyer** | Full marketplace search/filtering, view listing details, view seller public profiles, initiate real-time chat, submit seller ratings/reviews, report suspicious ads/sellers, manage own profile. | 
| **Seller (Farmer)** | Dedicated Seller Dashboard, post/edit/delete **own** harvest listings, view buyer inquiries, respond in real-time chat, manage public storefront profile. | 
| **Administrator** | Full platform oversight via protected `/admin` routes: dashboard analytics, user search/block/unblock/delete, ad approve/reject/delete, category management, chat monitoring, and complaint resolution. | 

## 🛠️ Technology Stack

### Frontend

* **Core:** React 19, React Router v7

* **Styling:** Tailwind CSS v3 (configured via PostCSS & Autoprefixer), React Icons, Swiper

* **Forms & Validation:** Formik + Yup

* **Networking & Real-Time:** Axios, Socket.io-client

* **Analytics & UI Feedback:** Chart.js, `react-chartjs-2`, SweetAlert2, React-Toastify

* **Documents & Direct Email:** `react-to-print`, `react-pdf`, EmailJS (`@emailjs/browser`)

### Backend & Infrastructure

* **Runtime & Framework:** Node.js, Express.js

* **Database:** MongoDB Atlas with Mongoose ODM

* **Real-Time:** Socket.io

* **Media Storage:** Multer, `multer-storage-cloudinary`, Cloudinary SDK

* **Security & Mail:** `jsonwebtoken` (JWT), `bcryptjs`, Nodemailer, `dotenv`, `cors`

* **Deployment:** Render (Frontend & Backend) + MongoDB Atlas + Cloudinary

## 🔌 API Architecture Overview

| Base Endpoint | Responsibility | Access Level | 
| ----- | ----- | ----- | 
| `/api/auth` | Registration, Login, Password Reset, Profile Updates | Public / Authenticated | 
| `/api/advertisements` | Public approved listings, `/my-ads` seller listings, CRUD & Cloudinary sync | Public / Seller / Admin | 
| `/api/categories` | Fetch active categories & varieties; Admin CRUD | Public / Admin | 
| `/api/chat` | Conversation threads, message history, Socket.io sync | Buyer / Seller / Admin | 
| `/api/reports` | Submit fraud/fake ad reports with evidence image; Admin review | Authenticated / Admin | 
| `/api/ratings` | Submit and retrieve seller ratings and reviews | Public / Buyer | 
| `/api/admin` | Platform analytics stats, user moderation, ad approval queue | Admin Only (RBAC) | 

## ✅ System Testing & Verification

All core system workflows were verified through structured functional testing:

| Test ID | Target Feature | Validation Scenario | Result | 
| ----- | ----- | ----- | ----- | 
| **TC-001** | Auth & Email Uniqueness | Duplicate email registration blocked; valid credentials issue JWT tokens. | **PASSED** | 
| **TC-002** | RBAC & Session Guard | Unauthorized buyer token blocked from accessing `/admin` and seller routes. | **PASSED** | 
| **TC-003** | Seller Ad Isolation | Seller dashboard fetches strictly listings linked to the active `seller_id`. | **PASSED** | 
| **TC-004** | Marketplace Filtering | Multi-criteria filters sort listings accurately and route to detail views. | **PASSED** | 
| **TC-005** | Category Cascading | Selecting a category dynamically populates its exact varieties via Formik/Yup. | **PASSED** | 
| **TC-006** | Admin Moderation & Analytics | Approving a pending ad publishes it live and updates Chart.js metrics. | **PASSED** | 

## 🚀 Local Setup & Installation

### Prerequisites

* **Node.js** (v18+ LTS) & **npm**

* **MongoDB Atlas** cluster URI

* **Cloudinary** account credentials

### 1. Clone the Repository

```
git clone https://github.com/<your-username>/Farmnet-Digital-Harvest-Listing-System.git
cd Farmnet-Digital-Harvest-Listing-System

```

### 2. Configure & Run the Backend

```
cd Backend
npm install

```

Create a `.env` file inside `Backend/`:

```
PORT=5000
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/Farmnet
JWT_SECRET=your_super_secret_jwt_key
FRONTEND_URL=http://localhost:3000
CLIENT_URL=http://localhost:3000

CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

EMAIL_USER=farmnet.support@gmail.com
EMAIL_PASS=your_gmail_app_password

```

Start the backend server:

```
npm start

```

### 3. Configure & Run the Frontend

Open a new terminal window:

```
cd frontend
npm install

```

Create a `.env` file inside `frontend/`:

```
REACT_APP_API_URL=http://localhost:5000
REACT_APP_EMAILJS_SERVICE_ID=your_service_id
REACT_APP_EMAILJS_STATUS_TEMPLATE_ID=your_template_id
REACT_APP_EMAILJS_PUBLIC_KEY=your_public_key

```

Start the React development server:

```
npm start

```

The application will be live at `http://localhost:3000` and the API at `http://localhost:5000`.

## 👥 Team & Module Ownership (Group 03)

| Team Member | Assigned Module | Core Responsibilities | 
| ----- | ----- | ----- | 
| **T.A.O. Devukalana** | User Management Module | Registration, Login, JWT Authentication, RBAC Middleware, SRS Documentation Lead | 
| **D.M.B. Dissanayake** | Advertisement Management Module | Seller Dashboard, Harvest Ad CRUD API, Cloudinary,Seller Analytics Integration,Mogodb intergration Dynamic Search & Filtering,Report Feature,Mobile responsiveness | 
| **B.D.D.P. Deshappriya** | Chat System Module | Real-Time Buyer–Seller Chat via Socket.io and MongoDB Message Persistence | 
| **D.M.R.S. Dissanayaka** | Admin Management Module | Analytics Dashboard (Chart.js), Listing Moderation, Complaints Handling, Dynamic Categories | 
| **K.G.O.R. Dumiru** | Public Interface & Ratings Module | Landing Page, Public Seller Profiles, Rating & Review System, Reusable UI Components | 

## 📬 Support & Contact

For account inquiries, technical support, or academic review questions, reach out to:

📧 **farmnet.support@gmail.com**

*Built with 💚 by Group 03 — Faculty of Technology, University of Colombo (2026).*