# Push Notifications Architecture & Setup Guide (`docs/PUSH_SETUP.md`)

This guide outlines the production setup for real Android push notifications for **«مجتمع ثانوية عامة»**, powered by Expo Notifications, FCM V1, and Supabase Edge Functions.

---

## 1. Architecture Overview

```
[Staff sends Announcement / System event occurs]
              │
              ▼
   (INSERT into public.notifications)
              │
              ▼ [Database Webhook: send-push-on-notification]
   (HTTP POST with x-webhook-secret)
              │
              ▼
  [Supabase Edge Function: send-push]
              │
              ├─► Fetches recipient's tokens from `push_tokens` (service role)
              ├─► Batches requests (<= 100) to https://exp.host/--/api/v2/push/send
              └─► Deletes any `DeviceNotRegistered` tokens automatically
              │
              ▼
    [Expo Push Service / FCM v1]
              │
              ▼
    [Android Device Tray & Notification Center]
```

---

## 2. Step-by-Step Production Setup for the Owner

### Step 1: Firebase Project & Android Credentials
1. Open the [Firebase Console](https://console.firebase.google.com/) and create a project (e.g. `thanaweya-community`).
2. Add an Android app with the package ID configured in `ANDROID_PACKAGE` (e.g. `com.thanaweya.student`).
3. Download `google-services.json`.
4. Upload `google-services.json` to EAS as a file secret:
   ```bash
   eas secret:create --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json
   ```
5. In Firebase Project Settings > Service accounts, generate a new private key for Firebase Cloud Messaging (FCM V1).
6. Upload the FCM V1 service account key to EAS credentials:
   ```bash
   eas credentials
   # Select Android > FCM V1 Key and upload the downloaded JSON service account file.
   ```

### Step 2: Deploy Edge Functions
Deploy both functions using Supabase CLI:
```bash
supabase functions deploy claim-push-token --no-verify-jwt
supabase functions deploy send-push --no-verify-jwt
```
*(Note: `claim-push-token` verifies the caller's JWT internally via user client `auth.getUser()`, while `send-push` verifies the shared `x-webhook-secret` header).*

### Step 3: Configure Function Secrets
Set the required secrets in your Supabase project:
```bash
supabase secrets set \
  WEBHOOK_SECRET="your-generated-high-entropy-secret" \
  EXPO_ACCESS_TOKEN="your-expo-access-token"
```
*(Note: `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are provided automatically by the Supabase runtime).*

### Step 4: Configure Supabase Database Webhook
In the Supabase Dashboard:
1. Navigate to **Database** > **Webhooks**.
2. Click **Create a new webhook**:
   - **Name**: `send-push-on-notification`
   - **Table**: `public.notifications`
   - **Events**: `INSERT`
   - **Type of Webhook**: HTTP Request
   - **HTTP Method**: `POST`
   - **HTTP URL**: `https://<your-project-ref>.supabase.co/functions/v1/send-push`
   - **HTTP Headers**:
     - `Content-Type`: `application/json`
     - `x-webhook-secret`: `<your-generated-high-entropy-secret>`
3. Click **Save**.

---

## 3. End-to-End Verification Test

1. Launch the Android student app on a physical device.
2. Sign in as student `s1` (`01011111111`).
3. Confirm that notification permission was granted and token registered in `push_tokens`:
   ```sql
   SELECT * FROM public.push_tokens WHERE user_id = 'student-s1';
   ```
4. Background the app or lock the phone.
5. In the Admin Dashboard (or via SQL), trigger an announcement:
   ```sql
   SELECT send_announcement(
     'تنبيه هام',
     'تم فتح مراجعة الفيزياء وجلسة الامتحان التجريبي.',
     'track-sci',
     'gov-giza'
   );
   ```
6. **Result**: The phone receives an immediate push notification in the system tray with sound and vibration. Tapping opens the exam list.

---

## 4. Scalability & Architectural Note

- Currently, `send_announcement` creates individual rows in `notifications` per recipient, triggering the webhook once per row. For the current cohort scale, this runs reliably and ensures isolated delivery tracking per student.
- **Future Improvement**: For larger-scale cohorts (> 100,000 students), an asynchronous queue (e.g. pg_mq or batch worker) can aggregate notifications into a single batch push call.
