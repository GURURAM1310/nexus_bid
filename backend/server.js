require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const { initializeDatabase, getAll, getOne } = require('./database');
const { setupSocket } = require('./sockets/socketHandler');
const { generalLimiter } = require('./middleware/rateLimiter');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: ['http://localhost:5173', 'http://localhost:3000', 'http://127.0.0.1:5173'],
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    credentials: true
  }
});

// Middleware
app.use(cors({ origin: ['http://localhost:5173', 'http://localhost:3000', 'http://127.0.0.1:5173'], credentials: true }));
app.use(express.json());
app.use(generalLimiter);
app.set('io', io);

// Health check
app.get('/api/health', (req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));

async function startServer() {
  // Initialize database (async for sql.js)
  await initializeDatabase();

  // Setup Socket.io
  setupSocket(io);

  // Routes
  app.use('/api/auth', require('./routes/auth'));
  app.use('/api/auctions', require('./routes/auctions'));
  app.use('/api/bids', require('./routes/bids'));
  app.use('/api/wallet', require('./routes/wallet'));
  app.use('/api/admin', require('./routes/admin'));

  // Auction scheduler
  const { endAuction } = require('./routes/auctions');
  setInterval(() => {
    try {
      const now = new Date().toISOString();
      const toStart = getAll("SELECT id FROM auctions WHERE status = 'scheduled' AND start_time <= ?", [now]);
      for (const auction of toStart) {
        const { runQuery } = require('./database');
        runQuery("UPDATE auctions SET status = 'active' WHERE id = ?", [auction.id]);
        const updated = getOne('SELECT * FROM auctions WHERE id = ?', [auction.id]);
        io.emit('auction_started', updated);
        console.log(`Auto-started auction #${auction.id}`);
      }
      const toEnd = getAll("SELECT id FROM auctions WHERE status = 'active' AND end_time <= ?", [now]);
      for (const auction of toEnd) {
        try { endAuction(auction.id, io); console.log(`Auto-ended auction #${auction.id}`); }
        catch (e) { console.error(`Failed to auto-end auction #${auction.id}:`, e.message); }
      }
    } catch (err) { console.error('Scheduler error:', err); }
  }, 5000);

  const PORT = process.env.PORT || 3001;
  server.listen(PORT, () => {
    console.log(`\n🚀 NexusBid Server running on http://localhost:${PORT}`);
    console.log(`📡 WebSocket server ready`);
    console.log(`💾 SQLite database initialized (WAL mode)\n`);
  });
}

startServer().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
