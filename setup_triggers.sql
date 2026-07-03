-- Add AUTO_INCREMENT to Transactions if it doesn't have it (makes inserts much easier)
ALTER TABLE Transactions MODIFY tx_id INT AUTO_INCREMENT;

-- Create ComplianceAlerts table for our triggers
CREATE TABLE IF NOT EXISTS ComplianceAlerts (
    alert_id INT AUTO_INCREMENT PRIMARY KEY,
    tx_id INT,
    alert_message VARCHAR(255),
    alert_date DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Drop triggers if they exist so we can re-run this file safely
DROP TRIGGER IF EXISTS Enforce_Sufficient_Shares_Sell;
DROP TRIGGER IF EXISTS Audit_Large_Trades;
DROP TRIGGER IF EXISTS Prevent_Active_Stock_Deletion;

DELIMITER $$

-- 1. Enforce sufficient shares
CREATE TRIGGER Enforce_Sufficient_Shares_Sell
BEFORE INSERT ON Transactions
FOR EACH ROW
BEGIN
    DECLARE total_bought INT DEFAULT 0;
    DECLARE total_sold INT DEFAULT 0;
    DECLARE net_shares INT DEFAULT 0;

    IF NEW.tx_type = 'SELL' THEN
        SELECT COALESCE(SUM(shares), 0) INTO total_bought
        FROM Transactions
        WHERE portfolio_id = NEW.portfolio_id AND ticker = NEW.ticker AND tx_type = 'BUY';

        SELECT COALESCE(SUM(shares), 0) INTO total_sold
        FROM Transactions
        WHERE portfolio_id = NEW.portfolio_id AND ticker = NEW.ticker AND tx_type = 'SELL';

        SET net_shares = total_bought - total_sold;

        IF NEW.shares > net_shares THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Insufficient shares to sell.';
        END IF;
    END IF;
END $$


CREATE TRIGGER Audit_Large_Trades
AFTER INSERT ON Transactions
FOR EACH ROW
BEGIN
    IF (NEW.shares * NEW.price_per_share) > 100000 THEN
        INSERT INTO ComplianceAlerts (tx_id, alert_message)
        VALUES (NEW.tx_id, 'High value trade detected over $100,000 threshold.');
    END IF;
END $$

-- 3. Prevent Active Stock Deletion
CREATE TRIGGER Prevent_Active_Stock_Deletion
BEFORE DELETE ON StocksMaster
FOR EACH ROW
BEGIN
    DECLARE tx_count INT DEFAULT 0;
    SELECT COUNT(*) INTO tx_count FROM Transactions WHERE ticker = OLD.ticker;

    IF tx_count > 0 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Cannot delete stock: Active transactions exist.';
    END IF;
END $$

DELIMITER ;
