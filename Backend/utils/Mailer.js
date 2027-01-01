const nodemailer = require('nodemailer');

const SUPPORT_EMAIL = 'farmnet.support@gmail.com';

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

const sendAccountStatusEmail = async ({ to, name, action }) => {
  if (!to) return;

  const isBlocked = action === 'block';
  const statusLabel = isBlocked ? 'Blocked' : 'Unblocked';

  const message = isBlocked
    ? 'Your FarmNet account has been blocked by an administrator. You will not be able to access your account until it is unblocked.'
    : 'Good news! Your FarmNet account has been unblocked by an administrator. You can now log in and use your account normally.';

  try {
    await transporter.sendMail({
      from: `"FarmNet Support" <${process.env.EMAIL_USER}>`,
      to,
      replyTo: SUPPORT_EMAIL,
      subject: `FarmNet Account ${statusLabel}`,
      text: `Hi ${name || 'User'},

${message}

${
  isBlocked
    ? `To request an unblock or if you need any help, please email us at ${SUPPORT_EMAIL}.`
    : `If you need any help, feel free to email us at ${SUPPORT_EMAIL}.`
}

Regards,
FarmNet Admin Team`,

    });
  } catch (error) {
    console.error('Failed to send account status email:', error.message);
  }
};

module.exports = { sendAccountStatusEmail };