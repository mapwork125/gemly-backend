import User from "../../models/User.model";
import Requirement from "../../models/Requirement.model";
import Bid from "../../models/Bid.model";

import bcrypt from "bcryptjs";
import { generateToken } from "../../utils/jwt.utility";
import { RESPONSE_MESSAGES, USER_STATUS } from "../../utils/constants.utility";
import { CustomError } from "../../utils/customError.utility";
import mongoose from "mongoose";
class AuthService {
  async register(data) {
    const hashed = await bcrypt.hash(data.password, 10);
    data.password = hashed;
    let user: any = await User.findOne({ email: data.email });
    if (user)
      throw new CustomError(
        RESPONSE_MESSAGES.EMAIL_ALREADY_EXISTS,
        "EMAIL_ALREADY_EXISTS",
        409
      );
    user = await User.create(data);
    if (data.fcmToken) await this.saveFcmToken(user._id, data.fcmToken);
    const token = generateToken({
      id: user._id,
      role: user.role,
      userType: user.userType,
      tokenVersion: user.tokenVersion,
    });
    return {userInfo:{userId :user._id,userType:user.userType},user:{status: USER_STATUS.PENDING_KYC, token }};
  }
  async login({ email, password, fcmToken }) {
    // user check
    let user: any = await User.findOne({ email });
    if (!user)
      throw new CustomError(
        RESPONSE_MESSAGES.EMAIL_NOT_MATCH,
        "EMAIL_NOT_MATCH",
        401
      );

    // password check
    const ok = await bcrypt.compare(password, user.password);
    if (!ok)
      throw new CustomError(
        RESPONSE_MESSAGES.PASSWORD_NOT_MATCH,
        "PASSWORD_NOT_MATCH",
        401
      );

    // status validation
    if (user.status === USER_STATUS.REJECTED) {
      throw new CustomError(
        RESPONSE_MESSAGES.REJECTED,
        "ACCOUNT_REJECTED",
        403
      );
    }
    if (user.status === USER_STATUS.SUSPENDED) {
      throw new CustomError(
        RESPONSE_MESSAGES.SUSPENDED,
        "ACCOUNT_SUSPENDED",
        403
      );
    }

    // token
    if (user?.tokenVersion !== 0) {
      user = await User.findOneAndUpdate(
        { email },
        { tokenVersion: 0 },
        { new: true }
      );
    }

    // Save the device token on every login, not only on the first one after a logout
    if (fcmToken) await this.saveFcmToken(user._id, fcmToken);

    const token = generateToken({
      id: user._id,
      role: user.role,
      userType: user.userType,
      tokenVersion: user.tokenVersion,
    });
    
    return { user, token };
  }
  async verifyIdentity(userId, body) {
    return User.findByIdAndUpdate(
      userId,
      { kyc: body, status: USER_STATUS.APPROVED, isVerified: true },//USER_STATUS.PENDING_ADMIN_APPROVAL },
      { new: true }
    );
  }
  async updateProfile(id, body) {
    let user = await User.findById(id);
    if (!user)
      throw new CustomError(
        RESPONSE_MESSAGES.USER_NOT_FOUND,
        "USER_NOT_FOUND",
        404
      );

    //@ts-ignore
    if (body?.phoneNumber) user?.kyc["phoneNumber"] = body.phoneNumber;
    if (body?.companyAddress)
      //@ts-ignore
      user?.kyc["companyDetails"]["companyAddress"] = body?.companyAddress;
    if (body?.diamondIndustryActivity)
      //@ts-ignore
      user?.kyc["diamondIndustryActivity"] = body.diamondIndustryActivity;

    await user.save();
    return user;
  }
  // Save this device's FCM token for the user. A token identifies one device, so
  // remove it from any other account to avoid sending that account's pushes here.
  async saveFcmToken(userId, fcmToken: string) {
    await User.updateMany(
      { fcmToken, _id: { $ne: userId } },
      { $unset: { fcmToken: 1 } }
    );
    await User.updateOne({ _id: userId }, { fcmToken });
  }

  async logout(id) {
    // Also clear fcmToken so this device gets no pushes after logout
    return User.findByIdAndUpdate(
      id,
      { tokenVersion: 1, $unset: { fcmToken: 1 } },
      { new: true }
    );
  }
  async req_bids_dataservice(id){
    console.log("id ",id)
      let requirements = await Requirement.find({ userId: new mongoose.Types.ObjectId(id) });
      //let bids = await Bid.find({ bidder:id.toString() });

      const bids = await Bid.aggregate([
        {
          $match: {
            bidder: new mongoose.Types.ObjectId(id),
          },
        },
        {
          $lookup: {
            from: "requirements",
            let: {
              requirementId: {
                $toObjectId: "$requirementId",
              },
            },
            pipeline: [
              {
                $match: {
                  $expr: {
                    $eq: ["$_id", "$$requirementId"],
                  },
                },
              },
              {
                $lookup: {
                  from: "users",
                  localField: "userId",
                  foreignField: "_id",
                  as: "user",
                },
              },
              {
                $unwind: "$user",
              },
            ],
            as: "requirement",
          },
        },
        {
          $unwind: {
            path: "$requirement",
            preserveNullAndEmptyArrays: true,
          },
        },
        {
          $addFields: {
            user: {
              _id: "$requirement.user._id",
              name: "$requirement.user.name",
              email: "$requirement.user.email",
            },
          },
        },
        {
          $unset: "requirement",
        },
      ]);
      console.log("requirements ",requirements.length )
      console.log("bids ",bids.length )

      return { requirements, bids };

  }
}
export default new AuthService();
