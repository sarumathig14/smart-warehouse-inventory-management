const { pool } = require('../config/db');
const { sendSuccess } = require('../utils/response');

async function listNotifications(req, res) {
  const [rows] = await pool.query(
    `SELECT id, type, title, message, severity, is_read, related_entity, related_id, created_at
     FROM notifications
     WHERE user_id IS NULL OR user_id = ?
     ORDER BY created_at DESC, id DESC
     LIMIT 30`,
    [req.user.id]
  );

  const unreadCount = rows.filter((r) => !r.is_read).length;
  return sendSuccess(res, {
    data: {
      notifications: rows.map((r) => ({ ...r, is_read: Boolean(r.is_read) })),
      unreadCount,
    },
  });
}

async function markAsRead(req, res) {
  const { id } = req.params;
  await pool.query(
    'UPDATE notifications SET is_read = 1 WHERE id = ? AND (user_id IS NULL OR user_id = ?)',
    [id, req.user.id]
  );
  return sendSuccess(res, { message: 'Notification marked as read.' });
}

async function markAllAsRead(req, res) {
  await pool.query(
    'UPDATE notifications SET is_read = 1 WHERE user_id IS NULL OR user_id = ?',
    [req.user.id]
  );
  return sendSuccess(res, { message: 'All notifications marked as read.' });
}

module.exports = { listNotifications, markAsRead, markAllAsRead };
