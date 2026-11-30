---
name: Authentication provider decisions
description: User-selected login methods and why legacy identities must not be silently merged.
---

The user chose all four login methods: Google, Facebook, phone SMS OTP and Zalo.
Keep these alongside existing email/password access rather than substituting Replit SSO.

**Why:** The user explicitly selected all four methods and has not yet created the provider service accounts. The application must remain usable without those configurations.

**How to apply:** Preserve the unavailable/setup state until the owner configures and enables each real provider. Do not turn on paid SMS, simulate delivery, or claim live provider testing without their service accounts.

Require existing-account authentication before linking a new provider; never auto-merge based only on matching legacy email or phone.

**Why:** Legacy account contact details were not verified by their delivery providers. Matching them alone would let a new external login claim balances or admin permissions.

**How to apply:** Preserve the old user ID, wallets, orders and roles. Direct collisions to the existing login and explicit account-linking flow.
