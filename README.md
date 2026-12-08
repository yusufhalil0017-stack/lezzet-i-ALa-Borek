# Lezzet-i Âlâ Börek app prototype

Expo / React Native starter for the restaurant's iOS and Android ordering app.

## Run

Install a current Node.js LTS release and npm, then from this folder run:

```sh
npm install
npm start
```

The Expo UI includes all 34 menu items from the supplied menu photo, translated labels, optional weekly/monthly membership, renewal preference, pickup/delivery selection, quantity controls, checkout summary, and a customer details prompt after 15 seconds. Customer contact submissions now call Supabase and are restricted by the included RLS migration to consented inserts; customer records have no client read policy. Database writes remain inactive until a Supabase project is created, the migration is applied, `.env` is configured, and the new dependencies are installed. Payment, active-subscription enforcement, delivery coverage, order processing, and admin tools remain unconnected. The policy page is a draft and must be completed and hosted before release. See [the project plan](../خطة-تطبيق-Lezzet-i-Ala.md).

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

Before a staff member can sign in:

1. In Supabase, create or invite the staff account under **Authentication → Users**.
2. In the SQL Editor, authorize that exact account by running this statement with its email:

   ```sql
   insert into public.shop_admins (user_id, email)
   select id, email
   from auth.users
   where lower(email) = lower('staff@example.com')
   on conflict (user_id) do update set email = excluded.email;
   ```

3. The staff member signs in from the app using that Supabase Auth email and password.

Only accounts listed in `shop_admins` can read customer/order details, update products and plan prices, confirm shop payment, or manage memberships. Do not put database passwords or the Supabase secret key in the app.

### Shop income summary

Apply `supabase/migrations/202612080001_shop_sales_summary.sql` in the Supabase SQL Editor after the earlier migrations. The staff **Revenue and till** section shows today's income, yesterday's income, the current week, and the current month. Totals include only order amounts with a `shop_payment_confirmed_at` timestamp, using the shop's Europe/Istanbul timezone and a Monday week start. Membership fees are included when they were collected with an order and the staff member confirmed that payment. The query creates a staff-only summary function and does not change or delete existing orders.

Apply `supabase/migrations/202612080002_shop_membership_summary.sql` as well. This adds staff-only counts for total, active, pending, and expired/cancelled memberships. The membership page still lists the latest 200 records with customer and membership details; the summary counts include every record.
