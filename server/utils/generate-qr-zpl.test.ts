import {readFile, writeFile} from 'node:fs/promises';
import {describe, expect, test, vi} from 'vitest';
import {generateQRLabelZPL} from './generate-qr-zpl.ts';

// Golden file: the exact ZPL the printer gets. If a change to the QR label is
// intended, regenerate with UPDATE_GOLDEN=1 npm test and review the diff.
const GOLDEN = new URL('../../test/golden/qr-label-1200x900.zpl', import.meta.url);

describe(generateQRLabelZPL, () => {
    test('matches the golden file for a 4x3 in label', async () => {
        vi.spyOn(console, 'info').mockImplementation(() => {});
        const zpl = await generateQRLabelZPL('http://192.168.1.10:3000/jscc-zpl-image/', 1200, 900);
        if (process.env.UPDATE_GOLDEN) await writeFile(GOLDEN, zpl + '\n');
        expect(zpl + '\n').toBe(await readFile(GOLDEN, 'utf8'));
    });
});
