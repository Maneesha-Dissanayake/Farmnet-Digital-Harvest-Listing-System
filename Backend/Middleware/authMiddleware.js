const jwt = require('jsonwebtoken');
const User = require('../Model/userModel');

// Optional Authentication (Allows Anonymous / Guests through)
exports.optionalAuth = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    try {
      token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('-password');
      req.user = user && user.isActive !== false ? user : { role: 'guest' };
    } catch (error) {
      // Invalid token, treat as anonymous guest
      req.user = { role: 'guest' };
    }
  } else {
    // No token provided, assign anonymous role
    req.user = { role: 'guest' };
  }

  next();
};

// Strict Authentication (Requires valid Buyer/Seller/Admin token)
exports.protect = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    try {
      token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('-password');

      if (!user) {
        return res.status(401).json({
          message: 'User not found'
        });
      }

      if (user.isActive === false) {
        return res.status(403).json({
          code: 'ACCOUNT_BLOCKED',
          message: 'Your account has been blocked by the Administrator. Please contact support.'
        });
      }

      req.user = user;

      return next();
    } catch (error) {
      console.error("JWT AUTH ERROR:", error.message);

      return res.status(401).json({
        message: 'Not authorized, token failed'
      });
    }
  }

  if (!token) {
    return res.status(401).json({ message: 'Access denied: please log in or register' });
  }
};

// RBAC Authorization Middleware
exports.authorizeRoles = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        message: `Role (${req.user ? req.user.role : 'guest'}) is not permitted to perform this action`,
      });
    }
    next();
  };
};