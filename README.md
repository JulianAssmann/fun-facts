# Fun facts line-up

A multiplayer party game that runs as a static site. No accounts, no build step, no server of your own.

## Put it on GitHub Pages

1. Create a repository and add all the files in this folder to its root, including `fonts/` and `.nojekyll`.
2. Open **Settings > Pages**, choose **Deploy from a branch**, then `main` and `/ (root)`.
3. Open the address GitHub shows. The page creates a room and adds its code after the `#`.
4. Press **Copy invite link** and send it to the other players.

Each address without a code opens a new room, so several groups can play at once.

## How multiplayer works

Browsers connect to each other with WebRTC, through [PeerJS](https://peerjs.com). One player's browser relays messages to the others. If that player leaves, another takes over and the game carries on. Nothing is stored: the game is gone when the last player closes the page.

- **Introductions:** browsers find each other through PeerJS's free public server. It offers no uptime guarantee. To run your own, install the npm package `peer` and set `SIGNAL` near the top of the script in `index.html`.
- **Networks:** strict company networks and some VPNs block WebRTC. A phone on mobile data is the usual way round.
- **Privacy:** PeerJS's server, its relay servers and Google's STUN server see players' IP addresses, and players' browsers can see each other's. Anyone with an invite link can join.
- **Trust:** answers stay on your device until you place your name. After that they are hidden on screen, but a determined player could find them in the browser's developer tools.

## Licences of included files

PeerJS 1.5.4 is MIT licensed. The fonts Lilita One and Rubik are under the SIL Open Font License 1.1.
