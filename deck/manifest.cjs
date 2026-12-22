// Writes latest.json, which tells installed copies of the game what the newest version is.
const fs = require('node:fs'), { createHash } = require('node:crypto'), b = fs.readFileSync('out/SkyAce-SteamDeck.AppImage');
fs.writeFileSync('out/latest.json', JSON.stringify({ version: require('./package.json').version, size: b.length, sha512: createHash('sha512').update(b).digest('hex') }) + '\n');
