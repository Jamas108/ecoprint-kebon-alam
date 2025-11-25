// server/controllers/authController.js
const User = require('../models/userModel');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

// @desc    Register user
// @route   POST /api/auth/register
// @access  Public
exports.register = async (req, res) => {
  try {
    console.log('Register request body:', req.body);
    const { nama, email, noTelepon, alamat, gender, password } = req.body;

    // Cek apakah email sudah terdaftar
    const userExists = await User.findOne({ email });
    if (userExists) {
      return res.status(400).json({
        success: false,
        message: 'Email sudah terdaftar',
      });
    }

    // Cek apakah nomor telepon sudah terdaftar
    const phoneExists = await User.findOne({ noTelepon });
    if (phoneExists) {
      return res.status(400).json({
        success: false,
        message: 'Nomor telepon sudah terdaftar',
      });
    }

    // Buat user baru
    const user = await User.create({
      nama,
      email,
      noTelepon,
      alamat,
      gender,
      password,
    });

    // Buat token
    const token = user.getSignedJwtToken();

    res.status(201).json({
      success: true,
      token,
      user: {
        id: user._id,
        nama: user.nama,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({
      success: false,
      message: 'Server Error',
    });
  }
};

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
exports.login = async (req, res) => {
  try {
    console.log('Login request body:', req.body);
    const { emailOrPhone, password } = req.body;

    // Validasi input
    if (!emailOrPhone || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email/No Telepon dan password harus diisi',
      });
    }

    // Cari user berdasarkan email atau nomor telepon
    let user;
    const isEmail = emailOrPhone.includes('@');
    
    if (isEmail) {
      user = await User.findOne({ email: emailOrPhone }).select('+password');
      console.log('Searching by email:', emailOrPhone);
    } else {
      user = await User.findOne({ noTelepon: emailOrPhone }).select('+password');
      console.log('Searching by phone:', emailOrPhone);
    }

    // Log hasil pencarian user
    console.log('User found:', user ? 'Yes' : 'No');

    // Cek apakah user ditemukan
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Email/No Telepon atau password salah',
      });
    }

    // Cek password
    const isMatch = await user.matchPassword(password);
    console.log('Password match:', isMatch ? 'Yes' : 'No');
    
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Email/No Telepon atau password salah',
      });
    }

    // Buat token
    const token = user.getSignedJwtToken();

    res.status(200).json({
      success: true,
      token,
      user: {
        id: user._id,
        nama: user.nama,
        email: user.email,
        noTelepon: user.noTelepon,
        role: user.role,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Server Error',
      error: error.message
    });
  }
};

// @desc    Get current user
// @route   GET /api/auth/me
// @access  Private
exports.getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User tidak ditemukan',
      });
    }

    res.status(200).json({
      success: true,
      user,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: 'Server Error',
    });
  }
};

// @desc    Logout user / Clear cookie
// @route   GET /api/auth/logout
// @access  Private
exports.logout = async (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Logged out',
  });
};

// @desc    Update user profile
// @route   PUT /api/auth/updateprofile
// @access  Private
exports.updateProfile = async (req, res) => {
  try {
    const { nama, email, noTelepon, alamat, gender } = req.body;
    
    // Build update object
    const updateFields = {};
    if (nama) updateFields.nama = nama;
    if (email) updateFields.email = email;
    if (noTelepon) updateFields.noTelepon = noTelepon;
    if (alamat) updateFields.alamat = alamat;
    if (gender) updateFields.gender = gender;
    
    // Cek jika email diupdate, pastikan tidak duplikat
    if (email && email !== req.user.email) {
      const existingUser = await User.findOne({ email });
      if (existingUser) {
        return res.status(400).json({
          success: false, 
          message: 'Email sudah digunakan'
        });
      }
    }
    
    // Cek jika noTelepon diupdate, pastikan tidak duplikat
    if (noTelepon && noTelepon !== req.user.noTelepon) {
      const existingUser = await User.findOne({ noTelepon });
      if (existingUser) {
        return res.status(400).json({
          success: false, 
          message: 'Nomor telepon sudah digunakan'
        });
      }
    }

    // Update user
    const user = await User.findByIdAndUpdate(
      req.user.id,
      updateFields,
      {
        new: true,
        runValidators: true
      }
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User tidak ditemukan',
      });
    }

    res.status(200).json({
      success: true,
      user,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: 'Server Error',
    });
  }
};

// @desc    Update password
// @route   PUT /api/auth/updatepassword
// @access  Private
exports.updatePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    // Validasi input
    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Password lama dan baru harus diisi',
      });
    }

    // Cek password minimal 6 karakter
    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password baru minimal 6 karakter',
      });
    }

    // Ambil user dengan password
    const user = await User.findById(req.user.id).select('+password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User tidak ditemukan',
      });
    }

    // Cek password lama
    const isMatch = await user.matchPassword(currentPassword);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Password lama salah',
      });
    }

    // Update password
    user.password = newPassword;
    await user.save();

    // Generate token baru
    const token = user.getSignedJwtToken();

    res.status(200).json({
      success: true,
      message: 'Password berhasil diubah',
      token,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: 'Server Error',
    });
  }
};

// @desc    Forgot password
// @route   POST /api/auth/forgotpassword
// @access  Public
exports.forgotPassword = async (req, res) => {
  try {
    const { emailOrPhone } = req.body;

    if (!emailOrPhone) {
      return res.status(400).json({
        success: false,
        message: 'Email atau No Telepon harus diisi',
      });
    }

    // Cari user berdasarkan email atau nomor telepon
    const isEmail = emailOrPhone.includes('@');
    
    let user;
    if (isEmail) {
      user = await User.findOne({ email: emailOrPhone });
    } else {
      user = await User.findOne({ noTelepon: emailOrPhone });
    }

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User dengan email/no telepon tersebut tidak ditemukan',
      });
    }

    // Generate reset token (5 digit random number)
    const resetToken = Math.floor(10000 + Math.random() * 90000).toString();
    
    // Set expiry time - 10 menit
    const resetTokenExpire = Date.now() + 10 * 60 * 1000;

    // Simpan token ke database
    user.resetPasswordToken = resetToken;
    user.resetPasswordExpire = resetTokenExpire;
    await user.save({ validateBeforeSave: false });

    // Di implementasi nyata, kirim email atau SMS dengan token
    // Untuk contoh, kita hanya return token di response
    
    res.status(200).json({
      success: true,
      message: 'Kode reset password telah dikirim',
      resetToken, // Dalam implementasi nyata, jangan return token
    });
  } catch (error) {
    console.error(error);
    
    // Jika terjadi error, hapus token reset
    if (user) {
      user.resetPasswordToken = undefined;
      user.resetPasswordExpire = undefined;
      await user.save({ validateBeforeSave: false });
    }
    
    res.status(500).json({
      success: false,
      message: 'Server Error',
    });
  }
};

// @desc    Reset password
// @route   PUT /api/auth/resetpassword
// @access  Public
exports.resetPassword = async (req, res) => {
  try {
    const { emailOrPhone, token, newPassword } = req.body;

    if (!emailOrPhone || !token || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Email/No Telepon, token dan password baru harus diisi',
      });
    }

    // Cek password minimal 6 karakter
    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password baru minimal 6 karakter',
      });
    }

    // Cari user berdasarkan email atau nomor telepon
    const isEmail = emailOrPhone.includes('@');
    
    let user;
    if (isEmail) {
      user = await User.findOne({ 
        email: emailOrPhone,
        resetPasswordToken: token,
        resetPasswordExpire: { $gt: Date.now() }
      });
    } else {
      user = await User.findOne({ 
        noTelepon: emailOrPhone,
        resetPasswordToken: token,
        resetPasswordExpire: { $gt: Date.now() }
      });
    }

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Token reset password tidak valid atau sudah kadaluarsa',
      });
    }

    // Set password baru
    user.password = newPassword;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    await user.save();

    // Generate token baru
    const jwtToken = user.getSignedJwtToken();

    res.status(200).json({
      success: true,
      message: 'Password berhasil direset',
      token: jwtToken,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: 'Server Error',
    });
  }
};