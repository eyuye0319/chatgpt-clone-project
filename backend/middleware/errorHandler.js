// Runs when no route matched the request URL
const notFound = (req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
};

// Runs when any error happens in a route or middleware
// Express knows this is an error handler because it has 4 parameters
const errorHandler = (err, req, res, next) => {
  // Log full details in the terminal (for the developer only)
  console.error("Error:", err.message);

  // Invalid JSON sent by the client (e.g. a missing quote or comma)
  // Request body bigger than the limit set in app.js
  if (err.type === "entity.too.large") {
    return res.status(413).json({
      success: false,
      message: "The request is too large. Attach smaller files.",
    });
  }

  if (err.type === "entity.parse.failed") {
    return res.status(400).json({
      success: false,
      message: "Invalid JSON in request body.",
    });
  }

  // Any other unexpected error: send a safe, general message
  res.status(err.status || 500).json({
    success: false,
    message: "Something went wrong on the server. Please try again later.",
  });
};

module.exports = { notFound, errorHandler };
