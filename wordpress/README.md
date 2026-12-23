# studentlife.dk (WordPress): school + education popup

These files change the "Bestil Studenterhue" popup on studentlife.dk. The student must first
choose their school, then any education type. "Min skole er ikke på listen" is the first
option in the list and lets the student type the school name. The school is passed on to the
cap configurator, which fills in "Skole navn" at checkout.

Put the WordPress files live before the new configurator build. The configurator asks for
school and education when either is missing, so with the old popup students would be asked twice.

The WordPress theme is not in this repository, so the two theme files below have to be
changed through WordPress admin, FTP or SFTP.

## 1. Replace package-popup.js

Upload `package-popup.js` from this folder over:

    wp-content/themes/elementra-child/assets/js/package-popup.js

The popup HTML does not need to change: the script adds the school field itself.
`package-popup.src.js` is the source code, so do not upload it.

To rebuild `package-popup.js` after changing the school list or picker:

    cd caplivefrontend
    npm run build:wp

## 2. Replace package-link.js

Upload `package-link.js` from this folder over the file of the same name in the same theme
folder. It is the live file of 2026-12-04 plus one block at the end, which adds `?school=` to
every configurator link when it is clicked. If the live file has changed since, add only that
block to it.

The originals are in `backup-2026-12-21/`. To undo, upload those two files again.

## 3. Clear the cache

Bump the script version, or clear the WordPress, page and CDN caches, so visitors get the
new files.

## School list

The 403 schools come from the client's Skolenavne.xlsx and live in
`caplivefrontend/src/data/schoolNames.js`. All education types are shown for every school.

## 4. Site tracker: studentlife-tracker.js (studentlife.dk in the tracking dashboard)

`studentlife-tracker.js` sends every page view on studentlife.dk and the actions on it
(scroll depth, time on page, configurator links, package popup, education choice, contact
clicks, outbound links, form submits; never what anyone types) straight to the tracking API.
It does not touch Google Analytics; GA keeps running through GTM as before.

Upload it to:

    wp-content/themes/elementra-child/assets/js/studentlife-tracker.js

and load it from the child theme's `functions.php`:

```php
add_action('wp_enqueue_scripts', function () {
    $file = '/assets/js/studentlife-tracker.js';
    wp_enqueue_script('studentlife-tracker', get_stylesheet_directory_uri() . $file, [],
        filemtime(get_stylesheet_directory() . $file), ['strategy' => 'defer', 'in_footer' => true]);
});
```

Load it as a theme file, not as a Custom HTML tag in GTM: when an ad blocker blocks GTM, the
tracker must still run and record the visit.

The existing inline `studentlife_visitor_id` snippet can stay: both use the same cookie
(`.studentlife.dk`), so a visitor keeps one id across studentlife.dk and the configurator.

Optional settings, before the script tag: `window.STUDENTLIFE_TRACKING = { api, requireConsent, debug }`.
`requireConsent: true` uses anonymous mode (below) until a consent banner grants analytics;
`debug: true` logs every event to the browser console.

**Consent and anonymous mode.** The consent choice is read from `studentlife_consent_v1` /
`window.studentlifeUpdateConsent` (the configurator's consent API).
- Granted, or no banner (today): full tracking with the visitor cookie.
- Denied: anonymous, cookieless tracking. Pages, source, time on page, scroll and clicks are still
  recorded (`/api/events/anonymous`), but with no cookie or storage, no visitor id, no GA/Meta id,
  no IP address and no school name; one page load cannot be linked to another. The tracker sends
  nothing to GA, and the server never sends to GA on such a visitor's behalf. Withdrawing
  consent deletes the `studentlife_visitor_id` cookie.

Before adding a cookie banner, two things on the live site must change, or a "deny" is not honoured:
1. The inline `studentlife_visitor_id` snippet in the theme sets the cookie for everyone. Remove it
   (the tracker sets the cookie itself, only with consent, and also sets `window.sl_visitor_id`),
   or set the cookie in it only after consent.
2. GTM (GTM-TZSBLGC9) has no consent mode: tested 23-12-2026, after a "deny" the Google tag still
   set `_ga` cookies and sent full GA hits. Configure consent mode in GTM. A second GA property's cookie (`_ga_JHK9E8VCDL`) also
   appears on the site: check where it comes from.

Check after upload: open studentlife.dk, then in the dashboard: Visitors → "studentlife.dk" tab
(website-only visitors), or the "Configurator" tab after opening a configurator (the profile shows
the studentlife.dk pages first, then the configurator). Marketing and Customer Journey show the
studentlife.dk report, labelled "studentlife.dk"; configurator numbers are labelled "Configurator".
