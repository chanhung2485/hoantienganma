const fs = require('fs');
const path = require('path');

const root = process.argv[2];
for (const profile of ['Default', 'Profile 1']) {
  const extensionsPath = path.join(root, profile, 'Extensions');
  if (!fs.existsSync(extensionsPath)) continue;
  console.log(`--- ${profile} ---`);
  for (const id of fs.readdirSync(extensionsPath)) {
    const idPath = path.join(extensionsPath, id);
    for (const version of fs.readdirSync(idPath)) {
      const versionPath = path.join(idPath, version);
      const manifestPath = path.join(versionPath, 'manifest.json');
      if (!fs.existsSync(manifestPath)) continue;
      try {
        const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
        let name = manifest.name;
        if (name.startsWith('__MSG_')) {
          const locale = manifest.default_locale || 'en';
          const localePath = path.join(versionPath, '_locales', locale, 'messages.json');
          if (fs.existsSync(localePath)) {
            const messages = JSON.parse(fs.readFileSync(localePath, 'utf8'));
            name = messages[name.slice(6, -2)]?.message || name;
          }
        }
        console.log(JSON.stringify({ id, version, name, path: versionPath }));
      } catch (error) {
        console.log(JSON.stringify({ id, version, error: error.message }));
      }
    }
  }
}
