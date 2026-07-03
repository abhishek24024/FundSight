const express = require('express');
const path = require('path');
const pool = require('./db');

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ───────────────── DASHBOARD STATS ─────────────────
app.get('/api/stats', async (req, res) => {
    try {
        const [[clients]] = await pool.query('SELECT COUNT(*) as c FROM Clients');
        const [[portfolios]] = await pool.query('SELECT COUNT(*) as c FROM Portfolios');
        const [[stocks]] = await pool.query('SELECT COUNT(*) as c FROM StocksMaster');
        const [[txns]] = await pool.query('SELECT COUNT(*) as c FROM Transactions');
        const [[inv]] = await pool.query(`SELECT COALESCE(SUM(CASE WHEN tx_type='BUY' THEN shares*price_per_share ELSE -shares*price_per_share END),0) as total FROM Transactions`);
        const [recent] = await pool.query(`SELECT t.tx_id, t.portfolio_id, p.portfolio_name, t.ticker, t.tx_type, t.shares, t.price_per_share, t.tx_date FROM Transactions t JOIN Portfolios p ON t.portfolio_id=p.portfolio_id ORDER BY t.tx_date DESC LIMIT 5`);
        res.json({ clients: clients.c, portfolios: portfolios.c, stocks: stocks.c, transactions: txns.c, totalInvested: inv.total, recent });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// ───────────────── PORTFOLIOS LIST ─────────────────
app.get('/api/portfolios', async (req, res) => {
    try {
        const [rows] = await pool.query(`
            SELECT p.portfolio_id, c.name as client_name, p.portfolio_name,
                (SELECT COALESCE(SUM(CASE WHEN t.tx_type='BUY' THEN t.shares*t.price_per_share ELSE -t.shares*t.price_per_share END),0)
                 FROM Transactions t WHERE t.portfolio_id=p.portfolio_id) as total_invested,
                (SELECT COUNT(DISTINCT t.ticker) FROM Transactions t WHERE t.portfolio_id=p.portfolio_id) as stock_count
            FROM Portfolios p JOIN Clients c ON p.client_id=c.client_id`);
        res.json(rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// ───────────────── PORTFOLIO DETAIL + METRICS ─────────────────
app.get('/api/portfolios/:id', async (req, res) => {
    try {
        const id = req.params.id;
        // Portfolio info
        const [[info]] = await pool.query(`SELECT p.portfolio_id, p.portfolio_name, c.name as client_name, c.email FROM Portfolios p JOIN Clients c ON p.client_id=c.client_id WHERE p.portfolio_id=?`, [id]);
        if (!info) return res.status(404).json({ error: 'Portfolio not found' });

        // Holdings
        const [holdingsRaw] = await pool.query(`
            SELECT t.ticker, s.company_name, s.sector, s.market_cap_category,
                SUM(CASE WHEN t.tx_type='BUY' THEN t.shares ELSE 0 END) as total_bought,
                SUM(CASE WHEN t.tx_type='SELL' THEN t.shares ELSE 0 END) as total_sold,
                SUM(CASE WHEN t.tx_type='BUY' THEN t.shares ELSE -t.shares END) as net_shares,
                SUM(CASE WHEN t.tx_type='BUY' THEN t.shares*t.price_per_share ELSE 0 END) /
                    NULLIF(SUM(CASE WHEN t.tx_type='BUY' THEN t.shares ELSE 0 END),0) as avg_buy_price,
                f.pe_ratio, f.beta, f.div_per_share
            FROM Transactions t
            JOIN StocksMaster s ON t.ticker=s.ticker
            LEFT JOIN FundamentalMetrics f ON t.ticker=f.ticker
            WHERE t.portfolio_id=?
            GROUP BY t.ticker, s.company_name, s.sector, s.market_cap_category, f.pe_ratio, f.beta, f.div_per_share`, [id]);

        const holdings = holdingsRaw.filter(h => h.net_shares > 0).map(h => {
            const value = h.net_shares * h.avg_buy_price;
            return { ...h, holding_value: Math.round(value * 100) / 100 };
        });
        const totalValue = holdings.reduce((s, h) => s + h.holding_value, 0);

        // Compute metrics
        let weightedPE = 0, peBase = 0, weightedBeta = 0, betaBase = 0, totalDividends = 0;
        const sectorMap = {}, capMap = {};
        holdings.forEach(h => {
            const w = h.holding_value;
            if (h.pe_ratio) { weightedPE += w * h.pe_ratio; peBase += w; }
            if (h.beta) { weightedBeta += w * h.beta; betaBase += w; }
            totalDividends += h.net_shares * (h.div_per_share || 0);
            sectorMap[h.sector] = (sectorMap[h.sector] || 0) + w;
            capMap[h.market_cap_category] = (capMap[h.market_cap_category] || 0) + w;
        });
        const hhi = holdings.reduce((s, h) => { const pct = (h.holding_value / totalValue) * 100; return s + pct * pct; }, 0);

        // Win/Loss from sells
        const [sells] = await pool.query(`
            SELECT t.ticker, t.shares as sold_shares, t.price_per_share as sell_price,
                (SELECT SUM(t2.shares*t2.price_per_share)/SUM(t2.shares) FROM Transactions t2
                 WHERE t2.portfolio_id=t.portfolio_id AND t2.ticker=t.ticker AND t2.tx_type='BUY' AND t2.tx_date<=t.tx_date) as avg_cost
            FROM Transactions t WHERE t.portfolio_id=? AND t.tx_type='SELL'`, [id]);
        const wins = sells.filter(s => s.sell_price > s.avg_cost).length;
        const losses = sells.length - wins;

        // Transaction history for this portfolio
        const [txHistory] = await pool.query(`SELECT tx_id, ticker, tx_type, shares, price_per_share, tx_date FROM Transactions WHERE portfolio_id=? ORDER BY tx_date DESC`, [id]);

        res.json({
            info, holdings, totalValue: Math.round(totalValue * 100) / 100,
            metrics: {
                weightedPE: peBase ? Math.round((weightedPE / peBase) * 100) / 100 : null,
                weightedBeta: betaBase ? Math.round((weightedBeta / betaBase) * 100) / 100 : null,
                totalDividends: Math.round(totalDividends * 100) / 100,
                hhi: Math.round(hhi),
                sectorAllocation: Object.entries(sectorMap).map(([k, v]) => ({ sector: k, value: v, pct: Math.round((v / totalValue) * 10000) / 100 })),
                capDistribution: Object.entries(capMap).map(([k, v]) => ({ cap: k, value: v, pct: Math.round((v / totalValue) * 10000) / 100 })),
                winLoss: { total: sells.length, wins, losses, ratio: sells.length ? Math.round((wins / sells.length) * 10000) / 100 : null }
            },
            txHistory
        });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// ───────────────── EXECUTE TRADE (with transaction) ─────────────────
app.post('/api/trade', async (req, res) => {
    const conn = await pool.getConnection();
    try {
        const { portfolio_id, ticker, tx_type, shares, price_per_share } = req.body;
        await conn.beginTransaction();
        const [result] = await conn.execute('INSERT INTO Transactions (portfolio_id, ticker, tx_type, shares, price_per_share) VALUES (?,?,?,?,?)',
            [portfolio_id, ticker, tx_type, parseInt(shares), parseFloat(price_per_share)]);
        await conn.commit();
        res.json({ success: true, tx_id: result.insertId, message: `Trade executed: ${tx_type} ${shares} shares of ${ticker}` });
    } catch (e) {
        await conn.rollback();
        const msg = e.sqlState === '45000' ? e.message : `SQL Error: ${e.message}`;
        res.status(400).json({ success: false, error: msg, sqlState: e.sqlState });
    } finally { conn.release(); }
});

// ───────────────── TRANSACTIONS LIST ─────────────────
app.get('/api/transactions', async (req, res) => {
    try {
        const [rows] = await pool.query(`SELECT t.tx_id, t.portfolio_id, p.portfolio_name, c.name as client_name, t.ticker, s.company_name, t.tx_type, t.shares, t.price_per_share, t.tx_date
            FROM Transactions t JOIN Portfolios p ON t.portfolio_id=p.portfolio_id JOIN Clients c ON p.client_id=c.client_id JOIN StocksMaster s ON t.ticker=s.ticker ORDER BY t.tx_date DESC`);
        res.json(rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// ───────────────── STOCKS ─────────────────
app.get('/api/stocks', async (req, res) => {
    try {
        const [rows] = await pool.query(`SELECT s.*, f.pe_ratio, f.beta, f.div_per_share FROM StocksMaster s LEFT JOIN FundamentalMetrics f ON s.ticker=f.ticker ORDER BY s.ticker`);
        res.json(rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/stocks/:ticker', async (req, res) => {
    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();
        await conn.execute('DELETE FROM FundamentalMetrics WHERE ticker=?', [req.params.ticker]);
        await conn.execute('DELETE FROM StocksMaster WHERE ticker=?', [req.params.ticker]);
        await conn.commit();
        res.json({ success: true, message: `Stock ${req.params.ticker} deleted.` });
    } catch (e) {
        await conn.rollback();
        const msg = e.sqlState === '45000' ? e.message : `SQL Error: ${e.message}`;
        res.status(400).json({ success: false, error: msg });
    } finally { conn.release(); }
});

// ───────────────── STOCK UPDATE/ADD ─────────────────
app.put('/api/stocks/:ticker', async (req, res) => {
    const conn = await pool.getConnection();
    try {
        const { company_name, sector, market_cap_category, pe_ratio, beta, div_per_share } = req.body;
        await conn.beginTransaction();
        await conn.execute('UPDATE StocksMaster SET company_name=?, sector=?, market_cap_category=? WHERE ticker=?',
            [company_name, sector, market_cap_category, req.params.ticker]);
        await conn.execute(`INSERT INTO FundamentalMetrics (ticker,pe_ratio,beta,div_per_share) VALUES (?,?,?,?)
            ON DUPLICATE KEY UPDATE pe_ratio=VALUES(pe_ratio), beta=VALUES(beta), div_per_share=VALUES(div_per_share)`,
            [req.params.ticker, pe_ratio||null, beta||null, div_per_share||null]);
        await conn.commit();
        res.json({ success: true, message: `Stock ${req.params.ticker} updated.` });
    } catch (e) { await conn.rollback(); res.status(400).json({ success:false, error:e.message }); }
    finally { conn.release(); }
});

app.post('/api/stocks', async (req, res) => {
    const conn = await pool.getConnection();
    try {
        const { ticker, company_name, sector, market_cap_category, pe_ratio, beta, div_per_share } = req.body;
        await conn.beginTransaction();
        await conn.execute('INSERT INTO StocksMaster (ticker,company_name,sector,market_cap_category) VALUES (?,?,?,?)',
            [ticker, company_name, sector, market_cap_category]);
        await conn.execute('INSERT INTO FundamentalMetrics (ticker,pe_ratio,beta,div_per_share) VALUES (?,?,?,?)',
            [ticker, pe_ratio||null, beta||null, div_per_share||null]);
        await conn.commit();
        res.json({ success: true, message: `Stock ${ticker} added.` });
    } catch (e) { await conn.rollback(); res.status(400).json({ success:false, error:e.message }); }
    finally { conn.release(); }
});

// ───────────────── COMPLIANCE ALERTS ─────────────────
app.get('/api/compliance', async (req, res) => {
    try {
        const [rows] = await pool.query(`SELECT ca.*, t.portfolio_id, t.ticker, t.tx_type, t.shares, t.price_per_share FROM ComplianceAlerts ca LEFT JOIN Transactions t ON ca.tx_id=t.tx_id ORDER BY ca.alert_date DESC`);
        res.json(rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// ───────────────── CONCURRENCY LAB ─────────────────

// Scenario 1: Atomic multi-trade transaction
app.post('/api/concurrency/atomic', async (req, res) => {
    const log = [];
    const conn = await pool.getConnection();
    try {
        log.push({ step: 1, sql: 'BEGIN', status: 'ok', detail: 'Transaction started' });
        await conn.beginTransaction();

        log.push({ step: 2, sql: "INSERT INTO Transactions (portfolio_id, ticker, tx_type, shares, price_per_share) VALUES (103,'AAPL','BUY',10,190.00)", status: 'running' });
        const [r1] = await conn.execute("INSERT INTO Transactions (portfolio_id, ticker, tx_type, shares, price_per_share) VALUES (103,'AAPL','BUY',10,190.00)");
        log[log.length - 1].status = 'ok'; log[log.length - 1].detail = `Inserted tx_id=${r1.insertId}`;
        const id1 = r1.insertId;

        log.push({ step: 3, sql: "INSERT INTO Transactions (portfolio_id, ticker, tx_type, shares, price_per_share) VALUES (103,'MSFT','BUY',5,380.00)", status: 'running' });
        const [r2] = await conn.execute("INSERT INTO Transactions (portfolio_id, ticker, tx_type, shares, price_per_share) VALUES (103,'MSFT','BUY',5,380.00)");
        log[log.length - 1].status = 'ok'; log[log.length - 1].detail = `Inserted tx_id=${r2.insertId}`;
        const id2 = r2.insertId;

        log.push({ step: 4, sql: 'COMMIT', status: 'ok', detail: 'Both trades committed atomically' });
        await conn.commit();

        const [verify] = await conn.execute('SELECT tx_id, ticker, shares, price_per_share FROM Transactions WHERE tx_id IN (?,?)', [id1, id2]);
        log.push({ step: 5, sql: `SELECT ... WHERE tx_id IN (${id1},${id2})`, status: 'ok', detail: `Verified: ${verify.length} rows exist in DB`, data: verify });

        // Cleanup
        await conn.execute('DELETE FROM Transactions WHERE tx_id IN (?,?)', [id1, id2]);
        log.push({ step: 6, sql: 'DELETE demo rows (cleanup)', status: 'ok', detail: 'Demo data cleaned up' });

        res.json({ title: 'Atomic Transaction (COMMIT)', success: true, log });
    } catch (e) {
        await conn.rollback();
        log.push({ step: log.length + 1, sql: 'ROLLBACK', status: 'error', detail: e.message });
        res.json({ title: 'Atomic Transaction', success: false, log });
    } finally { conn.release(); }
});

// Scenario 2: LIVE RACE — Deadlock via SERIALIZABLE isolation
// Two browser tabs both SELECT (shared lock) then UPDATE same row → deadlock!
app.post('/api/concurrency/race', async (req, res) => {
    const log = [];
    const conn = await pool.getConnection();
    try {
        const [[orig]] = await pool.query("SELECT pe_ratio FROM FundamentalMetrics WHERE ticker='AAPL'");
        const originalPE = orig.pe_ratio;

        await conn.execute('SET SESSION TRANSACTION ISOLATION LEVEL SERIALIZABLE');
        await conn.beginTransaction();
        log.push({ step: 1, sql: 'SET TRANSACTION ISOLATION LEVEL SERIALIZABLE; BEGIN;', status: 'ok', detail: 'SERIALIZABLE — all SELECTs acquire SHARED locks' });

        const [[reading]] = await conn.execute("SELECT pe_ratio FROM FundamentalMetrics WHERE ticker='AAPL'");
        log.push({ step: 2, sql: "SELECT pe_ratio FROM FundamentalMetrics WHERE ticker='AAPL'", status: 'ok', detail: `Read P/E = ${reading.pe_ratio} — SHARED lock acquired on this row` });

        log.push({ step: 3, sql: '-- Waiting 5 seconds...', status: 'ok', detail: '⏳ Holding shared lock… open another tab and click Start Transaction NOW!' });
        await new Promise(r => setTimeout(r, 5000));

        const newPE = (Number(reading.pe_ratio) + 0.01).toFixed(2);
        log.push({ step: 4, sql: `UPDATE FundamentalMetrics SET pe_ratio=${newPE} WHERE ticker='AAPL'`, status: 'running', detail: 'Requesting EXCLUSIVE lock to write…' });
        await conn.execute('UPDATE FundamentalMetrics SET pe_ratio=? WHERE ticker=?', [newPE, 'AAPL']);
        log[log.length-1].status = 'ok'; log[log.length-1].detail = `Exclusive lock acquired! Updated P/E → ${newPE}`;

        await conn.commit();
        log.push({ step: 5, sql: 'COMMIT', status: 'ok', detail: '✅ This transaction WON the race!' });

        // Reset data & isolation
        await conn.execute('UPDATE FundamentalMetrics SET pe_ratio=? WHERE ticker=?', [originalPE, 'AAPL']);
        await conn.execute('SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ');
        log.push({ step: 6, sql: `Reset pe_ratio → ${originalPE} (cleanup)`, status: 'ok', detail: 'Data restored to original' });

        res.json({ title: 'COMMIT ✅ — This Transaction Won', success: true, committed: true, log });
    } catch (e) {
        try { await conn.rollback(); } catch (_) {}
        const isDL = e.errno === 1213;
        log.push({ step: log.length+1, sql: isDL ? '❌ DEADLOCK → ROLLBACK' : 'ROLLBACK', status: 'error',
            detail: isDL
                ? 'MySQL detected a DEADLOCK: both transactions held SHARED locks and both needed EXCLUSIVE locks on the same row. This transaction was chosen as the victim — all changes rolled back.'
                : `Error: ${e.message}` });
        try { await conn.execute('SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ'); } catch (_) {}
        res.json({ title: 'ROLLBACK 🔴 — Deadlock Victim', success: false, committed: false, log });
    } finally { conn.release(); }
});

// Scenario 3: Dirty Read (READ UNCOMMITTED)
app.post('/api/concurrency/dirty-read', async (req, res) => {
    const log = [];
    const connA = await pool.getConnection();
    const connB = await pool.getConnection();
    try {
        // Save original
        const [[orig]] = await pool.query("SELECT pe_ratio FROM FundamentalMetrics WHERE ticker='AAPL'");
        const originalPE = orig.pe_ratio;

        await connA.beginTransaction();
        log.push({ step: 1, sql: '[Conn A] BEGIN', status: 'ok', detail: 'Connection A starts transaction' });

        await connA.execute("UPDATE FundamentalMetrics SET pe_ratio=999.99 WHERE ticker='AAPL'");
        log.push({ step: 2, sql: "[Conn A] UPDATE FundamentalMetrics SET pe_ratio=999.99 WHERE ticker='AAPL'", status: 'warn', detail: `Changed P/E from ${originalPE} to 999.99 (NOT COMMITTED YET)` });

        await connB.execute("SET SESSION TRANSACTION ISOLATION LEVEL READ UNCOMMITTED");
        await connB.beginTransaction();
        log.push({ step: 3, sql: '[Conn B] SET ISOLATION = READ UNCOMMITTED; BEGIN', status: 'ok', detail: 'Connection B uses READ UNCOMMITTED' });

        const [[dirty]] = await connB.execute("SELECT pe_ratio FROM FundamentalMetrics WHERE ticker='AAPL'");
        log.push({ step: 4, sql: "[Conn B] SELECT pe_ratio FROM FundamentalMetrics WHERE ticker='AAPL'", status: 'error', detail: `Read P/E = ${dirty.pe_ratio} ← DIRTY READ! This value was NEVER committed!` });

        await connA.rollback();
        log.push({ step: 5, sql: '[Conn A] ROLLBACK', status: 'ok', detail: `Connection A rolled back. P/E restored to ${originalPE}` });

        const [[clean]] = await connB.execute("SELECT pe_ratio FROM FundamentalMetrics WHERE ticker='AAPL'");
        log.push({ step: 6, sql: "[Conn B] SELECT pe_ratio again", status: 'ok', detail: `Now reads P/E = ${clean.pe_ratio} (original value). The 999.99 was phantom data!` });

        await connB.commit();
        // Reset isolation
        await connB.execute("SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ");
        res.json({ title: 'Dirty Read Problem (READ UNCOMMITTED)', success: true, log });
    } catch (e) {
        try { await connA.rollback(); } catch (_) {}
        try { await connB.rollback(); await connB.execute("SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ"); } catch (_) {}
        log.push({ step: log.length + 1, sql: 'ERROR', status: 'error', detail: e.message });
        res.json({ title: 'Dirty Read', success: false, log });
    } finally { connA.release(); connB.release(); }
});

// Scenario 4: Proper isolation prevents dirty read
app.post('/api/concurrency/isolation', async (req, res) => {
    const log = [];
    const connA = await pool.getConnection();
    const connB = await pool.getConnection();
    try {
        const [[orig]] = await pool.query("SELECT pe_ratio FROM FundamentalMetrics WHERE ticker='AAPL'");
        const originalPE = orig.pe_ratio;

        await connA.beginTransaction();
        log.push({ step: 1, sql: '[Conn A] BEGIN', status: 'ok', detail: 'Connection A starts transaction' });

        await connA.execute("UPDATE FundamentalMetrics SET pe_ratio=999.99 WHERE ticker='AAPL'");
        log.push({ step: 2, sql: "[Conn A] UPDATE pe_ratio=999.99 (NOT COMMITTED)", status: 'warn', detail: `Changed P/E to 999.99 but NOT committed` });

        await connB.execute("SET SESSION TRANSACTION ISOLATION LEVEL READ COMMITTED");
        await connB.beginTransaction();
        log.push({ step: 3, sql: '[Conn B] SET ISOLATION = READ COMMITTED; BEGIN', status: 'ok', detail: 'Connection B uses READ COMMITTED (safe isolation)' });

        const [[safe]] = await connB.execute("SELECT pe_ratio FROM FundamentalMetrics WHERE ticker='AAPL'");
        log.push({ step: 4, sql: "[Conn B] SELECT pe_ratio FROM FundamentalMetrics WHERE ticker='AAPL'", status: 'ok', detail: `Read P/E = ${safe.pe_ratio} ← CORRECT! Dirty data not visible.` });

        await connA.rollback();
        log.push({ step: 5, sql: '[Conn A] ROLLBACK', status: 'ok', detail: 'Connection A rolled back' });
        await connB.commit();
        await connB.execute("SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ");

        res.json({ title: 'Proper Isolation (READ COMMITTED)', success: true, log });
    } catch (e) {
        try { await connA.rollback(); } catch (_) {}
        try { await connB.rollback(); await connB.execute("SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ"); } catch (_) {}
        log.push({ step: log.length + 1, sql: 'ERROR', status: 'error', detail: e.message });
        res.json({ title: 'Isolation', success: false, log });
    } finally { connA.release(); connB.release(); }
});

// ───────────────── DROPDOWN DATA ─────────────────
app.get('/api/dropdown/portfolios', async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT portfolio_id, portfolio_name FROM Portfolios');
        res.json(rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});
app.get('/api/dropdown/tickers', async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT ticker FROM StocksMaster ORDER BY ticker');
        res.json(rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// ───────────────── START ─────────────────
app.listen(PORT, () => {
    console.log(`\n  🚀 FundSight is running at http://localhost:${PORT}\n`);
});
