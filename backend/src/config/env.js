const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD ?? '',
    database: process.env.DB_NAME || 'smart_warehouse',
  },
  jwt: {
    secret: process.env.JWT_SECRET || 'smart_warehouse_fallback_secret_change_me',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },
  defaultAdmin: {
    name: process.env.DEFAULT_ADMIN_NAME || 'System Administrator',
    email: process.env.DEFAULT_ADMIN_EMAIL || 'admin@smartwarehouse.local',
    password: process.env.DEFAULT_ADMIN_PASSWORD || 'Admin@12345',
  },
};

function validateDbConfig() {
  const missing = [];
  if (!env.db.host) missing.push('DB_HOST');
  if (!env.db.user) missing.push('DB_USER');
  if (!env.db.database) missing.push('DB_NAME');

  if (missing.length > 0) {
    throw new Error(
      `Missing required database environment variables in backend/.env: ${missing.join(', ')}`
    );
  }
}

module.exports = { env, validateDbConfig };
