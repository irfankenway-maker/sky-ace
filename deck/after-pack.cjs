// Steam starts the file directly, without the arguments in its menu entry, so the flags live in a small launcher script.
// --no-sandbox: Electron apps started from Steam on the Deck can hang without it. The window only ever loads the game's own files.
// x11: what Steam's overlay, controller support and Gaming Mode expect.
const fs = require('node:fs'), path = require('node:path');
exports.default = async (c) => { const f = path.join(c.appOutDir, 'sky-ace'); fs.renameSync(f, f + '-bin'); fs.writeFileSync(f, '#!/bin/sh\nhere="$(dirname "$(readlink -f "$0")")"\nexec "$here/sky-ace-bin" --no-sandbox --ozone-platform=x11 --disable-component-update "$@"\n', { mode: 0o755 }); };
