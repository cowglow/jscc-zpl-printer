// Made-up participants for bulk print tests (H2: 50 badges, H3: 100 badges).
//
//   npm run test-participants             100 files in test-participants/
//   npm run test-participants -- 50       50 files
//
// Then point the server at them:  PARTICIPANTS_DIR=test-participants npm run server
// The folder is git-ignored. Only files named test-*.json are replaced; nothing
// else in the folder is touched. The names are invented; none is a real attendee.

import {mkdir, readdir, rm, writeFile} from 'node:fs/promises';
import {join} from 'node:path';

const count = Number(process.argv[2] ?? 100);
if (!Number.isInteger(count) || count < 1 || count > 1000) {
    console.error('Give a count from 1 to 1000, for example: npm run test-participants -- 50');
    process.exit(1);
}
const OUT = process.env.OUT_DIR ?? 'test-participants';

// Mixes plain ASCII with umlauts, ß, accents and long names (H9).
const given = ['Ada', 'Jörg', 'Zoë', 'Björn', 'Søren', 'Inès', 'Łukasz', 'Ana', 'Maximiliana', 'Kai', 'Elif', 'Noé'];
const family = ['Example', 'Müßtermann', 'Testerson', 'Grün', 'Ångström', 'Fitzgerald-Montgomery', 'Probe', 'Muster',
    'Dvořák', 'Sample', 'Öztürk', 'Lefèvre', 'Beispiel'];
const companies = ['Example Analytics GmbH', 'Beispiel & Söhne KG', 'Test Co.', 'The International Society of Very Long Company Names e.V.',
    'Muster AG', ''];
const tagPool = ['TypeScript', 'Node.js', 'CSS', 'Accessibility', 'Testing', 'Svelte', 'WebRTC', 'Rust', 'Design systems', 'Café ☕'];

await mkdir(OUT, {recursive: true});
for (const name of await readdir(OUT)) {
    if (/^test-\d+\.json$/.test(name)) await rm(join(OUT, name));
}

for (let i = 0; i < count; i++) {
    const participant = {
        realName: {
            givenName: given[i % given.length],
            familyName: family[i % family.length],
            placeFamilyNameFirst: i % 17 === 5,
            hideFamilyNameOnWebsite: i % 11 === 3,
        },
        company: companies[i % companies.length],
        tags: tagPool.slice(i % 4, (i % 4) + (i % 5)),
    };
    const file = join(OUT, `test-${String(i + 1).padStart(3, '0')}.json`);
    await writeFile(file, `// Made-up test participant ${i + 1} of ${count}.\n${JSON.stringify(participant, null, 2)}\n`);
}
console.log(`Wrote ${count} made-up participants to ${OUT}/. Start the server with PARTICIPANTS_DIR=${OUT}.`);
