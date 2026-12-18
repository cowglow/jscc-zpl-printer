import {fileURLToPath} from "node:url";
import {describe, expect, test} from "vitest";
import {loadParticipants} from "./load-participants.ts";

// Made-up participants; never put real registrations in the repo.
const FIXTURES = fileURLToPath(new URL('./fixtures/participants', import.meta.url));

describe(loadParticipants, () => {
    test("loads every .json file, skipping _-prefixed and non-JSON files", async () => {
        const participants = await loadParticipants(FIXTURES);
        expect(participants).toEqual([
            {name: "Ada Example", company: "Example Analytics GmbH", tags: ["TypeScript", "Node.js", "Testing"]},
            {name: "Jörg", company: "Beispiel & Söhne KG", tags: ["CSS", "Svelte", "A11y", "WebRTC"]},
        ]);
    });
});
