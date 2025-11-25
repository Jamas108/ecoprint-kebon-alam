// server/middleware/auth.js
const jwt = require('jsonwebtoken');
const User = require('../models/userModel');

// Middleware untuk melindungi rute
exports.protect = async (req, res, next) => {
  let token;

  // Cek jika ada token di header
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    // Set token dari header
    token = req.headers.authorization.split(' ')[1];
  }

  // Cek jika tidak ada token
  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Tidak diizinkan mengakses rute ini'
    });
  }

  try {
    // Verifikasi token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Set user ke req.user
    req.user = await User.findById(decoded.id).select('-password');

    next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      message: 'Tidak diizinkan mengakses rute ini'
    });
  }
};

// Middleware untuk mengizinkan peran tertentu
exports.authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Anda tidak memiliki izin untuk mengakses rute ini'
      });
    }
    next();
  };
};