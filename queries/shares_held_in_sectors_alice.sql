SELECT
    S.sector,
    COUNT(DISTINCT T.ticker) as unique_stocks_held
FROM Transactions T
JOIN StocksMaster S ON T.ticker = S.ticker
WHERE T.portfolio_id = 101
GROUP BY S.sector;