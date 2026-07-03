SELECT ticker, pe_ratio
FROM FundamentalMetrics
WHERE pe_ratio > (SELECT AVG(pe_ratio) FROM FundamentalMetrics WHERE pe_ratio IS NOT NULL);