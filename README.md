# Letters to the fire

A cozy multiplayer game for New Year's Eve: a 3D world drawn entirely in ASCII characters. Design an avatar, walk around a snowy clearing, sit on the log benches, pet the polar bear, find presents in the snow, admire the tree, the nativity and the North Star, write letters to the old year and burn them in the bonfire. In the last minutes before midnight the letters are read out in a random order and every player gets a premonition for the new year. Then the countdown hits zero and the fireworks start.

**Play:** https://fernel02.github.io/letters-to-the-fire/

## Playing with friends

Open the page and press **Copy invite link**. Everyone who opens that link joins the same fire, with no account needed. Each link is its own private fire, and it carries its own midnight, so friends in other time zones count down to the same moment.

You can leave after burning a letter and come back later. There is no server: each browser remembers the letters it has seen and shares them with whoever is at the fire. So come back on the same device and browser, and not in a private window. A letter whose writer never met anyone at the fire is only read out if its writer comes back.

Browsers find each other through public Nostr relays (that traffic is encrypted), then connect directly over WebRTC. Because of that, players can see each other's IP address, and some strict networks block the connection. Letters marked to be read out are shared with everyone at that fire. A secret letter's text never leaves the writer's browser.

## Changing the game

- `src/index.html` is the whole game.
- `src/net.js` is the invite links and multiplayer.
- `docs/` is the built site that GitHub Pages serves. Don't edit it by hand; run `sh src/build.sh` (needs Node.js).

Built with three.js and Trystero, both MIT licensed. See `docs/LICENSES.txt`.
