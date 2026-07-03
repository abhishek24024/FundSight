

CREATE TABLE StocksMaster (

    ticker VARCHAR(10) PRIMARY KEY,
    company_name VARCHAR(100) NOT NULL,
    sector VARCHAR(50) NOT NULL,
    market_cap_category VARCHAR(20) CHECK (market_cap_category IN ('Small', 'Mid', 'Large'))

);




CREATE TABLE Clients (

    client_id INT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE

);




CREATE TABLE Portfolios (

    portfolio_id INT PRIMARY KEY,
    client_id INT,
    portfolio_name VARCHAR(100),
    FOREIGN KEY (client_id) REFERENCES Clients(client_id)

);


CREATE TABLE Transactions (
    tx_id INT PRIMARY KEY,
    portfolio_id INT,
    ticker VARCHAR(10),
    tx_type VARCHAR(4) CHECK (tx_type IN ('BUY', 'SELL')),
    shares INT NOT NULL,
    price_per_share DECIMAL(12, 2) NOT NULL,
    tx_date DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (portfolio_id) REFERENCES Portfolios(portfolio_id),
    FOREIGN KEY (ticker) REFERENCES StocksMaster(ticker)

);



CREATE TABLE FundamentalMetrics (
    ticker VARCHAR(10) PRIMARY KEY,
    pe_ratio DECIMAL(10, 2),
    beta DECIMAL(10, 2),
    div_per_share DECIMAL(10, 2),
    FOREIGN KEY (ticker) REFERENCES StocksMaster(ticker)

);

