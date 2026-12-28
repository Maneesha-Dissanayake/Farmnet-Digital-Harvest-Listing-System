const Subscriber = require('../Model/Subscriber');

const subscribeEmail = async (req, res) => {
  try {
    const rawEmail = req.body?.email;
    const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid email address.',
      });
    }

    const existing = await Subscriber.findOne({ email });
    if (existing) {
      if (!existing.isActive) {
        existing.isActive = true;
        await existing.save();
        return res.status(200).json({
          success: true,
          message: 'Welcome back! Your subscription has been reactivated.',
        });
      }
      return res.status(200).json({
        success: true,
        alreadySubscribed: true,
        message: 'You are already subscribed to FarmNet harvest updates.',
      });
    }

    const role = ['buyer', 'seller'].includes(req.body?.role) ? req.body.role : 'buyer';

    await Subscriber.create({ email, role });

    return res.status(201).json({
      success: true,
      message: 'Subscribed! You will receive weekly harvest and price updates.',
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(200).json({
        success: true,
        alreadySubscribed: true,
        message: 'You are already subscribed to FarmNet harvest updates.',
      });
    }
    console.error('Subscribe error:', err);
    return res.status(500).json({
      success: false,
      message: 'Could not complete subscription right now.',
    });
  }
};

module.exports = { subscribeEmail };