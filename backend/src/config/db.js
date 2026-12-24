const mysql = require('mysql2/promise');
const { env } = require('./env');

const pool = mysql.createPool({
  host: env.db.host,
  port: env.db.port,
  user: env.db.user,
  password: env.db.password,
  database: env.db.database,
  allowPublicKeyRetrieval: true,
  waitForConnections: true,
  connectionLimit: 15,
  queueLimit: 0,
  decimalNumbers: true,
  timezone: 'Z',
});

function formatDbError(error) {
  const code = error && error.code ? error.code : 'UNKNOWN';
  switch (code) {
    case 'ECONNREFUSED':
      return (
        `Cannot connect to MySQL Server at ${env.db.host}:${env.db.port}. ` +
        'Verify that the MySQL80 Windows service is running.'
      );
    case 'ER_ACCESS_DENIED_ERROR':
      return (
        `MySQL access denied for user "${env.db.user}". ` +
        'Check DB_USER and DB_PASSWORD in backend/.env.'
      );
    case 'ER_BAD_DB_ERROR':
      return (
        `Database "${env.db.database}" does not exist yet. ` +
        'Run "npm run db:init" inside the backend folder.'
      );
    case 'ENOTFOUND':
      return `MySQL host "${env.db.host}" could not be resolved. Check DB_HOST in backend/.env.`;
    case 'ETIMEDOUT':
      return `Connection to MySQL at ${env.db.host}:${env.db.port} timed out.`;
    default:
      return error.message || 'Database connection error occurred.';
  }
}

async function testConnection() {
  const connection = await pool.getConnection();
  try {
    await connection.query('SELECT 1');
    return true;
  } finally {
    connection.release();
  }
}

async function withTransaction(callback) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

module.exports = {
  pool,
  testConnection,
  withTransaction,
  formatDbError,
};
