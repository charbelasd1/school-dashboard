// Loads .env (locally) and exposes validated configuration values.
// On Render, the same variables are set in the dashboard's "Environment" tab instead of a file.
require('dotenv').config({ quiet: true });

const config = {
  port: process.env.PORT || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/school_db',
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
};
config.isProduction = config.nodeEnv === 'production';
// Show one-click demo account buttons on the login page (handy for the oral evaluation).
// On by default locally; set DEMO_LOGINS=true on Render to show them there too.
config.demoLogins = process.env.DEMO_LOGINS ? process.env.DEMO_LOGINS === 'true' : !config.isProduction;

if (!config.jwtSecret) {
  if (config.isProduction) {
    throw new Error('JWT_SECRET must be set in production');
  }
  config.jwtSecret = 'dev-only-insecure-secret';
  console.warn('WARNING: JWT_SECRET not set - using an insecure development secret');
}

module.exports = config;
