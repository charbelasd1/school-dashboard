// Entry point: connect to MongoDB, then start the HTTP server.
const config = require('./config/env');
const connectDB = require('./config/db');
const app = require('./app');

connectDB(config.mongoUri)
  .then(() => {
    app.listen(config.port, () => console.log(`Server running on http://localhost:${config.port}`));
  })
  .catch((err) => {
    console.error('Failed to connect to MongoDB:', err.message);
    process.exit(1);
  });
