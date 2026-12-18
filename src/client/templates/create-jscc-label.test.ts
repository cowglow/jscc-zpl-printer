import {readFile, writeFile} from 'node:fs/promises';
import {describe, expect, test} from 'vitest';
import {createJSCCLabel} from './create-jscc-label.ts';
import {createLabelDataFromParticipant, type LabelData, type Participant} from '../../../server/utils/helper.ts';

// Golden files: the exact ZPL the printer gets for each badge. They pin today's
// output before the label model changes (engineering plan 1.1). If a change is
// intended, regenerate with UPDATE_GOLDEN=1 npm test and review the diff.
async function expectGolden(name: string, zpl: string) {
    const file = new URL(`../../../test/golden/badge-${name}.zpl`, import.meta.url);
    if (process.env.UPDATE_GOLDEN) await writeFile(file, zpl + '\n');
    expect(zpl + '\n').toBe(await readFile(file, 'utf8'));
}

const cases: Record<string, LabelData> = {
    'default': {name: 'Ada Example', company: 'Example Analytics GmbH', tags: ['TypeScript', 'Node.js', 'Testing']},
    'long-name': {
        name: 'Maximiliana Alexandrovna Fitzgerald-Montgomery',
        company: 'The International Society of Very Long Company Names e.V.',
        tags: ['JavaScript'],
    },
    'no-company': {name: 'Ada Example', company: '', tags: ['TypeScript']},
    'no-tags': {name: 'Ada Example', company: 'Example Analytics GmbH', tags: []},
    'many-tags': {
        name: 'Ada Example',
        company: 'Example Analytics GmbH',
        tags: ['TypeScript', 'Node.js', 'Testing', 'Accessibility', 'Performance', 'WebAssembly', 'CSS', 'Design systems',
            'Serverless', 'GraphQL', 'Rust', 'Deno', 'Bun', 'Vite', 'Web Components', 'Signals', 'Edge', 'Security'],
    },
    'non-ascii': {name: 'Jörg Müßtermann', company: 'Beispiel & Söhne KG', tags: ['Café', 'Ångström', 'naïve', '🎉']},
    // Field data is not escaped today: ^ and ~ reach the printer as commands.
    // Pinned so a fix shows up as a reviewed change to this golden file.
    'zpl-control-characters': {name: 'Ada ^FS^XZ', company: 'Tilde ~JR Ltd', tags: ['a^b']},
};

describe(createJSCCLabel, () => {
    for (const [name, data] of Object.entries(cases)) {
        test(`matches the golden file: ${name}`, async () => {
            await expectGolden(name, createJSCCLabel(data));
        });
    }

    test('the form splits tags on commas and keeps the spaces', () => {
        // form-element.ts passes String(tagList).split(','); "a, b" gives "a,  b".
        const zpl = createJSCCLabel({name: 'Ada', company: '', tags: 'TypeScript, Node.js'.split(',')});
        expect(zpl).toContain('^FDTypeScript,  Node.js^FS');
    });
});

describe('badge from a participant file (bulk print)', () => {
    const participant = (overrides: Partial<Participant> = {}): Participant => ({
        realName: {givenName: 'Jörg', familyName: 'Müßtermann', placeFamilyNameFirst: false, hideFamilyNameOnWebsite: false},
        company: 'Beispiel & Söhne KG',
        tags: ['Testing'],
        ...overrides,
    });

    test('uses the given and family name', () => {
        expect(createJSCCLabel(createLabelDataFromParticipant(participant()))).toContain('^FDJörg Müßtermann^FS');
    });

    test('hides the family name when asked', () => {
        const p = participant({realName: {givenName: 'Jörg', familyName: 'Müßtermann', placeFamilyNameFirst: false, hideFamilyNameOnWebsite: true}});
        expect(createJSCCLabel(createLabelDataFromParticipant(p))).toContain('^FDJörg^FS');
    });

    test('puts the family name first when asked', () => {
        const p = participant({realName: {givenName: 'Jörg', familyName: 'Müßtermann', placeFamilyNameFirst: true, hideFamilyNameOnWebsite: false}});
        expect(createJSCCLabel(createLabelDataFromParticipant(p))).toContain('^FDMüßtermann Jörg^FS');
    });

    test('hiding the family name wins over placing it first', () => {
        const p = participant({realName: {givenName: 'Jörg', familyName: 'Müßtermann', placeFamilyNameFirst: true, hideFamilyNameOnWebsite: true}});
        expect(createJSCCLabel(createLabelDataFromParticipant(p))).toContain('^FDJörg^FS');
    });

    test('a missing company gives the same badge as an empty one', () => {
        const zpl = createJSCCLabel(createLabelDataFromParticipant(participant({company: undefined})));
        expect(zpl).not.toContain('undefined');
        expect(zpl).toContain('^FO50,225^FD^FS');
    });

    test('missing tags give a badge with no tags instead of an error', () => {
        const zpl = createJSCCLabel(createLabelDataFromParticipant(participant({tags: undefined})));
        expect(zpl).toContain('^FB1100,4,0,L,0\n^FD^FS');
    });
});
