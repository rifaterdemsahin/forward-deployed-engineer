# Google passkeys and the Google Ads "Confirm that it's you" step

**Symptom.** While building a Google Ads campaign (here: the YouTube ad for the first workspace video (Claude Duet); the same applies to this one), Google opens a **"Confirm that it's you"** dialog. Confirming with a passkey fails, and Google says:

> Your admin has not enabled passkeys for sign-in. Until your admin allows skipping passwords at sign-in, you won't be able to sign in with just a passkey.

The campaign can't be saved until the confirmation succeeds.

## Why it happens

- Google Ads asks for a fresh sign-in ("re-authentication") before **sensitive changes**. In this run it was triggered by the ad's **final URL** (the sign-in URL carries `reauth?type=AD_FINAL_URL_UNPHISHABLE`). New payment details, new users and linked accounts can trigger it too.
- The account is a **Google Workspace** account (a company domain, not @gmail.com). In Workspace the **admin** decides whether a passkey alone may sign someone in.
- In the Admin console, **Security → Authentication → Passwordless → Skip passwords** was **off** ("Allow users to skip their password and authenticate with a passkey"). With it off, a passkey can only be used *together with* the password, so a passkey-only confirmation is rejected.

## Fix A: confirm with your password (no admin change)

1. In the **Google Ads – Sign in** tab, choose **Try another way**.
2. Enter your password, then the 2-Step Verification prompt if asked.
3. Go back to the Google Ads tab and continue (Create campaign).

This is the quickest fix and changes no settings.

## Fix B: allow passkey sign-in for the organisation (admin)

You need a **super admin** (or an admin with Security settings rights).

1. Open the Admin console: `https://admin.google.com/ac/managedsettings/<customer-id>/passwordless`
   (or **admin.google.com → Security → Authentication → Passwordless**).
2. Under **Skip passwords**, select the organisational unit (the top one, e.g. *Pexabo*, applies to everyone).
3. Tick **Allow users to skip their password and authenticate with a passkey** → **Save**.
4. Leave **Passkeys restriction** as it is ("Allow passkeys on any device or platform") unless policy requires hardware keys only.
5. Changes can take a while to propagate (Google says up to 24 hours, often minutes) [CONFIRM].
6. Each user then makes sure a passkey exists: **myaccount.google.com → Security → Passkeys and security keys → Create a passkey**.
7. Retry the Google Ads confirmation: **Continue**, then fingerprint, face or screen lock.

### Trade-offs

- **Safer and faster:** passkeys can't be phished or reused on fake sites, and sign-in is one tap.
- **Recovery:** losing the device that holds a passkey means falling back to password + 2SV, so keep the password and recovery options current. (In this organisation, user self-recovery is **off** and super-admin recovery is **on**.)
- **Scope:** the setting applies to the whole organisational unit you pick. To test first, create a small organisational unit, move one user into it and enable it there.

## Who does what

| Step | Who |
|---|---|
| Choose Fix A or Fix B | Account owner |
| Change the Admin console setting (Fix B) | Workspace super admin, by hand |
| Create a passkey / type the password / approve the prompt | The user, by hand |
| Build the campaign up to the confirmation, then continue after it | Claude (in Chrome) |

Claude never types passwords, approves sign-in prompts or changes security settings. Those steps stay with you.

## Related

- Launch runbook: [`spec/ads/RUNBOOK.md`](RUNBOOK.md)
- MASTER_SPEC §6.2 (YouTube ads at minimum spend)
