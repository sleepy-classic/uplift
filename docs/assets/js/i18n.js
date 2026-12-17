// Uplift — one dictionary for every word in the interface.
// A visit downloads English (the fallback) and its own language only. A second
// language arrives when the visitor picks it, so the switch works without a
// reload and without every language riding along.


// BEGIN ENGLISH WORDS — built by `node .tmp/gen-i18n.mjs`, never edited by hand.
const EN = {"meta.title":"Uplift — Paste your site. Get a better one.","meta.description":"Uplift checks your site against 12 rules and rebuilds it with your words and a new design. Free to look during the beta.","a11y.skip":"Skip to content","a11y.home":"Uplift, home","theme.light":"Use the light theme","theme.dark":"Use the dark theme","theme.lightTitle":"Light theme","theme.darkTitle":"Dark theme","lang.label":"Language","lang.en":"EN — English","lang.de":"DE — Deutsch","lang.es":"ES — Español","lang.fr":"FR — Français","lang.tr":"TR — Türkçe","home.signin":"Sign in","home.signinNote":"New accounts get one free published site.","numbers.checks":"Sites checked","numbers.upgrades":"Upgrades run","numbers.published":"Sites published","numbers.loading":"Reading the numbers…","numbers.metaTitle":"The numbers — Uplift","numbers.metaDescription":"The real public counts from Uplift: sites checked, upgrades run and sites published.","numbers.eyebrow":"The numbers","numbers.title":"What Uplift has done.","numbers.lede":"Real counts from the public stats function. No estimates.","numbers.summaryLabel":"The three numbers","numbers.weekTitle":"The last seven days","numbers.weekLede":"Checks per day. The newest day is on the right.","numbers.newestTitle":"Newest published site","numbers.lastCheckTitle":"Last check","numbers.noNewest":"No site has been published yet.","numbers.noCheck":"No check has been recorded yet.","numbers.empty":"No numbers yet. The first check will show here.","numbers.updated":"Updated {time}","numbers.score":"Score {score}","numbers.back":"Back to Uplift","numbers.day":"{date}: {count} checks","numbers.weekEmpty":"No checks in the last seven days.","best.openLive":"Open the live page","best.openCopy":"Open the copy","best.card":"Card","best.visits":"{count} visits","best.visit":"1 visit","style.brand":"Brand","style.aurora":"Aurora","style.solar":"Solar","style.neon":"Neon","style.prism":"Prism","style.chrome":"Chrome","nav.ai":"AI chat","nav.build":"Build a new site","nav.check":"Check my site","nav.wall":"Wall","nav.account":"Account","foot.ai":"AI chat","foot.wall":"Wall","foot.account":"Account","numbers.nav":"Numbers","bot.metaTitle":"The Uplift bot — Uplift","bot.metaDescription":"The Uplift Discord bot. Your site, and the bot, on one team. 87 commands in English and German.","bot.nav":"Bot","bot.eyebrow":"Discord bot","bot.name":"Uplift bot","bot.line":"Your site, and the bot, on one team.","bot.inviteTitle":"Add the bot to your server","bot.inviteButton":"Add the bot to your server","bot.commandsWord":"commands","bot.commandsEyebrow":"The commands","bot.commandsTitle":"All 87, in plain words.","bot.commandsLede":"Read from the bot's own command definitions. Every command is here in English and German.","bot.searchLabel":"Search commands","bot.searchPlaceholder":"ticket, wall, support…","bot.countAll":"{count} commands","bot.countFiltered":"{count} of {total} commands","bot.searchEmpty":"No commands match that search.","bot.numbersEyebrow":"Live numbers","bot.numbersTitle":"Straight from the tables.","bot.numbersLede":"Two real counts. An empty table shows an empty line, not a zero.","bot.wallLabel":"Pages on the wall","bot.checksLabel":"Checks run","bot.numbersError":"The numbers are not reachable just now.","bot.howEyebrow":"How it works","bot.howTitle":"Three steps.","bot.step1":"Add the bot","bot.step1p":"Put the bot in your server. It builds the rooms, the roles and the first posts.","bot.step2":"Open a ticket","bot.step2p":"Ask a question in a private room. The bot answers what it can from its own knowledge.","bot.step3":"Get an answer","bot.step3p":"When a person is needed, the ticket waits for the team. No second form.","bot.group.support":"Support","bot.group.uplift":"Uplift","bot.group.community":"Community","bot.group.staff":"Staff","bot.footerNote":"No ads on this site.","wall.metaTitle":"The wall — Uplift","wall.metaDescription":"Real small-shop pages, rebuilt by Uplift. See the score they started with and the page they kept.","wall.nav":"Wall","wall.account":"Account","wall.eyebrow":"The wall","wall.titleHtml":"Pages made<br>with Uplift.","wall.lede":"Every card is a page rebuilt with its own words. Some are demos, some are from the beta. Every score comes from the same twelve rules.","wall.check":"Check your site","wall.totalsLabel":"Live totals","wall.sitesLabel":"Sites checked","wall.avgLabel":"Average score","wall.upgradesLabel":"Upgrades taken","wall.live":"Live totals, refreshed every minute","wall.updated":"Updated","wall.listEyebrow":"Kept pages","wall.listTitle":"Newest first. Open one.","wall.filterLabel":"Filter","wall.all":"All","wall.filter.gastronomy":"Gastronomy","wall.filter.trade":"Trade","wall.filter.hair":"Hair","wall.filter.practice":"Practice","wall.filter.shop":"Shop","wall.styleLabel":"Style","wall.sort":"Sort","wall.newest":"Newest","wall.best":"Best score","wall.likes":"Most likes","wall.nice":"Nice","wall.wow":"Wow","wall.same":"Same here","wall.reactions":"Reactions","wall.noLikes":"No likes yet.","wall.reactionError":"The reaction did not save. Try again.","wall.share":"Share","wall.loading":"Loading the wall. One small request.","wall.errorTitle":"The wall did not load.","wall.error":"The numbers are not reachable just now. Your browser can try again.","wall.retry":"Try again","wall.emptyTitle":"No pages on the wall yet.","wall.empty":"Check a public page and keep the upgrade. The first real card starts the wall.","wall.filteredTitle":"No pages in this group yet.","wall.filtered":"Try another group or style, or show every page again.","wall.clear":"Show every page","wall.noScriptTitle":"The wall needs JavaScript.","wall.noScript":"The list is loaded live so the numbers stay honest. You can still check a public page without an account, or look at the three rebuilt demos.","search.metaTitle":"Search published sites — Uplift","search.metaDescription":"Find a published site by host, business name or style. The list is a prebuilt index.","search.nav":"Search","search.eyebrow":"Published sites","search.title":"Find a published site.","search.lede":"Search by host, business name or style. The list is a prebuilt index, so it opens without a database call.","search.label":"Search published sites","search.placeholder":"baeck, brand, cafe…","search.submit":"Search","search.style":"Style","search.score":"Score","search.kind":"Page","search.allStyles":"All styles","search.allScores":"All scores","search.high":"80+","search.mid":"50–79","search.low":"Under 50","search.allPages":"All published","search.upgrade":"With an upgrade","search.check":"Check only","search.clear":"Clear filters","search.count":"{count} sites","search.countOne":"1 site","search.empty":"Nothing matches that yet.","search.checkCta":"Check a site","search.more":"Show more","search.loading":"Reading the index.","search.errorTitle":"The index did not load.","search.error":"Try again in a moment. The published pages are still on the wall.","search.retry":"Try again","search.live":"Open the live page","search.card":"Card","search.resultsEyebrow":"The index","search.resultsTitle":"Published pages","search.best":"Best of the week","search.noScriptTitle":"Search needs JavaScript.","search.noScript":"The index is one small file. You can still browse the wall, or check a public page.","search.boxLabel":"Search published sites","wall.endEyebrow":"Your turn","wall.endTitle":"One public page. One honest score.","wall.endBody":"No account and no card. A sign-in only saves the page for later.","wall.before":"before","wall.after":"after","wall.openPage":"Open the upgraded page","wall.took":"took the upgrade","wall.card":"Score card","wall.deciding":"still deciding","wall.visits":"{count} visits after","wall.shown":"{count} of {total} pages","wall.shownAll":"{count} pages","wall.justNow":"just now","wall.allStyles":"All styles","wall.allIndustries":"All industries","industry.food":"Food","industry.service":"Service","industry.studio":"Studio","industry.shop":"Shop","industry.other":"Other","assistant.open":"Ask Uplift","assistant.close":"Close assistant","assistant.title":"Uplift helper","assistant.subtitle":"Ask about the site, price or styles","assistant.topics":"Quick topics","assistant.chipCheck":"Check my site","assistant.chipPrice":"Price","assistant.chipHow":"How it works","assistant.chipStyles":"Styles","assistant.chipWaitlist":"Waitlist","assistant.chipOther":"Something else","assistant.intro":"Ask a short question and I will point you to the next step.","assistant.introBody":"For Uplift, your website, the price, the styles or the waitlist.","assistant.thinking":"Uplift is thinking","assistant.human":"Talk to a human","assistant.humanTitle":"Leave your email","assistant.humanLede":"The owner can follow up. Your last question is attached as a note.","assistant.humanEmail":"Email","assistant.humanSend":"Send to the owner","assistant.humanSaving":"Saving…","assistant.humanBad":"Check the email address.","assistant.humanFail":"Could not save that. Try again.","assistant.humanDone":"Saved. The owner can follow up.","assistant.placeholder":"Ask about Uplift…","assistant.send":"Send","assistant.note":"AI can be wrong. For the full check, run the free audit.","hero.eyebrow":"12 checks · one page · 10 seconds","hero.title":"Paste your site.<br>Get a better one.","hero.note":"Public pages only. No card.","hero.build":"The same AI can build a whole site from one sentence.","hero.buildCta":"Build a new site","hero.empty":"Add a website address first, for example your-shop.de.","example.eyebrow":"The upgrade","example.title":"Same shop. A calmer page.","example.lede":"Drag the handle. The words stay, the design changes.","example.aria":"Before and after: a sample bakery site","example.before":"Before","example.after":"After","example.demo":"Bäckerei Sommer, Leipzig — a demo","example.drag":"Drag to compare","compare.value":"%d percent of the new page is visible","example.hint":"Drag me","price.1":"The full audit, with every finding","price.2":"The new page as clean, static HTML and CSS","price.3":"Yours to keep. No lock-in.","wait.eyebrow":"Waitlist","wait.label":"Email","wait.placeholder":"you@your-shop.de","wait.button":"Join the waitlist","wait.done":"You are on the list. We write once, and then only when it is ready.","wait.saving":"Saving…","wait.bad":"Check the address. It needs an @ and a dot, like you@your-shop.de.","wait.failed":"We could not save that just now. Try again in a minute.","wait.offline":"No connection to the server. Try again in a minute.","foot.tagline":"Better web pages for small shops.","foot.place":"Leipzig, Germany","foot.legal":"Impressum","foot.privacy":"Datenschutz","foot.version":"Version","foot.what":"What it checks: title, description, language, headings, alt text, form labels, contrast, tap targets, page weight.","foot.status":"Impressum and Datenschutz are placeholders until launch.","foot.statusLink":"Status","foot.demos":"The three demos","foot.explore":"Uplift","foot.legalTitle":"Legal","tour.link":"First time here?","tour.label":"First-visit tour","tour.next":"Next","tour.skip":"Skip","cat.price":"Price","cat.questions":"Questions","hero.chip1":"12 checks","examples.serviceTitle":"Elektro Meyer, Leipzig — a demo","examples.portfolioTitle":"Nora Feld, Illustration — a demo","compare.split":"Side by side","demo.sommer":"Bäckerei Sommer","demo.meyer":"Elektro Meyer","demo.feld":"Nora Feld","result.title":"Your audit — Uplift","result.meta":"The Uplift audit: a score out of 100 and the real problems on your page, in plain English.","result.another":"Check another","result.loading":"Reading your page now. This takes about ten seconds.","result.step1":"Fetching the HTML","result.step2":"Checking the rules","result.step3":"Writing the findings","result.outOf":"out of 100","result.checked":"Checked","result.rulesOnly":"Rules only, no model.","result.findings":"What to fix","result.cleanTitle":"This page passes every check.","result.cleanBody":"Add links, text and labels as your shop grows, and run the audit again.","result.cta":"Show me the better version","result.ctaNote":"Same words, new design. Look at it and keep the code, free.","result.badgeEyebrow":"Share the score","result.badgeTitle":"Put this on your site","result.badgeNote":"The picture reads your last score. Copy the line and paste it into your page.","result.badgeCopy":"Copy","result.badgeCopied":"Copied.","result.badgeCopyError":"Could not copy. Select the line and copy it.","result.badgeUpdate":"The badge updates when the site is checked again.","result.shareTitle":"Send it to someone","result.shareNote":"No account. The link opens the public result.","result.shareWhatsapp":"WhatsApp","result.shareEmail":"Email","result.shareCopyLink":"Copy link","result.shareCopyPost":"Copy a post","result.shareCopyLine":"Copy this sentence","result.shareCopied":"Copied","result.shareCopyError":"Could not copy","result.saved":"Saved on this device.","result.savedLink":"See your checks","result.saveBlocked":"This device cannot save checks.","mine.metaTitle":"Your checks — Uplift","mine.metaDescription":"The checks saved on this device. No account, no email.","mine.nav":"Mine","mine.eyebrow":"Your checks","mine.title":"Your checks on this device.","mine.lede":"The last twenty checks from this browser. No account needed.","mine.localNote":"This list lives only on this device and in this browser. It does not follow you to another phone, and clearing browser data clears it.","mine.count":"{count} checks on this device","mine.countOne":"1 check on this device","mine.empty":"No checks on this device yet.","mine.emptyCta":"Check a site","mine.result":"Result page","mine.card":"Score card","mine.again":"Check again","mine.forget":"Forget this one","mine.clear":"Clear the list","mine.clearConfirm":"Clear every check on this device?","mine.forgotten":"Removed from this device.","mine.cleared":"The list is empty.","mine.saveError":"This device cannot save checks.","status.metaTitle":"Uplift status — Uplift","status.metaDescription":"A live check of the parts of Uplift. It runs when the page opens.","status.eyebrow":"Uplift status","status.title":"Is Uplift working?","status.lede":"This page checks itself when it opens.","status.promise":"The three words do not promise more than the check saw.","status.again":"Check again","status.checking":"Checking…","status.loading":"Checking the parts…","status.lastTry":"Last try","status.notTried":"Not tried yet","status.unknownNote":"The check could not say.","status.unknownPage":"Some checks could not say. Those rows say Unknown.","status.pageNote":"This page tests Uplift from your browser. It does not test your own site.","status.noscript":"The status page needs JavaScript. It checks each part when it opens.","status.back":"Back to Uplift","status.done":"Checks finished.","status.row.site":"Site pages","status.row.check":"The check","status.row.upgrade":"The upgrade","status.row.publish":"The publish","status.row.numbers":"The numbers","status.row.bot":"Discord bot","for.eyebrow":"Uplift for your kind of business","for.wrongEyebrow":"What usually goes wrong","for.wrongTitle":"Three things that usually go wrong","for.wrongLede":"Each line is one of the twelve checks Uplift runs on a page.","for.examplesEyebrow":"From the wall","for.examplesTitle":"Real pages of this kind","for.examplesLede":"From the public wall. The score is the one the page earned.","for.found":"{count} real pages from the wall","for.empty":"No page of this kind is on the wall yet. So there is no example to show.","for.error":"The wall did not answer just now. No example to show.","for.cta":"Check your page","for.note":"Public pages only. No sign-up, no card.","for.back":"Back to Uplift","for.card":"Score card","for.score":"Score","for.noscript":"The examples need JavaScript. The three lines above work without it.","for.gastronomie.title":"Your restaurant page, working harder.","for.gastronomie.lede":"People look for the menu, the hours and a table. Give them the facts before they give up.","for.gastronomie.wrong1":"The title does not name the restaurant and the city.","for.gastronomie.wrong2":"The menu is only a picture, with no text and no alt text.","for.gastronomie.wrong3":"No link to hours or contact on the first screen.","for.handwerk.title":"Your trade page, working harder.","for.handwerk.lede":"People look for the work you do, the area you cover and a way to ask for a quote.","for.handwerk.wrong1":"The services are a word list, with no text about the work.","for.handwerk.wrong2":"No link to a quote or a phone number.","for.handwerk.wrong3":"Photos of the work have no alt text.","for.friseur.title":"Your salon page, working harder.","for.friseur.lede":"People look for prices, opening hours and a booking. Show all three without a phone call.","for.friseur.wrong1":"Prices and opening hours are missing from the page.","for.friseur.wrong2":"A booking link is hidden in the footer or absent.","for.friseur.wrong3":"The main heading says the name, not the service and the place.","for.praxis.title":"Your practice page, working harder.","for.praxis.lede":"People look for the practice, the hours and a way to book. Calm and clear beats decoration.","for.praxis.wrong1":"The phone number is an image, not a link.","for.praxis.wrong2":"Forms have no labels, so a screen reader cannot read them.","for.praxis.wrong3":"The page has no meta description, so search results say nothing.","for.shop.title":"Your shop page, working harder.","for.shop.lede":"People look for what you sell, what it costs and how to get it. Show the goods as text, not only as pictures.","for.shop.wrong1":"Products are pictures only, with no name and no price as text.","for.shop.wrong2":"The meta description is missing, so the search result is blank.","for.shop.wrong3":"There is no clear link to the shop or to contact.","upgrade.freeKeep":"Keep this page free","freeKeep.metaTitle":"Keep your page free — Uplift","freeKeep.eyebrow":"Free page","freeKeep.title":"Keep this page free.","freeKeep.lede":"Give it a name for the address. No account, no email, no card.","freeKeep.label":"Name","freeKeep.rules":"Lower case letters, numbers and dashes. 3 to 40 characters.","freeKeep.cta":"Keep it free","freeKeep.taken":"That name is taken. Try another.","freeKeep.working":"Saving your page…","freeKeep.error":"The page could not be kept. Try again.","freeKeep.empty":"There is no page to keep. Check a page and make an upgrade first.","freeKeep.back":"Start a check","freeKeep.free":"Your page is free. It stays free.","freeKeep.note":"The key for your private edit page is saved on this device.","edit.metaTitle":"Edit your page — Uplift","edit.eyebrow":"Private edit","edit.title":"Edit your page.","edit.keyNote":"The key is the only way in. It lives on this device.","edit.live":"Your live page","edit.copy":"Copy link","edit.copied":"Link copied.","edit.copyError":"The link could not be copied.","edit.headline":"Headline","edit.headlineHint":"Up to 64 characters.","edit.line":"Short line","edit.lineHint":"Up to 140 characters.","edit.colors":"Three main colours","edit.bg":"Background","edit.ink":"Text","edit.accent":"Accent","edit.save":"Save","edit.saving":"Saving…","edit.saved":"Saved.","edit.error":"The page could not be saved. Try again.","edit.unknown":"This key does not open a page.","edit.free":"Your page is free. It stays free.","edit.open":"Open the page","edit.loading":"Opening your page…","status.working":"Working","status.slow":"Slow","status.down":"Down","status.unknown":"Unknown","invite.metaTitle":"Pass Uplift on — Uplift","invite.metaDescription":"What Uplift is, three ways to pass it on, and a picture to share. Free during the beta.","invite.eyebrow":"Pass it on","invite.title":"Send Uplift to someone.","invite.lede":"One public page, one honest score. No account needed.","invite.line1":"Uplift checks a public page against 12 rules.","invite.line2":"It shows a score out of 100 and what to fix.","invite.line3":"It can rewrite the page with your words and a new design.","invite.passTitle":"Three ways to pass it on","invite.passLede":"Send the link, or copy it and paste it where you like.","invite.whatsapp":"WhatsApp","invite.email":"Email","invite.copyLink":"Copy link","invite.copied":"Copied","invite.copyError":"Could not copy","invite.pictureTitle":"A picture to share","invite.pictureNote":"The score card reads the last score on record. With no score, it says checked by Uplift.","invite.pictureAlt":"Uplift score card","invite.square":"Square for posts","invite.free":"Using Uplift is free during the beta.","invite.back":"Back to Uplift","invite.shareText":"Uplift checks a public page against 12 rules and shows what to fix. It is free during the beta.","invite.subject":"Uplift — a free page check","result.sevHigh":"High — fix this first","result.sevMedium":"Medium — next","result.sevLow":"Low — polish","result.fix":"Fix","result.words":"words","result.links":"links","result.images":"images","result.needsJs":"needs JavaScript","upgrade.eyebrow":"The upgrade","upgrade.title":"Your page, rewritten by AI","upgrade.lede":"AI reads your page, keeps every fact and picture, and writes the HTML and CSS again. You see the before and after, and the proof of what was kept.","upgrade.go":"Upgrade my page","upgrade.note":"Runs only when you press it. About 20 seconds. One AI write, up to two repairs.","upgrade.building":"Reading your page, then writing it again. Every fact stays.","upgrade.error":"We could not build the page just now.","upgrade.retry":"Try again from here","upgrade.retry.old":"Try the old way","upgrade.lastSaved":"Download my last saved version","upgrade.before":"before","upgrade.after":"after","upgrade.sameRules":"The same rules, run on the old page and on the new one.","upgrade.hint":"Left is your page now. Right is the new one.","upgrade.engineRules":"Built by Uplift's rule engine. No model, no key, nothing sent anywhere else.","upgrade.engineModel":"Copy rewritten with a language model. Layout, fixes and checks by Uplift.","upgrade.engineAi":"Written by {engine} from your own facts, in {calls} model calls with {repairs}. Proof and checks by Uplift.","upgrade.changed":"What changed","upgrade.formEyebrow":"Five quick questions","upgrade.formTitle":"Tell us what you want","upgrade.formLede":"The reader found these answers on your page. Change what you like, or skip and use the default.","upgrade.colours":"Colours","upgrade.keepColours":"Keep my colours","upgrade.newColours":"Use a new palette","upgrade.visuals":"Logo and photos","upgrade.keepVisuals":"Keep my logo and photos","upgrade.newVisuals":"Make new visuals","upgrade.features":"What must the site do?","upgrade.tone":"Tone","upgrade.toneCalm":"Calm","upgrade.toneBold":"Bold","upgrade.tonePlayful":"Playful","upgrade.tonePremium":"Premium","upgrade.language":"Language","upgrade.brief":"Describe what you want","upgrade.briefPlaceholder":"A warm bakery page with prices, opening hours and a big contact button.","upgrade.briefExample":"Example: “A warm bakery page with prices, opening hours and a big contact button.”","upgrade.build":"Build with these answers","upgrade.skip":"Skip — use the default","upgrade.featuresKept":"Kept from your old page","upgrade.featuresAll":"All {kept} of {total} old functions are on the new page.","upgrade.featuresMissing":"{kept} of {total} old functions are on the new page. Check the missing one before you publish.","upgrade.fill":"Page fill","upgrade.fillScreens":"phone screens","upgrade.fillEmpty":"largest empty area","upgrade.fillPass":"Pass: at least three phone screens and no section over 15% empty.","upgrade.fillFail":"Check: the page is shorter than three phone screens or one section has a large empty area.","offers.upgradeName":"Upgrade my page","offers.upgradeTitle":"The same page, written again","offers.upgradeLine":"One page. AI keeps your facts and pictures and writes a new design.","offers.buildName":"Build me a new one","offers.buildTitle":"A whole new site","offers.buildLine":"Several pages, new words, built from your answers in the builder.","offers.buildCta":"Build a new one","quality.kept":"facts kept","quality.images":"pictures kept","quality.score":"Scores 100 on the audit","quality.phone":"Fits a 390 px phone, no sideways scroll","quality.js":"Works with JavaScript off","quality.speed":"Shows in under 1.2 s on slow 3G","quality.yes":"Yes","quality.no":"No","identity.eyebrow":"Your own look","identity.line":"Colours, logo and fonts read from your page. They are the base of the new page.","identity.fonts":"Fonts","identity.logo":"Logo","identity.system":"System fonts","identity.none":"No logo found","identity.contrast":"Text contrast {ratio}:1","identity.blocks":"Blocks","blocks.hours":"opening hours","blocks.prices":"price list","blocks.map":"map","blocks.gallery":"gallery","blocks.contact":"contact","blocks.form":"contact form","features.contact":"Contact","features.prices":"Prices","features.shop":"Shop","features.bookings":"Bookings","features.hours":"Opening hours","features.gallery":"Gallery","features.player":"Video or music player","features.blog":"Blog","features.settings":"Settings","features.menu":"Menu","features.tabs":"Tabs","features.form":"Form","features.filters":"Filters","features.search":"Search","features.external":"External link","features.list":"List","keep.title":"Your old page is safe","keep.line":"Uplift keeps a copy of your page from today. One click brings it back. Nothing is deleted.","keep.download":"Download my old page","keep.restore":"Put my old page back","keep.downloaded":"Your old page is saved as a file.","keep.restored":"Your old page is back in the preview. Download it or put it online.","upgrade.download":"Download the code","upgrade.copy":"Copy the code","upgrade.saved":"Saved as index.html.","upgrade.copied":"Copied. The whole page is on your clipboard.","upgrade.copyFail":"Copy did not work in this browser. Use Download instead.","upgrade.fileNote":"One file, no trackers, no outside requests. Open it in any browser, or give it to your web person.","upgrade.limit":"This month's upgrades are used. See the plans for the next step.","upgrade.codeLocked":"The code download is part of Premium. Free keeps the Uplift badge.","preview.eyebrow":"Live preview","preview.title":"The new page, for real","preview.score":"Score %s/100","preview.regenerate":"Regenerate","preview.download":"Download","preview.copy":"Copy code","preview.full":"Full screen","preview.open":"Open the full site","preview.hint":"In this preview, links stay here. Open the full site to use them.","preview.inert":"This link is inert in the preview. Use Open the full site below.","preview.shareReady":"Opened a real address. The link expires in 24 hours.","preview.shareFallback":"Sharing is unavailable. Showing the full-page preview here instead.","upgrade.step.read":"Reading your page","upgrade.step.write":"Writing the new page","upgrade.job.tooLarge":"This page is too big for now. The steps that finished are kept.","upgrade.step.save":"Saving your page","upgrade.step.write.tooLong":"Writing the new page took too long. Your audit and answers are kept.","upgrade.step.write.failed":"Writing the new page stopped.","upgrade.step.save.failed":"Your page is ready. The copy is not in your account yet.","styles.group":"Page styles","styles.applied":"Style applied","waitResult.title":"Be first when the next piece opens.","error.title":"We could not read that site","error.message":"That site did not answer. It may be offline, slow, or closed to visitors.","error.hint":"Check the address, or try the home page of the site.","error.retry":"Try again","error.start":"Start over","error.noUrl":"No website address was given.","error.noUrlHint":"Paste an address below, or go back and start from the top of the page.","error.other":"Another website address","error.audit":"Audit this site","error.network":"We could not reach the audit service. Check your connection and try again.","error.slow":"The check took too long. That site may be slow right now.","ai.metaTitle":"AI chat — Uplift","ai.metaDescription":"Ask Uplift's AI about your website, the audit, the upgrade or the styles. AI can be wrong; check important facts.","ai.navDemos":"Demos","ai.navPrice":"Price","ai.titleHtml":"Ask anything.<br>Make it better.","ai.lede":"Questions about your website, the audit, the price or the styles. Keep it simple; you do not need design words.","ai.emptyTitle":"What do you want to know?","ai.suggest1":"What does Uplift check?","ai.suggest2":"What costs 19 EUR?","ai.suggest3":"How does the upgrade work?","ai.suggest4":"Which styles are there?","ai.strength":"Strength","ai.strength.low":"Low","ai.strength.medium":"Medium","ai.strength.high":"High","ai.strength.extra":"Extra","ai.strength.max":"Max","ai.questionLabel":"Your question","ai.placeholder":"Ask about your website…","ai.remove":"Remove attachment","ai.hint":"Enter to send · Shift + Enter for a new line","ai.attach":"Attach a picture or page file","ai.clear":"Clear","ai.stop":"Stop","ai.send":"Send","ai.disclaimer":"AI can be wrong. Check important facts.","ai.noscriptEyebrow":"AI chat","ai.noscriptTitle":"The chat needs JavaScript.","ai.noscriptBody":"The audit, the demos and the waitlist still work without it.","ai.noscriptCheck":"Check a site","ai.noscriptDemos":"See the demos","ai.footExplore":"Explore","best.metaTitle":"Demo pages, scored — Uplift","best.moreWeek":"{count} more demo pages","best.yourTurn":"Your turn","best.endTitle":"One page. One honest gain.","best.endLede":"No account and no card. A sign-in only saves the page for later.","best.build":"Build a site","best.empty":"No upgrades this week yet.","best.showMore":"Show more","error.offline":"No network.","error.offlineHint":"Connect to the internet and try again. The last check on this phone stays readable in the Uplift app.","error.offlineSaved":"No network. This is the last check saved on this phone. Connect to check the page again.","best.heroEyebrow":"The demo set","best.titleHtml":"Six demo<br />pages, scored.","best.pageLede":"Six demo pages, scored by the same twelve rules. No customer numbers and no visits.","best.statsTitle":"Demo set","best.upgradesWeek":"Demo pages","best.avgGain":"Average gain","best.bestGain":"Best gain","best.topStyle":"Top style","best.ranking":"The ranking","best.rankingTitle":"Ranked by gain.","best.seeWall":"See the wall","best.metaLine":"Demo set · scored by the same rules","ai.footWhat":"AI answers are generated. The audit and the demos are the source of truth.","build.metaTitle":"Build a new site — Uplift","build.metaDescription":"Type one line. Uplift builds a whole small website: six real pages, one stylesheet and one script. Preview it, change it and download it.","build.eyebrow":"The builder","build.titleHtml":"One sentence.<br>A whole site.","build.lede":"Say what the business is. Uplift builds six real pages, a stylesheet and a small script. Look at it, change it, keep it.","build.brief":"The brief","build.briefPlaceholder":"a bakery in Leipzig, dark bread, open 6:30 to 18:00, pre-orders","build.try":"Try one:","build.exampleBakery":"Bakery · Leipzig","build.exampleElectrician":"Electrician · Dresden","build.exampleIllustrator":"Illustrator · Berlin","build.style":"Style","build.colourSeed":"Colour seed","build.surprise":"Surprise me","build.logo":"Logo or picture","build.optional":"(optional)","build.choosePicture":"Choose a picture","build.uploadNote":"JPG, PNG or WebP up to 5 MB","build.remove":"Remove","build.siteLanguage":"Site language","build.buildIt":"Build it","build.note":"Without an account: one free build in this browser, kept for 24 hours. With an account, builds count against the free plan.","build.exampleLink":"See a finished bakery site built from one line","build.exampleAria":"Example site","build.exampleCap":"A real bakery site built from one line. Scroll it here.","build.resultEyebrow":"Your new site","build.resultTitle":"Live preview","build.auditScore":"Audit score","build.phone":"Phone","build.desktop":"Desktop","build.previewTitle":"Your new site, live preview","build.lookLine":"Different look, same facts.","build.tryLook":"Try another look","build.beforePublish":"Before you publish","build.addDetails":"Add these details","build.placeholderNote":"The pages say “placeholder” where a fact is missing. Nothing is invented.","build.versions":"Your versions","build.stepBack":"Step back any time","build.showVersion":"Show version","build.versionsNote":"The last five versions stay here.","build.oneMore":"One more thing","build.askChange":"Ask for a change","build.changeLabel":"What should change?","build.changePlaceholder":"make the hero bolder","build.changeIt":"Change it","build.publish":"Put it online","build.download":"Download the files","build.keep":"Keep it","build.noscript":"The builder needs JavaScript. The checker and the three demos still work without it.","build.keepEyebrow":"Keep it","build.keepTitle":"Where should we send the link?","build.keepBody":"This free site stays in this browser for 24 hours. Leave an email if you want a note, or sign in to keep it in your account.","build.email":"Email","build.saveEmail":"Save my email","build.signIn":"Sign in","build.notNow":"Not now"};
// END ENGLISH WORDS

import { afterPaint } from "./paint.js?v=1.50.0";
import { formatDay, yieldBudget } from "./ui.js?v=1.50.0";

export const LANGS = ["en", "de", "es", "fr", "tr"];
export const HOME_LANGS = LANGS;
const STORE_KEY = "uplift:lang";
const DICT = { en: EN };
export const ALL_KEYS = Object.keys(DICT.en);

const LOADED = new Set(["en"]);

function dom() {
  return typeof document !== "undefined" && document && document.documentElement ? document : null;
}

/** English is always here. A language pack is a few KB and arrives on demand. */
export async function loadLanguage(lang) {
  const next = String(lang || "").slice(0, 2);
  if (!LANGS.includes(next) || LOADED.has(next)) return DICT[next] || DICT.en;
  try {
    const mod = await import(`./i18n-${next}.js?v=1.50.0`);
    DICT[next] = { ...DICT.en, ...(mod.WORDS || {}) };
    LOADED.add(next);
  } catch {
    return DICT.en;
  }
  return DICT[next];
}

/** Tests and the language menu need all five. A page needs one. */
export async function loadAllLanguages() {
  await Promise.all(LANGS.map((lang) => loadLanguage(lang)));
  return DICT;
}

/** Tests want the home copy too. A page asks for it with one attribute. */
export async function loadAllHomeCopy() {
  await Promise.all(LANGS.map((lang) => loadHomeCopy(lang)));
  return DICT;
}

/** The home landing copy is its own small file, for the page that shows it. */
async function loadHomeCopy(lang) {
  const next = String(lang || "").slice(0, 2);
  if (!LANGS.includes(next) || LOADED.has(`home:${next}`)) return;
  LOADED.add(`home:${next}`);
  try {
    const mod = await import(`./i18n-${next}-home.js?v=1.50.0`);
    DICT[next] = { ...(DICT[next] || DICT.en), ...(mod.HOME_WORDS || {}) };
  } catch {
    /* A page without the file keeps its English words. */
  }
}

function wantsHomeCopy() {
  const doc = dom();
  return Boolean(doc && typeof doc.documentElement.hasAttribute === "function" && doc.documentElement.hasAttribute("data-home-copy"));
}

function bootLang() {
  const doc = dom();
  if (!doc) return "en";
  try {
    const param = new URLSearchParams(window.location.search).get("lang");
    if (param) return normalizeLang(param);
    const stored = localStorage.getItem(STORE_KEY);
    if (stored) return normalizeLang(stored);
    return normalizeLang(doc.documentElement.getAttribute("lang"));
  } catch {
    return "en";
  }
}

const BOOT_LANG = bootLang();
if (BOOT_LANG !== "en") await loadLanguage(BOOT_LANG);
// English home copy comes with the home page script, in the same round trip.
if (wantsHomeCopy() && BOOT_LANG !== "en") await loadHomeCopy(BOOT_LANG);

/** A page adds its own words before it calls initLanguage(). */
export function addStrings(pack = {}) {
  for (const [lang, words] of Object.entries(pack)) {
    if (!words) continue;
    if (DICT[lang]) Object.assign(DICT[lang], words);
    else DICT[lang] = { ...DICT.en, ...words };
  }
  for (const key of Object.keys(DICT.en)) if (!ALL_KEYS.includes(key)) ALL_KEYS.push(key);
  return DICT;
}

// The result page sends the finding tables in. Every other page stays lean.
let FINDING_WORDS = null;
let CHANGE_WORDS = null;
let SUMMARY_WORDS = null;
export function setFindingTables({ findings = null, changes = null, summaries = null } = {}) {
  FINDING_WORDS = findings;
  CHANGE_WORDS = changes;
  SUMMARY_WORDS = summaries;
}

// Findings come from shared/audit.js with a stable id. German is short and plain,
// written by hand, never machine-translated.
const FINDINGS_DE = {
  "title-missing": {
    title: "Kein Seitentitel",
    why: "Tabs, Suchtreffer und geteilte Links zeigen keinen Namen. Niemand sieht, was die Seite bietet.",
    fix: "Einen eigenen <title> mit 15 bis 60 Zeichen einfügen.",
  },
  "title-short": {
    title: "Der Seitentitel ist sehr kurz",
    why: "Ein kurzer Titel lässt Platz in Suchtreffern frei. Die Seite wird leichter übersehen.",
    fix: "Nennen Sie Angebot und Ort, zum Beispiel „Bäckerei in Leipzig — täglich frisch“.",
  },
  "title-long": {
    title: "Der Seitentitel ist zu lang",
    why: "Suchmaschinen kürzen lange Titel. Das Ende des Namens ist nie zu sehen.",
    fix: "Den Titel unter 60 Zeichen halten.",
  },
  "description-missing": {
    title: "Keine Meta-Beschreibung",
    why: "Suchmaschinen schreiben selbst eine Zusammenfassung. Die trifft selten, was Sie verkaufen.",
    fix: "Eine <meta name=\"description\"> mit einem klaren Satz von 50 bis 160 Zeichen einfügen.",
  },
  "description-short": {
    title: "Die Meta-Beschreibung ist kurz",
    why: "In Suchtreffern ist Platz für eine bessere Zusammenfassung.",
    fix: "50 bis 160 Zeichen schreiben: Angebot, Ort und ein Vorteil.",
  },
  "description-long": {
    title: "Die Meta-Beschreibung ist zu lang",
    why: "Suchmaschinen kürzen das Ende. Der nützliche Teil kann verschwinden.",
    fix: "Die Beschreibung unter 160 Zeichen halten.",
  },
  "viewport-missing": {
    title: "Kein Viewport-Tag fürs Telefon",
    why: "Telefone zeigen die Seite klein wie am Rechner. Text ist winzig, Knöpfe sind schwer zu treffen.",
    fix: "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"> einfügen.",
  },
  "viewport-fixed": {
    title: "Der Viewport setzt die Breite nicht",
    why: "Ohne width=device-width behält die Seite am Telefon die Breite eines Rechners.",
    fix: "width=device-width, initial-scale=1 setzen.",
  },
  "lang-missing": {
    title: "Die Seitensprache fehlt",
    why: "Screenreader lesen deutschen Text vielleicht mit englischer Stimme. Suchmaschinen raten den Markt.",
    fix: "lang=\"de\" (oder Ihre Sprache) am <html>-Tag ergänzen.",
  },
  "images-no-alt": {
    title: "Bilder ohne Alt-Text",
    why: "Menschen, die die Bilder nicht sehen, und Suchmaschinen bekommen keine Beschreibung.",
    fix: "Kurzen Alt-Text für jedes Bild schreiben. Bei Schmuck: alt=\"\".",
  },
  "h1-missing": {
    title: "Keine Hauptüberschrift",
    why: "Besucher und Suchmaschinen sehen nicht auf einen Blick, worum es geht.",
    fix: "Eine <h1> einfügen, die die Seite in klaren Worten nennt.",
  },
  "h1-multiple": {
    title: "Mehrere Hauptüberschriften",
    why: "Mehrere h1 teilen die Seite in konkurrierende Themen.",
    fix: "Eine <h1> behalten, Abschnitte mit <h2> gliedern.",
  },
  "headings-skip": {
    title: "Überschriften springen eine Stufe",
    why: "Screenreader verlieren die Gliederung, wenn eine Überschrift von h2 auf h4 springt.",
    fix: "Überschriften der Reihe nach: h1, dann h2, dann h3.",
  },
  "needs-javascript": {
    title: "Die Seite braucht JavaScript für den Inhalt",
    why: "Manche Besucher und Suchmaschinen sehen eine fast leere Seite.",
    fix: "Den Haupttext und die Links ins HTML schreiben. JavaScript danach.",
  },
  "thin-content": {
    title: "Sehr wenig Text auf der Seite",
    why: "Suchmaschinen sehen eine dünne Seite. Besucher finden wenige Antworten.",
    fix: "Ein paar klare Absätze: Was bieten Sie, wo, und wie erreicht man Sie.",
  },
  "no-links": {
    title: "Keine Links auf der Seite",
    why: "Besucher kommen nicht zu Preisen, Kontakt oder anderen Seiten.",
    fix: "Klare Links zu den Seiten setzen, die Menschen brauchen.",
  },
  "inputs-no-label": {
    title: "Formularfelder ohne Label",
    why: "Niemand weiß, was einzutippen ist — auch Screenreader nicht.",
    fix: "Jedes Feld mit <label for> verbinden oder aria-label setzen.",
  },
  "html-large": {
    title: "Die Seite ist groß",
    why: "Viel HTML heißt längeres Laden, besonders im mobilen Netz.",
    fix: "HTML, CSS und Bilder verkleinern.",
  },
  "html-very-large": {
    title: "Die Seite ist sehr groß",
    why: "Die Datei bremst den ersten Aufbau auf dem Telefon.",
    fix: "Inhalte teilen und Bilder komprimieren.",
  },
  "phone-not-linked": {
    title: "Die Telefonnummer ist nicht antippbar",
    why: "Die meisten Besucher sehen die erste Bildschirmseite auf dem Telefon. Eine Nummer als reiner Text müssen sie abschreiben oder sie geben auf.",
    fix: "Machen Sie die Nummer zu einem tel:-Link, damit ein Telefon sie mit einem Tipp anruft.",
  },
};

const CHANGES_DE = {
  title: { what: "Neuer Seitentitel", why: "Er erscheint im Tab und in Suchtreffern und nennt die Seite in klaren Worten." },
  description: { what: "Neue Meta-Beschreibung", why: "Suchmaschinen zeigen diese Zeile unter dem Link. Menschen sehen vorher, was sie erwartet." },
  viewport: { what: "Ein Layout fürs Telefon", why: "Die Seite passt auf den Bildschirm. Niemand muss zoomen oder seitwärts scrollen." },
  lang: { what: "Die Seite nennt ihre Sprache", why: "Screenreader nutzen die richtige Stimme, Suchmaschinen kennen den Markt." },
  h1: { what: "Eine klare Hauptüberschrift", why: "Besucher sehen sofort, worum es geht. Die Seite hat ein Thema." },
  headings: { what: "Überschriften in klarer Reihenfolge", why: "Screenreader folgen der Gliederung ohne Sprünge." },
  alt: { what: "Alt-Text auf den Bildern", why: "Menschen, die die Bilder nicht sehen, hören, was sie zeigen." },
  labels: { what: "Labels an den Formularfeldern", why: "Jeder erkennt, was einzutragen ist — mit Screenreader oder Stimme." },
  scripts: { what: "Keine Skripte und keine Tracker", why: "Die neue Seite ist eine HTML-Datei mit eigenem CSS. Sie startet schnell und führt keinen Code aus." },
  model: { what: "Text mit einem Sprachmodell neu geschrieben", why: "Die Worte sind kürzer und leichter zu lesen. Die Bedeutung bleibt." },
  kept: { what: "Ihre Worte und Links bleiben", why: "Uplift ändert das Design. Es erfindet keine Angebote, Preise oder Öffnungszeiten." },
  contrast: { what: "Lesbarer Kontrast und 44-Pixel-Ziele", why: "Text ist bei Tageslicht lesbar. Jeder Link und Knopf ist mit dem Daumen gut zu treffen." },
};

const SUMMARIES_DE = [
  { min: 80, text: "Die Seite steht gut da. Ein paar kleine Schritte machen sie noch besser." },
  { min: 55, text: "Die Grundlage ist da. Die wichtigsten Punkte kosten nur eine Stunde." },
  { min: 0, text: "Ein Problem kostet gerade Besucher. Beheben Sie zuerst den obersten Punkt." },
];

let current = "en";

export function getLang() {
  return current;
}

export function tFor(key, lang = current) {
  return DICT[lang]?.[key] ?? DICT.en[key] ?? key;
}

export function t(key) {
  return tFor(key, current);
}

/** Used by the tests: every UI key must exist in every language. */
export function hasKey(key) {
  return Object.values(DICT).every((dict) => typeof dict[key] === "string" && dict[key].length > 0);
}

/** Used by the home-page test: one key must exist in all five languages. */
export function hasKeyIn(key, lang) {
  return typeof DICT[lang]?.[key] === "string" && DICT[lang][key].length > 0;
}

function hasExtraLangs() {
  return (
    document.documentElement.hasAttribute("data-extra-langs") ||
    Boolean(document.querySelector('[data-lang-switch="es"]'))
  );
}

export function normalizeLang(value, extended = true) {
  const two = String(value || "").toLowerCase().slice(0, 2);
  return (extended ? HOME_LANGS : LANGS).includes(two) ? two : "en";
}

function normalize(value, extended = true) {
  return normalizeLang(value, extended);
}

export function langFromLocation(extended = true) {
  const param = new URLSearchParams(window.location.search).get("lang");
  if (param) return normalize(param, extended);
  try {
    const stored = localStorage.getItem(STORE_KEY);
    if (stored) return normalize(stored, extended);
  } catch {
    /* private mode */
  }
  const docLang = document.documentElement.getAttribute("lang");
  return normalize(docLang, extended);
}

async function applyAttributes(root, slice) {
  for (const node of root.querySelectorAll("[data-i18n-attr]")) {
    for (const pair of node.getAttribute("data-i18n-attr").split(";")) {
      const [attr, key] = pair.split(":").map((part) => part && part.trim());
      if (attr && key && node.getAttribute(attr) !== t(key)) node.setAttribute(attr, t(key));
    }
    await slice();
  }
}

export async function applyTranslations(root = document) {
  const slice = yieldBudget();
  document.documentElement.lang = current;
  for (const node of root.querySelectorAll("[data-i18n]")) {
    const count = node.getAttribute("data-i18n-count");
    const text = t(node.getAttribute("data-i18n"));
    const next = count === null ? text : text.replace("{count}", count);
    if (node.textContent !== next) node.textContent = next;
    await slice();
  }
  for (const node of root.querySelectorAll("time[data-date]")) {
    const date = new Date(node.getAttribute("data-date"));
    if (!Number.isNaN(date.getTime())) {
      const next = formatDay(date, dateLocale(), true);
      if (node.textContent !== next) node.textContent = next;
    }
    await slice();
  }
  for (const node of root.querySelectorAll("[data-i18n-html]")) {
    const next = t(node.getAttribute("data-i18n-html"));
    const words = node.dataset?.words === "done" && node.textContent === next.replace(/<[^>]*>/g, "");
    if (!words && node.innerHTML !== next) node.innerHTML = next;
    await slice();
  }
  await applyAttributes(root, slice);
  const titleNode = root === document ? document.querySelector("title[data-i18n]") : null;
  if (titleNode) document.title = t(titleNode.getAttribute("data-i18n"));
  const titleKey = root === document ? document.querySelector("meta[name='uplift-title']")?.getAttribute("content") : null;
  if (titleKey) document.title = t(titleKey);
  const meta = document.querySelector("meta[name='uplift-description']");
  if (meta) meta.setAttribute("content", t(meta.getAttribute("content")));
}

export async function setLang(lang, options = {}) {
  const next = normalize(lang);
  if (next === current && !options.force) return current;
  // The choice is set at once. The words arrive a moment later, never English
  // over German and never a blank line.
  current = next;
  await loadLanguage(next);
  if (wantsHomeCopy()) await loadHomeCopy(next);
  try {
    localStorage.setItem(STORE_KEY, next);
  } catch {
    /* private mode: the choice lasts for this page only */
  }
  if (options.updateUrl !== false) {
    const url = new URL(window.location.href);
    url.searchParams.set("lang", next);
    window.history.replaceState(null, "", url);
  }
  await applyTranslations(document);
  for (const button of document.querySelectorAll("[data-lang-switch]")) {
    const active = button.getAttribute("data-lang-switch") === next;
    button.setAttribute("aria-pressed", active ? "true" : "false");
  }
  document.dispatchEvent(new CustomEvent("uplift:lang", { detail: { lang: next } }));
  return next;
}

let translated = Promise.resolve();

export function translationsReady() {
  return translated;
}

export function initLanguage() {
  const extended = true;
  current = langFromLocation(extended);
  try {
    if (extended) localStorage.setItem(STORE_KEY, current);
  } catch {
    /* private mode */
  }
  translated = applyTranslations(document);
  void translated;
  for (const button of document.querySelectorAll("[data-lang-switch]")) {
    button.setAttribute("aria-pressed", button.getAttribute("data-lang-switch") === current ? "true" : "false");
    button.addEventListener("click", () => {
      // The pressed look lands on this paint. The words follow.
      const next = button.getAttribute("data-lang-switch");
      for (const other of document.querySelectorAll("[data-lang-switch]")) {
        other.setAttribute("aria-pressed", other.getAttribute("data-lang-switch") === next ? "true" : "false");
      }
      void afterPaint().then(() => setLang(next));
    });
  }
  return current;
}

/** Translate one finding from the audit function. */
export function findingText(finding) {
  if (current === "en") return finding;
  const words = FINDING_WORDS?.[current]?.[finding.id] || (current === "de" ? FINDINGS_DE[finding.id] : null);
  return words ? { ...finding, ...words } : finding;
}

/** Translate one upgrade change. English text comes from the function. */
export function changeText(change) {
  if (current === "en") return change;
  const words = CHANGE_WORDS?.[current]?.[change.id] || (current === "de" ? CHANGES_DE[change.id] : null);
  return words ? { ...change, ...words } : change;
}

/** A short score summary in the active language. */
export function summaryText(data, lang = current) {
  const score = Number(data?.score) || 0;
  if (lang === "en") return data?.summary || "";
  const lines = lang === "de" ? SUMMARIES_DE : SUMMARY_WORDS?.[lang] || SUMMARIES_DE;
  return lines.find((entry) => score >= entry.min)?.text || "";
}

const SEVERITIES = {
  en: ["High — fix this first", "Medium — next", "Low — polish"],
  de: ["Hoch — zuerst beheben", "Mittel — danach", "Niedrig — Feinschliff"],
  es: ["Alto — arréglalo primero", "Medio — después", "Bajo — detalle"],
  fr: ["Élevé — à corriger d'abord", "Moyen — ensuite", "Faible — finition"],
  tr: ["Yüksek — önce bunu düzeltin", "Orta — sonra", "Düşük — son dokunuş"],
};

export function severityLabels(lang = current) {
  const labels = SEVERITIES[lang] || SEVERITIES.en;
  return ["high", "medium", "low"].map((key, index) => ({ key, label: labels[index] }));
}

const LOCALES = { en: "en-GB", de: "de-DE", es: "es-ES", fr: "fr-FR", tr: "tr-TR" };

export function dateLocale(lang = current) {
  return LOCALES[lang] || "en-GB";
}

export function numberLocale(lang = current) {
  return LOCALES[lang] || "en-GB";
}
