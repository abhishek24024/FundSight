
INSERT INTO StocksMaster (ticker, company_name, sector, market_cap_category) VALUES
('AAPL', 'Apple Inc.', 'Technology', 'Large'),
('MSFT', 'Microsoft Corp.', 'Technology', 'Large'),
('TSLA', 'Tesla Inc.', 'Consumer Discretionary', 'Large'),
('JNJ', 'Johnson & Johnson', 'Healthcare', 'Large'),
('XOM', 'Exxon Mobil Corp.', 'Energy', 'Large'),
('JPM', 'JPMorgan Chase & Co.', 'Financials', 'Large'),
('FSLR', 'First Solar Inc.', 'Technology', 'Mid'),
('ETSY', 'Etsy, Inc.', 'Consumer Discretionary', 'Mid'),
('WDAY', 'Workday, Inc.', 'Technology', 'Large'),
('RUN', 'Sunrun Inc.', 'Energy', 'Small');


INSERT INTO Clients (client_id, name, email) VALUES
(1, 'Alice Smith', 'alice.smith@example.com'),
(2, 'Bob Johnson', 'bjohnson.invest@example.com'),
(3, 'Charlie Davis', 'cdavis99@example.com');


INSERT INTO Portfolios (portfolio_id, client_id, portfolio_name) VALUES
(101, 1, 'Alice - Aggressive Growth'),
(102, 1, 'Alice - Safe Dividend'),
(103, 2, 'Bob - Tech Focus'),
(104, 3, 'Charlie - Balanced Fund');


INSERT INTO FundamentalMetrics (ticker, pe_ratio, beta, div_per_share) VALUES
('AAPL', 28.50, 1.25, 0.96),
('MSFT', 35.20, 1.10, 3.00),
('TSLA', 45.80, 2.10, 0.00),
('JNJ', 15.40, 0.55, 4.76),
('XOM', 12.10, 1.05, 3.80),
('JPM', 11.50, 1.15, 4.20),
('FSLR', 18.20, 1.60, 0.00),
('ETSY', 22.10, 1.80, 0.00),
('WDAY', 40.50, 1.35, 0.00),
('RUN', NULL, 2.40, 0.00);




INSERT INTO Transactions (tx_id, portfolio_id, ticker, tx_type, shares, price_per_share, tx_date) VALUES

(5001, 101, 'TSLA', 'BUY', 50, 200.00, '2025-01-15'),
(5002, 101, 'AAPL', 'BUY', 100, 175.50, '2025-02-10'),
(5003, 101, 'TSLA', 'SELL', 20, 250.00, '2025-06-01'),
(5004, 101, 'FSLR', 'BUY', 200, 140.00, '2025-08-20'),
(5005, 101, 'RUN', 'BUY', 500, 15.50, '2025-09-10'),


(5006, 102, 'JNJ', 'BUY', 150, 155.00, '2025-01-20'),
(5007, 102, 'XOM', 'BUY', 200, 105.00, '2025-03-15'),
(5008, 102, 'JPM', 'BUY', 100, 145.00, '2025-04-10'),


(5009, 103, 'MSFT', 'BUY', 150, 350.00, '2025-02-01'),
(5010, 103, 'AAPL', 'BUY', 200, 180.00, '2025-02-15'),
(5011, 103, 'WDAY', 'BUY', 100, 260.00, '2025-05-22'),
(5012, 103, 'AAPL', 'BUY', 50, 170.00, '2025-10-01'),


(5013, 104, 'MSFT', 'BUY', 50, 360.00, '2025-03-01'),
(5014, 104, 'JNJ', 'BUY', 100, 150.00, '2025-04-05'),
(5015, 104, 'ETSY', 'BUY', 300, 65.00, '2025-07-11'),
(5016, 104, 'ETSY', 'SELL', 300, 55.00, '2025-11-20');