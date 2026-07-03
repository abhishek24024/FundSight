# FundSight: Corporate Portfolio Analytics & Fundamental Intelligence System

A web-based relational database system for Mutual Fund Managers and Investment Firms
to audit, visualize, and manage client portfolios with real financial metrics.

Built with Node.js, Express, MySQL, and vanilla HTML/CSS/JS.

---

## Prerequisites

- **Node.js** (v16 or higher) — [Download](https://nodejs.org/)
- **MySQL** running on **port 8889** (MAMP default)
  - User: `root`
  - Password: `root`
  - Database: `test`

> If your MySQL runs on a different port or credentials, edit `src/db.js`.

---

## Setup & Installation

### 1. Create the database and tables

Open MySQL and run the schema:

```
mysql -u root -proot -P 8889

CREATE DATABASE IF NOT EXISTS test;
USE test;
SOURCE schema.sql;
```

### 2. Set up triggers

This creates 3 triggers + the ComplianceAlerts table + auto-increment on tx_id:

```
SOURCE setup_triggers.sql;
```

### 3. Seed sample data

Populates 10 stocks, 3 clients, 4 portfolios, and 16 transactions:

```
SOURCE seed.sql;
```

### 4. Start the application

Option A — Using the launcher script:

```
chmod +x app_launcher.sh
./app_launcher.sh
```

Option B — Manually:

```
cd src
npm install
node server.js
```

### 5. Open in browser

```
http://localhost:3000
```

---

## Project Structure

```
DBMS_PROJECT/
├── schema.sql                  # Table definitions (5 tables)
├── setup_triggers.sql          # 3 triggers + ComplianceAlerts table
├── seed.sql                    # Sample data (stocks, clients, portfolios, transactions)
├── app_launcher.sh             # One-click launcher script
├── task_5.md                   # Project scope document
├── task_6_transactions_demo.md # Transaction & concurrency demo procedure
├── queries/                    # 15 standalone SQL queries
│   ├── all_client_portfolios.sql
│   ├── BUY_alice_smith.sql
│   ├── dividend_income_alice.sql
│   ├── shares_held_by_alice.sql
│   ├── total_invested_capital_bob.sql
│   ├── shares_charlie_holds_currently.sql
│   ├── large_cap.sql
│   ├── tech_stock_pe_greater_than_30.sql
│   ├── pe_greater_than_average.sql
│   ├── never_traded_stocks.sql
│   ├── holdings_belonging_to_different_market_caps.sql
│   ├── shares_held_in_sectors_alice.sql
│   ├── pairs_of_stocks.sql
│   ├── intersection.sql
│   └── union.sql
└── src/                        # Web application
    ├── package.json            # Node.js dependencies (express, mysql2)
    ├── db.js                   # MySQL connection pool config
    ├── server.js               # Express server (all API routes)
    └── public/
        ├── index.html          # SPA shell with sidebar navigation
        ├── css/style.css       # Light theme design system
        └── js/app.js           # Client-side router & view renderers
```

---

## Database Schema

```
StocksMaster (ticker PK, company_name, sector, market_cap_category)
     │
     ├──► FundamentalMetrics (ticker PK/FK, pe_ratio, beta, div_per_share)
     │
     └──► Transactions (tx_id PK, portfolio_id FK, ticker FK, tx_type, shares,
              │          price_per_share, tx_date)
              │
         Portfolios (portfolio_id PK, client_id FK, portfolio_name)
              │
         Clients (client_id PK, name, email)

         ComplianceAlerts (alert_id PK, tx_id, alert_message, alert_date)
```

**5 core tables + 1 audit table** created by triggers.

---

## Triggers

| Trigger | Table | Event | Purpose |
|---------|-------|-------|---------|
| Enforce_Sufficient_Shares_Sell | Transactions | BEFORE INSERT | Prevents selling more shares than owned |
| Audit_Large_Trades | Transactions | AFTER INSERT | Logs trades over $100,000 to ComplianceAlerts |
| Prevent_Active_Stock_Deletion | StocksMaster | BEFORE DELETE | Blocks deletion of stocks with existing transactions |

---

## Application Features

### Dashboard
Overview stats (clients, portfolios, stocks, transactions, net capital) and recent transaction table.

### Portfolios
Card view of all portfolios. Click to drill into individual portfolio detail.

### Portfolio Detail
- Current holdings table (net shares, avg cost, holding value, weight %)
- Financial metrics: Weighted P/E, Portfolio Beta, Projected Dividends, HHI Concentration, Win/Loss Ratio
- Sector Allocation pie chart
- Market Cap Distribution pie chart

### Execute Trade
BUY/SELL form. Every trade runs inside BEGIN → INSERT → COMMIT/ROLLBACK.
Trigger-enforced — selling more than owned is rejected and rolled back.

### Transactions
Full ledger of all trades with portfolio, client, ticker, type, shares, price, total, and date.

### Stocks Master
Full CRUD for stock data:
- **Add** new stocks (+ Add Stock button)
- **Edit** existing stocks (modal with P/E, Beta, Dividend fields)
- **Delete** stocks (trigger-guarded — rejects if active transactions exist)

All operations use BEGIN/COMMIT/ROLLBACK.

### Compliance Alerts
Auto-generated alerts from the Audit_Large_Trades trigger. Shows any trade over $100,000.

---

## Server-Side Metrics (computed via SQL)

All financial metrics are computed on the backend through SQL queries, not client-side:

- **Weighted P/E Ratio** — value-weighted average across holdings
- **Portfolio Beta** — value-weighted beta (Defensive / Neutral / Aggressive)
- **Projected Annual Dividends** — SUM(net_shares × div_per_share)
- **HHI Concentration Score** — Herfindahl-Hirschman Index (Diversified / Moderate / High)
- **Win/Loss Ratio** — from historical SELL trades vs avg buy cost
- **Sector Allocation** — aggregated holding values by sector
- **Market Cap Distribution** — aggregated by Small/Mid/Large cap

---

## API Routes

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/stats | Dashboard summary |
| GET | /api/portfolios | All portfolios with invested totals |
| GET | /api/portfolios/:id | Portfolio detail + metrics + charts |
| POST | /api/trade | Execute trade (transactional) |
| GET | /api/transactions | Full transaction ledger |
| GET | /api/stocks | All stocks with fundamentals |
| POST | /api/stocks | Add new stock (transactional) |
| PUT | /api/stocks/:ticker | Update stock + fundamentals (transactional) |
| DELETE | /api/stocks/:ticker | Delete stock (trigger-guarded) |
| GET | /api/compliance | Compliance alerts |
| GET | /api/dropdown/portfolios | Portfolio dropdown data |
| GET | /api/dropdown/tickers | Ticker dropdown data |

---

## Transaction & Concurrency Demo

See `task_6_transactions_demo.md` for a step-by-step procedure demonstrating:

- **Part A:** Atomicity — SELL more shares than owned via the UI, trigger rejects, ROLLBACK
- **Part B:** Lost Update — edit the same stock in two browser tabs, last write wins
- **Part C:** Fix — competing SELL trades in two tabs, trigger prevents the conflict

All demos are done through browser tabs. No terminal sessions needed.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Node.js + Express |
| Database | MySQL (mysql2 promise API) |
| Frontend | Vanilla HTML, CSS, JavaScript |
| Charts | Chart.js (CDN) |
| Font | Inter (Google Fonts) |

---

## Quick Start (TL;DR)

```bash
# 1. Set up database (MySQL on port 8889)
mysql -u root -proot -P 8889 -e "CREATE DATABASE IF NOT EXISTS test"
mysql -u root -proot -P 8889 test < schema.sql
mysql -u root -proot -P 8889 test < setup_triggers.sql
mysql -u root -proot -P 8889 test < seed.sql

# 2. Start app
cd src && npm install && node server.js

# 3. Open browser
open http://localhost:3000
```
