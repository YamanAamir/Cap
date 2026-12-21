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
