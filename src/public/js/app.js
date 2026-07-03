/* ═══════════════════════════════════════════════
   FundSight — SPA Router & View Loader
   ═══════════════════════════════════════════════ */

const mainContent = document.getElementById('main-content');
const navLinks = document.querySelectorAll('.nav-link');

// Utility: format currency
function fmtCurrency(n) { return '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function fmtPct(n) { return n.toFixed(2) + '%'; }

// Badge helpers
function typeBadge(t) { return `<span class="badge badge-${t === 'BUY' ? 'buy' : 'sell'}">${t}</span>`; }

// API helper
async function api(url, opts) {
    const res = await fetch(url, opts);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
}

// ── Route Map ──
const views = { dashboard: renderDashboard, portfolios: renderPortfolios, trade: renderTrade, transactions: renderTransactions, stocks: renderStocks, compliance: renderCompliance };
let currentPortfolioId = null; // for drill-down
let stockData = []; // cached for edit modal

function navigate(view) {
    const viewFn = views[view];
    if (!viewFn) return;
    mainContent.style.animation = 'none'; mainContent.offsetHeight; mainContent.style.animation = 'fadeIn 0.35s ease';
    navLinks.forEach(l => l.classList.toggle('active', l.dataset.view === view));
    viewFn();
}

// Hash routing
window.addEventListener('hashchange', () => {
    const hash = location.hash.slice(1) || 'dashboard';
    if (hash.startsWith('portfolio/')) { currentPortfolioId = hash.split('/')[1]; renderPortfolioDetail(currentPortfolioId); }
    else navigate(hash);
});
window.addEventListener('DOMContentLoaded', () => { const hash = location.hash.slice(1) || 'dashboard'; if (hash.startsWith('portfolio/')) { currentPortfolioId = hash.split('/')[1]; renderPortfolioDetail(currentPortfolioId); } else navigate(hash); });

// ═══════════════════ DASHBOARD ═══════════════════
async function renderDashboard() {
    mainContent.innerHTML = '<div class="loading-screen"><div class="spinner"></div></div>';
    try {
        const d = await api('/api/stats');
        mainContent.innerHTML = `
        <div class="page-header"><h1>Dashboard</h1><p>Overview of your FundSight system</p></div>
        <div class="stats-grid">
            <div class="stat-card"><div class="stat-label">Clients</div><div class="stat-value primary">${d.clients}</div></div>
            <div class="stat-card"><div class="stat-label">Portfolios</div><div class="stat-value primary">${d.portfolios}</div></div>
            <div class="stat-card"><div class="stat-label">Stocks Tracked</div><div class="stat-value warning">${d.stocks}</div></div>
            <div class="stat-card"><div class="stat-label">Total Transactions</div><div class="stat-value">${d.transactions}</div></div>
            <div class="stat-card"><div class="stat-label">Net Capital Deployed</div><div class="stat-value success">${fmtCurrency(d.totalInvested)}</div></div>
        </div>
        <div class="card"><div class="card-title">☰ Recent Transactions</div>
            <div class="table-wrap"><table><thead><tr><th>ID</th><th>Portfolio</th><th>Ticker</th><th>Type</th><th>Shares</th><th>Price</th><th>Date</th></tr></thead>
            <tbody>${d.recent.map(r => `<tr><td>${r.tx_id}</td><td>${r.portfolio_name}</td><td>${r.ticker}</td><td>${typeBadge(r.tx_type)}</td><td>${r.shares}</td><td>${fmtCurrency(r.price_per_share)}</td><td>${new Date(r.tx_date).toLocaleDateString()}</td></tr>`).join('')}</tbody></table></div>
        </div>`;
    } catch (e) { mainContent.innerHTML = `<div class="msg msg-error">Error: ${e.message}</div>`; }
}

// ═══════════════════ PORTFOLIOS LIST ═══════════════════
async function renderPortfolios() {
    mainContent.innerHTML = '<div class="loading-screen"><div class="spinner"></div></div>';
    try {
        const rows = await api('/api/portfolios');
        mainContent.innerHTML = `
        <div class="page-header"><h1>Portfolios</h1><p>Click a portfolio to explore holdings, metrics, and charts</p></div>
        <div class="card-grid">${rows.map(r => `
            <div class="portfolio-card" onclick="location.hash='portfolio/${r.portfolio_id}'">
                <h3>${r.portfolio_name}</h3>
                <div class="client">${r.client_name}</div>
                <div class="meta"><span>${r.stock_count} stocks</span><span class="value">${fmtCurrency(r.total_invested)}</span></div>
            </div>`).join('')}</div>`;
    } catch (e) { mainContent.innerHTML = `<div class="msg msg-error">${e.message}</div>`; }
}

// ═══════════════════ PORTFOLIO DETAIL ═══════════════════
async function renderPortfolioDetail(id) {
    mainContent.innerHTML = '<div class="loading-screen"><div class="spinner"></div></div>';
    navLinks.forEach(l => l.classList.toggle('active', l.dataset.view === 'portfolios'));
    try {
        const d = await api(`/api/portfolios/${id}`);
        const m = d.metrics;
        const betaLabel = m.weightedBeta > 1.2 ? 'Aggressive' : m.weightedBeta < 0.8 ? 'Defensive' : 'Neutral';
        const betaClass = m.weightedBeta > 1.2 ? 'danger' : m.weightedBeta < 0.8 ? 'success' : 'warning';
        const peLabel = m.weightedPE > 25 ? 'Growth' : m.weightedPE > 15 ? 'Fair' : 'Value';
        const peClass = m.weightedPE > 25 ? 'warning' : m.weightedPE > 15 ? 'primary' : 'success';
        const hhiLabel = m.hhi > 2500 ? 'High Concentration' : m.hhi > 1500 ? 'Moderate' : 'Diversified';
        const hhiClass = m.hhi > 2500 ? 'danger' : m.hhi > 1500 ? 'warning' : 'success';
        const wlText = m.winLoss.total > 0 ? `${m.winLoss.wins}W / ${m.winLoss.losses}L (${fmtPct(m.winLoss.ratio)})` : 'No sells yet';

        mainContent.innerHTML = `
        <a class="back-link" onclick="location.hash='portfolios'">← Back to Portfolios</a>
        <div class="page-header"><h1>${d.info.portfolio_name}</h1><p>${d.info.client_name} · ${d.info.email} · Total Value: <strong>${fmtCurrency(d.totalValue)}</strong></p></div>

        <div class="metrics-grid">
            <div class="metric-card"><div class="metric-label">Weighted P/E</div><div class="metric-value ${peClass}">${m.weightedPE ?? 'N/A'}</div><div class="metric-sub"><span class="badge badge-${peClass === 'primary' ? 'info' : peClass === 'success' ? 'ok' : 'warn'}">${peLabel}</span></div></div>
            <div class="metric-card"><div class="metric-label">Portfolio Beta</div><div class="metric-value ${betaClass}">${m.weightedBeta ?? 'N/A'}</div><div class="metric-sub"><span class="badge badge-${betaClass === 'success' ? 'ok' : betaClass === 'danger' ? 'error' : 'warn'}">${betaLabel}</span></div></div>
            <div class="metric-card"><div class="metric-label">Annual Dividends</div><div class="metric-value success">${fmtCurrency(m.totalDividends)}</div><div class="metric-sub">projected income</div></div>
            <div class="metric-card"><div class="metric-label">HHI Score</div><div class="metric-value ${hhiClass}">${m.hhi}</div><div class="metric-sub"><span class="badge badge-${hhiClass === 'success' ? 'ok' : hhiClass === 'danger' ? 'error' : 'warn'}">${hhiLabel}</span></div></div>
            <div class="metric-card"><div class="metric-label">Win / Loss</div><div class="metric-value">${m.winLoss.total > 0 ? fmtPct(m.winLoss.ratio) : '—'}</div><div class="metric-sub">${wlText}</div></div>
        </div>

        <div class="charts-row">
            <div class="card"><div class="card-title">◔ Sector Allocation</div><div class="chart-container"><canvas id="sectorChart"></canvas></div></div>
            <div class="card"><div class="card-title">◰ Market Cap Distribution</div><div class="chart-container"><canvas id="capChart"></canvas></div></div>
        </div>

        <div class="card"><div class="card-title">◉ Current Holdings</div>
            <div class="table-wrap"><table><thead><tr><th>Ticker</th><th>Company</th><th>Sector</th><th>Cap</th><th>Shares</th><th>Avg Cost</th><th>Value</th><th>Weight</th><th>P/E</th><th>Beta</th><th>Div/Share</th></tr></thead>
            <tbody>${d.holdings.map(h => `<tr><td><strong>${h.ticker}</strong></td><td>${h.company_name}</td><td>${h.sector}</td><td><span class="badge badge-info">${h.market_cap_category}</span></td><td>${h.net_shares}</td><td>${fmtCurrency(h.avg_buy_price)}</td><td>${fmtCurrency(h.holding_value)}</td><td>${fmtPct((h.holding_value / d.totalValue) * 100)}</td><td>${h.pe_ratio ?? '—'}</td><td>${h.beta ?? '—'}</td><td>${h.div_per_share ? fmtCurrency(h.div_per_share) : '—'}</td></tr>`).join('')}</tbody></table></div>
        </div>

        <div class="card"><div class="card-title">☰ Transaction History</div>
            <div class="table-wrap"><table><thead><tr><th>ID</th><th>Ticker</th><th>Type</th><th>Shares</th><th>Price</th><th>Date</th></tr></thead>
            <tbody>${d.txHistory.map(t => `<tr><td>${t.tx_id}</td><td>${t.ticker}</td><td>${typeBadge(t.tx_type)}</td><td>${t.shares}</td><td>${fmtCurrency(t.price_per_share)}</td><td>${new Date(t.tx_date).toLocaleDateString()}</td></tr>`).join('')}</tbody></table></div>
        </div>`;

        // Render Charts
        const colors = ['#2962ff','#26a69a','#ff9800','#ef5350','#5c6bc0','#ab47bc','#ec407a','#66bb6a'];
        new Chart(document.getElementById('sectorChart'), { type: 'doughnut', data: { labels: m.sectorAllocation.map(s => s.sector), datasets: [{ data: m.sectorAllocation.map(s => s.pct), backgroundColor: colors, borderWidth: 2, borderColor: '#fff' }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'right', labels: { color: '#6b7280', font: { family: 'Inter', size: 12 } } } } } });
        new Chart(document.getElementById('capChart'), { type: 'doughnut', data: { labels: m.capDistribution.map(c => c.cap + ' Cap'), datasets: [{ data: m.capDistribution.map(c => c.pct), backgroundColor: ['#26a69a','#ff9800','#2962ff'], borderWidth: 2, borderColor: '#fff' }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'right', labels: { color: '#6b7280', font: { family: 'Inter', size: 12 } } } } } });
    } catch (e) { mainContent.innerHTML = `<div class="msg msg-error">${e.message}</div>`; }
}

// ═══════════════════ TRADE EXECUTION ═══════════════════
async function renderTrade() {
    mainContent.innerHTML = '<div class="loading-screen"><div class="spinner"></div></div>';
    try {
        const portfolios = await api('/api/dropdown/portfolios');
        const tickers = await api('/api/dropdown/tickers');
        mainContent.innerHTML = `
        <div class="page-header"><h1>Execute Trade</h1><p>Place BUY/SELL orders — enforced by database triggers</p></div>
        <div class="card">
            <div class="card-title">⇅ Place Trade</div>
            <div id="tradeMsg"></div>
            <div class="form-grid">
                <div class="form-group"><label>Portfolio</label><select id="tPortfolio">${portfolios.map(p => `<option value="${p.portfolio_id}">${p.portfolio_name}</option>`).join('')}</select></div>
                <div class="form-group"><label>Ticker</label><select id="tTicker">${tickers.map(t => `<option value="${t.ticker}">${t.ticker}</option>`).join('')}</select></div>
                <div class="form-group"><label>Action</label><select id="tType"><option value="BUY">BUY</option><option value="SELL">SELL</option></select></div>
                <div class="form-group"><label>Shares</label><input type="number" id="tShares" min="1" placeholder="100"></div>
                <div class="form-group"><label>Price ($)</label><input type="number" id="tPrice" step="0.01" min="0.01" placeholder="175.50"></div>
                <div class="form-group" style="justify-content:flex-end"><button class="btn btn-primary" id="tradeBtn">Execute Trade</button></div>
            </div>
            <div style="margin-top:18px; padding:14px; background:#f5f6f8; border-radius:var(--radius-sm); font-family:monospace; font-size:0.82rem; color:var(--text-secondary); border:1px solid var(--border);">
                <strong style="color:var(--primary)">SQL Transaction:</strong><br>
                BEGIN;<br>
                INSERT INTO Transactions (portfolio_id, ticker, tx_type, shares, price_per_share) VALUES (?, ?, ?, ?, ?);<br>
                COMMIT; — <em>or ROLLBACK on trigger error</em>
            </div>
        </div>`;

        document.getElementById('tradeBtn').addEventListener('click', async () => {
            const btn = document.getElementById('tradeBtn');
            const body = { portfolio_id: document.getElementById('tPortfolio').value, ticker: document.getElementById('tTicker').value, tx_type: document.getElementById('tType').value, shares: document.getElementById('tShares').value, price_per_share: document.getElementById('tPrice').value };
            if (!body.shares || !body.price_per_share) return document.getElementById('tradeMsg').innerHTML = '<div class="msg msg-error">Please fill all fields.</div>';
            btn.disabled = true; btn.textContent = 'Processing...';
            try {
                const r = await api('/api/trade', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
                document.getElementById('tradeMsg').innerHTML = `<div class="msg msg-success">✓ ${r.message} (tx_id: ${r.tx_id})</div>`;
                document.getElementById('tShares').value = ''; document.getElementById('tPrice').value = '';
            } catch (e) { document.getElementById('tradeMsg').innerHTML = `<div class="msg msg-error">✗ ${e.message}</div>`; }
            btn.disabled = false; btn.textContent = 'Execute Trade';
        });
    } catch (e) { mainContent.innerHTML = `<div class="msg msg-error">${e.message}</div>`; }
}

// ═══════════════════ TRANSACTIONS LIST ═══════════════════
async function renderTransactions() {
    mainContent.innerHTML = '<div class="loading-screen"><div class="spinner"></div></div>';
    try {
        const rows = await api('/api/transactions');
        mainContent.innerHTML = `
        <div class="page-header"><h1>Transaction History</h1><p>Full ledger of all BUY/SELL records</p></div>
        <div class="card"><div class="table-wrap"><table><thead><tr><th>ID</th><th>Portfolio</th><th>Client</th><th>Ticker</th><th>Company</th><th>Type</th><th>Shares</th><th>Price</th><th>Total</th><th>Date</th></tr></thead>
        <tbody>${rows.map(r => `<tr><td>${r.tx_id}</td><td>${r.portfolio_name}</td><td>${r.client_name}</td><td><strong>${r.ticker}</strong></td><td>${r.company_name}</td><td>${typeBadge(r.tx_type)}</td><td>${r.shares}</td><td>${fmtCurrency(r.price_per_share)}</td><td>${fmtCurrency(r.shares * r.price_per_share)}</td><td>${new Date(r.tx_date).toLocaleDateString()}</td></tr>`).join('')}</tbody></table></div></div>`;
    } catch (e) { mainContent.innerHTML = `<div class="msg msg-error">${e.message}</div>`; }
}

// ═══════════════════ STOCKS MASTER (CRUD) ═══════════════════
async function renderStocks() {
    mainContent.innerHTML = '<div class="loading-screen"><div class="spinner"></div></div>';
    try {
        stockData = await api('/api/stocks');
        mainContent.innerHTML = `
        <div class="page-header"><h1>Stocks Master</h1><p>Manage tracked equities and fundamental metrics. All operations use BEGIN/COMMIT/ROLLBACK.</p></div>
        <div id="stockMsg"></div>
        <div style="margin-bottom:16px"><button class="btn btn-primary" onclick="showStockModal()">+ Add Stock</button></div>
        <div class="card"><div class="table-wrap"><table><thead><tr><th>Ticker</th><th>Company</th><th>Sector</th><th>Cap</th><th>P/E</th><th>Beta</th><th>Div/Share</th><th>Actions</th></tr></thead>
        <tbody>${stockData.map(r => `<tr id="row-${r.ticker}"><td><strong>${r.ticker}</strong></td><td>${r.company_name}</td><td>${r.sector}</td><td><span class="badge badge-info">${r.market_cap_category}</span></td><td>${r.pe_ratio ?? '—'}</td><td>${r.beta ?? '—'}</td><td>${r.div_per_share ? fmtCurrency(r.div_per_share) : '—'}</td><td><button class="btn btn-outline btn-sm" onclick="showStockModal('${r.ticker}')">Edit</button> <button class="btn btn-danger btn-sm" onclick="deleteStock('${r.ticker}')">Delete</button></td></tr>`).join('')}</tbody></table></div></div>
        <div id="stockModal"></div>`;
    } catch (e) { mainContent.innerHTML = `<div class="msg msg-error">${e.message}</div>`; }
}

async function deleteStock(ticker) {
    if (!confirm(`Delete ${ticker}? Trigger may reject if active transactions exist.`)) return;
    try {
        const r = await api(`/api/stocks/${ticker}`, { method: 'DELETE' });
        document.getElementById('stockMsg').innerHTML = `<div class="msg msg-success">✓ ${r.message}</div>`;
        const row = document.getElementById(`row-${ticker}`); if (row) row.remove();
    } catch (e) { document.getElementById('stockMsg').innerHTML = `<div class="msg msg-error">✗ ${e.message}</div>`; }
}

function showStockModal(ticker) {
    const s = ticker ? stockData.find(x => x.ticker === ticker) : null;
    const isEdit = !!s;
    document.getElementById('stockModal').innerHTML = `
    <div class="modal-overlay" onclick="if(event.target===this)this.innerHTML=''">
        <div class="modal">
            <h2>${isEdit ? 'Edit '+ticker : 'Add New Stock'}</h2>
            <div id="modalMsg"></div>
            <div class="form-grid">
                <div class="form-group"><label>Ticker</label><input id="sTicker" value="${s?.ticker||''}" ${isEdit?'disabled':''}></div>
                <div class="form-group"><label>Company</label><input id="sCompany" value="${s?.company_name||''}"></div>
                <div class="form-group"><label>Sector</label><input id="sSector" value="${s?.sector||''}"></div>
                <div class="form-group"><label>Market Cap</label><select id="sCap"><option value="Small" ${s?.market_cap_category==='Small'?'selected':''}>Small</option><option value="Mid" ${s?.market_cap_category==='Mid'?'selected':''}>Mid</option><option value="Large" ${s?.market_cap_category==='Large'?'selected':''}>Large</option></select></div>
                <div class="form-group"><label>P/E Ratio</label><input type="number" step="0.01" id="sPE" value="${s?.pe_ratio||''}"></div>
                <div class="form-group"><label>Beta</label><input type="number" step="0.01" id="sBeta" value="${s?.beta||''}"></div>
                <div class="form-group"><label>Div/Share ($)</label><input type="number" step="0.01" id="sDiv" value="${s?.div_per_share||''}"></div>
            </div>
            <div class="modal-actions">
                <button class="btn btn-outline" onclick="document.getElementById('stockModal').innerHTML=''">Cancel</button>
                <button class="btn btn-primary" onclick="saveStock(${isEdit})">${isEdit?'Update':'Add'} Stock</button>
            </div>
        </div>
    </div>`;
}

async function saveStock(isEdit) {
    const body = { ticker:document.getElementById('sTicker').value, company_name:document.getElementById('sCompany').value, sector:document.getElementById('sSector').value, market_cap_category:document.getElementById('sCap').value, pe_ratio:document.getElementById('sPE').value||null, beta:document.getElementById('sBeta').value||null, div_per_share:document.getElementById('sDiv').value||null };
    if (!body.ticker||!body.company_name||!body.sector) { document.getElementById('modalMsg').innerHTML='<div class="msg msg-error">Ticker, Company, Sector required.</div>'; return; }
    try {
        const r = await api(isEdit?`/api/stocks/${body.ticker}`:'/api/stocks', { method:isEdit?'PUT':'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body) });
        document.getElementById('stockModal').innerHTML = '';
        document.getElementById('stockMsg').innerHTML = `<div class="msg msg-success">✓ ${r.message}</div>`;
        renderStocks();
    } catch (e) { document.getElementById('modalMsg').innerHTML = `<div class="msg msg-error">✗ ${e.message}</div>`; }
}

// ═══════════════════ COMPLIANCE ALERTS ═══════════════════
async function renderCompliance() {
    mainContent.innerHTML = '<div class="loading-screen"><div class="spinner"></div></div>';
    try {
        const rows = await api('/api/compliance');
        mainContent.innerHTML = `
        <div class="page-header"><h1>Compliance Alerts</h1><p>Auto-generated by the Audit_Large_Trades trigger when trade value exceeds $100,000</p></div>
        <div class="card">${rows.length === 0 ? '<p style="color:var(--text-muted)">No alerts yet. Execute a trade over $100,000 to trigger one.</p>' : `<div class="table-wrap"><table><thead><tr><th>Alert ID</th><th>Tx ID</th><th>Ticker</th><th>Type</th><th>Shares</th><th>Price</th><th>Message</th><th>Date</th></tr></thead>
        <tbody>${rows.map(r => `<tr><td>${r.alert_id}</td><td>${r.tx_id}</td><td>${r.ticker || '—'}</td><td>${r.tx_type ? typeBadge(r.tx_type) : '—'}</td><td>${r.shares || '—'}</td><td>${r.price_per_share ? fmtCurrency(r.price_per_share) : '—'}</td><td>${r.alert_message}</td><td>${new Date(r.alert_date).toLocaleString()}</td></tr>`).join('')}</tbody></table></div>`}</div>`;
    } catch (e) { mainContent.innerHTML = `<div class="msg msg-error">${e.message}</div>`; }
}

// ═══════════════════ CONCURRENCY LAB ═══════════════════
async function renderConcurrency() {
    mainContent.innerHTML = `
    <div class="page-header"><h1>Concurrency Lab</h1><p>Demonstrates ACID transactions, rollback, and isolation levels using real database operations</p></div>
    <div class="scenario-card">
        <h3>1 · Atomic Transaction (BEGIN / COMMIT)</h3>
        <div class="desc">Two BUY trades are inserted in a single transaction. Either both succeed or neither does. Demonstrates <strong>Atomicity</strong>.</div>
        <button class="btn btn-primary" onclick="runScenario('/api/concurrency/atomic', 'log1')">Run Scenario</button>
        <div id="log1" class="step-log"></div>
    </div>
    <div class="scenario-card" style="border-color:rgba(129,140,248,0.3)">
        <h3>2 · 🏁 Live Concurrency Race (Deadlock Demo)</h3>
        <div class="desc">
            <strong>How to demo:</strong><br>
            1. Open this page in <strong>two browser tabs</strong> side by side<br>
            2. Click "Start Transaction" in <strong>Tab 1</strong><br>
            3. Within 5 seconds, click "Start Transaction" in <strong>Tab 2</strong><br>
            4. Watch: one gets <span class="badge badge-ok">COMMIT ✅</span> and the other gets <span class="badge badge-error">ROLLBACK 🔴</span> (deadlock victim)<br><br>
            <em>Both transactions SELECT the same row (SHARED lock) then try to UPDATE it (needs EXCLUSIVE lock). MySQL detects the deadlock and rolls back one.</em>
        </div>
        <button class="btn btn-primary" id="raceBtn" onclick="startRace()">🏁 Start Transaction</button>
        <div id="raceStatus" style="margin-top:12px"></div>
        <div id="raceLog" class="step-log"></div>
    </div>
    <div class="scenario-card">
        <h3>3 · Dirty Read Problem (READ UNCOMMITTED)</h3>
        <div class="desc">Connection A updates a value without committing. Connection B with READ UNCOMMITTED reads the phantom data — a <strong>Dirty Read</strong>.</div>
        <button class="btn btn-primary" onclick="runScenario('/api/concurrency/dirty-read', 'log3')">Run Scenario</button>
        <div id="log3" class="step-log"></div>
    </div>
    <div class="scenario-card">
        <h3>4 · Preventing Dirty Read (READ COMMITTED)</h3>
        <div class="desc">Same scenario, but Connection B uses READ COMMITTED isolation. The uncommitted data is <strong>not visible</strong> — proper isolation enforced.</div>
        <button class="btn btn-primary" onclick="runScenario('/api/concurrency/isolation', 'log4')">Run Scenario</button>
        <div id="log4" class="step-log"></div>
    </div>`;
}

async function runScenario(url, logId) {
    const logEl = document.getElementById(logId);
    logEl.innerHTML = '<div class="loading-screen" style="height:auto;padding:20px"><div class="spinner"></div></div>';
    try {
        const r = await fetch(url, { method: 'POST' });
        const data = await r.json();
        logEl.innerHTML = `<h4 style="margin-bottom:10px;color:${data.success ? 'var(--success)' : 'var(--warning)'}">${data.title}</h4>` +
            data.log.map(s => `<div class="step ${s.status}"><div class="step-num">${s.step}</div><div><div class="step-sql">${s.sql}</div><div class="step-detail">${s.detail || ''}</div></div></div>`).join('');
    } catch (e) { logEl.innerHTML = `<div class="msg msg-error">${e.message}</div>`; }
}

async function startRace() {
    const btn = document.getElementById('raceBtn');
    const status = document.getElementById('raceStatus');
    const log = document.getElementById('raceLog');
    btn.disabled = true; btn.textContent = '⏳ Running...';
    status.innerHTML = '<div class="msg" style="background:rgba(129,140,248,0.12);color:var(--primary);border:1px solid rgba(129,140,248,0.2)">⏳ Transaction in progress — <strong>open another tab and click Start Transaction within 5 seconds!</strong></div>';
    log.innerHTML = '';
    try {
        const r = await fetch('/api/concurrency/race', { method: 'POST' });
        const data = await r.json();
        status.innerHTML = data.committed
            ? '<div class="msg msg-success">✅ This transaction <strong>WON</strong> the race — COMMITTED successfully!</div>'
            : '<div class="msg msg-error">🔴 This transaction was the <strong>DEADLOCK VICTIM</strong> — all changes ROLLED BACK!</div>';
        log.innerHTML = data.log.map(s => `<div class="step ${s.status}"><div class="step-num">${s.step}</div><div><div class="step-sql">${s.sql}</div><div class="step-detail">${s.detail||''}</div></div></div>`).join('');
    } catch (e) { status.innerHTML = `<div class="msg msg-error">${e.message}</div>`; }
    btn.disabled = false; btn.textContent = '🏁 Start Transaction';
}
