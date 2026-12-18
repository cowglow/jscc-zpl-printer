// Light and dark theme switch, shared by the app and the project homepage
// (scripts/build-site.mjs strips the types for the site).
//
// Three settings, one button that cycles through them:
//   Auto  - follow the system (prefers-color-scheme); the default
//   Light - always light
//   Dark  - always dark
// The choice is saved per browser. A small inline script in each page's <head>
// applies it before the first paint, so the page doesn't flash the wrong theme.
// Colours come from the role tokens in theme.css.

export const THEME_STORAGE_KEY = 'jscc-theme';

type Setting = 'auto' | 'light' | 'dark';
const ORDER: Setting[] = ['auto', 'light', 'dark'];
const NAMES: Record<Setting, string> = {auto: 'Auto', light: 'Light', dark: 'Dark'};

// Simple 16px icons: half-filled circle, sun, moon.
const ICONS: Record<Setting, string> = {
    auto: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 1.5a6.5 6.5 0 0 1 0 13z" fill="currentColor"/></svg>',
    light: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="3" fill="currentColor"/><g stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M8 1v1.5M8 13.5V15M1 8h1.5M13.5 8H15M3 3l1 1M12 12l1 1M3 13l1-1M12 4l1-1"/></g></svg>',
    dark: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13.5 10.2A6 6 0 0 1 5.8 2.5a6 6 0 1 0 7.7 7.7z" fill="currentColor"/></svg>',
};

function readSetting(): Setting {
    try {
        const saved = localStorage.getItem(THEME_STORAGE_KEY);
        return saved === 'light' || saved === 'dark' ? saved : 'auto';
    } catch {
        return 'auto';
    }
}

function apply(setting: Setting) {
    const root = document.documentElement;
    if (setting === 'auto') delete root.dataset.theme;
    else root.dataset.theme = setting;
    try {
        if (setting === 'auto') localStorage.removeItem(THEME_STORAGE_KEY);
        else localStorage.setItem(THEME_STORAGE_KEY, setting);
    } catch {
        // Private mode or storage off: the choice lasts for this page only.
    }
}

/**
 * Adds the theme button to `container`, or fixes it to the top-right corner
 * when no container is given. Returns the button.
 */
export function mountThemeToggle(container?: Element | null): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'theme-toggle';

    let setting = readSetting();
    const render = () => {
        const next = ORDER[(ORDER.indexOf(setting) + 1) % ORDER.length];
        button.innerHTML = `${ICONS[setting]}<span>${NAMES[setting]}</span>`;
        button.setAttribute('aria-label', `Theme: ${NAMES[setting]}. Switch to ${NAMES[next]}.`);
        button.title = `Theme: ${NAMES[setting]} (click for ${NAMES[next]})`;
    };
    button.addEventListener('click', () => {
        setting = ORDER[(ORDER.indexOf(setting) + 1) % ORDER.length];
        apply(setting);
        render();
    });
    render();

    if (container) {
        container.append(button);
    } else {
        button.classList.add('theme-toggle--corner');
        document.body.append(button);
    }
    return button;
}
