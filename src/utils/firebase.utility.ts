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

export const sendPush = async (
  userTokens: string[],
  payload: any,
): Promise<boolean> => {
  try {
    if (!userTokens || userTokens.length === 0) {
      console.log('No FCM tokens provided');
      return false;
    }

    const messaging = getMessaging(firebaseApp);

    const response = await messaging.sendEachForMulticast({
      tokens: userTokens,
      notification: payload.notification,
      data: payload.data,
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
