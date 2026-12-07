/**
 * AHA Medix backend starter
 * Express app for local Node.js and Vercel serverless deployment.
 *
 * Configure MYSQL_* and API_ACCESS_TOKEN in your hosting environment.
 * Never commit .env or database credentials.
 */
const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');
const path = require('path');

const app = express();
app.use(cors({ origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : true }));
app.use(express.json({ limit: '2mb' }));

let pool;
function getPool() {
  if (!pool) {
    const common = {
      waitForConnections: true,
      connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 5),
      queueLimit: 0,
      enableKeepAlive: true
    };
    if (process.env.DATABASE_URL) {
      pool = mysql.createPool(process.env.DATABASE_URL + (process.env.DATABASE_URL.includes('?') ? '&' : '?') + 'connectionLimit=5');
    } else {
      pool = mysql.createPool({
        ...common,
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT || 3306),
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME,
        ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: true } : undefined
      });
    }
  }
  return pool;
}

function requireApiToken(req, res, next) {
  const expected = process.env.API_ACCESS_TOKEN;
  if (!expected) return res.status(503).json({ error: 'API_ACCESS_TOKEN is not configured.' });
  const supplied = (req.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!supplied || supplied !== expected) return res.status(401).json({ error: 'Unauthorized' });
  next();
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'AHA Medix API', databaseConfigured: Boolean(process.env.DATABASE_URL || (process.env.DB_HOST && process.env.DB_NAME)) });
});

app.get('/api/db-check', requireApiToken, async (_req, res) => {
  try {
    const [rows] = await getPool().query('SELECT 1 AS connected');
    res.json({ ok: true, database: 'connected', result: rows[0].connected });
  } catch (err) {
    console.error('Database check failed:', err.message);
    res.status(500).json({ ok: false, error: 'Database connection failed. Check hosting environment variables.' });
  }
});

// Generic JSON storage API. Create the table using database.sql before using this route.
app.get('/api/data/:collection', requireApiToken, async (req, res) => {
  const collection = String(req.params.collection || '');
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(collection)) return res.status(400).json({ error: 'Invalid collection name' });
  try {
    const [rows] = await getPool().execute(
      'SELECT record_key, record_value, updated_at FROM aha_app_data WHERE collection_name = ? ORDER BY record_key',
      [collection]
    );
    res.json({ ok: true, data: rows.map(r => ({ key: r.record_key, value: r.record_value, updatedAt: r.updated_at })) });
  } catch (err) {
    console.error('Read failed:', err.message);
    res.status(500).json({ error: 'Could not read data. Confirm database.sql was imported.' });
  }
});

app.put('/api/data/:collection/:key', requireApiToken, async (req, res) => {
  const collection = String(req.params.collection || '');
  const key = String(req.params.key || '');
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(collection) || !/^[a-zA-Z0-9_.@-]{1,190}$/.test(key)) {
    return res.status(400).json({ error: 'Invalid collection or record key' });
  }
  try {
    await getPool().execute(
      `INSERT INTO aha_app_data (collection_name, record_key, record_value)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE record_value = VALUES(record_value), updated_at = CURRENT_TIMESTAMP`,
      [collection, key, JSON.stringify(req.body)]
    );
    res.json({ ok: true, saved: true, collection, key });
  } catch (err) {
    console.error('Write failed:', err.message);
    res.status(500).json({ error: 'Could not save data. Confirm database.sql was imported.' });
  }
});

app.delete('/api/data/:collection/:key', requireApiToken, async (req, res) => {
  const collection = String(req.params.collection || '');
  const key = String(req.params.key || '');
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(collection) || !/^[a-zA-Z0-9_.@-]{1,190}$/.test(key)) {
    return res.status(400).json({ error: 'Invalid collection or record key' });
  }
  try {
    const [result] = await getPool().execute(
      'DELETE FROM aha_app_data WHERE collection_name = ? AND record_key = ?',
      [collection, key]
    );
    res.json({ ok: true, deleted: result.affectedRows > 0 });
  } catch (err) {
    console.error('Delete failed:', err.message);
    res.status(500).json({ error: 'Could not delete data.' });
  }
});

// Serve the uploaded HTML pages.
app.use(express.static(path.join(__dirname, 'public')));
app.get('/', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'API route not found' });
  res.status(404).send('Page not found');
});

if (require.main === module) {
  const port = Number(process.env.PORT || 3000);
  app.listen(port, () => console.log(`AHA Medix running at http://localhost:${port}`));
}

module.exports = app;
