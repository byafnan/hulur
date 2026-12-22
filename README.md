# Hulur

[![tests](https://github.com/byafnan/hulur/actions/workflows/tests.yml/badge.svg)](https://github.com/byafnan/hulur/actions/workflows/tests.yml)

A free wallet for business cards. *Hulur* is Malay for handing something to someone.

**Open it on your phone: https://byafnan.github.io/hulur/**

I kept meeting people and finding I had left my business cards at home. Hulur keeps your card on your phone as a QR code, and saves the cards of the people you meet.

![Hulur on a phone](docs/hulur.png)

## Put it on your home screen

- **iPhone:** in Safari, tap Share, then Add to Home Screen. Do this before saving cards, because iPhone keeps the two separate.
- **Android:** in Chrome, tap the three dots at the top right, then Add to Home screen, then Install.

## What it does

- Opens straight to your card, with the QR ready to scan. Works without signal.
- The other person needs no app. Their phone camera saves you as a normal contact.
- Scans contact QR codes from any app or paper card, and stamps each saved card with the date you met.
- Typing someone in takes a name and a phone number.
- Remarks and search, so "that person from Penang" is findable.
- WhatsApp opens with a polite first message ready to edit.
- Six card designs drawn by code, in the style of engraved postage stamps.
- Dark mode, with a sun that sets and a moon that rises. The QR stays black on white so cameras can read it.
- English and Malay.

No account, no tracking, no server. Cards stay in your browser's storage, so **save a backup file** from Settings now and then.

## Run it

There is nothing to build. With [Node.js](https://nodejs.org) installed:

```
npm start
```

Then open http://localhost:5173. The camera needs `localhost` or an `https` address.

## Tests

```
npm test
```

The tests make real QR codes and read them back, and cover cards from other apps, backups, damaged storage and unsafe links.

After changing any app file, run `npm run stamp`. It updates the version in `sw.js` so phones fetch the new copy. The tests fail if you forget.

## How it is put together

| File | Job |
|---|---|
| `src/contact.js` | Card to QR text and back |
| `src/store.js` | Saving, backup, search |
| `src/designs.js` | The six designs |
| `src/scan.js` | Camera and photo scanning |
| `src/app.js`, `src/ui.js` | Screens |
| `src/i18n.js` | English and Malay text |
| `sw.js` | Offline copy |

Third-party code and fonts are listed in [vendor/README.md](vendor/README.md). Who it is designed for is in [docs/users.md](docs/users.md).

## Known limits

- A phone number starting with 0 is treated as Malaysian when opening WhatsApp.
- If someone changes their number, you need to scan their new QR.
- Moving to a new phone or web address needs a backup file.

© Afnan Amirruddin. All rights reserved. Shared for viewing and learning.
