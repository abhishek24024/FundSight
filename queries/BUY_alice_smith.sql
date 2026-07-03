SELECT T.tx_date, S.ticker, S.company_name, T.shares, T.price_per_share
FROM Clients C
JOIN Portfolios P ON C.client_id = P.client_id
JOIN Transactions T ON P.portfolio_id = T.portfolio_id
JOIN StocksMaster S ON T.ticker = S.ticker
WHERE C.name = 'Alice Smith' AND T.tx_type = 'BUY';