/**
 * Fait défiler jusqu'à un élément (un commentaire, par exemple) dans le bloc qui défile autour de lui
 * (le panneau de la tâche), et l'y garde le temps que la fiche finisse de s'afficher.
 *
 * Juste après l'ouverture d'une tâche, la description, les pièces jointes et les images se chargent encore :
 * le contenu au-dessus du commentaire grandit et le décale vers le bas. Un simple scrollIntoView s'arrête
 * alors trop haut. On recalcule donc la position à chaque changement de taille, pendant quelques secondes,
 * tant que l'utilisateur ne fait pas défiler lui-même.
 */
const SETTLE_MS = 2500;
const MARGIN = 16;

function scrollParent(el: HTMLElement): HTMLElement {
    for (let p = el.parentElement; p; p = p.parentElement) {
        const { overflowY } = getComputedStyle(p);
        if ((overflowY === 'auto' || overflowY === 'scroll') && p.scrollHeight > p.clientHeight) return p;
    }
    return (document.scrollingElement as HTMLElement) ?? document.documentElement;
}

let cancelPrevious: (() => void) | null = null;

/**
 * @param block « center » : l'élément au milieu (ou en haut s'il est plus grand que la zone visible) ;
 *              « end » : juste assez pour le voir en entier, en bas de la zone visible.
 */
export function reveal(el: HTMLElement, block: 'center' | 'end' = 'center') {
    cancelPrevious?.();
    const box = scrollParent(el);
    const isPage = box === document.scrollingElement || box === document.documentElement;

    const target = () => {
        const boxTop = isPage ? 0 : box.getBoundingClientRect().top;
        const view = isPage ? window.innerHeight : box.clientHeight;
        const top = el.getBoundingClientRect().top - boxTop + box.scrollTop;
        const height = el.offsetHeight;
        let y: number;
        if (height + 2 * MARGIN > view) y = top - MARGIN;
        else if (block === 'end') y = top + height + MARGIN - view;
        else y = top - (view - height) / 2;
        return Math.max(0, Math.min(y, box.scrollHeight - view));
    };

    const smooth = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    box.scrollTo({ top: target(), behavior: smooth ? 'smooth' : 'auto' });

    // Recadre si le contenu bouge encore (chargement des images, de l'éditeur…).
    let settled = false;
    const realign = () => {
        if (settled) return;
        const y = target();
        if (Math.abs(box.scrollTop - y) > 2) box.scrollTo({ top: y, behavior: 'auto' });
    };
    const observer = new ResizeObserver(realign);
    observer.observe(box.firstElementChild ?? box);
    observer.observe(el);
    // Une fois l'animation terminée, on vérifie que l'on est bien arrivé.
    const check = setTimeout(realign, 700);

    const stop = () => {
        settled = true;
        observer.disconnect();
        clearTimeout(check);
        clearTimeout(timer);
        box.removeEventListener('wheel', stop);
        box.removeEventListener('touchstart', stop);
        window.removeEventListener('keydown', stop);
        if (cancelPrevious === stop) cancelPrevious = null;
    };
    const timer = setTimeout(stop, SETTLE_MS);
    // L'utilisateur reprend la main : on le laisse faire défiler.
    box.addEventListener('wheel', stop, { passive: true });
    box.addEventListener('touchstart', stop, { passive: true });
    window.addEventListener('keydown', stop);
    cancelPrevious = stop;
}
