# Changelog

What a visitor gets, in plain words. Newest first.

## 1.49.0 — 15 December 2026

The release of tonight's work: share a result, check a phone, and rebuild a page in the owner's own words.

- **Share a result in one sentence.** The result page shows one plain sentence with the real score and the biggest problem, and one button that copies it. The sentence follows the page language and never carries a number that is not real.
- **A story card for a phone.** A 1080 × 1920 picture with the score big, one problem and the address. The landscape card is still there.
- **A new block: On a phone.** Six checks on the page's own HTML and CSS: a viewport tag, form fields of 16 px or more, tap targets of 24 by 24 px, images with a smaller file for phones, HTML under 500 KB before images, and a fixed header under 56 px. Each fail names the element and gives one plain sentence. A check that needs the page drawn is named as not judged.
- **One real number with every finding.** Each check shows one figure from a published 2026 study. The source is named once under the list. A check with no published number shows none.
- **The biggest problem is the one that costs a visitor most.** Unreadable text and tiny text first, then tap targets, then a broken phone layout, then missing alt text, then form labels.
- **The checks read the page's own stylesheets.** The audit fetches up to five same-origin CSS files on the server, so contrast, field size, tap size, spacing, motion and header height are judged on real pages. Files on another domain, or too big to read, are named and not judged. A desktop-only rule is not used as a phone value.
- **The rebuilt page uses the owner's own words.** The headline is built as [what they do] for [who] in [where] from words already on their page, and each part shows where it came from. Filler and claims the page cannot back are dropped. If the page has nothing usable, its own headline is kept word for word.
