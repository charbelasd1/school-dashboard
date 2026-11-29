// Converts Mongoose validation / duplicate-key errors into { field: message } for the forms.
// Returns null for any other error so it can be re-thrown to the error handler.
function formErrors(err) {
  if (err.name === 'ValidationError') {
    const errors = {};
    for (const [field, e] of Object.entries(err.errors)) {
      errors[field] = e.kind === 'Number' || e.name === 'CastError' ? `${field} must be a valid value` : e.message;
    }
    return errors;
  }
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || { record: 1 })[0];
    return { [field]: `This ${field} is already in use` };
  }
  return null;
}

// Normalises a checkbox / multi-select value into an array of ids.
function toArray(value) {
  if (value === undefined || value === null || value === '') return [];
  return Array.isArray(value) ? value : [value];
}

module.exports = { formErrors, toArray };
