// Runs after esbuild bundles the API Lambda (see lib/api-stack.ts). esbuild copies JavaScript
// only, so this adds the two files Prisma needs next to the bundle: the query engine for the
// Lambda (Linux, ARM) and the schema.
const fs = require('node:fs');
const path = require('node:path');

const [repoRoot, outputDir] = process.argv.slice(2);
const clientPackage = require.resolve('@prisma/client/package.json', {
  paths: [path.join(repoRoot, 'apps/api')],
});
// `prisma generate` writes the client here.
const generated = path.join(path.dirname(clientPackage), '../../.prisma/client');

for (const file of ['libquery_engine-linux-arm64-openssl-3.0.x.so.node', 'schema.prisma']) {
  fs.copyFileSync(path.join(generated, file), path.join(outputDir, file));
}
