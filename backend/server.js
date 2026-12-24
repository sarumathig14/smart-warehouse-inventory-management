const app = require('./src/app');
const { env } = require('./src/config/env');
const { testConnection, formatDbError } = require('./src/config/db');

async function startServer() {
  try {
    await testConnection();
    console.log(`Connected to MySQL database "${env.db.database}" at ${env.db.host}:${env.db.port}`);
  } catch (err) {
    console.warn('\n[Warning] Could not connect to MySQL at startup:');
    console.warn(' ', formatDbError(err));
    console.warn('  The API server will still start, and /api/health will report DB status.\n');
  }

  app.listen(env.port, () => {
    console.log(`Smart Warehouse API running at http://localhost:${env.port}`);
    console.log(`Health check: http://localhost:${env.port}/api/health`);
  });
}

startServer();
