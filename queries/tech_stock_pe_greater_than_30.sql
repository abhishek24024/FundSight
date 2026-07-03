SELECT S.ticker, S.company_name, F.pe_ratio
FROM StocksMaster S
JOIN FundamentalMetrics F ON S.ticker = F.ticker
WHERE S.sector = 'Technology' AND F.pe_ratio > 30.00;