# Fun facts line-up

A multiplayer party game that runs as a static site. No accounts, no build step, no server of your own.

## Put it on GitHub Pages

1. Create a repository and add all the files in this folder to its root, including `fonts/` and `.nojekyll`.
2. Open **Settings > Pages**, choose **Deploy from a branch**, then `main` and `/ (root)`.
3. Open the address GitHub shows. The page creates a room and adds its code after the `#`.
4. Press **Einladen** (Invite), copy the link and send it to the other players.

Each address without a code opens a new room, so several groups can play at once.

## Languages

All texts are in `translations.json`. The first language in the file is the default, currently German, and each player can switch at the top of the page.

- **Change a text:** edit it in the file. Keep placeholders such as `{name}` or `{n}`.
- **Add a language:** copy the whole `en` block, give it a new language code such as `fr`, and translate the texts. `_name` is what the language menu shows. No code changes are needed, and missing texts fall back to the default language.
- **Singular and plural:** keys ending in `.one` and `.other` are picked by number.

Your group writes its own questions, so those are not translated. The ready-made suggestions are in the `ideas` list of each language. Add, change or remove entries as you like, up to 120 characters each. Every question must have a number as its answer.

## Lobby and admin

Whoever opens a room is its admin. Everyone gathers in the lobby until the admin starts the game, and then the room is closed. People who arrive later wait for the next game, unless the admin lets them in. Between games everyone is back in the lobby. If the admin leaves, any player can take over.

The lock keeps things orderly, but it isn't a security feature: someone who tampers with the page could get round it. Use a password to keep strangers out.

## Password (optional)

Press **Einladen**, then **Mit Passwort schützen**, while you are alone in the room, choose a password, then send the others the new link and the password separately. Upper and lower case don't matter.

The password itself is never sent anywhere. The browser combines it with the room code to work out the room's real address, so the link alone is not enough to join. Someone with a wrong password ends up alone in an empty room. Use a phrase rather than a short word, because short ones can be guessed.

## How multiplayer works

Browsers connect to each other with WebRTC, through [PeerJS](https://peerjs.com). One player's browser relays messages to the others. If that player leaves, another takes over and the game carries on. Nothing is stored: the game is gone when the last player closes the page.

- **Introductions:** browsers find each other through PeerJS's free public server. It offers no uptime guarantee. To run your own, install the npm package `peer` and set `SIGNAL` near the top of the script in `index.html`.
- **Networks:** strict company networks and some VPNs block WebRTC. A phone on mobile data is the usual way round.
- **Privacy:** PeerJS's server, its relay servers and Google's STUN server see players' IP addresses, and players' browsers can see each other's. Without a password, anyone with an invite link can join.
- **Trust:** answers stay on your device until you place your name. After that they are hidden on screen, but a determined player could find them in the browser's developer tools.

## Licences of included files

PeerJS 1.5.4 is MIT licensed. The fonts Lilita One and Rubik are under the SIL Open Font License 1.1.
