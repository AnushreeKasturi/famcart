# 🛒 FamCart

**A shared grocery list for the people you shop with.** Make a circle, invite your family with a 6-character code, and add or tick off items together. When Dad buys the milk, everyone sees *"Bought by Dad"* right away, so nobody buys it twice.

Runs on Android, iOS and the web. Built with Expo (React Native) and Firebase.

| Your circle | Shared list | Invite people | Switch circles |
|:---:|:---:|:---:|:---:|
| <img src="docs/screenshots/home.png" width="200" alt="Home screen showing a circle's members and lists"> | <img src="docs/screenshots/list.png" width="200" alt="Grocery list with items to buy and items bought by Dad"> | <img src="docs/screenshots/invite.png" width="200" alt="Invite screen with a 6-character code"> | <img src="docs/screenshots/circles.png" width="200" alt="Circle switcher showing Home and Flatmates"> |

## How it works

1. **Sign up** with your email, then pick a name, emoji and colour.
2. **Create a circle**, such as Home or Flatmates, and share its invite code.
3. **Others join** by tapping *Join with a code*.
4. **Shop together.** Everyone in the circle sees the same lists, updated live.

## Features

**Circles**
- Be in several circles and switch between them from the top of the home screen
- See who's in the circle and invite more people from the home screen
- Owners can rename or delete the circle, remove members, and replace the invite code
- Lists are only visible to members of that circle

**Lists**
- Several lists per circle, such as Groceries, Party or Medicines
- Add items with an optional quantity and note
- See who added or bought each item, and when it was bought
- Bought items move to their own section, which you can collapse or clear
- Adding something you've bought before puts it back on the list instead of duplicating it

**Account**
- Email sign-up, sign-in and password reset
- Stays signed in when you reopen the app

## Run it yourself

You'll need [Node.js](https://nodejs.org) and a free [Firebase](https://console.firebase.google.com) project.

### 1. Set up Firebase

In the Firebase console:

1. Create a project. You don't need Analytics.
2. Under **Authentication → Sign-in method**, enable **Email/Password**.
3. Under **Firestore Database**, create a database in **production mode**, in a location near you.
4. Under **Project settings → Your apps**, add a **Web** app and keep its `firebaseConfig` values handy.

### 2. Install and configure

```sh
git clone https://github.com/AnushreeKasturi/famcart.git
cd famcart
npm install
```

Copy `.env.example` to `.env.local` and fill in your `firebaseConfig` values. Then deploy the security rules, which keep each circle private:

```sh
npx firebase login
npx firebase deploy --only firestore:rules --project <your-project-id>
```

### 3. Start the app

```sh
npx expo start
```

- **On your phone:** install **Expo Go**, join the same Wi-Fi as your computer, and scan the QR code.
- **In a browser:** press `w` in the terminal.

<details>
<summary><b>Troubleshooting</b></summary>

- **The phone can't connect:** a firewall or the Wi-Fi network may be blocking it. Log in with `npx expo login`, then use `npx expo start --tunnel`.
- **`expo login --browser` crashes on Windows:** run `$env:BROWSER="none"` in PowerShell, try again, and open the printed link yourself.
- **PowerShell won't run `npx`:** use `npx.cmd` instead.
- **Expo Go says the SDK version is incompatible:** this project uses Expo SDK 58. Get a matching version from [expo.dev/go](https://expo.dev/go).
- **"Missing or insufficient permissions":** deploy the Firestore rules (step 2).

</details>

## Build an Android app (APK)

An APK installs like a normal app and doesn't need Expo Go or your computer. Builds run on Expo's servers and need a free [Expo account](https://expo.dev/signup).

**First time only.** If this is your own copy of the project, remove `owner` and `extra.eas` from `app.json` and change `android.package` to your own ID. Then run:

```sh
npx eas-cli@latest login
npx eas-cli@latest init
npx eas-cli@latest env:push preview --path .env.local
```

**For every build:**

```sh
npx eas-cli@latest build --profile preview --platform android
```

You'll get a link to open on each Android phone. Build links expire, so keep a copy of the APK. To update, install the new APK over the old one; accounts and lists are kept.

Installable iPhone builds need a paid Apple Developer account.

## Development

```sh
npm run typecheck     # TypeScript
npm run test:rules    # Firestore rules tests on a local emulator (needs Java 21+)
```

| Path | What's there |
|---|---|
| `src/app/` | Screens, using Expo Router |
| `src/components/` | Shared UI |
| `src/context/` | Signed-in user and current circle |
| `src/lib/db.ts` | All Firestore reads and writes |
| `firestore.rules` | Who can read and change what |
| `tests/` | Security rules tests |

<details>
<summary><b>Data model</b></summary>

```
users/{uid}                                   name, emoji, color, email
invites/{CODE}                                circleId, createdBy
circles/{circleId}                            name, ownerId, memberIds[], inviteCode
circles/{circleId}/lists/{listId}             name, createdBy
circles/{circleId}/lists/{listId}/items/{id}  name, qty, note, addedBy, addedAt,
                                              checked, checkedBy, checkedAt
```

Invite codes can only be looked up one at a time by exact code, never listed.

</details>

## License

[MIT](LICENSE)
