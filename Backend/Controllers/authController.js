const User = require('../Model/userModel');
const jwt = require('jsonwebtoken');
const cloudinary = require('cloudinary').v2;
const crypto = require('crypto');
const nodemailer = require('nodemailer');

// Cloudinary Configuration
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Helper to generate JWT token containing user ID and Role
const generateToken = (id, role) => {
  return jwt.sign({ id, role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || '30d',
  });
};

// Helper to extract Cloudinary public_id from a secure_url
const getCloudinaryPublicId = (imageUrl) => {
  if (!imageUrl || !imageUrl.includes('res.cloudinary.com')) return null;

  // Matches everything after "/upload/" (skipping optional version like "v123456/")
  // and strips the file extension (.jpg, .png, .webp, etc.)
  const match = imageUrl.match(/\/upload\/(?:v\d+\/)?([^\.]+)/);
  return match ? match[1] : null;
};

// @desc    Register a new user (Seller or Buyer)
// @route   POST /api/auth/register
// @access  Public (Guest)
exports.registerUser = async (req, res) => {
  try {
    const {
      role,
      email,
      fullName,
      username,
      contactNumber,
      nicNumber,
      farmAddress,
      sellerPassword,
      buyerPassword,
      buyerEmail,
      buyerContact,
      profileImage,
    } = req.body;

    const selectedRole = role === 'seller' ? 'seller' : 'buyer';
    const targetEmail = selectedRole === 'seller' ? email : buyerEmail;
    const targetPassword = selectedRole === 'seller' ? sellerPassword : buyerPassword;

    if (!targetEmail || !targetPassword) {
      return res.status(400).json({ message: 'Please provide email and password' });
    }

    // Upload profile image to Cloudinary if provided
    let uploadedImageUrl = '';
    if (profileImage && profileImage.startsWith('data:image')) {
      const uploadResponse = await cloudinary.uploader.upload(profileImage, {
        folder: 'farmnet/profiles',
        transformation: [
          { width: 400, height: 400, crop: 'fill', gravity: 'face' },
        ],
      });
      uploadedImageUrl = uploadResponse.secure_url;
    }

    // Check if user already exists (also prevents re-registering blocked emails)
    const userExists = await User.findOne({ email: targetEmail });
    if (userExists) {
      return res.status(400).json({ message: 'User already exists with this email' });
    }

    // Prepare payload based on selected role
    const userData = {
      role: selectedRole,
      email: targetEmail,
      password: targetPassword,
      profileImage: uploadedImageUrl || '',
    };

    if (selectedRole === 'seller') {
      userData.fullName = fullName;
      userData.contactNumber = contactNumber;
      userData.nicNumber = nicNumber;
      userData.farmAddress = farmAddress;
    } else {
      userData.username = username;
      userData.contactNumber = buyerContact;
    }

    // Save user (password automatically hashed by pre-save hook)
    const user = await User.create(userData);

    // Return token and user payload
    res.status(201).json({
      success: true,
      token: generateToken(user._id, user.role),
      user: {
        id: user._id,
        role: user.role,
        email: user.email,
        displayName: user.fullName || user.username || user.email,
        profileImage: user.profileImage,
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Authenticate user & get token
// @route   POST /api/auth/login
// @access  Public (Guest)
exports.loginUser = async (req, res) => {
  try {
    const { emailOrUsername, email, username, password } = req.body;
    const identifier = emailOrUsername || email || username;

    if (!identifier || !password) {
      return res.status(400).json({ message: 'Please enter both credentials and password' });
    }

    // Find user by email or username
    const user = await User.findOne({
      $or: [
        { email: identifier.toLowerCase() },
        { username: identifier },
      ],
    });

    // 1. Check if user exists
    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    // Check if user is blocked
    if (user.isActive === false) {
      return res.status(403).json({
        code: 'ACCOUNT_BLOCKED',
        message: 'Your account has been blocked by the Administrator. Please contact support.',
      });
    }

    // Check password match via bcrypt instance method
    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    res.status(200).json({
      success: true,
      token: generateToken(user._id, user.role),
      user: {
        id: user._id,
        role: user.role,
        email: user.email,
        fullName: user.fullName,
        username: user.username,
        contactNumber: user.contactNumber,
        profileImage: user.profileImage || '',
        displayName: user.fullName || user.username || user.email,
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get current authenticated user info
// @route   GET /api/auth/me
// @access  Private (Buyer / Seller / Admin)
exports.getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');

    // Check if user is blocked
    if (user && user.isActive === false) {
      return res.status(403).json({
        code: 'ACCOUNT_BLOCKED',
        message: 'Your account has been blocked.',
      });
    }

    res.status(200).json({
      success: true,
      user,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Change user password
// @route   PUT /api/auth/change-password
// @access  Private
exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Please provide both current and new passwords.',
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters long.',
      });
    }

    const user = await User.findById(req.user._id || req.user.id).select('+password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (user.isActive === false) {
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_BLOCKED',
        message: 'Your account has been blocked.',
      });
    }

    // Reuse the model's matchPassword method
    const isMatch = await user.matchPassword(currentPassword);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect.',
      });
    }

    // Save plain newPassword to trigger pre-save hook for hashing
    user.password = newPassword;
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Password updated successfully!',
    });
  } catch (err) {
    console.error('Change password error:', err);
    res.status(500).json({ success: false, message: 'Server error while changing password.' });
  }
};

// @desc    Update current logged-in user profile
// @route   PUT /api/auth/profile
// @access  Private (Buyer / Seller / Admin)
exports.updateUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id || req.user.id);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Check if user is blocked
    if (user.isActive === false) {
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_BLOCKED',
        message: 'Your account has been blocked.',
      });
    }

    // Upload new profile image to Cloudinary if provided as a base64 string
    if (req.body.profileImage && req.body.profileImage.startsWith('data:image')) {
      const oldPublicId = getCloudinaryPublicId(user.profileImage);

      // 1. Upload the new image first
      const uploadResponse = await cloudinary.uploader.upload(req.body.profileImage, {
        folder: 'farmnet/profiles',
        transformation: [
          { width: 400, height: 400, crop: 'fill', gravity: 'face' },
        ],
      });

      // 2. Delete the previous image from Cloudinary (only after new upload succeeds)
      if (oldPublicId) {
        try {
          await cloudinary.uploader.destroy(oldPublicId);
        } catch (delErr) {
          console.error('Failed to delete old Cloudinary image:', delErr.message);
        }
      }

      user.profileImage = uploadResponse.secure_url;
    }

    // Update editable fields
    if (req.body.fullName !== undefined) user.fullName = req.body.fullName.trim();
    if (req.body.username !== undefined) user.username = req.body.username.trim();
    if (req.body.farmAddress !== undefined) user.farmAddress = req.body.farmAddress.trim();
    if (req.body.contactNumber !== undefined) user.contactNumber = req.body.contactNumber.trim();
    if (req.body.about !== undefined) user.about = req.body.about.trim();


    const updatedUser = await user.save();

    res.status(200).json({
      success: true,
      user: {
        id: updatedUser._id,
        role: updatedUser.role,
        email: updatedUser.email,
        fullName: updatedUser.fullName,
        username: updatedUser.username,
        contactNumber: updatedUser.contactNumber,
        about: updatedUser.about,
        profileImage: updatedUser.profileImage || '',
        displayName: updatedUser.fullName || updatedUser.username || updatedUser.email,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ success: false, message: 'Username or Email already exists' });
    }
    res.status(500).json({ success: false, message: error.message });
  }
};
//fogot password and reset password
exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ success: false, message: 'Please provide your email address.' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(404).json({ success: false, message: 'No account found with that email.' });
    }

    const resetToken = crypto.randomBytes(20).toString('hex');
    user.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');
    user.resetPasswordExpire = Date.now() + 15 * 60 * 1000;
    await user.save({ validateBeforeSave: false });

    const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/reset-password/${resetToken}`;

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    await transporter.sendMail({
      from: `"FarmNet" <${process.env.EMAIL_USER}>`,
      to: user.email,
      subject: 'Password Reset Request - FarmNet',
      html: `
        <div style="font-family: sans-serif; line-height: 1.5; color: #333;">
          <h2>Reset Your Password</h2>
          <p>You requested a password reset for your FarmNet account.</p>
          <p>Click the button below to set a new password. This link expires in <strong>15 minutes</strong>.</p>
          <a href="${resetUrl}" style="display:inline-block;padding:10px 20px;background:#006948;color:#fff;text-decoration:none;border-radius:6px;margin:12px 0;">
            Reset Password
          </a>
          <p>If you did not request this, you can safely ignore this email.</p>
        </div>
      `,
    });

    res.status(200).json({ success: true, message: 'Password reset link sent to your email!' });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ success: false, message: 'Email could not be sent. Please try again later.' });
  }
};

exports.resetPassword = async (req, res) => {
  try {
    const { password } = req.body;
    if (!password || password.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters long.' });
    }

    const resetPasswordToken = crypto.createHash('sha256').update(req.params.token).digest('hex');

    const user = await User.findOne({
      resetPasswordToken,
      resetPasswordExpire: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({ success: false, message: 'Invalid or expired reset link.' });
    }

    user.password = password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    await user.save();

    res.status(200).json({ success: true, message: 'Password reset successful! You can now log in.' });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ success: false, message: 'Failed to reset password.' });
  }
};