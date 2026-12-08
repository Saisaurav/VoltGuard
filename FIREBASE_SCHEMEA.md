# VoltGuard Firebase setup and database structure

The website, customer portal (`/account`) and fleet dashboard (`/dashboard`) all read from one Firebase project:
**Firebase Authentication** for sign-in and **Cloud Firestore** for data.

## 1. Setup

1. Create a Firebase project, add a **Web app**, and copy its config into
   `public/_legacy/site/assets/firebase-config.js`.
2. **Authentication → Sign-in method**: enable **Email/Password** and **Google**.
   Add your live domain under **Authentication → Settings → Authorized domains**.
3. **Firestore Database**: create it (production mode), then deploy the rules and index from this repo:
   `firebase deploy --only firestore` (uses `firebase.json`, `firestore.rules`, `firestore.indexes.json`).
4. Create your first organisation by hand (see "Bootstrapping an organisation").

All timestamps are Firestore **Timestamps**. The app converts them to milliseconds when it reads them.

## 2. Who goes where after login

- `users/{uid}.orgId` is empty → personal customer portal at `/account`.
- `users/{uid}.orgId` is set and `orgs/{orgId}/members/{uid}.status == "Active"` → fleet dashboard at `/dashboard`.
- On every login the app checks `invites/{email}`. If an invite exists, the user joins that organisation automatically.

## 3. Personal accounts (customer portal)

### `users/{uid}`
| field | type | notes |
|---|---|---|
| name | string | |
| email | string | lower-case |
| phone | string | optional |
| accountType | string | `personal` or `organisation` |
| orgId | string \| null | organisation id for fleet users |
| createdAt | timestamp | |
| prefs | map | `{ emailAlerts: bool, weeklySummary: bool, units: string }` |
| warranty | map | optional purchase details from Settings |

### `users/{uid}/devices/{serial}`
`name`, `registeredAt`, `lastSyncAt`, `battery` (0-100), `firmware`, `pendingRecords` (number).
Created when the customer registers a serial. Sync fields are written by the device sync backend.

### `users/{uid}/records/{id}` (written by the sync backend)
`deviceId` (serial), `seq`, `timestamp`, `baseline`, `raw`, `adjusted`, `peak`, `mode`, `battery`, `firmware`, `unstable` (bool).

### `users/{uid}/notifications/{id}` (written by the backend)
`title`, `body`, `type` (`info` \| `warning` \| `alert`), `createdAt`, `read` (bool, the user can flip it).

### `users/{uid}/tickets/{id}`
`subject`, `message`, `email`, `status` (`Open` \| `In progress` \| `Resolved`), `createdAt`. Support staff update status from the console or backend.

### `deviceRegistry/{serial}`
`ownerUid`, `registeredAt`. Guarantees one owner per serial.

## 4. Organisations (fleet dashboard)

### `orgs/{orgId}`
| field | type | notes |
|---|---|---|
| name | string | shown in the sidebar and reports |
| type | string | e.g. `Forest department` |
| plan, domain | string | optional |
| firmware | map | `{ current: "1.4.2", releasedAt: timestamp }` (set by you or your backend) |
| settings | map | `{ syncThresholdH: 72, offlineDays: 7, lowBattery: 20, tz, autoFw, retention }` |

### `orgs/{orgId}/members/{uid}`
`name`, `email`, `role` (`Admin` \| `Manager` \| `Operator`), `team` (team name), `status` (`Active` \| `Suspended` \| `Removed`),
`joinedAt`, `lastActiveAt`, `prefs` (personal notification and date-format settings).
Operators only see devices where `assignedTo` equals their name.

### `orgs/{orgId}/teams/{teamKey}`
`name`, `short`, `color` (hex), `order` (number), `ops` (array of operator names, optional).

### `orgs/{orgId}/sites/{siteId}`
`name`, `team` (team key), `x`, `y` (position on the site map, 0-1000 by 0-620).

### `orgs/{orgId}/devices/{deviceId}` (e.g. `VG-001`)
`serial`, `name`, `team` (team name), `assignedTo` (member name), `homeSite` (site id), `state` (`active` \| `retired` \| `lost`),
`battery`, `firmware`, `storage` (% used), `lastSyncAt`, `note`, `fwRequested`, `addedAt`, `addedBy`.
Admins and Managers add and edit these in the dashboard; battery, firmware, storage and lastSyncAt are updated by the sync backend.

### `orgs/{orgId}/records/{id}` (created by the sync backend)
`deviceId`, `seq`, `timestamp`, `baseline`, `raw`, `adjusted`, `peak`, `mode`, `samples`, `battery`, `firmware`,
`site` (site id tagged by the operator, optional), `unstable`, `timeUncertain`,
`review` (`unreviewed` \| `pending` \| `reviewed` \| `fence` \| `conductor` \| `false`), `note`, `reviewedBy`, `reviewedByUid`, `reviewedAt`.
Records with `adjusted >= 300` appear as unusual readings. The dashboard loads the last 400 days.

### `orgs/{orgId}/syncs/{id}` (created by the sync backend)
`deviceId`, `at`, `records` (count uploaded), `ok` (bool).

### `orgs/{orgId}/alertState/{alertKey}`
`status` (`open` \| `reviewed`), `label`, `by`, `at`. Review state for device alerts (offline, low battery, firmware, repeated detections).

### `orgs/{orgId}/audit/{id}` (append-only)
`t`, `user`, `uid`, `action`, `resource`, `desc`, `cat` (`Device` \| `Review` \| `User` \| `Settings` \| `Report`).

### `invites/{email}`
`orgId`, `orgName`, `name`, `role`, `team`, `invitedBy`, `invitedAt`. Deleted when the person joins.

### `enquiries/{id}`
Website enquiry form submissions: form fields plus `createdAt`, `status: "new"`, `page`. Read them in the console.

## 5. Bootstrapping an organisation

Admins can invite everyone else from **Team & Access**, but the first Admin is created by hand in the Firestore console:

1. Have the first admin sign up on the site, then copy their UID from **Authentication → Users**.
2. Create `orgs/{orgId}` with `name`, `type`, `settings`, `firmware`.
3. Create `orgs/{orgId}/members/{uid}` with `role: "Admin"`, `status: "Active"`, `name`, `email`.
4. Set `orgId` on `users/{uid}`.
5. Add documents in `teams` and `sites`.

## 6. What the browser does not write

Device readings (`records`, `syncs`, device battery/firmware/lastSyncAt, personal notifications) come from the
device sync service using the Firebase Admin SDK, which bypasses these rules. The website never fabricates readings.
