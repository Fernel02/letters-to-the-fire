# Letters to the fire

A cozy multiplayer place for New Year's Eve: a 3D world drawn entirely in ASCII characters, or as a cartoon, a painting or pixels if you prefer (**Menu**, then **Look**). Walk around a snowy clearing where the wind moves the trees, fireflies drift about and the polar bear sleeps, strolls and comes over to keep you company. Write a letter to the old year, hold it over the bonfire and watch the words burn away.

- **Let go or remember.** Let a letter go for good, or keep a copy in a private journal that can bring it back to you a year later.
- **Be together.** Sit side by side, share a blanket, hug, wave, throw a snowball, hand over hot cocoa, light sparklers, dance in step, high five, and pet, feed or talk to Biscuit the bear, or hang an anonymous kind note on the Christmas tree. There are no scores.
- **Midnight.** In the last minutes everyone gathers at the fire, the music builds, and the letters marked for reading are read aloud. Every player gets a premonition for the new year. At midnight the whole clearing lights up and lanterns rise.

**Play:** https://fernel02.github.io/letters-to-the-fire/

## Playing with friends

Open the page and press **Copy invite link**. Everyone who opens that link joins the same fire, with no account needed. Each link is its own private fire, and it carries its own midnight, so friends in other time zones count down to the same moment.

You can leave after burning a letter and come back later. Shared letters, kind notes and names are kept in a Firebase Realtime Database, so they reach everyone with the link even if you are never there at the same time. Each item is encrypted on the player's device with a key made from the invite link, so the database's owner sees only scrambled text, how many items there are and when they came. Anyone who has the invite link can unlock that fire. Items cannot be changed or deleted by players (`database.rules.json`); the owner can delete them in the Firebase console. Your avatar, drafts and journal stay in your own browser, so come back on the same device and browser, and not in a private window.

Browsers find each other through public Nostr relays (that traffic is encrypted), then connect directly over WebRTC. Because of that, players can see each other's IP address. Where a network blocks the direct link, the same data travels through five of those relays instead (`src/carry.js`), encrypted with a key made from the fire's code, which is in the invite link. Relays are asked not to store it. **Who's here** in the menu lists everyone who has joined, with their player ID, including people who have left. An old ID that never burned a letter is left out when someone else has the same name. Letters marked to be read out are shared with everyone at that fire. A secret letter's text never leaves the writer's browser. The journal is stored only in that browser too, unencrypted, so anyone using the same device can open it.

Every player gets a key pair made on their own device, separate for each fire (`src/sign.js`). A player's ID comes from it and their letters are signed with it, so nobody else at the fire can write, burn or appear under that ID. Names are not unique: when two people share one, a bit of the ID is shown too. Letters from before there were keys are kept, unsigned until their writer opens the page again. When a fire is full, people you have been here with come before strangers, and **Who's here** can hide anyone on your own screen. Someone with the invite link can still add junk under made-up names, so share it only with people you trust.

Kind notes carry no name, but they do travel straight from the writer's browser, so they are not anonymous in a technical sense.

## Changing the game

- `src/index.html` is the whole game.
- `src/net.js` is the invite links and multiplayer; `src/sign.js` is the keys and signatures.
- `docs/` is the built site that GitHub Pages serves. Don't edit it by hand; run `sh src/build.sh` (needs Node.js).

Built with three.js and Trystero, both MIT licensed. See `docs/LICENSES.txt`.
