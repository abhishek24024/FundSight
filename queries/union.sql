SELECT ticker FROM StocksMaster WHERE sector = 'Energy'
UNION
SELECT ticker FROM FundamentalMetrics WHERE beta > 2.0;

SELECT ticker FROM StocksMaster Where sector="Technology"
EXCEPT
SELECT ticker From TRANSACTION