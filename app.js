
const path = require('path');
const express = require('express');

const logger = require('./middleware/logger');
const noSqlSanitize = require('./middleware/noSqlSanitize');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();
app.disable('x-powered-by');

app.use(logger);
app.use(express.json({ limit: '100kb' }));
app.use(noSqlSanitize);

app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/products', require('./routes/productRoutes'));
app.use('/api/orders', require('./routes/orderRoutes'));
app.use('/api/reviews', require('./routes/reviewRoutes'));
app.use('/api/coupons', require('./routes/couponRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

app.use('/fonts', express.static(path.join(__dirname, 'public', 'fonts'), { maxAge: '30d' }));
app.use(express.static(path.join(__dirname, 'public')));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
