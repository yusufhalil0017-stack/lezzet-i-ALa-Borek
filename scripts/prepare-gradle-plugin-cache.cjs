// Fetch the official Gradle plugin artifacts used by React Native's Gradle plugin.
// Run manually to refresh the checked-in cache.
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const base = 'https://plugins.gradle.org/m2/';
const files = [
  'org/gradle/toolchains/foojay-resolver-convention/org.gradle.toolchains.foojay-resolver-convention.gradle.plugin/1.0.0/org.gradle.toolchains.foojay-resolver-convention.gradle.plugin-1.0.0.pom',
  'org/gradle/toolchains/foojay-resolver/1.0.0/foojay-resolver-1.0.0.pom',
  'org/gradle/toolchains/foojay-resolver/1.0.0/foojay-resolver-1.0.0.jar',
  'com/ncorti/ktfmt/gradle/com.ncorti.ktfmt.gradle.gradle.plugin/0.22.0/com.ncorti.ktfmt.gradle.gradle.plugin-0.22.0.pom',
  'com/ncorti/ktfmt/gradle/plugin/0.22.0/plugin-0.22.0.pom',
  'com/ncorti/ktfmt/gradle/plugin/0.22.0/plugin-0.22.0.jar',
];
async function main() {
  for (const file of files) {
    const response = await fetch(base + file);
    if (!response.ok) throw Error('Download failed: ' + response.status);
    const data = Buffer.from(await response.arrayBuffer());
    const hashes = {
      'foojay-resolver-1.0.0.jar': '78b86a47dfdf7697c9bd15da78983fd80da7247d6e02fc106bdf07e0388b60a8',
      'plugin-0.22.0.jar': '547cbe949294cd15da68f860a13999abb78a9e9f15a3a3fca0a98b6a06c88279',
    };
    const expected = hashes[path.basename(file)];
    if (expected && crypto.createHash('sha256').update(data).digest('hex') !== expected) {
      throw Error('Gradle artifact checksum mismatch');
    }
    const destination = path.join(__dirname, '..', 'build-support', 'foojay-maven', file);
    await fs.mkdir(path.dirname(destination), { recursive: true });
    await fs.writeFile(destination, data);
  }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
