SELECT
    ticker,
    SUM(CASE WHEN tx_type = 'BUY' THEN shares ELSE -shares END) AS net_shares
FROM Transactions
WHERE portfolio_id = 104
GROUP BY ticker
HAVING SUM(CASE WHEN tx_type = 'BUY' THEN shares ELSE -shares END) > 0;