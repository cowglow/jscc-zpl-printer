// Builds the project homepage (GitHub Pages) into _site/.
// The page lives in site/; the theme, images and PDFs are copied from the repo
// so there is one source for each.
import {cp, mkdir, rm} from 'node:fs/promises';

const out = '_site';
const files = [
    ['site/index.html', 'index.html'],
    ['site/site.css', 'site.css'],
    ['src/client/theme.css', 'theme.css'],
    ['docs/design/pc43t-reference.jpg', 'images/pc43t.jpg'],
    ['docs/handbook/1-setup-at-a-glance.png', 'images/handbook-1.png'],
    ['docs/design/design-guide-1.png', 'images/design-guide-1.png'],
    ['docs/handbook/printer-setup-handbook.pdf', 'downloads/printer-setup-handbook.pdf'],
    ['docs/design/design-guide.pdf', 'downloads/design-guide.pdf'],
];

await rm(out, {recursive: true, force: true});
for (const [from, to] of files) {
    const dest = `${out}/${to}`;
    await mkdir(dest.slice(0, dest.lastIndexOf('/')) || out, {recursive: true});
    await cp(from, dest);
}
console.log(`Built ${files.length} files into ${out}/`);
