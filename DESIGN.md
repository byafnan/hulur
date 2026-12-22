# Hulur design

Business cards treated like Malaysian postage stamps: flat ink, engraved lines, perforated edges, and a postmark for the day you met.

## Rules

- **Your card first.** The app opens on your card and QR. Nothing sits above them except the name and Settings.
- **The QR is always black on white**, whatever the card design or system theme.
- **Vermilion means "press this".** It is used for main buttons and errors. The app icon, which you also press, uses a close red.
- **The postmark is the signature.** Every saved person carries the date you met. Nobody else's app element uses that shape.
- **Lines never cut through words.** Card art fades out behind the name and company.
- **Plain words.** Say "Type it in", not "Manual entry". Every string exists in English and Malay.

## Colour

| Name | Value | Use |
|---|---|---|
| Celadon | `#dce7e0` | Page background |
| Paper | white | Panels, QR |
| Teal | `#0b4a46` | Name, brand, Wave card |
| Vermilion | `#b92c17` | Main buttons, errors |

Dark mode keeps the cards exactly as they are and changes the table they sit on.

| Name | Value | Use |
|---|---|---|
| Night | `#0d1b19` | Page background |
| Night panel | `#172a27` | Panels |
| Pale teal | `#8ed0c0` | Name, links |
| Coral | `#ff9d89` | Error text, where vermilion would be too dark |

The switch is a small stamp of the sea. The sun sets and the moon rises. It follows the phone's setting until someone taps it.

## Type

Alegreya Sans for the interface. Alegreya, its serif partner, on the Kite, Songket and Plain cards. Both are stored with the app, so they work offline.

## Cards

| Design | Drawn from |
|---|---|
| Wave (`ombak`) | Sea swell |
| Petal (`kelopak`) | Hibiscus |
| Paddy (`sawah`) | Terraced field contours |
| Kite (`wau`) | The bow curves of a wau |
| Songket (`songket`) | Woven diamond motif |
| Plain (`kosong`) | A thin plaited band |

All art is made by the functions in `src/designs.js`, so a new design is one function and one row of colours. Check text contrast at 4.5:1 or better and scan an exported QR picture before adding it.

## Layout

- One column on phones. From 900px wide, your card stays on the left and people go on the right.
- Buttons are at least 44px tall. Scan and Type stay in reach at the bottom.
- Motion is short, and switches off when the phone asks for reduced motion.
