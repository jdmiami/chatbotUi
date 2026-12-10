import { MachinePill } from './MachinePill.js';

// Open Studio's top bar: the way back to the front door, Image and Video, and your AI machine.
// (Upstream's other studios need its paid cloud, so they are not offered here.)
export function Header(navigate) {
    const header = document.createElement('header');
    header.className = 'os-top';

    const back = document.createElement('a');
    back.className = 'os-back';
    back.href = '/choose?ui=ask';
    back.setAttribute('aria-label', 'Back to the start: choose Simple, Orbit or Open Studio');
    back.innerHTML = '<span aria-hidden="true">‹</span><span class="os-brand">Open Studio</span>';

    const menu = document.createElement('nav');
    menu.className = 'os-tabs';
    menu.setAttribute('aria-label', 'Studios');
    const items = [
        { label: 'Image', page: 'image' },
        { label: 'Video', page: 'video' },
    ];
    const links = items.map(({ label, page }, idx) => {
        const link = document.createElement('button');
        link.type = 'button';
        link.className = 'os-tab';
        link.textContent = label;
        link.setAttribute('aria-current', idx === 0 ? 'page' : 'false');
        link.onclick = () => {
            links.forEach((l) => l.setAttribute('aria-current', 'false'));
            link.setAttribute('aria-current', 'page');
            navigate(page);
        };
        menu.appendChild(link);
        return link;
    });

    const left = document.createElement('div');
    left.className = 'os-top-left';
    left.append(back, menu);

    header.append(left, MachinePill());
    return header;
}
