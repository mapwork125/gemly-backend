import mongoose from "mongoose";
import Notification from "../../models/Notification.model";


import { getMessaging } from "firebase-admin/messaging";
import { buildPushMessage, firebaseApp } from "../../utils/firebase.utility";
import { NOTIFICATION_SUBTYPE } from "../../utils/constants.utility";
import { CustomError } from "../../utils/customError.utility";

class NService {

  // Sends one test push with the same payload format as the real notifications
  async sendpushdemo(userToken: string, query: any) {
    const {
      type = "chat",
      subType = NOTIFICATION_SUBTYPE.UNREAD_MESSAGES_REMINDER,
      ...data
    } = query;
    try {
      return await getMessaging(firebaseApp).send({
        token: userToken,
        ...buildPushMessage({
          title: "Test Push",
          body: "Hello! Firebase notification is working.",
          type,
          subType,
          data,
        }),
      });
    } catch (error: any) {
      console.error("Error sending push:", error);
      throw new CustomError(error.message, "PUSH_SEND_FAILED", 400);
    }
  }

  async index(userId, q) {
    return Notification.find({
      userId: new mongoose.Types.ObjectId(userId),
    }).sort({ createdAt: -1 });
  }

  async markRead(userId, id) {
    return Notification.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(id),
        userId: new mongoose.Types.ObjectId(userId),
      },
      { read: true },
      { new: true }
    );
  }

  async markAllRead(userId) {
    return Notification.updateMany(
      { userId: userId, read: false },
      { read: true }
    );
  }

  async remove(userId, id) {
    const notification = await Notification.findOne({
      _id: new mongoose.Types.ObjectId(id),
      userId: new mongoose.Types.ObjectId(userId),
    });
    console.log("notification", notification, userId, id);

    if (!notification) {
      return null;
    }
    return Notification.findOneAndDelete({
      _id: new mongoose.Types.ObjectId(id),
      userId: new mongoose.Types.ObjectId(userId),
    });
  }
}
export default new NService();
