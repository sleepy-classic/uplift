# Uplift mail templates

These files are the design for our own mail. The edge function `upl-mail`
reads them, fills in the link, code and address, and sends the mail with Brevo
(Resend is the fallback when no Brevo key is set). The Supabase mail template
page is no longer needed.

Each auth file can still be pasted into the matching field in the Supabase
dashboard: **Authentication → Emails**. That is a fallback only; keep the files
here as the source of truth.

| Supabase field / kind | File | Subject line to use |
| --- | --- | --- |
| Magic Link (`magiclink`) | `magic-link.html` | Your sign-in code / Dein Anmeldecode |
| Confirm signup | `confirm-signup.html` | Confirm your Uplift account / Uplift-Konto bestätigen |
| Reset password (`recovery`) | `password-recovery.html` | Set a new Uplift password / Neues Uplift-Passwort |
| Invite (`invite`) | `invite.html` | You are invited to Uplift / Einladung zu Uplift |
| Waitlist (`waitlist`) | `waitlist.html` | You are on the Uplift waitlist / Sie stehen auf der Uplift-Warteliste |

## Notes

- Keep every `{{ .ConfirmationURL }}`, `{{ .Email }}`, `{{ .SiteURL }}` and
  `{{ .Token }}` exactly as it is. Supabase and `upl-mail` fill them in.
- The templates use inline CSS only. There is no image, no font file and no
  script, so Gmail and the Apple Mail app on a phone show the same card.
- The card is 600 px wide on a desktop and full width on a phone.
- Each mail has one main action at most. The link is a normal, readable URL,
  never a shortener.
- The sign-in code mail has the code, its expiry time and one sentence. It has
  no unsubscribe line.
- Every other mail has a footer with the reason it was sent and a working
  "Stop these mails" link. The link opens an email to our reply-to address with
  the subject `Unsubscribe Uplift`.
- The footer says what the mail is for and that the link or code expires soon.
- The sender display name is exactly `Uplift` in every provider path.
