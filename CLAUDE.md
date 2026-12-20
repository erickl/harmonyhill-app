# harmonyhill-app

"Harmony Hill Manager": internal staff app for running Harmony Hill (bookings, activities, todos, expenses, income, inventory, invoices).
Firebase project: `harmonyhill-1`. Ships only as a web app/PWA on Firebase Hosting. The `android/` folder and Capacitor config are legacy: the Android version is no longer released, so leave them alone unless asked.

## Stack
- Create React App (`react-scripts`), React 19, plain JavaScript (no TypeScript), ES modules.
- UI: MUI 7 plus per-component `.css` files (`Foo.js` + `Foo.css` in `src/components`).
- Data: Firebase 11 (Firestore, Auth, Storage). Data access goes through `src/daos`; also `src/models`, `src/services`, `src/hooks`, `src/context`.
- `shared/` is the `@harmonyhill/shared` package (utils and Firestore adapter), consumed via `npm link`.
- `dataconnect/` holds the Firebase Data Connect schema and connector.

## Commands
- `npm start` — dev server
- `npm run build` — production build into `build/`
- `npm test` — tests
- `firebase emulators:start --import=./emulator-data` — local emulators (UI at http://localhost:4000)
- `node src/scripts/seeder.mjs` — seed the database

## Branches
- Committing to `main` is fine: pushing to `main` does not trigger a deploy (deploys are manual, see below).

## Releasing
- Bump `version` in `package.json`.
- `npm run build && firebase deploy`.
- Ask before deploying.

## Notes
- Many screens are used on phones, so check mobile layout when changing UI.
- Never commit secrets.
