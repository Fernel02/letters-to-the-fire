# Letters to the fire

A cozy multiplayer game for New Year's Eve: a 3D world drawn entirely in ASCII characters. Design an avatar, walk around a snowy clearing, write a letter to the old year and burn it in the bonfire. Every letter makes the fire grow, and the last one sets off the fireworks.

**Play:** https://fernel02.github.io/letters-to-the-fire/

## Playing with friends

Open the page and press **Copy invite link**. Everyone who opens that link joins the same fire, with no account needed. Each link is its own private fire, and a round lasts as long as someone has the page open.

Browsers find each other through public Nostr relays (that traffic is encrypted), then connect directly over WebRTC. Because of that, players can see each other's IP address, and some strict networks block the connection. A secret letter's text never leaves the writer's browser.

## Changing the game

- `src/index.html` is the whole game.
- `src/net.js` is the invite links and multiplayer.
- `docs/` is the built site that GitHub Pages serves. Don't edit it by hand; run `sh src/build.sh` (needs Node.js).

Built with three.js and Trystero, both MIT licensed. See `docs/LICENSES.txt`.
