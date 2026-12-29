# Fun facts line-up

A multiplayer party game that runs as a static site. No accounts and no server of your own. Built with React, TypeScript and Vite.

## Development

You need [Node.js](https://nodejs.org) 22.12 or newer.

```sh
npm install
npm run dev      # start the game locally and reload on changes
npm test         # run the tests
npm run build    # check the types and build the website into dist/
npm run format   # format the code
```

## Deployment

In **Settings > Pages**, set the source to **GitHub Actions**. From then on, every push to `main` runs the tests, builds the game and puts it online (see `.github/workflows/deploy.yml`). If a test fails, the live version stays as it is.

Choose **Spiel erstellen** to create a room. Under **Einladen**, show the locally generated QR code, share the link, or read the room code aloud. Players can enter it on the start screen. An invitation opens the room directly. The optional practice round under **So geht’s** appears on your first lobby visit.

## Languages

All texts are in `src/i18n/translations.json`. The first language in the file is the default, currently German, and each player can switch at the top of the page.

- **Change a text:** edit it in the file. Keep placeholders such as `{name}` or `{n}`.
- **Add a language:** copy the whole `en` block, give it a new language code such as `fr`, and translate the texts. `_name` is what the language menu shows. No code changes are needed, but the tests make sure that every language has all the texts.
- **Singular and plural:** keys ending in `.one` and `.other` are picked by number.

Your group writes its own questions, so those are not translated. The ready-made suggestions are in the `ideas` list of each language. Append new questions in the same order in every language and register their zero-based IDs in `src/game/packs.ts`. Every question must have a number as its answer.

## Playing a round

The admin picks a theme and mode in the lobby. Mix starts easy and adds more personal prompts over time. You can always write your own question. Unedited suggestions use each player's language.

- **Classic** keeps the original turn order and final adjustment.
- **Simultaneous** lets everyone estimate their relative position from 0 to 100. Higher estimates come first, with ties broken in turn order.
- **Predictions** lets you guess a friend's correct position among the answers already placed. Any position within a tie counts. Guesses contribute to highlights only.

Enable step-by-step reveals to let the asker or admin show each number and then the points. Compare the team's line with the sorted answers after scoring. For ties, the rating uses the expected score of a random permutation of these answers, sampled deterministically for groups larger than seven.

The recap uses rounds revealed in this tab, so late arrivals may see fewer highlights. Downloading the scorecard saves only points. A rematch rotates the asker, keeps the settings and starts a fresh recap.

## Shared display and feedback

Open **TV view** in the web lobby and put the new tab on a shared screen. Or open the room URL with `?screen=1` before the hash. Scan the lobby QR code with a phone to take a seat. The screen uses its own tab identity, never plays, and waits for a player to administer the game. Like every connected tab it receives the room state, so use trusted devices.

In **Effects**, turn on short card sounds and vibration on supported devices, or turn off reactions. During the reveal you can react to the latest number. Reactions expire after a couple of seconds. The game follows your system's reduced motion preference.

## Lobby and admin

Whoever opens a room is its admin. Everyone gathers in the lobby until the admin starts the game, and then the room is closed. People who arrive later wait for the next game, unless the admin lets them in. Between games everyone is back in the lobby. Set your name on the welcome screen or in the lobby. Names stay fixed until everyone returns to the lobby. When a second player joins, the admin can adjust the round count and open the **Admin** badge to hand over the role or remove a player. If the admin leaves, any player can take over.

A removed player is disconnected and kept out on that device. It is a barrier, not a wall: with another device or a private window they could open the link again. To shut someone out for good, open a new room with a password.

The lock keeps things orderly, but it isn't a security feature: someone who tampers with the page could get round it. Use a password to keep strangers out.

## Password (optional)

Press **Einladen**, then **Mit Passwort schützen**, while you are alone in the room, choose a password, then send the others the new link and the password separately. Upper and lower case don't matter.

The password itself is never sent anywhere. The browser combines it with the room code to work out the room's real address, so the link alone is not enough to join. Someone with a wrong password ends up alone in an empty room. Use a phrase rather than a short word, because short ones can be guessed.

## How multiplayer works

Browsers connect to each other with WebRTC, through [PeerJS](https://peerjs.com). One player's browser relays messages to the others. If that player leaves, another takes over and the game carries on. Nothing is stored: the game is gone when the last player closes the page.

- **Introductions:** browsers find each other through PeerJS's free public server. It offers no uptime guarantee. To run your own, install the npm package `peer` and enter its address in `src/config.ts`.
- **Networks:** strict company networks and some VPNs block WebRTC. A phone on mobile data is the usual way round.
- **Privacy:** PeerJS's server, its relay servers and Google's STUN server see players' IP addresses, and players' browsers can see each other's. Without a password, anyone with an invite link can join.
- **Trust:** answers stay on your device until you place your name, and you can change yours until the line-up starts. After that they are hidden on screen, but a determined player could find them in the browser's developer tools.

## The code

| Where            | What                                                                                                          |
| ---------------- | ------------------------------------------------------------------------------------------------------------- |
| `src/game/`      | The rules as pure functions: shared state, moves, scoring. No network, no page.                               |
| `src/session.ts` | One player's view of a game: who is here, the shared state, this player's own actions.                        |
| `src/net/`       | Room codes, passwords and the peer-to-peer connection.                                                        |
| `src/creature/`  | The creatures and their variants.                                                                             |
| `src/i18n/`      | The texts and how they are looked up.                                                                         |
| `src/ui/`        | The React components. `App.tsx` puts them together.                                                           |
| `src/hosts/`     | Entry points: `web.tsx` for this website, `claude.tsx` for the version on claude.ai (`npm run build:claude`). |
| `src/styles/`    | One style sheet per part of the page.                                                                         |

The web relay validates player commands and shares versioned snapshots. See [the multiplayer protocol and browser tests](ARCHITECTURE.md).

## Licences

The build lists the licences of the bundled libraries in `licences.md`. The fonts Lilita One and Rubik are under the SIL Open Font License 1.1, with the full text in `public/licences/`.
