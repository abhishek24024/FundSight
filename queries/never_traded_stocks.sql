SELECT ticker FROM StocksMaster
EXCEPT
SELECT ticker FROM Transactions;