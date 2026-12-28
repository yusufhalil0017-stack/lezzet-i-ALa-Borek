# Apple review evidence

## 1. Testing

Local checks passed for TypeScript, Expo iOS and web exports, PostgreSQL
moderation policies, and mocked Edge Function authorization, blocking,
unblocking and photo removal. A Chrome mobile-width test passed for home,
menu, cart, checkout preview, cancel confirmation, profile and demo login.
The browser report submission was mocked. No order was placed by that test.
Earlier live tests verified disposable-account deletion and rejection of
subsequent login, report review, and blocking and unblocking a disposable
customer. A lookup error in moderation was corrected and the function redeployed.

These results do not establish that the submitted signed iOS build works on
physical hardware. The latest signed production build and physical iPhone test
remain unverified. Use a disposable account for deletion and blocking.

## 7. External services

| Service | Use |
| --- | --- |
| Supabase | Auth, PostgreSQL, Storage, Realtime and Edge Functions |
| Expo / EAS | Builds, updates, web hosting and push notification relay |
| Apple APNs | iOS push notification delivery |
| Google / Android push infrastructure | Android notifications, where enabled |
| WhatsApp | Optional external contact link |
| SMTP provider | Auth email delivery. Gmail was configured previously; verify the live provider and delivery before submission |

No AI API or payment processor SDK was found in the app dependencies.
Physical food orders and optional food memberships are paid at the shop.
Coins represent food credit. Verify the submitted build has no digital purchases
or In-App Purchases before replying.

## 8. Availability

The app code reviewed contains no GPS or IP-based geographic restriction.
Orders are collected at the Lefkoşa restaurant. No delivery is offered.
App Store availability is controlled separately in App Store Connect under
Pricing and Availability. The App Store Connect session was at the login page,
so the selected countries and regions could not be verified. Ask the owner to
sign in and record the actual selection before replying. Choose territories
according to the owner's intended distribution.

## 9. Rights and licenses

The bundled menu photographs were replaced with illustrative Unsplash images
whose individual source pages were checked for the free license. See
`PHOTO_CREDITS.md` and `assets/licensed-menu/sources.json` for the register.
The old unverified photos are no longer imported. Confirm the restaurant's
rights to the logo and app icon. Uploaded shop images require their own rights.
The signed build must include the updated image bundle before this is reported
as resolved to Apple.

## Remaining release steps

1. Complete Apple signing in EAS and confirm a finished STORE production build.
   The EAS build list checked during this review contained only simulator builds.
2. Verify App Store territories and brand permissions. Confirm live SMTP.
3. Use a separately authorized isolated shop-management test environment if
   Apple needs owner access. Never share the real owner's credentials.
4. Test the signed build on a physical iPhone. Check launch, registration,
   login, menu, cart, pickup, membership and Coins, profile, deletion, reporting,
   blocking, unblocking, notifications and offline behavior as applicable.
5. Capture actual submitted-build screenshots. Record the physical iPhone
   walkthrough last, then attach it to the review reply.
6. Fill in `apple-review-reply.md` with verified results and use the same
   information in App Review Notes and the review reply. Enter demo credentials
   privately in App Store Connect.

Apple references
[Review guidelines](https://developer.apple.com/app-store/review/guidelines/)
and [availability settings](https://developer.apple.com/help/app-store-connect/manage-your-apps-availability/manage-availability-for-your-app-on-the-app-store/).
