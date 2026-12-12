# Splitly

Splitly is for splitting costs on trips, shared apartments or dinners out. One person keeps the group on their phone: add who paid and who shared, and the app works out who owes whom. No accounts and no invites, which honestly is the reason I made it.

<p align="center">
  <img src="docs/screenshots/1-groups.png" width="200" alt="Groups" />
  <img src="docs/screenshots/2-group.png" width="200" alt="Group" />
  <img src="docs/screenshots/3-balances.png" width="200" alt="Balances" />
</p>

## Features

- Groups with their own icon and currency
- Participants with a color and an optional emoji
- Split equally, by exact amounts or by percentages
- Leave someone out of a specific expense
- Balances per person: paid, fair share and net
- Settle-up plan with the fewest payments possible
- Share the summary as plain text (WhatsApp, etc.)

It works fully offline. No account, no ads, no analytics, and nothing gets uploaded anywhere.

## Running it

You need Node 20+.

```bash
npm install
npx expo start
```

Then press `a` to open it on an Android emulator, or scan the QR code with Expo Go.

To run the tests:

```bash
npm test
npm run typecheck
```

For a release build: `npx expo prebuild` and then `npx expo run:android --variant release`, or use EAS Build.

## Built with

Expo + React Native, TypeScript, Expo Router, SQLite (expo-sqlite).

```
src/
  app/         screens (Expo Router)
  components/  UI components
  db/          SQLite schema and queries
  features/    business logic + tests
  lib/         helpers (money, dates, ...)
  data/        static JSON content
```

## A few notes

- Rounding is exact. Leftover cents are distributed so every split adds up to the total.
- The settle-up plan uses a greedy match between the biggest debtor and the biggest creditor, which keeps the number of transfers small.

## Privacy

Privacy policy: https://mostafa-sultan7.github.io/apps-privacy/com.mostafasultan.splitly/
