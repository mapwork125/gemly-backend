
const { initializeApp, cert } = require("firebase-admin/app");
const { getMessaging } = require("firebase-admin/messaging");

const serviceAccount = require(
  "./gemly-d3a0d-firebase-adminsdk-fbsvc-de6cce481e.json"
);

initializeApp({
  credential: cert(serviceAccount),
});

const userToken = "dkIzPo6iRT6g5qj-HiNWAo:APA91bHby4_ixuMRbrvO17VBrDprKtxU6UvK_9efz89R8wkF8YgsRUEOxygQ_LKSOzMMp-xOlV3eYK6BLnlC8iqPZnhr9ymEstFrqs6GcMQX1WvRYWE8gjI";

async function sendPush() {
  try {
    const response = await getMessaging().send({
      token: userToken,
      notification: {
        title: "Test Push",
        body: "Hello! Firebase notification is working.",
      },
      data: {
        type: "test",
        screen: "home",
      },
    });

    console.log("Successfully sent:", response);
  } catch (error) {
    console.error("Error sending push:", error);
  }
}

sendPush();
