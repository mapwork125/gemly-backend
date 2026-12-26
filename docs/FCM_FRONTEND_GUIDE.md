# Gemly – Push Notification API Changes (For Flutter Developer)

Base URL: `{{baseUrl}}` = `<server>/api/v1`
Auth header: `Authorization: Bearer <token>`
Postman: import the updated `postman_collection.json`.

## 1. Summary

| # | API | Status | What the app has to do |
| :- | :--- | :--- | :--- |
| 1 | `PUT /auth/fcm-token` | **NEW** | Call it from `onTokenRefresh` |
| 2 | `POST /auth/register` | No format change | Send `fcmToken` in the body |
| 3 | `POST /auth/login` | Behaviour fixed | Send `fcmToken` in the body on **every** login |
| 4 | `POST /auth/logout` | Behaviour changed | Always call it on logout. No body needed; the backend removes the `fcmToken` |
| 5 | `GET /notifications` | Response extended | Read `data.type`, `data.subType` and the IDs for tap navigation |
| 6 | `GET /notifications/sendpushdemo/:token` | Test only | Any logged-in user in development, admin only in production. Do not call it from the app |

Total: **1 new API**, 5 existing APIs to check.

## 2. New API: update FCM token

`PUT /auth/fcm-token` (login required, works for every account status including `PENDING_KYC`)

```json
{ "fcmToken": "<DEVICE_FCM_TOKEN>" }
```

Response `200`:

```json
{ "success": true, "message": "FCM token updated successfully", "data": {} }
```

Errors: `400` when `fcmToken` is missing or empty, `401` when the auth token is missing.

## 3. Register and Login: send `fcmToken`

```json
{
  "email": "user@example.com",
  "password": "********",
  "fcmToken": "<DEVICE_FCM_TOKEN>"
}
```

(Register takes the same `fcmToken` field along with its existing fields.)

- `fcmToken` is optional. If the token is not available yet, **leave the field out**; an empty string `""` or `null` returns `400`. Send it later with `PUT /auth/fcm-token`.
- One user has one saved token. The latest login device receives the push.

## 4. App setup

1. Create an Android notification channel with the id **`default`** (high importance).
2. Foreground: show a local banner from `onMessage`.
3. Tap: read `data.type`, `data.subType` and the ID, open the screen, then call the detail API.

## 5. Push payload

Every value in `data` is a **String**.

```json
{
  "notification": { "title": "New Bid by Diamond Co.", "body": "You have a new bid on your requirement \"1.5ct Round\"." },
  "data": {
    "type": "bid",
    "subType": "NEW_BID",
    "requirementId": "6b26bcc7f67f45891b236963",
    "bidId": "6b26bcc7f67f45891b236968",
    "clickAction": "FLUTTER_NOTIFICATION_CLICK",
    "timestamp": "1797700807800"
  }
}
```

## 6. Events and navigation

Every push also has `type`, `clickAction` and `timestamp`.

| # | `type` | `subType` | Receiver | IDs in `data` | Open screen | Status |
| :- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `requirement` | `NEW_MATCHING_REQUIREMENT` | Seller | `requirementId` | `/requirement_detail` | Ready |
| 2 | `requirement` | `REQUIREMENT_EXPIRED` | Buyer | `requirementId` | `/requirement_detail` | Ready |
| 3 | `requirement` | `REQUIREMENT_UPDATED` | Seller | `requirementId`, `bidId` | `/requirement_detail` | Ready |
| 4 | `bid` | `NEW_BID` | Buyer | `requirementId`, `bidId` | `/requirement_detail` or `/offer_list` | Ready |
| 5 | `bid` | `BID_ACCEPTED` | Seller | `requirementId`, `bidId` | `/offer_list` | Ready (no `dealId`, see below) |
| 6 | `bid` | `BID_REJECTED` | Seller | `requirementId`, `bidId` | `/offer_list` or `/notifications` | Ready |
| 7 | `bid` | `BID_WITHDRAWN` | Buyer | `requirementId`, `bidId` | `/requirement_detail` | Ready |
| 8 | `deal` | `DEAL_CREATED` | Buyer & Seller | `dealId`, `dealNumber` | Deal Detail → fallback `/notifications` | Ready |
| 9 | `deal` | `PAYMENT_PENDING` | Buyer & Seller | `dealId`, `escrowId` | Deal / Payment → fallback `/notifications` | Ready |
| 10 | `deal` | `PAYMENT_RECEIVED` | Seller | `dealId`, `escrowId` | Deal Detail → fallback `/notifications` | Ready |
| 11 | `deal` | Diamond Shipped | Buyer | - | - | **Not available yet** |
| 12 | `deal` | Delivery Confirmed | Seller | - | - | **Not available yet** |
| 13 | `deal` | `DEAL_COMPLETED` | Buyer & Seller | `dealId`, `escrowId` | Deal Detail → fallback `/notifications` | Ready |
| 14 | `deal` | Deal Disputed | Buyer & Seller | - | - | **Not available yet** |
| 15 | `deal` | `DEAL_CANCELED` | Buyer & Seller | `dealId`, `escrowId` | Deal Detail → fallback `/notifications` | Ready (sent on refund) |
| 16 | `chat` | `NEW_MESSAGE` | Recipient | `conversationId`, `messageId` | `/chat_thread` | Ready (only when the recipient is offline on the socket) |
| 17 | `chat` | `UNREAD_MESSAGES_REMINDER` | User | `unreadCount` | `/chat_list` | Ready (once a day) |

Extra events that are not in the original spec:

| `type` | `subType` | Receiver | IDs in `data` | Open screen (suggested) |
| :--- | :--- | :--- | :--- | :--- |
| `bid` | `BID_UPDATED` | Buyer | `requirementId`, `bidId` | `/requirement_detail` |
| `deal` | `PAYMENT_HELD` | Buyer | `dealId`, `escrowId` | Deal Detail → fallback `/notifications` |
| `deal` | `PAYMENT_FAILED` | Buyer | `dealId`, `escrowId` | Deal / Payment → fallback `/notifications` |
| `requirement` | `REQUIREMENTS_DIGEST` | Seller | none | Requirement list |

Notes:
- **`BID_ACCEPTED` has no `dealId`**, because the deal is created in a later step. The `DEAL_CREATED` push brings the `dealId`.
- For any unknown `type` / `subType`, or a missing ID, open `/notifications`. Admin, ad and rating notifications arrive with type `system` or `general` and no `subType`.

## 7. In-app notification list

`GET /notifications`: each item now looks like this (IDs depend on the event):

```json
{
  "_id": "...",
  "title": "Bid Accepted!",
  "message": "Your bid on \"1.5ct Round\" has been accepted!",
  "type": "BID",
  "read": false,
  "data": { "type": "bid", "subType": "BID_ACCEPTED", "requirementId": "...", "bidId": "..." },
  "createdAt": "..."
}
```

- Use **`data.type`** (lowercase, same as the push), not the outer `type` (uppercase).
- Old notifications do not have `data.type` / `data.subType`; handle null.

| Action | API |
| :--- | :--- |
| Mark one as read | `PUT /notifications/read/:id` |
| Mark all as read | `PUT /notifications/read-all` |
| Delete | `DELETE /notifications/:id` |

## 8. Detail APIs to call after a tap (existing)

| ID received | API |
| :--- | :--- |
| `requirementId` | `GET /requirements/:requirementId` |
| `requirementId` + `bidId` | `GET /bids/:requirementId/:bidId/:userType` (`userType` = `buyer` or `seller`) |
| `dealId` | `GET /deals/:dealId` |
| `dealId` (payment status) | `GET /escrow/:dealId` |
| `conversationId` | `GET /chat/:conversationId?page=1&limit=50` |
| Chat list | `GET /chat/conversations?page=1&limit=20` |

## 9. App checklist

- [ ] Send `fcmToken` in register and login
- [ ] Call `PUT /auth/fcm-token` from `onTokenRefresh`
- [ ] Call `POST /auth/logout` on logout
- [ ] Create the Android channel `default`
- [ ] Navigate using `type` + `subType` + ID (foreground, background, killed)
- [ ] Use the same navigation for taps in the in-app list
- [ ] Fall back to `/notifications` for unknown events
