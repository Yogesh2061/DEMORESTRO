# DEMORESTO

**QR menu and table ordering for restaurants.** Guests scan the code on their table and order from their own phone, with no app to install and no sign-up. The kitchen, the waiters and the owner see every order, call and payment the moment it happens.

DEMORESTO is a working demo. It runs on one laptop, and phones connect over the restaurant's Wi-Fi. It's in English and Nepali throughout.

## A visit, start to finish

1. **Scan.** The guest scans the QR card on the table. The menu opens on their phone, already set to that table, and they can join the free Wi-Fi in one tap.
2. **Browse.** Every dish has a photo, a price, a veg or non-veg mark, its spice level and a star rating. Guests can search, filter (veg only, under Rs 300, popular) and switch between English and नेपाली.
3. **Order.** They choose half or full plate, add extras, ask for less spice, leave a note for the kitchen, and send the order.
4. **Track.** The order moves live from Received to Preparing, Ready and Served. Guests can order more rounds, and everything goes on one bill.
5. **Call a waiter.** Guests can ask for water, help, the bill or a table clean-up. The waiter's phone alerts them, and the guest sees who is coming.
6. **Pay.** The bill shows every round, with the service charge and VAT. Guests can split it equally or by what each person ate, then pay with eSewa, Khalti or Fonepay, or at the counter. They can save the bill as a PDF or share it.
7. **Review.** Guests rate each dish they were served, add photos, and can send a private note that only the manager sees.

## Four screens, one live system

**Guests:** the phone experience above. Nothing to download.

**Kitchen board** (a tablet or TV)
- Columns for New, Preparing and Ready.
- A chime and a screen flash for each new order.
- A timer on every ticket that turns red when an order is running late.
- One tap moves an order to the next stage.
- Dishes can be marked sold out, and the guest menus update straight away.

**Waiters** (their phones)
- A live queue of table calls.
- A "ready to serve" list from the kitchen.

**Owner dashboard** (laptop or phone)
- **Today:** live sales, open tables and bill settling (cash, card, Fonepay, Khalti, eSewa).
- **Trends:** a 14-day sales chart, best sellers and how guests paid.
- **Menu:** dishes in English and Nepali, with photos, sizes, extras and spice levels.
- **Tables:** printable QR table cards, two per A4 page.
- **Reviews:** replies to guests and a private feedback inbox.
- **Settings:** Wi-Fi details, service charge and VAT rates, payment QR codes and staff PINs.

The staff screens can be added to a phone or tablet's home screen, where they open like an app.

## What it changes for a restaurant

- **No menu reprints.** Change a price or mark a dish sold out, and every phone shows it immediately.
- **Fewer trips to the table.** Orders go straight to the kitchen, and waiters only walk over when they're called.
- **No bill arguments.** Splitting, service charge and VAT are worked out for the guest.
- **Faster table turnover.** Guests pay from their phone, and the table frees up on its own once the bill is paid.
- **Honest feedback.** Ratings for each dish, plus private notes that don't end up as public complaints.

## Built with

React and TypeScript (Vite, Tailwind CSS, Motion) for the screens. Node.js with Express, MongoDB and Socket.io for the server and live updates. The server recalculates every price itself, so a phone can't change what it pays.

## Run it yourself

You need [Node.js](https://nodejs.org) 22 or newer. [MongoDB](https://www.mongodb.com/try/download/community) is optional: without it, the app downloads and runs its own copy the first time.

```bash
npm install
npm run demo
```

Open the address it prints (on the laptop, `http://localhost:4000`). To use phones, connect them to the same Wi-Fi and scan a table QR from the launcher page.

| Screen | Address | PIN |
|---|---|---|
| Guest | Pick a table on the launcher page | none |
| Kitchen | `/kitchen` | 1111 |
| Waiter | `/waiter` | 2222 |
| Owner | `/owner` | 9999 |

**Online payments** use eSewa's and Khalti's test modes, so no real money moves.
- **eSewa** works as is. Test login: `9711111111` / `Test@123`, MPIN `1122`, token `123456`.
- **Khalti** needs a free test merchant key in `.env`. See [.env.example](.env.example) for this and other options.

**Before a real restaurant uses it:**
- Change the staff PINs.
- Set `JWT_SECRET` and `DEMO=0` in `.env`.
- Serve it over HTTPS.
- Switch to live payment keys.

<details>
<summary>For developers</summary>

```bash
npm run dev          # API on :4000 and the web app with hot reload on :5173
npm run dev:mock     # guest screens only, with a simulated kitchen and no server
npm test             # bill maths and Wi-Fi QR unit tests
npm run check:live   # end-to-end check of the live order flow (server must be running)
```

```
packages/shared   shared types, bill maths, request validation, demo menu
apps/server       Express API, MongoDB models, Socket.io live updates, staff PIN login, payments
apps/web          React app: guest screens, /kitchen, /waiter, /owner
```

All money is stored in paisa (whole numbers). Service charge and VAT come from the owner's settings, not from code.
</details>

## Credits

Dish photos are from [Unsplash](https://unsplash.com) (Unsplash License). The photographers are listed in `apps/web/public/menu/CREDITS.json`. The payment QR codes in the demo are placeholders and don't take real payments.
