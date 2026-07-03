SELECT
    S.market_cap_category,
    COUNT(DISTINCT T.ticker) as total_holdings
FROM Transactions T
JOIN StocksMaster S ON T.ticker = S.ticker
WHERE T.portfolio_id = 101
GROUP BY S.market_cap_category;