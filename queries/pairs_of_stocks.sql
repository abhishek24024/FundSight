SELECT S1.ticker AS Stock_A, S2.ticker AS Stock_B, S1.sector
FROM StocksMaster S1
JOIN StocksMaster S2 ON S1.sector = S2.sector AND S1.ticker < S2.ticker;