# Gemly – Push Notification & Navigation Specification (For Backend Developer)

This document describes the push notification flow, required FCM payload structure, all 17 supported notification events, and click-navigation requirements between the Backend and the Flutter mobile app.

---

## 1. Simple End-to-End Flow

```mermaid
flowchart LR
    A["1. Event Occurs on Backend\n(New Bid, Chat, Deal, etc.)"] --> B["2. Backend Sends FCM Push\n(notification + data payload)"]
    B --> C{"3. App State"}
    C -- "Foreground (Open)" --> D["Flutter shows local banner\nvia onMessage"]
    C -- "Background / Killed" --> E["OS shows notification banner\nin tray"]
    D --> F["4. User Taps Notification"]
    E --> F
    F --> G["5. App Reads data.type & ID\nOpens Target Screen & Calls GET API"]
```

### Step-by-Step Summary
1. **Token Sync:** On Login / Sign Up (and whenever FCM refreshes the token), the Flutter app sends the device `fcmToken` to the backend.
2. **Backend Push:** When an event happens, the backend sends an FCM message containing both:
   - `notification`: `{ title, body }` (for display)
   - `data`: `{ type, subType, <targetId>, clickAction }` (for routing & loading data)
3. **Display in All App States:**
   - **Foreground:** App receives the push in `onMessage` and displays a local notification banner.
   - **Background / Killed:** Android/iOS displays the notification automatically using `notification` + `android.notification.channelId`.
4. **Click Navigation & Data Load:**
   - When the user taps the notification (from Foreground, Background, or Killed state), Flutter reads `type`, `subType`, and the target ID (e.g., `requirementId`, `bidId`, `dealId`, `conversationId`).
   - Flutter opens the corresponding screen and calls the detail `GET` API using that ID to load fresh data.
   - *(If the app was Killed, Splash checks login/KYC status first, lands on Home, and then opens the target screen.)*

---

## 2. Standard FCM Message Format

> **Important FCM Rules:**
> - Always send **both** `notification` and `data`.
> - Inside `data`, **every value must be a `String`** (FCM does not allow raw numbers, booleans, or nested objects inside `data`).
> - Do **not** send Flutter route paths; send `type`, `subType`, and IDs only.

```json
{
  "token": "<USER_DEVICE_FCM_TOKEN>",
  "notification": {
    "title": "New Bid on Your Requirement",
    "body": "Diamond Co. bid $8500 for 1.5ct Round Natural Diamond"
  },
  "data": {
    "type": "bid",
    "subType": "NEW_BID",
    "requirementId": "req_123",
    "bidId": "bid_456",
    "clickAction": "FLUTTER_NOTIFICATION_CLICK",
    "timestamp": "1733068800000"
  },
  "android": {
    "priority": "high",
    "notification": {
      "sound": "default",
      "channelId": "default"
    }
  },
  "apns": {
    "payload": {
      "aps": {
        "sound": "default",
        "badge": 1
      }
    }
  }
}
```

---

## 3. Master Notifications Table (17 Events)

| # | Type | Event / Notification | Receiver | Required FCM `data` Keys | Needed for Navigation | Click Destination (Flutter App) |
| :- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `requirement` | New Matching Requirement | Seller | `type`, `subType`, `requirementId` | `type` + `requirementId` | Requirement Detail (`/requirement_detail`) |
| 2 | `requirement` | Requirement Expired | Buyer | `type`, `subType`, `requirementId` | `type` + `requirementId` | Requirement Detail (`/requirement_detail`) |
| 3 | `requirement` | Requirement Updated | Seller | `type`, `subType`, `requirementId`, `bidId` | `type` + `requirementId` | Requirement Detail (`/requirement_detail`) |
| 4 | `bid` | New Bid Received | Buyer | `type`, `subType`, `requirementId`, `bidId` | `type`, `subType`, `requirementId`, `bidId` | Requirement Detail / Offers (`/requirement_detail` or `/offer_list`) |
| 5 | `bid` | Bid Accepted | Seller | `type`, `subType`, `bidId`, `dealId` | `type`, `subType`, `bidId`, `dealId` | Deal Detail *(Pending)* / Offers (`/offer_list`) |
| 6 | `bid` | Bid Not Selected (Rejected) | Seller | `type`, `subType`, `bidId`, `requirementId` | `type`, `subType`, `requirementId` | Offers / Notifications (`/offer_list` or `/notifications`) |
| 7 | `bid` | Bid Withdrawn | Buyer | `type`, `subType`, `bidId`, `requirementId` | `type`, `subType`, `requirementId` | Requirement Detail (`/requirement_detail`) |
| 8 | `deal` | Deal Created | Seller | `type`, `subType`, `dealId`, `dealNumber` | `type` + `dealId` | Deal Detail *(Pending)* → Fallback `/notifications` |
| 9 | `deal` | Payment Pending | Buyer & Seller | `type`, `subType`, `dealId`, `escrowId` | `type` + `dealId` | Deal / Payment *(Pending)* → Fallback `/notifications` |
| 10 | `deal` | Payment Received | Seller | `type`, `subType`, `dealId`, `escrowId` | `type` + `dealId` | Deal Detail *(Pending)* → Fallback `/notifications` |
| 11 | `deal` | Diamond Shipped (Tracking) | Buyer | `type`, `subType`, `dealId`, `trackingNumber` | `type` + `dealId` | Deal Detail *(Pending)* → Fallback `/notifications` |
| 12 | `deal` | Delivery Confirmed | Seller | `type`, `subType`, `dealId` | `type` + `dealId` | Deal Detail *(Pending)* → Fallback `/notifications` |
| 13 | `deal` | Deal Completed | Buyer & Seller | `type`, `subType`, `dealId` | `type` + `dealId` | Deal Detail *(Pending)* → Fallback `/notifications` |
| 14 | `deal` | Deal Disputed | Buyer & Seller | `type`, `subType`, `dealId`, `supportTicketId` | `type` + `dealId` | Deal / Support *(Pending)* → Fallback `/notifications` |
| 15 | `deal` | Deal Canceled | Buyer & Seller | `type`, `subType`, `dealId` | `type` + `dealId` | Deal Detail *(Pending)* → Fallback `/notifications` |
| 16 | `chat` | New Message | Recipient | `type`, `subType`, `conversationId`, `messageId` | `type`, `subType`, `conversationId` | Chat Thread (`/chat_thread`) |
| 17 | `chat` | Unread Messages Reminder | User | `type`, `subType`, `unreadCount` | `type`, `subType` | Chat List (`/chat_list`) |

---

## 4. Sample `data` Payloads by Type

### Requirement
```json
{
  "type": "requirement",
  "subType": "NEW_MATCHING_REQUIREMENT",
  "requirementId": "req_abc123",
  "clickAction": "FLUTTER_NOTIFICATION_CLICK"
}
```

### Bid
```json
{
  "type": "bid",
  "subType": "NEW_BID",
  "requirementId": "req_abc123",
  "bidId": "bid_xyz789",
  "clickAction": "FLUTTER_NOTIFICATION_CLICK"
}
```
*(For `BID_ACCEPTED`, also include `"dealId": "deal_456"`.)*

### Deal
```json
{
  "type": "deal",
  "subType": "DIAMOND_SHIPPED",
  "dealId": "deal_456",
  "trackingNumber": "1234567890",
  "clickAction": "FLUTTER_NOTIFICATION_CLICK"
}
```

### Chat
```json
{
  "type": "chat",
  "subType": "NEW_MESSAGE",
  "conversationId": "conv_101",
  "messageId": "msg_202",
  "clickAction": "FLUTTER_NOTIFICATION_CLICK"
}
```

---

## 5. Checklist for Backend Developer

Please confirm the following items so we can finalize navigation and data loading in the app:

1. **Exact `type` & `subType` values:** Confirm that `type` (`requirement`, `bid`, `deal`, `chat`) and `subType` (uppercase event names above) will be included in every FCM `data` payload as strings.
2. **Android `channelId`:** Confirm the exact `channelId` sent in `android.notification.channelId` (e.g. `"default"`), so the Flutter app creates the exact same high-importance channel.
3. **Token Refresh & Logout:**
   - Provide the endpoint to update `fcmToken` when `onTokenRefresh` triggers.
   - Confirm whether `POST /api/v1/auth/logout` removes the user's `fcmToken` (or needs `fcmToken` in the request body).
4. **In-App Notifications & Detail APIs:**
   - Confirm `GET /api/v1/notifications`, `PUT /api/v1/notifications/read/:id`, and `DELETE /api/v1/notifications/:id` are ready, and that `GET /api/v1/notifications` also includes `data` (`requirementId`, `bidId`, `dealId`, `conversationId`) for tap navigation.
   - Confirm single-item detail `GET` endpoints exist for `requirementId`, `bidId`, `dealId`, and `conversationId`.
