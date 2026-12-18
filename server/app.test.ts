import {mkdtemp, mkdir, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {afterAll, beforeAll, describe, expect, test} from 'vitest';
import {buildServer} from './app.ts';

// A temp folder stands in for dist/. A secret file sits next to it, and a
// dotfile inside it: neither may ever be served.
let base: string;
let app: ReturnType<typeof buildServer>;
const SECRET = 'SECRET-OUTSIDE-DIST';

beforeAll(async () => {
    base = await mkdtemp(path.join(tmpdir(), 'jscc-static-'));
    const dist = path.join(base, 'dist');
    await mkdir(path.join(dist, 'assets'), {recursive: true});
    await writeFile(path.join(dist, 'index.html'), '<h1>index</h1>');
    await writeFile(path.join(dist, 'editor.html'), '<h1>editor</h1>');
    await writeFile(path.join(dist, 'sticker.html'), '<h1>sticker</h1>');
    await writeFile(path.join(dist, 'assets', 'app.js'), 'console.log(1)');
    await writeFile(path.join(dist, '.env'), SECRET);
    await writeFile(path.join(base, 'secret.json'), SECRET);
    app = buildServer({staticRoot: dist, logger: false});
    await app.ready();
});

afterAll(async () => {
    await app.close();
    await rm(base, {recursive: true, force: true});
});

describe('pages and static files', () => {
    test.each([
        ['/', 'index'],
        ['/editor', 'editor'],
        ['/sticker', 'sticker'],
        ['/jscc-zpl-image/assets/app.js', 'console.log(1)'],
    ])('GET %s serves the file', async (url, body) => {
        const res = await app.inject({method: 'GET', url});
        expect(res.statusCode).toBe(200);
        expect(res.body).toContain(body);
    });
});

describe('nothing outside dist/ and no dotfiles', () => {
    test.each([
        '/jscc-zpl-image/../secret.json',
        '/jscc-zpl-image/..%2fsecret.json',
        '/jscc-zpl-image/%2e%2e/secret.json',
        '/jscc-zpl-image/%2e%2e%2fsecret.json',
        '/jscc-zpl-image/..%5csecret.json',
        '/jscc-zpl-image/assets/..%2f..%2fsecret.json',
        '/jscc-zpl-image//../secret.json',
        '/jscc-zpl-image/.env',
        '/jscc-zpl-image/assets/../.env',
    ])('GET %s is refused', async (url) => {
        const res = await app.inject({method: 'GET', url});
        expect(res.statusCode).toBeGreaterThanOrEqual(400);
        expect(res.body).not.toContain(SECRET);
    });
});
