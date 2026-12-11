const { httpError } = require("../errors");

function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return next(httpError(403, "Không đủ quyền", "FORBIDDEN"));
    }
    next();
  };
}

module.exports = { requireRole };
