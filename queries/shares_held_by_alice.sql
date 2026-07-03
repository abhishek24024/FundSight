SELECT
    ticker,
    SUM(CASE WHEN tx_type = 'BUY' THEN shares ELSE -shares END) AS net_shares
FROM Transactions
WHERE portfolio_id = 101
GROUP BY ticker;