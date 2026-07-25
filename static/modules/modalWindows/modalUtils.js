let openModalsCount = 0;

function lockPageScroll() {
    const root = document.documentElement;

    if (root.dataset.modalScrollLock === '1') {
        return;
    }

    const scrollbarWidth = window.innerWidth - root.clientWidth;

    root.dataset.modalScrollLock = '1';
    root.dataset.prevOverflow = root.style.overflow || '';
    root.dataset.prevPaddingRight = root.style.paddingRight || '';

    root.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
        root.style.paddingRight = `${scrollbarWidth}px`;
    }
}

function unlockPageScroll() {
    const root = document.documentElement;

    if (root.dataset.modalScrollLock !== '1') {
        return;
    }

    root.style.overflow = root.dataset.prevOverflow ?? '';
    root.style.paddingRight = root.dataset.prevPaddingRight ?? '';

    delete root.dataset.modalScrollLock;
    delete root.dataset.prevOverflow;
    delete root.dataset.prevPaddingRight;
}

export function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) {
        console.error(`Modal with ID ${modalId} not found.`);
        return;
    }

    const wasVisible = modal.classList.contains('show');
    modal.classList.add('show');

    if (!wasVisible) {
        openModalsCount += 1;
    }

    // Блокируем прокрутку страницы (с сохранением места под скроллбар)
    if (openModalsCount === 1) {
        lockPageScroll();
    }
}

export function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) {
        console.error(`Modal with ID ${modalId} not found.`);
        return;
    }

    const wasVisible = modal.classList.contains('show');

    modal.classList.remove('show');
    modal.classList.add('hidden');
    
    // Добавляем слушатель события окончания анимации
    modal.addEventListener('animationend', function() {
        modal.classList.remove('hidden');

        if (wasVisible) {
            openModalsCount = Math.max(0, openModalsCount - 1);
        }

        // Восстанавливаем прокрутку страницы только если закрыли последнюю модалку
        if (openModalsCount === 0) {
            unlockPageScroll();
        }
    }, { once: true });
}