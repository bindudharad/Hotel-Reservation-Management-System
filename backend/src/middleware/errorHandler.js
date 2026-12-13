function apiNotFoundHandler(req, res) {
  res.status(404).json({ success: false, message: 'API endpoint not found.' });
}

function errorHandler(err, req, res, _next) {
  console.error('[API Error]', err.message);
  if (err.code === 'ECONNREFUSED' || err.code === 'ER_ACCESS_DENIED_ERROR') {
    return res.status(503).json({
      success: false,
      message: 'Database connection unavailable. Check MySQL service and backend/.env credentials.'
    });
  }
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal server error.'
  });
}

module.exports = {
  apiNotFoundHandler,
  errorHandler
};
