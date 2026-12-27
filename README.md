# Letters to the fire

A cozy multiplayer place for New Year's Eve: a 3D world drawn entirely in ASCII characters. Walk around a snowy clearing where the wind moves the trees, fireflies drift about and the polar bear sleeps, strolls and comes over to keep you company. Write a letter to the old year, hold it over the bonfire and watch the words burn away.

- **Let go or remember.** Let a letter go for good, or keep a copy in a private journal that can bring it back to you a year later.
- **Be together.** Sit side by side, share a blanket, hug, pet the bear, or hang an anonymous kind note on the Christmas tree. There are no scores.
- **Midnight.** In the last minutes everyone gathers at the fire, the music builds, and the letters marked for reading are read aloud. Every player gets a premonition for the new year. At midnight the whole clearing lights up and lanterns rise.

**Play:** https://fernel02.github.io/letters-to-the-fire/

## Playing with friends

Open the page and press **Copy invite link**. Everyone who opens that link joins the same fire, with no account needed. Each link is its own private fire, and it carries its own midnight, so friends in other time zones count down to the same moment.

You can leave after burning a letter and come back later. There is no server: each browser remembers the letters it has seen and shares them with whoever is at the fire. So come back on the same device and browser, and not in a private window. A letter whose writer never met anyone at the fire is only read out if its writer comes back.

Browsers find each other through public Nostr relays (that traffic is encrypted), then connect directly over WebRTC. Because of that, players can see each other's IP address. Where a network blocks the direct link, the same data travels through five of those relays instead (`src/carry.js`), encrypted with a key made from the fire's code, which is in the invite link. Relays are asked not to store it. **Who's here** in the menu lists everyone who has joined, with their player ID, including people who have left. Letters marked to be read out are shared with everyone at that fire. A secret letter's text never leaves the writer's browser. The journal is stored only in that browser too, unencrypted, so anyone using the same device can open it. Kind notes carry no name, but they do travel straight from the writer's browser, so they are not anonymous in a technical sense.

## Changing the game

- `src/index.html` is the whole game.
- `src/net.js` is the invite links and multiplayer.
- `docs/` is the built site that GitHub Pages serves. Don't edit it by hand; run `sh src/build.sh` (needs Node.js).

Built with three.js and Trystero, both MIT licensed. See `docs/LICENSES.txt`.
