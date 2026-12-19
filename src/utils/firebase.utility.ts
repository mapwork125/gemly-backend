// import * as admin from "firebase-admin";

// var serviceAccount = require("../../gemly-d3a0d-firebase-adminsdk-fbsvc-de6cce481e.json");
// admin.initializeApp({
//   credential: admin.credential.cert(serviceAccount),
// });

// export const sendPush = async (userTokens: string[], payload: any) => {
//   try {
//     //@ts-ignore
//     const response = await admin.messaging().sendToDevice(userTokens, payload);
//     console.log("Successfully sent message:", response);
//     return true;
//   } catch (error) {
//     console.log("Error sending message:", error);
//     return false;
//   }
// };



import { initializeApp, cert, getApps, App } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';

const serviceAccount = require('../../gemly-d3a0d-firebase-adminsdk-fbsvc-de6cce481e.json');

export const firebaseApp: App =
  getApps().length > 0
    ? getApps()[0]
    : initializeApp({
        credential: cert(serviceAccount),
      });

export interface PushPayload {
  title: string;
  body: string;
  type: string;
  subType?: string;
  data?: Record<string, any>;
}

// Only these keys are forwarded to the device. This keeps the push under FCM's
// 4KB limit and stops sensitive values (e.g. Stripe clientSecret) leaking into it.
const PUSH_DATA_KEYS = [
  'requirementId',
  'bidId',
  'dealId',
  'dealNumber',
  'escrowId',
  'conversationId',
  'messageId',
  'unreadCount',
];

/**
 * Build the FCM message described in the notification spec.
 * FCM accepts only `title`/`body` in notification and only strings in data.
 */
export const buildPushMessage = ({
  title,
  body,
  type,
  subType,
  data = {},
}: PushPayload) => {
  const pushData: Record<string, string> = {
    type: type.toLowerCase(), // the app expects requirement | bid | deal | chat
    clickAction: 'FLUTTER_NOTIFICATION_CLICK',
    timestamp: Date.now().toString(),
  };
  if (subType) pushData.subType = subType;

  for (const key of PUSH_DATA_KEYS) {
    if (data[key] !== undefined && data[key] !== null) {
      pushData[key] = String(data[key]); // ObjectId / number -> string
    }
  }

  return {
    notification: { title, body },
    data: pushData,
    android: {
      priority: 'high' as const,
      // The app must create a notification channel with this same id
      notification: { sound: 'default', channelId: 'default' },
    },
    apns: { payload: { aps: { sound: 'default', badge: 1 } } },
  };
};

// Never throws: a failed push must not break the action that triggered it.
export const sendPush = async (
  userTokens: string[],
  payload: PushPayload,
): Promise<boolean> => {
  try {
    if (!userTokens || userTokens.length === 0) {
      console.log('No FCM tokens provided');
      return false;
    }

    const messaging = getMessaging(firebaseApp);

    const response = await messaging.sendEachForMulticast({
      tokens: userTokens,
      ...buildPushMessage(payload),
    });

    console.log('Successfully sent:', response.successCount);
    console.log('Failed:', response.failureCount);

    response.responses.forEach((result, index) => {
      if (!result.success) {
        console.error(
          `FCM token ${index} failed:`,
          result.error?.message,
        );
      }
    });

    return response.successCount > 0;
  } catch (error) {
    console.error('Error sending push:', error);
    return false;
  }
};
