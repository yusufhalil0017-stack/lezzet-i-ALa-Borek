# Lezzet-i Âlâ Börek app prototype

Expo / React Native starter for the restaurant's iOS and Android ordering app.

## Run

Install a current Node.js LTS release and npm, then from this folder run:

```sh
npm install
npm start
```

The Expo UI includes the translated menu, customer accounts, weekly/monthly memberships, subscription Coins, orders, and shop management. Customers and staff have separate persistent Supabase Auth sessions. Staff order and membership screens refresh through Supabase Realtime, with a quiet polling fallback. Push notifications use Expo Push Service and a Supabase Edge Function. These server-side features remain inactive until the migrations and function below are configured in the Supabase project. The app does not collect payment; the shop confirms payment and activates memberships. The privacy policy is available in English, Turkish, and Arabic at [privacy-policy.md](privacy-policy.md), and the [public policy URL](https://github.com/yusufhalil0017-stack/lezzet-i-ALa-Borek/blob/main/privacy-policy.md) is intended for App Store Connect and the in-app privacy link. See [the project plan](../خطة-تطبيق-Lezzet-i-Ala.md).

## Connect Supabase

1. Create a Supabase project.
2. Open the SQL Editor and run `supabase/migrations/202612030001_initial_schema.sql`.
3. Copy `.env.example` to `.env` and set `EXPO_PUBLIC_SUPABASE_URL` plus `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from the project's Connect panel.
4. In PowerShell, run `npm.cmd install`, then restart Expo with `npx.cmd expo start -c`.

Do not put a Supabase service-role/secret key in the Expo app. The publishable key is intended for app use with the RLS rules in the migration. Add server-side abuse protection before public launch.
# Shop management access

The shop management screen is available from the small “Shop management” link at the bottom of the customer app. It uses Supabase Auth and does not expose customer records or staff actions to anonymous users.

## Product nutrition facts

Each product card has a nutrition facts view for calories, protein, carbohydrates, total/saturated/trans fat, sugar, fiber, sodium, and cholesterol. Staff can open **Products → Edit nutrition facts** to enter a serving basis and verified values. Blank values appear to customers as “Not entered yet”; no nutrition values are guessed or seeded.

Apply `supabase/migrations/202612050004_product_nutrition.sql` in the Supabase SQL Editor after `202612050003_shop_management.sql`. This adds nullable per-product facts and updates the staff-only product save function. Enter values from the actual recipe or a reliable product label, including the serving basis (for example, per 100 g or per piece).

### Staff access and roles

Apply `supabase/migrations/202612120001_shop_staff_roles.sql` in the Supabase SQL Editor, then explicitly assign the **owner** role to the restaurant owner's verified Supabase Auth account. The migration keeps existing administrators as **staff** and does not guess who owns the restaurant. After confirming the owner account works, remove the former administrator's row from `shop_admins` to revoke shop access; this does not delete their Supabase Auth or customer account. Deploy `supabase/functions/manage-shop-staff` with JWT verification enabled.

For the one-time transfer, replace both email placeholders with the verified owner email and the former administrator email before running this SQL in the SQL Editor:

```sql
do $$
declare
  v_owner_email text := lower('owner@example.com');
  v_former_email text := lower('former-admin@example.com');
  v_owner_id uuid;
begin
  select id into v_owner_id from auth.users
  where lower(email) = v_owner_email and email_confirmed_at is not null;
  if v_owner_id is null then raise exception 'OWNER_AUTH_ACCOUNT_NOT_FOUND_OR_UNVERIFIED'; end if;

  insert into public.shop_admins (user_id, email, role)
  select id, email, 'owner' from auth.users where id = v_owner_id
  on conflict (user_id) do update set email = excluded.email, role = 'owner';

  delete from public.shop_admins
  where lower(email) = v_former_email and user_id <> v_owner_id;
end $$;
```

The owner can invite staff and managers. Managers can invite and remove staff only. Staff cannot manage accounts. Inviting an email that already has a Supabase Auth account grants that account the requested shop role; a new email receives a Supabase invitation. Removing access deletes only its `shop_admins` entry, never the Auth user, so a separate customer account remains intact. Every staff data RPC still checks the current `shop_admins` row, so access is denied server-side as soon as the role is removed. Do not put database passwords or the Supabase service-role key in the app.

New staff invitations sent through the app redirect to `lezzetiala://auth/callback?flow=staff-invite`, which opens the installed app and exchanges the one-time callback into the separate staff session. Add these exact URIs under **Authentication → URL Configuration → Redirect URLs** in Supabase before using the invite and recovery flows: `lezzetiala://auth/callback?flow=staff-invite` and `lezzetiala://auth/callback?flow=staff-password-recovery`. `manage-shop-staff` uses the invite URI by default; set the Edge Function secret `STAFF_INVITE_REDIRECT_URL` only if you need to override it. Invitations created in the Supabase dashboard use the project URL configuration instead. An invitation already accepted in a browser cannot be redirected retroactively; the user can sign in to Shop Management in the app with the same account after the owner role is assigned.

### Shop income summary

Apply `supabase/migrations/202612080001_shop_sales_summary.sql` in the Supabase SQL Editor after the earlier migrations. The staff **Revenue and till** section shows today's income, yesterday's income, the current week, and the current month. Totals include only order amounts with a `shop_payment_confirmed_at` timestamp, using the shop's Europe/Istanbul timezone and a Monday week start. Membership fees are included when they were collected with an order and the staff member confirmed that payment. The query creates a staff-only summary function and does not change or delete existing orders.

Apply `supabase/migrations/202612080002_shop_membership_summary.sql` as well. This adds staff-only counts for total, active, pending, and expired/cancelled memberships. The membership page still lists the latest 200 records with customer and membership details; the summary counts include every record.

## Customer accounts, live updates, and notifications

Apply these migrations in order after the migrations above:

1. `supabase/migrations/202612090001_membership_coins_history.sql`
2. `supabase/migrations/202612090002_customer_accounts_realtime_push.sql`
3. `supabase/migrations/202612090003_customer_account_deletion.sql`
4. `supabase/migrations/202612100001_customer_profile_settings.sql`

The second migration links customer profiles to verified Supabase Auth users, restricts customer membership/history reads to the signed-in account, enables live order and membership changes, and creates the push-token/outbox tables and notification triggers. The third adds account deletion. The fourth adds secure profile editing and a per-account avatar upload bucket. Review the SQL before running the migrations in the Supabase SQL Editor.

Customer email confirmation and password recovery use Supabase PKCE links. In **Authentication → URL Configuration → Redirect URLs**, allow `lezzetiala://auth/callback` for iOS/Android and the exact root URL of the published web app (for example `https://your-site.example/`). Web email links return to the app root with a one-time `code`; local `localhost` URLs are intentionally rejected. Complete the link in the same browser/device that started signup or password recovery, because Supabase PKCE keeps a one-time verifier there. The app can also finish existing older links that return tokens in the URL fragment. Email verification must be enabled in Supabase Auth.

If Supabase's built-in email sender reports an email rate limit, wait for the cooldown before retrying. To support normal customer use, configure and verify a custom SMTP provider in Supabase Auth; a DNS-verified Resend sender is one option. Do not paste SMTP/API secrets into the Expo app.

Deploy the push function from this project after linking the Supabase CLI to the same project:

```sh
npx supabase functions deploy push-notifications --no-verify-jwt
npx supabase secrets set NOTIFICATION_WEBHOOK_SECRET="a-long-random-secret"
```

After applying `202612100001_customer_profile_settings.sql`, redeploy account deletion so it also removes the customer's profile photo:

```sh
npx supabase functions deploy delete-customer-account
```

Set the same secret as the `x-notification-secret` header on a Supabase Database Webhook for **INSERT** events on `public.notification_outbox`, targeting the deployed `push-notifications` function. The function also uses the Supabase-provided `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` on the server; never copy the service-role key into the Expo app.

To receive remote push notifications on iPhone, configure the app's Apple push credentials in EAS, then create and install an iOS development or internal build. Expo Go is not sufficient for remote push on the current SDK. Notifications also require the user to grant notification permission. In-app realtime updates do not depend on push permission.

Customer passwords and sessions are stored by Supabase Auth; native refresh tokens use SecureStore. Signing out clears that account's session on the device while leaving its server-side profile and order history available when the same account signs back in. Staff and customer sessions use separate storage keys.

The customer profile screen edits the saved name and phone number, changes the Supabase Auth password, uploads a profile photo, and provides account switching, sign-out, and account deletion. The photo bucket allows public image reads and limits each signed-in account to uploads in its own user-ID folder; do not store sensitive images there. On iOS, the image-picker permission text is configured in `app.json`; rebuilding the iOS app is required to include the new native module.
