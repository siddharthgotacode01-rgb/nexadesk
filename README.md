# NexaDesk

A full-stack multi-tenant business management platform built with React and Django REST Framework, enabling small businesses to manage customers, product catalogs, inventory levels, and order workflows from a single workspace.

**Live Application:** [https://siddharthgotacode01-rgb.github.io/nexadesk/](https://siddharthgotacode01-rgb.github.io/nexadesk/)

---

## Overview

NexaDesk provides a centralized operational dashboard with strict per-user data isolation. Each authenticated business owner manages their own isolated workspace of customers, products, media assets, and orders, backed by a cloud PostgreSQL database and CDN-hosted product imagery.

## Architecture & Tech Stack

### Frontend
- **React & Vite:** Single-page application with client-side routing and responsive dashboard layouts.
- **Authentication Client:** JWT token management with automatic access-token refresh interceptors.
- **Hosting:** Deployed via GitHub Pages with automated CI/CD.

### Backend
- **Python & Django (6.1.2) + Django REST Framework:** Modular REST API organized into `accounts`, `customers`, `products`, and `orders` apps.
- **Authentication & Security:** Stateless JWT authentication (`djangorestframework-simplejwt`), strict CORS/CSRF origin allowlisting, and HTTPS security headers.
- **Media Storage:** Custom Django 6+ storage backend (`CloudinaryMediaStorage`) integrating the official Cloudinary Python SDK for cloud image uploads and CDN delivery.
- **Hosting:** Deployed on Railway using Gunicorn and WhiteNoise.

### Database
- **Production:** PostgreSQL hosted on Neon (`dj-database-url` with SSL and connection pooling).
- **Development:** SQLite.

---

## Key Features

- **Multi-Tenant Workspace Isolation:** All customer, product, and order queries are scoped to the authenticated owner (`request.user`), with per-owner unique SKU constraints.
- **JWT Authentication Flow:** User registration, login, token verification, and silent token refresh.
- **Customer Management:** Full CRUD operations for customer contact and account records.
- **Product & Media Management:** Manage product pricing, categories, descriptions, SKUs, and cloud-hosted product images via Cloudinary.
- **Automated Inventory & Order Lifecycle:** Automatically deducts product stock when orders are placed, validates available inventory prior to checkout, and restores stock if orders are canceled or deleted.
- **Business Analytics:** Real-time dashboard metrics tracking revenue, order volume, and inventory health.

---

## Project Structure

```text
nexadesk/
├── Backend/
│   ├── accounts/          # User registration & profile endpoints
│   ├── config/            # Project settings, URLs, WSGI/ASGI configuration
│   ├── customers/         # Customer models, serializers, and viewsets
│   ├── orders/            # Order processing and stock adjustment logic
│   ├── products/          # Product catalog, validation, and custom Cloudinary storage
│   ├── manage.py
│   └── requirements.txt
├── src/
│   ├── pages/             # Dashboard, Customers, Products, Inventory, Orders, Analytics
│   ├── App.jsx
│   └── main.jsx
├── public/
├── package.json
└── vite.config.js