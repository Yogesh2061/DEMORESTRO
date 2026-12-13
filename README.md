# DEMORESTO

A QR menu and table-ordering system for a local restaurant:
- **Guests** scan the QR on their table and use their phone, with no login. They can browse the menu in English or Nepali, order, follow their food live, call a waiter, see and split the bill, and review what they ate.
- **The kitchen** sees orders appear instantly on a board.
- **Waiters** get calls and "ready" alerts on their phones.
- **The owner** runs the place from a dashboard: sales, open tables, menu, QR codes, reviews, rates.

Stack: MERN with TypeScript (React + Vite, Express 5, MongoDB/Mongoose, Socket.io). It runs as a local demo on one laptop.

## Run it

```bash
npm install
npm run demo         # builds the app and serves everything on :4000 (use this to show it off)
npm run dev          # while developing: API server on :4000 + web app with hot reload on :5173
```

`npm run demo` prints the address phones should open (the laptop's Wi-Fi IP). The table QR codes on the owner's Tables page point there. Staff screens can be added to a phone's home screen and open as their own app (Kitchen, Waiter, Owner).

Open **http://localhost:5173**:

| Screen | Where | PIN |
|---|---|---|
| Guest (scan the table QR) | launcher page → pick a table | none |
| Kitchen board (tablet/TV) | `/kitchen` | 1111 |
| Waiter screen (phone) | `/waiter` | 2222 |
| Owner dashboard (laptop or phone) | `/owner` | 9999 |

Try this: open the kitchen and waiter screens in their own windows, order from a table, and watch it travel through New → Preparing → Ready → Served. Then settle the table from the owner dashboard: the guest's phone shows a thank-you screen.

The owner dashboard has five sections:
- **Today:** sales, open tables with a settle-bill panel, food waiting to be served, 14-day sales chart, best sellers, payment mix.
- **Menu:** add and edit dishes in English and Nepali, with photo, sizes, extras, spice, veg, popular and sold-out. Also add, rename, reorder and delete categories.
- **Tables:** add, remove or replace table QR codes, and print table cards (two per A4 page). The QR address defaults to the laptop's Wi-Fi IP.
- **Reviews:** rating summary, replies that guests see under the dish, and private feedback meant only for the owner.
- **Settings:** name, logo, Wi-Fi with a live QR preview, service charge and VAT with an example bill, payment QR images, and staff PINs.

**Phones:** join the same Wi-Fi as the laptop and open the Network address Vite prints (e.g. `http://192.168.x.x:5173`). Then scan a table QR on the launcher page.

### Database

The server uses the first of these it finds:
1. `MONGODB_URI`, if set;
2. a MongoDB already running on this machine (`127.0.0.1:27017`, database `demoresto`);
3. an embedded MongoDB stored in `apps/server/.data`. The first run downloads MongoDB once (large download).

The demo menu is loaded automatically the first time. **Reset demo data** on the launcher page wipes orders, calls and reviews.

### Other commands

```bash
npm test             # bill maths + Wi-Fi QR unit tests
npm run check:live   # end-to-end check of the live flow (server must be running)
npm run dev:mock     # guest screens only, with a simulated kitchen, no server needed
```

PINs can be changed on the owner's Settings page. Other options go in a `.env` file: see [.env.example](.env.example).

### Online payments (test mode)

On the bill, Khalti and eSewa open their real checkout pages in **test mode**: no real money moves. The server checks every payment with the provider before marking it paid. A table can pay in parts (for example one share each), and the table closes by itself once everything is paid.

- **eSewa** works with no setup (eSewa's public test merchant). Log in with eSewa ID `9711111111`, password `Test@123`, MPIN `1122`, token `123456`.
- **Khalti** needs a free test merchant account: sign up at https://test-admin.khalti.com (OTP `987654`) and put its secret key in `.env` as `KHALTI_SECRET_KEY`. Test login: Khalti ID `9800000000`, MPIN `1111`, OTP `987654`.
- Both need an internet connection. Everything else works offline. `PAYMENTS=off` hides online checkout and leaves the QR codes.

### Before a real restaurant uses it

This is a demo. Before real guests use it:

- Change the staff PINs from the defaults (1111, 2222, 9999) on the owner's Settings page.
- Set `JWT_SECRET` and `DEMO=0` in `.env`. `DEMO=0` turns off "Reset demo data", which anyone can call while it is on.
- Serve it over HTTPS, and use live Khalti/eSewa merchant keys instead of the test ones.

## Status

| Phase | What | State |
|---|---|---|
| 1 | Guest screens: welcome + Wi-Fi QR, menu, cart, live tracking, call waiter, bill/split/PDF, reviews, Nepali | Done |
| 2 | Express + MongoDB + Socket.io backend (server-side pricing, call cooldown, review eligibility, photo uploads) | Done |
| 3 | Kitchen board (sound + flash, timers, sold-out panel) and waiter screen (calls, ready-to-serve) | Done |
| 4 | Owner dashboard: today's sales + settle bills, menu editing, tables + printable QRs, reviews + replies, settings (Wi-Fi, rates, payment QRs, PINs) | Done |
| 5 | Khalti/eSewa test checkout (pay in parts, auto-settle), home-screen install, `npm run demo` | Done |

## Layout

```
packages/shared   types, bill maths (pricing.ts), request validation (schemas.ts), Wi-Fi QR (wifi.ts), demo menu (seed.ts)
apps/server       Express API (routes.ts → services.ts, owner.ts), Mongoose models, Socket.io rooms (realtime.ts), staff PIN auth
apps/web          React app: guest screens, /kitchen, /waiter, /owner; API clients in src/lib/api (http + mock)
```

Points to know:
- All money is integer paisa.
- The server always recalculates prices from the database. The price a phone sends is ignored.
- Service charge and VAT come from the restaurant's settings, not from code.

## Credits

Dish photos are from [Unsplash](https://unsplash.com) under the Unsplash License. Photographers are listed in `apps/web/public/menu/CREDITS.json`. Payment QR codes in the demo are placeholders and do not take real payments.
