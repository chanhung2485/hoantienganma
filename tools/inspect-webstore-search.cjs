const fs = require('fs');
const html = fs.readFileSync(process.argv[2], 'utf8');
const links = new Set();
for (const match of html.matchAll(/\/detail\/([^/"?\\]+)\/([a-p]{32})/g)) {
  links.add(`${match[1]} / ${match[2]}`);
}
console.log([...links].join('\n'));
for (const needle of ['AF_initDataCallback', 'Shopee', 'Ganma']) {
  let at = 0;
  let count = 0;
  const found = [];
  while ((at = html.indexOf(needle, at)) !== -1 && count < 8) {
    if (at > 480000) found.push(html.slice(Math.max(0, at - 160), at + 300).replace(/\s+/g, ' '));
    at += needle.length;
    count++;
  }
  console.log(`\n== ${needle} ==`);
  console.log(found.join('\n---\n'));
}
