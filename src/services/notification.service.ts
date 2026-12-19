import { sendPush } from "../utils/firebase.utility";
import User from "../models/User.model";
import Notification from "../models/Notification.model";
import {
  NOTIFICATION_TYPE,
  NOTIFICATION_SUBTYPE,
  NOTIFICATION_CATEGORY,
} from "../utils/constants.utility";

// Store type/subType inside data too, so tapping an item in the in-app list
// (GET /notifications) can use the same navigation logic as a push tap.
const withRoutingKeys = (
  data: any,
  type: NOTIFICATION_TYPE,
  subType?: NOTIFICATION_SUBTYPE
) => ({ ...data, type: type.toLowerCase(), ...(subType && { subType }) });

class NotificationService {
  async sendNotification(
    userId: string,
    body: {
      title: string;
      message: string;
      actionUrl?: string;
      data?: any;
      type: NOTIFICATION_TYPE;
      subType?: NOTIFICATION_SUBTYPE;
      category: NOTIFICATION_CATEGORY;
    }
  ) {
    const { title, message, data = {}, actionUrl, type, subType, category } = body;
    const user = await User.findById(userId);
    if (!user?.notificationsEnabled) return;
    // Respect the user's push setting; the in-app record below is still saved
    const pushEnabled = (user as any).notificationSettings?.channels?.push !== false;
    if (user.fcmToken && pushEnabled) {
      await sendPush([user.fcmToken], {
        title,
        body: message,
        type,
        subType,
        data,
      });
    }
    await Notification.create({
      userId: userId,
      title,
      message,
      data: withRoutingKeys(data, type, subType),
      actionUrl,
      type,
      category,
    });
  }

  async sendBulkNotification(
    userIds: string[],
    body: {
      title: string;
      message: string;
      actionUrl?: string;
      data?: any;
      type: NOTIFICATION_TYPE;
      subType?: NOTIFICATION_SUBTYPE;
      category: NOTIFICATION_CATEGORY;
    }
  ) {
    const { title, message, data = {}, actionUrl, type, subType, category } = body;
    // Get all users with their FCM tokens
    let users = await User.find({
      _id: { $in: userIds },
      fcmToken: { $exists: true, $ne: null },
    }).select("fcmToken notificationsEnabled");

    // Filter users who have notifications enabled
    users = users.filter(
      (user) =>
        user?.notificationsEnabled ||
        typeof user?.notificationsEnabled === "undefined"
    );

    // Extract FCM tokens
    const fcmTokens = users
      .map((user) => user?.fcmToken)
      .filter((token) => token) as string[];

    // Send push notifications in bulk
    if (fcmTokens.length > 0) {
      await sendPush(fcmTokens, {
        title,
        body: message,
        type,
        subType,
        data,
      });
    }

    // Create notification records in bulk
    const notifications = userIds.map((userId) => ({
      userId: userId,
      title,
      message,
      data: withRoutingKeys(data, type, subType),
      actionUrl,
      type,
      category,
    }));

    await Notification.insertMany(notifications);
  }

  async sendToAllUsers(body: {
    title: string;
    message: string;
    actionUrl?: string;
    data?: any;
    type: NOTIFICATION_TYPE;
    subType?: NOTIFICATION_SUBTYPE;
    category: NOTIFICATION_CATEGORY;
  }) {
    const { title, message, data = {}, actionUrl, type, subType, category } = body;
    // Get all users with FCM tokens
    let users = await User.find({
      fcmToken: { $exists: true, $ne: null },
    }).select("_id fcmToken");

    // Filter users who have notifications enabled
    users = users.filter(
      (user) =>
        user?.notificationsEnabled ||
        typeof user?.notificationsEnabled === "undefined"
    );

    // Extract user IDs and FCM tokens

    const userIds = users.map((user) => user._id.toString());
    const fcmTokens = users
      .map((user) => user.fcmToken)
      .filter((token) => token) as string[];

    // Send push notifications
    if (fcmTokens.length > 0) {
      await sendPush(fcmTokens, {
        title,
        body: message,
        type,
        subType,
        data,
      });
    }

    // Create notification records
    const notifications = userIds.map((userId) => ({
      userId: userId,
      title,
      message,
      data: withRoutingKeys(data, type, subType),
      actionUrl,
      type,
      category,
    }));

    await Notification.insertMany(notifications);
  }
}

export default new NotificationService();
