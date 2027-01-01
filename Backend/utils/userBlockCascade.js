const mongoose = require('mongoose');
const User = require('../Model/userModel');
const Advertisement = require('../Model/Advertiesetment');
const Conversation = require('../Model/Conversation');
const Message = require('../Model/Message');
const Review = require('../Model/Review');
const AdChat = require('../Model/AdChat');
const AdView = require('../Model/AdView');
const VerificationRequest = require('../Model/VerificationRequest');

const cascadeHideUserActivity = async (userId, adminId = null, reason = '') => {
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    throw new Error('Invalid user ID for block cascade');
  }

  const userObjectId = new mongoose.Types.ObjectId(userId);
  const userIdStr = String(userObjectId);
  const cleanReason = typeof reason === 'string' ? reason.trim().slice(0, 500) : '';
  const safeAdminId =
    adminId && mongoose.Types.ObjectId.isValid(adminId)
      ? new mongoose.Types.ObjectId(adminId)
      : null;
  const now = new Date();

  const targetUser = await User.findById(userObjectId)
    .select('role isActive isVerified')
    .lean();

  if (!targetUser) {
    throw new Error('User not found for block cascade');
  }

  const roleLower = (targetUser.role || '').toLowerCase();
  if (roleLower === 'admin') {
    throw new Error('Cannot block an administrator account');
  }

  const isSeller = roleLower === 'seller';

  // 1. Update User block fields (revoke verified flag for sellers)
  const userUpdate = {
    isActive: false,
    blockedAt: now,
    blockedReason: cleanReason,
  };
  if (isSeller) {
    userUpdate.isVerified = false;
  }
  await User.updateOne({ _id: userObjectId }, { $set: userUpdate });

  // 2. Soft-hide seller's non-block-hidden ads (preserves original status/reason)
  let adsHidden = 0;
  let verificationsRevoked = 0;

  if (isSeller) {
    const adsToHide = await Advertisement.find({
      seller_id: userObjectId,
      hiddenByBlock: { $ne: true },
    })
      .select('_id status moderationReason')
      .lean();

    if (adsToHide.length > 0) {
      const adReason = cleanReason
        ? `Hidden because seller account is blocked: ${cleanReason}`
        : 'Hidden because seller account is blocked.';

      const bulkRes = await Advertisement.bulkWrite(
        adsToHide.map((ad) => ({
          updateOne: {
            filter: { _id: ad._id, hiddenByBlock: { $ne: true } },
            update: {
              $set: {
                previousStatus: ad.status ?? null,
                previousModerationReason: ad.moderationReason || '',
                status: 'hidden',
                hiddenByBlock: true,
                moderationReason: adReason,
              },
            },
          },
        }))
      );
      adsHidden = bulkRes.modifiedCount || 0;
    }

    // Revoke pending and active approved verification requests (keeps older history intact)
    const verRes = await VerificationRequest.updateMany(
      { sellerId: userObjectId, status: { $in: ['pending', 'approved'] } },
      {
        $set: {
          status: 'revoked',
          adminNote: cleanReason
            ? `Verification revoked because account was blocked: ${cleanReason}`
            : 'Verification revoked because account was blocked.',
          reviewedBy: safeAdminId,
          reviewedAt: now,
        },
      }
    );
    verificationsRevoked = verRes.modifiedCount || 0;
  }

  // 3. Soft-hide Conversations, Messages (String IDs), Reviews, AdChats, AdViews (ObjectId)
  const [convRes, msgRes, reviewRes, adChatRes, adViewRes] = await Promise.all([
    Conversation.updateMany(
      { participants: userIdStr },
      { $addToSet: { blockedParticipants: userIdStr } }
    ),
    Message.updateMany(
      { $or: [{ senderId: userIdStr }, { receiverId: userIdStr }] },
      { $addToSet: { blockedParticipants: userIdStr } }
    ),
    Review.updateMany(
      { $or: [{ sellerId: userObjectId }, { userId: userObjectId }] },
      { $addToSet: { hiddenByUsers: userObjectId } }
    ),
    AdChat.updateMany(
      { $or: [{ seller_id: userObjectId }, { buyer_id: userObjectId }] },
      { $addToSet: { hiddenByUsers: userObjectId } }
    ),
    AdView.updateMany(
      { $or: [{ seller_id: userObjectId }, { buyer_id: userObjectId }] },
      { $addToSet: { hiddenByUsers: userObjectId } }
    ),
  ]);

  return {
    adsHidden,
    verificationsRevoked,
    conversationsHidden: convRes.modifiedCount || 0,
    messagesHidden: msgRes.modifiedCount || 0,
    reviewsHidden: reviewRes.modifiedCount || 0,
    adChatsHidden: adChatRes.modifiedCount || 0,
    adViewsHidden: adViewRes.modifiedCount || 0,
  };
};

const cascadeRestoreUserActivity = async (userId) => {
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    throw new Error('Invalid user ID for unblock cascade');
  }

  const userObjectId = new mongoose.Types.ObjectId(userId);
  const userIdStr = String(userObjectId);

  const exists = await User.exists({ _id: userObjectId });
  if (!exists) {
    throw new Error('User not found for unblock cascade');
  }

  // 1. Restore account access ONLY — keeps isVerified as false until admin re-verifies
  await User.updateOne(
    { _id: userObjectId },
    {
      $set: {
        isActive: true,
        blockedAt: null,
        blockedReason: '',
      },
    }
  );

  // 2. Restore only ads that were hidden by block (never revives admin-rejected / user-hidden ads)
  const adsToRestore = await Advertisement.find({
    seller_id: userObjectId,
    hiddenByBlock: true,
  })
    .select('_id previousStatus previousModerationReason')
    .lean();

  let adsRestored = 0;
  if (adsToRestore.length > 0) {
    const bulkRes = await Advertisement.bulkWrite(
      adsToRestore.map((ad) => ({
        updateOne: {
          filter: { _id: ad._id, hiddenByBlock: true },
          update: {
            $set: {
              status: ad.previousStatus ?? 'pending',
              moderationReason: ad.previousModerationReason || '',
              hiddenByBlock: false,
              previousStatus: null,
              previousModerationReason: '',
            },
          },
        },
      }))
    );
    adsRestored = bulkRes.modifiedCount || 0;
  }

  // 3. Pull this user's ID only (records stay hidden if the OTHER participant is still blocked)
  const [convRes, msgRes, reviewRes, adChatRes, adViewRes] = await Promise.all([
    Conversation.updateMany(
      { blockedParticipants: userIdStr },
      { $pull: { blockedParticipants: userIdStr } }
    ),
    Message.updateMany(
      { blockedParticipants: userIdStr },
      { $pull: { blockedParticipants: userIdStr } }
    ),
    Review.updateMany(
      { hiddenByUsers: userObjectId },
      { $pull: { hiddenByUsers: userObjectId } }
    ),
    AdChat.updateMany(
      { hiddenByUsers: userObjectId },
      { $pull: { hiddenByUsers: userObjectId } }
    ),
    AdView.updateMany(
      { hiddenByUsers: userObjectId },
      { $pull: { hiddenByUsers: userObjectId } }
    ),
  ]);

  return {
    adsRestored,
    conversationsRestored: convRes.modifiedCount || 0,
    messagesRestored: msgRes.modifiedCount || 0,
    reviewsRestored: reviewRes.modifiedCount || 0,
    adChatsRestored: adChatRes.modifiedCount || 0,
    adViewsRestored: adViewRes.modifiedCount || 0,
  };
};

module.exports = {
  cascadeHideUserActivity,
  cascadeRestoreUserActivity,
};