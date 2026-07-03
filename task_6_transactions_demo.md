# Task 6: Transactions and Concurrency Demonstration
# FundSight Web App — http://localhost:3000

## Objective

Demonstrate database transactions (atomicity) and concurrency conflicts
using the FundSight web application in multiple browser tabs.


## Part A: Atomicity Demonstration (All-or-Nothing)

Every trade in the app runs inside: BEGIN → INSERT → COMMIT (or ROLLBACK on error).
A database trigger "Enforce_Sufficient_Shares_Sell" prevents selling more shares
than a portfolio owns. When it fires, the entire transaction is rolled back.

### Steps

1. Open http://localhost:3000
2. Go to Portfolios → click "Charlie - Balanced Fund" (Portfolio 104)
3. Note the holdings. Charlie has:
   - MSFT: 50 shares
   - JNJ: 100 shares
4. Go to Execute Trade
5. Fill the form:
   - Portfolio: Charlie - Balanced Fund
   - Ticker: MSFT
   - Action: SELL
   - Shares: 9999
   - Price: $350.00
6. Click Execute Trade
7. RESULT: Red error → "Insufficient shares to sell."
   The trigger fired. The app caught the error and issued ROLLBACK.
8. Go back to Portfolios → Charlie - Balanced Fund
9. VERIFY: Charlie still has exactly 50 shares of MSFT. Nothing changed.

### What this proves

The INSERT was valid SQL, but the trigger rejected it. Because it was
inside a BEGIN/ROLLBACK block, the database state is unchanged.
This is ATOMICITY — the transaction is all-or-nothing.


## Part B: Concurrency — Lost Update Problem

Two users (two browser tabs) edit the same stock at the same time.
One user's change is silently overwritten.

### Steps

1. Open TWO browser tabs, both at http://localhost:3000
2. In BOTH tabs, go to Stocks Master
3. In BOTH tabs, click the "Edit" button on AAPL

   Both tabs now show the Edit modal with the SAME data:
   - P/E Ratio: 28.50
   - Beta: 1.25

4. In TAB 1: Change P/E Ratio to 35.00 → click "Update Stock"
   Tab 1 shows success: "Stock AAPL updated."

5. In TAB 2: The modal STILL shows the old P/E of 28.50 (stale data)
   Change P/E Ratio to 20.00 → click "Update Stock"
   Tab 2 shows success: "Stock AAPL updated."

6. Refresh Stocks Master in either tab.
   RESULT: P/E is 20.00

   Tab 1's update (35.00) has been silently LOST.
   Tab 2 overwrote it because it was working with stale data.

### What this proves

Both users read the same value (28.50). Both submitted updates without
knowing the other had already changed it. The last write wins and the
first update is lost. This is the LOST UPDATE concurrency problem.


## Part C: Fixing the Conflict — Trigger-Based Protection

The trade system already solves this problem. The "Enforce_Sufficient_Shares_Sell"
trigger does a LIVE database check at execution time (not based on stale reads).

### Steps

1. Open TWO browser tabs, both at http://localhost:3000
2. Go to Portfolios → "Alice - Aggressive Growth" (Portfolio 101)
3. Note that Alice owns 100 shares of AAPL (from seed data, may vary)

4. In BOTH tabs, go to Execute Trade
5. In BOTH tabs, fill the SAME trade:
   - Portfolio: Alice - Aggressive Growth
   - Ticker: AAPL
   - Action: SELL
   - Shares: 80
   - Price: $200.00

6. In TAB 1: Click Execute Trade
   SUCCESS: "Trade executed: SELL 80 shares of AAPL"
   Alice now has 20 shares of AAPL remaining.

7. In TAB 2: Click Execute Trade (same SELL 80)
   ERROR: "Insufficient shares to sell."
   The trigger checked the LIVE database (not the stale UI value)
   and saw only 20 shares remaining. It rejected the second SELL.

8. Go to Portfolios → Alice - Aggressive Growth
   VERIFY: Alice has 20 shares of AAPL (not negative 60).

### What this proves

Even though both users saw "100 shares" in the UI and both tried to sell 80,
the database trigger acts as a real-time guard. It prevents the conflict because
it reads the CURRENT state inside the transaction, not the stale value from
the UI. This is equivalent to using SELECT ... FOR UPDATE — the trigger
ensures consistency regardless of what the client-side shows.

The difference from Part B: Stock edits have NO such protection (raw UPDATE),
so the last write wins. Trades HAVE protection (trigger checks live data),
so invalid operations are rejected. This demonstrates WHY transaction-level
locking and validation matter.


## Summary

| Part | Problem              | Demo Method                          | Result                       |
|------|----------------------|--------------------------------------|------------------------------|
| A    | Atomicity            | SELL more than owned via UI          | ROLLBACK, nothing changed    |
| B    | Lost Update          | Edit same stock in two tabs          | Last write wins, first lost  |
| C    | Fix (live checking)  | SELL same shares in two tabs         | Second SELL rejected by trigger |
