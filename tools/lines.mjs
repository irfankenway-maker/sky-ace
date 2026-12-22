globalThis.localStorage = { getItem: () => null }; const { allLines, lineKey } = await import('../src/campaign.js');
console.log(JSON.stringify(allLines().map(([who, text]) => ({ who, text, key: lineKey(who, text) }))));
