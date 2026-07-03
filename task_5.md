# Task 5 Idea: FundSight Trading & Portfolio Management App

## Chosen Portion of the Task
I will design the **Trade Placement & Portfolio Analytics Module**. This module will allow the user (Fund Manager) to:
1. **View Portfolios:** See a list of current client portfolios and their respective clients.
2. **Execute Trades:** A form in the Swing UI to place a new trade of equities (BUY/SELL) by selecting a `portfolio_id`, `ticker`, `shares`, and `price`.
3. **Recent Transactions:** View a real-time list of historical buy/sell records for analysis.

I'll build the Java application using **Simple MVC Architecture**:
- **Model:** `DatabaseConnection.java` (JDBC logic), `Trade.java` (Data object).
- **View:** `Dashboard.java` (A clean Java Swing UI with standard Java components).
- **Controller:** `AppController.java` (Routes Actions from View to Model).
The database configuration will use port `8889` and password `root` as requested.

## Three Simple Triggers Proposed
To satisfy the database conditions and appropriate actions requirement, here are three triggers I plan to implement:

1. **`Enforce_Sufficient_Shares_Sell` (BEFORE INSERT on `Transactions`)**
   - **Condition:** If the user places a 'SELL' trade.
   - **Action:** Queries the database to sum all previous BUYs minus SELLs for that specific `(portfolio_id, ticker)`. If the user is trying to sell more shares than they currently own, it raises an SQL exception (`SIGNAL SQLSTATE '45000'`) and the Java UI will catch and display "Insufficient shares to sell."

2. **`Audit_Large_Trades` (AFTER INSERT on `Transactions`)**
   - **Condition:** Checks if `(NEW.shares * NEW.price_per_share) > 100,000`.
   - **Action:** Automatically inserts a record into a new `ComplianceAlerts` table (which we will create) so management can be notified of unusually large equity trades.

3. **`Prevent_Active_Stock_Deletion` (BEFORE DELETE on `StocksMaster`)**
   - **Condition:** If an admin tries to delete a stock ticker from the master list.
   - **Action:** Checks if the ticker exists in the `Transactions` table. If any portfolio holds transaction history for it, the trigger aborts the deletion to preserve the historical audit trail.

Please let me know if these triggers and this application scope look good to you, and we will proceed with creating the Java files and executing the SQL!
