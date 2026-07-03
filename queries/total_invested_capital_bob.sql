SELECT
    portfolio_id,
    SUM(shares * price_per_share) AS total_invested_capital
FROM Transactions
WHERE portfolio_id = 103 AND tx_type = 'BUY'
GROUP BY portfolio_id;