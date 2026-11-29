// 404 and central error handler - renders a friendly error page.
function notFound(req, res) {
  res.status(404).render('error', {
    title: 'Not found',
    status: 404,
    message: `The page ${req.originalUrl} does not exist.`,
  });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  // Invalid ObjectId in the URL (e.g. /teachers/abc) -> treat as "not found"
  if (err.name === 'CastError') {
    return res.status(404).render('error', { title: 'Not found', status: 404, message: 'Record not found.' });
  }
  console.error(err);
  res.status(err.status || 500).render('error', {
    title: 'Server error',
    status: err.status || 500,
    message: 'Something went wrong. Please try again.',
  });
}

module.exports = { notFound, errorHandler };
