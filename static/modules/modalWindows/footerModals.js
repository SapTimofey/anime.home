import { openModal, closeModal } from './modalUtils.js';

const ABOUT_TRIGGER_ID = 'aboutProject';
const PRIVACY_TRIGGER_ID = 'privacyPolicy';
const CONTACTS_TRIGGER_ID = 'contacts';

const ABOUT_MODAL_ID = 'aboutProjectModal';
const PRIVACY_MODAL_ID = 'privacyModal';
const CONTACTS_MODAL_ID = 'contactsModal';

const ABOUT_CLOSE_ID = 'closeAboutProjectModalBtn';
const PRIVACY_CLOSE_ID = 'closePrivacyModalBtn';
const CONTACTS_CLOSE_ID = 'closeContactsModalBtn';

let isInitialized = false;

export function initFooterModals() {
    if (isInitialized) {
        return;
    }

    bindTrigger(ABOUT_TRIGGER_ID, ABOUT_MODAL_ID);
    bindTrigger(PRIVACY_TRIGGER_ID, PRIVACY_MODAL_ID);
    bindTrigger(CONTACTS_TRIGGER_ID, CONTACTS_MODAL_ID);

    bindCloseButton(ABOUT_CLOSE_ID, ABOUT_MODAL_ID);
    bindCloseButton(PRIVACY_CLOSE_ID, PRIVACY_MODAL_ID);
    bindCloseButton(CONTACTS_CLOSE_ID, CONTACTS_MODAL_ID);

    bindOverlayClose(ABOUT_MODAL_ID);
    bindOverlayClose(PRIVACY_MODAL_ID);
    bindOverlayClose(CONTACTS_MODAL_ID);

    document.addEventListener('keydown', handleEscapeClose);

    isInitialized = true;
}

function bindTrigger(triggerId, modalId) {
    const trigger = document.getElementById(triggerId);
    if (!trigger) return;

    trigger.addEventListener('click', () => openModal(modalId));
}

function bindCloseButton(closeButtonId, modalId) {
    const closeButton = document.getElementById(closeButtonId);
    if (!closeButton) return;

    closeButton.addEventListener('click', () => closeModal(modalId));
}

function bindOverlayClose(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;

    modal.addEventListener('click', (event) => {
        if (event.target === modal) {
            closeModal(modalId);
        }
    });
}

function handleEscapeClose(event) {
    if (event.key !== 'Escape') {
        return;
    }

    if (isModalOpen(PRIVACY_MODAL_ID)) {
        closeModal(PRIVACY_MODAL_ID);
        return;
    }

    if (isModalOpen(ABOUT_MODAL_ID)) {
        closeModal(ABOUT_MODAL_ID);
    }

    if (isModalOpen(CONTACTS_MODAL_ID)) {
        closeModal(CONTACTS_MODAL_ID);
    }
}

function isModalOpen(modalId) {
    return document.getElementById(modalId)?.classList.contains('show') === true;
}
