import { translations } from './translations.js';

const sidebar = document.querySelector('.sidebar');
const menuToggle = document.querySelector('.toggle');
const languageSwitch = document.getElementById('language-switch');
const modeSwitch = document.querySelector('.mode');
const typedElement = document.querySelector('.typed');
const projectsGrid = document.getElementById('github-projects');
const projectsStatus = document.getElementById('projects-status');
const retryButton = document.getElementById('retry-projects');
const backToTop = document.querySelector('.back-to-top');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const birthDate = new Date(2002, 2, 10);
let currentLanguage = 'pt';
let typingTimer;
let projects = [];
let projectsState = 'loading';

function readPreference(key) {
    try {
        return localStorage.getItem(key);
    } catch (error) {
        console.warn(`Unable to read preference: ${key}`, error);
        return null;
    }
}

function savePreference(key, value) {
    try {
        localStorage.setItem(key, value);
    } catch (error) {
        console.warn(`Unable to save preference: ${key}`, error);
    }
}

function updateMenu(expanded) {
    sidebar.classList.toggle('close', !expanded);
    menuToggle.setAttribute('aria-expanded', String(expanded));
    menuToggle.setAttribute('aria-label', translations[currentLanguage][expanded ? 'collapseMenu' : 'expandMenu']);
}

function updateTheme(dark) {
    document.body.classList.toggle('dark', dark);
    modeSwitch.setAttribute('aria-pressed', String(dark));
    modeSwitch.setAttribute('aria-label', translations[currentLanguage].darkMode);
    modeSwitch.querySelector('.mode-text').textContent = translations[currentLanguage][dark ? 'lightMode' : 'darkMode'];
    modeSwitch.querySelector('.icon').className = `bx ${dark ? 'bx-sun' : 'bx-moon'} icon`;
}

function startTyping() {
    clearTimeout(typingTimer);
    const items = translations[currentLanguage].typedItems;
    typedElement.textContent = items[0];
    if (reducedMotion.matches) return;

    let itemIndex = 0;
    let characterIndex = items[0].length;
    let deleting = true;

    function tick() {
        const text = items[itemIndex];
        characterIndex += deleting ? -1 : 1;
        typedElement.textContent = text.slice(0, characterIndex);
        let delay = deleting ? 45 : 90;

        if (characterIndex === 0) {
            deleting = false;
            itemIndex = (itemIndex + 1) % items.length;
            delay = 250;
        } else if (characterIndex === text.length && !deleting) {
            deleting = true;
            delay = 1800;
        }
        typingTimer = setTimeout(tick, delay);
    }

    typingTimer = setTimeout(tick, 1800);
}

function renderProjects() {
    const messages = translations[currentLanguage];
    projectsGrid.replaceChildren();
    projectsGrid.setAttribute('aria-busy', String(projectsState === 'loading'));
    retryButton.hidden = projectsState !== 'error';
    const statusKey = { loading: 'loadingProjects', error: 'projectsError', empty: 'noProjects' }[projectsState];
    projectsStatus.textContent = statusKey ? messages[statusKey] : '';

    if (projectsState !== 'ready') return;

    const cards = document.createDocumentFragment();
    for (const repo of projects) {
        const card = document.createElement('article');
        card.className = 'project';
        const heading = document.createElement('h3');
        const link = document.createElement('a');
        link.href = `https://github.com/gusthls/${encodeURIComponent(repo.name)}`;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = repo.name;
        heading.append(link);
        const description = document.createElement('p');
        description.textContent = repo.description || messages.noDescription;
        card.append(heading, description);
        cards.append(card);
    }
    projectsGrid.append(cards);
}

function applyLanguage(language) {
    currentLanguage = language;
    const messages = translations[language];
    document.documentElement.lang = messages.locale;
    document.querySelectorAll('[data-i18n]').forEach(element => {
        element.textContent = messages[element.dataset.i18n];
    });
    document.querySelectorAll('[data-i18n-aria-label]').forEach(element => {
        element.setAttribute('aria-label', messages[element.dataset.i18nAriaLabel]);
    });
    document.querySelector('meta[name="description"]').content = messages.description;
    languageSwitch.lang = language === 'pt' ? 'en' : 'pt-BR';
    document.getElementById('birthday').textContent = new Intl.DateTimeFormat(messages.locale).format(birthDate);
    updateMenu(!sidebar.classList.contains('close'));
    updateTheme(document.body.classList.contains('dark'));
    startTyping();
    renderProjects();
}

async function loadProjects() {
    projectsState = 'loading';
    renderProjects();
    try {
        const repositories = [];
        let pageNumber = 1;
        let hasNextPage;
        do {
            const response = await fetch(`https://api.github.com/users/gusthls/repos?per_page=100&page=${pageNumber}`, {
                signal: AbortSignal.timeout(15000)
            });
            if (!response.ok) throw new Error(`GitHub API returned ${response.status}`);
            const data = await response.json();
            if (!Array.isArray(data) || !data.every(repo => repo && typeof repo.name === 'string' &&
                (repo.description === null || typeof repo.description === 'string'))) {
                throw new Error('Invalid GitHub repository response');
            }
            repositories.push(...data);
            hasNextPage = /rel="next"/.test(response.headers.get('Link') || '');
            pageNumber++;
        } while (hasNextPage);

        const excludedNames = new Set(['gusthls', 'gusthls.github.io']);
        projects = repositories.filter(repo => !excludedNames.has(repo.name.toLowerCase()));
        projectsState = projects.length ? 'ready' : 'empty';
    } catch (error) {
        console.error('Unable to load GitHub projects:', error);
        projectsState = 'error';
    }
    renderProjects();
}

menuToggle.addEventListener('click', () => updateMenu(sidebar.classList.contains('close')));
sidebar.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !sidebar.classList.contains('close')) {
        updateMenu(false);
        menuToggle.focus();
    }
});
sidebar.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener('click', () => {
        if (window.matchMedia('(max-width: 600px)').matches) updateMenu(false);
    });
});
languageSwitch.addEventListener('click', () => {
    applyLanguage(currentLanguage === 'pt' ? 'en' : 'pt');
    savePreference('language', currentLanguage);
});
modeSwitch.addEventListener('click', () => {
    const dark = !document.body.classList.contains('dark');
    updateTheme(dark);
    savePreference('theme', dark ? 'dark' : 'light');
});
retryButton.addEventListener('click', loadProjects);
reducedMotion.addEventListener('change', startTyping);

function updateBackToTop() {
    backToTop.hidden = window.scrollY <= 300;
}
window.addEventListener('scroll', updateBackToTop, { passive: true });
updateBackToTop();

const today = new Date();
const beforeBirthday = today.getMonth() < birthDate.getMonth() ||
    (today.getMonth() === birthDate.getMonth() && today.getDate() < birthDate.getDate());
document.getElementById('age').textContent = today.getFullYear() - birthDate.getFullYear() - Number(beforeBirthday);

const savedLanguage = readPreference('language');
if (savedLanguage !== null && !Object.hasOwn(translations, savedLanguage)) {
    console.warn('Unsupported saved language:', savedLanguage);
}
const savedTheme = readPreference('theme');
updateTheme(savedTheme === 'dark' || (savedTheme !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches));
applyLanguage(Object.hasOwn(translations, savedLanguage) ? savedLanguage : 'pt');
loadProjects();
