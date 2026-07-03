SELECT C.name, P.portfolio_name
FROM Clients C
JOIN Portfolios P ON C.client_id = P.client_id;