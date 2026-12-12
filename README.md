<div align="center">

<img src="docs/icon.png" alt="Splitly icon" width="120" height="120" />

# 🤝 Splitly

**Split costs with friends, roommates and trips, and see who owes whom, offline.**

![Expo](https://img.shields.io/badge/Expo_SDK-58-000020?logo=expo&logoColor=white) ![React Native](https://img.shields.io/badge/React_Native-0.88.1-61DAFB?logo=react&logoColor=black) ![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white) ![SQLite](https://img.shields.io/badge/SQLite-on--device-003B57?logo=sqlite&logoColor=white) ![Offline](https://img.shields.io/badge/100%25-offline-2ea44f) ![Platform](https://img.shields.io/badge/platform-Android%20%7C%20iOS-lightgrey)

</div>

---

Splitly takes the awkward maths out of shared costs. Whether it is a trip with friends, a shared apartment or a dinner out, record who paid, choose who shared, and Splitly works out a simple plan for settling up. No accounts, no invitations and no internet connection needed: one phone keeps the whole group's record.

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/screenshots/1-groups.png" alt="Groups" width="220"/><br/><sub><b>Groups</b></sub></td>
    <td align="center" width="33%"><img src="docs/screenshots/2-group.png" alt="Group" width="220"/><br/><sub><b>Group</b></sub></td>
    <td align="center" width="33%"><img src="docs/screenshots/3-balances.png" alt="Balances" width="220"/><br/><sub><b>Balances</b></sub></td>
  </tr>
</table>

## ✨ Highlights

- Create groups for trips, apartments, dinners or friends, each with its own icon and currency
- Add participants by name, with a color and an optional emoji avatar
- Add expenses with title, amount, payer, date and notes
- Three ways to split: equally, by custom amounts or by percentages, with exact rounding so every cent is accounted for
- Leave anyone out of a specific expense with one tap
- Group details with totals, open payments and expense history, filterable by person to show their share
- Balances for each person: what they paid, their fair share, payments recorded and their net balance
- A simplified settle-up plan that keeps the number of payments as small as possible

## 🔒 Privacy first

- **No account, no sign-up.** Open the app and start.
- **No internet required.** Everything is stored and computed on the device.
- **No ads, no trackers, no analytics.**
- Privacy policy: <https://mostafa-sultan7.github.io/apps-privacy/com.mostafasultan.splitly/>

## Features

- **Onboarding** that explains up front that groups exist only on this device.
- **Home:** all groups with people count, expense count and total, plus a persistent "only on this device" note.
- **Create group:** name (with quick picks: Apartment, Trip, Dinner, Friends), icon, currency and participants entered by hand.
- **Participants:** add, rename, recolor, set an optional emoji avatar (initials otherwise) and remove people. Removing someone who appears in expenses or payments is blocked with an explanation, so balances can't silently break.
- **Add expense:** title, amount, payer, date, notes and one of three split modes:
  - **Equally:** exact integer shares; leftover cents go to the first people in the list.
  - **Custom amounts:** must add up to the total, with a live "assigned / left" counter.
  - **Percentages:** must add up to 100%; the largest-remainder method keeps cents exact.
  - Untick anyone to exclude them from a specific expense.
- **Group details:** totals, open payments, expense history filtered by participant (shows that person's share), edit or delete any expense.
- **Balances:** for each person, what they paid, their fair share, recorded settlements and net balance, plus a "who owes whom" list.
- **Settlement summary:** a simplified plan (greedy largest-debtor/largest-creditor matching, at most n − 1 payments). Mark suggestions as paid, record other payments, toggle or delete payments, and share the summary as plain text through the system share sheet.
- **Settings:** theme, default currency for new groups, sample trip group, delete all data.

## Data model (SQLite)

| Table | Columns |
| --- | --- |
| `groups` | id, name, currency, icon, created_at |
| `participants` | id, group_id, name, avatar, color, created_at |
| `expenses` | id, group_id, title, amount, paid_by, date, split_type, notes, created_at |
| `expense_shares` | id, expense_id, participant_id, share_amount, input_value (entered % in basis points) |
| `settlements` | id, group_id, from_participant_id, to_participant_id, amount, is_paid, created_at |

Every expense's shares are validated to sum exactly to its amount before saving. Balances are `paid − share + sent − received`; only payments with `is_paid = 1` count.

## Tests

`src/features/__tests__/split.test.ts` covers equal, custom and percentage splits including rounding remainders and exclusions, validation messages, per-person balances, settlement simplification (including after recorded payments), the n − 1 bound and percent parsing.

## Native permissions

None. Sharing the summary uses the built-in share sheet.

## Getting started

Requirements: Node.js 20+ and npm. For a phone, install **Expo Go** or build a development client (see below).

```bash
npm install
npm start            # starts the Expo dev server; press a (Android) or i (iOS)
```

Useful scripts:

| Command | What it does |
| --- | --- |
| `npm start` | Start the Metro dev server |
| `npm run android` / `npm run ios` | Start and open on a device or emulator |
| `npm run typecheck` | `tsc --noEmit` with strict mode |
| `npm test` | Run the Jest unit tests |

### Production builds

The project uses Continuous Native Generation (no committed `ios/` or `android/` folders).

```bash
npx eas-cli@latest build --platform android --profile production
npx eas-cli@latest build --platform ios --profile production
# or build locally (requires Android Studio / Xcode):
npx expo run:android --variant release
npx expo run:ios --configuration Release
```

Run `npx eas-cli@latest build:configure` once to create `eas.json`. The bundle identifiers in `app.json` (`com.offline.*`) are placeholders, so change them to your own before publishing.

## Offline guarantee

- No backend, no accounts, no analytics, no network requests anywhere in the code.
- All data lives on the device (SQLite and/or AsyncStorage). Static content ships as JSON in `src/data/`.
- Exports go through the operating system's share sheet; the app itself never uploads anything.
- The test for this: put the device in airplane mode and use the app normally.

## Architecture

```
src/
  app/            Expo Router screens (file-based routes). Only UI + wiring.
  components/
    ui/           Design-system kit: Text, Card, Button, fields, pickers, charts, onboarding…
    AppProviders  Safe area, theme, navigation theme, status bar
  hooks/          React hooks (data loading on focus, persisted preferences, settings)
  services/       Side-effects: notifications, sharing/export, domain services
  db/             SQLite schema, versioned migrations (PRAGMA user_version) and repositories
  features/       Pure business logic (no React, no I/O) + unit tests
  lib/            Pure utilities: money (integer minor units), dates (timezone-safe day keys), CSV, ids, validation
  types/          Domain models
  constants/      App identity, icon sets and other constants
  data/           Static JSON content
  theme/          Design tokens (colors for light/dark, spacing, radius, typography) and ThemeProvider
```

Principles:

- **Business logic is pure and tested.** Screens call repositories/services; calculations live in `src/features` and `src/lib`.
- **Money is stored as integers** in minor units (cents) and formatted only for display.
- **Dates are local calendar days** (`YYYY-MM-DD`). Day arithmetic happens in UTC on those keys, so daylight-saving changes and time zones never shift a day.
- **Light and dark mode** follow the system by default and can be overridden in Settings.
- **Accessibility:** every interactive element has a role and label; touch targets are at least 44pt; charts carry text descriptions.

## Shared dependencies

| Package | Why |
| --- | --- |
| `expo`, `react`, `react-native` | Runtime |
| `expo-router`, `react-native-screens`, `react-native-safe-area-context`, `react-native-gesture-handler` | Navigation |
| `expo-sqlite` | Structured local database |
| `@react-native-async-storage/async-storage` | Small preferences (theme, currency, onboarding flag) |
| `expo-notifications` | Local (on-device) scheduled notifications. No push service is used |
| `expo-file-system`, `expo-sharing` | Writing export files and opening the share sheet |
| `react-native-svg` | Charts and rings |
| `@expo/vector-icons` | Icons |
| `expo-haptics` | Subtle tap feedback |
| `expo-clipboard` | Copy to clipboard |
| `expo-status-bar`, `expo-constants`, `expo-linking`, `expo-font`, `expo-splash-screen` | Standard Expo app plumbing |
| `jest`, `babel-jest`, `@types/jest` (dev) | Unit tests |

Packages an app doesn't use have been removed from its `package.json`.

## Verification performed

- `npm run typecheck`: passes with `strict` and `noUncheckedIndexedAccess`
- `npm test`: all suites pass
- `npx expo export --platform android`: bundles successfully with networking disabled (`EXPO_OFFLINE=1`)
- Screens were rendered and exercised in a headless browser (light and dark) to check for runtime errors.

---

<div align="center">

**Splitly** v1.0.0 · `com.mostafasultan.splitly` · Built with Expo + React Native + TypeScript

Made by [Mostafa Sultan](https://github.com/mostafa-sultan7)

</div>
