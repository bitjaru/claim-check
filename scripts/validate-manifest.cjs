// Offline manifest check with the @forge/manifest package that ships with the CLI.
const path = require('path');
const { validate } = require('@forge/manifest');
(async () => {
  const r = await validate(false, path.resolve(__dirname, '..', 'manifest.yml'));
  if (r.success) console.log('manifest OK');
  else { for (const e of r.errors || []) console.log('ERROR', e.message, e.reference ? JSON.stringify(e.reference) : ''); process.exit(1); }
})();
