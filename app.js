// app.js - builds the Express app (middleware + routes). server.js starts it.
// Keeping it separate from server.js lets the tests use the app without opening a port.
const path = require('path');
const express = require('express');

const logger = require('./middleware/logger');
const noSqlSanitize = require('./middleware/noSqlSanitize');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();
app.disable('x-powered-by');

// ---------- global middleware (runs for every request, in this order) ----------
app.use(logger); // Morgan: logs every request
app.use(express.json({ limit: '100kb' })); // reads JSON bodies into req.body
app.use(noSqlSanitize); // removes $ operators from user input

// ---------- API routes ----------
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/products', require('./routes/productRoutes'));
app.use('/api/orders', require('./routes/orderRoutes'));
app.use('/api/reviews', require('./routes/reviewRoutes'));
app.use('/api/coupons', require('./routes/couponRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

// ---------- frontend: the public folder is served as static files ----------
app.use('/fonts', express.static(path.join(__dirname, 'public', 'fonts'), { maxAge: '30d' }));
app.use(express.static(path.join(__dirname, 'public')));

// ---------- errors (must be LAST) ----------
app.use(notFound);
app.use(errorHandler);

module.exports = app;
