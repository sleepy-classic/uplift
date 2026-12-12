# Uplift auth mail templates

These files are the design for our own auth mail. The edge function `upl-mail`
reads them, fills in the link and the address, and sends the mail with Resend.
The Supabase mail template page is no longer needed.

Each file can still be pasted into the matching field in the Supabase
dashboard: **Authentication → Emails**. That is a fallback only; keep the files
here as the source of truth.

| Supabase field | File | Subject line to use |
| --- | --- | --- |
| Magic Link | `magic-link.html` | Your Uplift sign-in link / Dein Uplift-Anmeldelink |
| Confirm signup | `confirm-signup.html` | Confirm your Uplift account / Uplift-Konto bestätigen |
| Reset password | `password-recovery.html` | Set a new Uplift password / Neues Uplift-Passwort |
| Invite | `invite.html` | You are invited to Uplift / Einladung zu Uplift |

## Notes

- Keep every `{{ .ConfirmationURL }}`, `{{ .Email }}`, `{{ .SiteURL }}` and
  `{{ .Token }}` exactly as it is. Supabase fills them in.
- The templates use inline CSS only. There is no image, no font file and no
  script, so Gmail and the Apple Mail app on a phone show the same card.
- The card is 600 px wide on a desktop and full width on a phone.
- The raw link under the button is the same URL in plain text. Some mail
  clients block buttons; the link still works.
- Each mail is in English, with one short German line under it.
- The footer says what the mail is for and that the link expires soon.
