# Ticketn authentication

The browser entry point is `/ticketn/sign-in`. The supplied sign-in SVG defines the wordmark, card, rose lighting, CTA treatment, and overall layout. The other account screens reuse that layout. The original React demo source was referenced in the brief and was unavailable in the supplied files.

## Implemented

- Sign-in, sign-up, password reset request and confirmation, verification resend and email callback, session recovery, and authentication error and success screens.
- Provider-backed registration, password authentication, PKCE callbacks, password reset, Google OAuth initiation, and existing TOTP factor verification. Real provider credentials are required to exercise these paths.
- Account intent, event interests, and optional organizer profile saved to the signed-in user’s Ticketn metadata. These fields represent preferences and carry no permissions.
- Light and dark themes, touch and keyboard controls, reduced motion, and one thin focus border around each field.
- SVG designs for the shared component, backgrounds, sign-in and sign-up, and the supporting flows. The invitation SVG shows the proposed complete state.
- Landing links for sign-in and registration. The organizer demo remains isolated from authentication and publishes no protected operations.

## Ticketn provider setup

1. The production build uses ArkHimar’s public Supabase URL and publishable or anon key by default. This shares the account directory. Ticketn keeps its own browser session storage and onboarding metadata. To override the project, set both `PUBLIC_TICKETN_SUPABASE_URL` and `PUBLIC_TICKETN_SUPABASE_ANON_KEY`. Preview builds require an explicit override pair to enable auth.
2. Enable the email provider and require email confirmation. Configure production email delivery, rate limits, the provider password policy, and verified sender details. Keep the provider’s PKCE-compatible confirmation and recovery links.
3. Allow these exact redirect destinations for each authorized web origin. For example, on the current public domain use `https://www.arkhimar.com/ticketn/sign-in`, `https://www.arkhimar.com/ticketn/sign-in?view=verify-email`, and `https://www.arkhimar.com/ticketn/sign-in?view=reset-password`. Use the same browser storage that initiated an email or OAuth request when opening its PKCE return link.
4. For Google, configure the Ticketn OAuth application and Supabase provider, include the callback URL from the Ticketn Supabase dashboard, and set `PUBLIC_TICKETN_GOOGLE_ENABLED=true` once it is enabled. Set the Ticketn privacy, terms and help URLs to the approved HTTPS pages.
5. Provide the environment values to the build or hosting environment. Run `npm run build`, `npm run check`, and `npm test`. The static preview is served by `node scripts/serve.mjs dist`.

## Security and remaining integration

The frontend uses a Ticketn-specific browser storage key. Normal sessions use session storage and Remember me opts in to local storage. Supabase manages token refresh and MFA. The entry page disables analytics and strips callback parameters from the address bar after reading them. Recovery requires a provider-confirmed recovery exchange, and navigation after authentication only targets known Ticketn views. Provider responses confirm sign-in or onboarding before a success screen is shown.

The browser-only architecture does not issue first-party HttpOnly session cookies. Any future protected API must independently verify the Ticketn identity, authorization, resource membership and, where applicable, MFA assurance. Invitation acceptance, organizer or event staff permissions, and checkout continuation still require Ticketn backend workflows. Passkeys, factor enrollment, and native app authentication are outside this web build. An available provider and test accounts are required for real credential, email, OAuth, and MFA verification and for production performance measurement.

## Sources and files

- Supabase PKCE documentation: https://supabase.com/docs/guides/auth/sessions/pkce-flow
- Google sign-in branding: https://developers.google.com/identity/branding-guidelines
- `ticketn/sign-in/` contains the page shell, styling and SVG texture.
- `ticketn-src/auth.tsx` and `auth-flow.mjs` contain the shared UI, provider integration and state helpers.
- `scripts/ticketn-auth-design.mjs` rebuilds the design pack. `tests/ticketn-auth.test.mjs` covers route selection, callback parsing, error normalization, and document boundaries.
