SELECT
    P.portfolio_name,
    SUM( (CASE WHEN T.tx_type = 'BUY' THEN T.shares ELSE -T.shares END) * F.div_per_share ) AS annual_dividend_income
FROM Transactions T
JOIN Portfolios P ON T.portfolio_id = P.portfolio_id
JOIN FundamentalMetrics F ON T.ticker = F.ticker
WHERE P.portfolio_id = 102
GROUP BY P.portfolio_name;