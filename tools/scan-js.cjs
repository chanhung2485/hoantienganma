// Extract string literals and likely paths from minified JavaScript without executing it.
const fs = require('fs');
const path = require('path');

const files = process.argv.slice(2);
for (const file of files) {
  const source = fs.readFileSync(file, 'utf8');
  console.log(`\n### ${file} (${source.length} chars)`);
  const patterns = {
    api: /["'`]((?:\/api\/|\/auth\/)[^"'`\\]*)/g,
    static: /["'`]((?:\/static\/|\/sw\.js|\/manifest\.json)[^"'`\\]*)/g,
    external: /["'`](https?:\/\/[^"'`\\ ]+)/g,
    routes: /["'`](\/[a-z][a-z0-9_-]*(?:\/[a-z0-9_${}.:-]+)*(?:\?[^"'`\\]*)?)["'`]/g,
    storage: /(?:localStorage|sessionStorage)\.(?:getItem|setItem|removeItem)\(["']([^"']+)/g,
    bridge: /(?:AndroidStatusBar|Capacitor|chrome\.[a-zA-Z]+|GanmaApp|ganma[A-Z][a-zA-Z]+)/g,
  };
  for (const [label, regex] of Object.entries(patterns)) {
    const values = new Set();
    for (const match of source.matchAll(regex)) values.add(match[1] ?? match[0]);
    console.log(`## ${label} (${values.size})`);
    for (const value of [...values].sort()) console.log(value);
  }
}
