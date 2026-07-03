SELECT ticker FROM Transactions WHERE portfolio_id = 101
INTERSECT
SELECT ticker FROM Transactions WHERE portfolio_id = 103;