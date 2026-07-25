import { openModal, closeModal } from './modalUtils.js';
import { initSegSlider } from '../utils.js';

const LOGIN_MODAL_ID = 'loginModal';
const SIGN_IN_TAB_ID = 'signInTab';
const SIGN_UP_TAB_ID = 'signUpTab';

let isInitialized = false;

export function initLoginModal() {
    if (isInitialized) {
        return;
    }

    const loginButton = document.getElementById('loginBlock');
    const closeButton = document.getElementById('closeLoginModalBtn');
    const modal = document.getElementById(LOGIN_MODAL_ID);
    const signInButton = document.getElementById('signInBtn');
    const signUpButton = document.getElementById('signUpBtn');
    const signInTab = document.getElementById(SIGN_IN_TAB_ID);
    const signUpTab = document.getElementById(SIGN_UP_TAB_ID);

    if (loginButton) {
        loginButton.disabled = false;
        loginButton.addEventListener('click', showLoginModal);
    }

    closeButton?.addEventListener('click', closeLoginModal);

    modal?.addEventListener('click', (event) => {
        if (event.target === modal) {
            closeLoginModal();
        }
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && modal?.classList.contains('show')) {
            closeLoginModal();
        }
    });

    initSegSlider(document.getElementById('signSwitch'));
    signInTab?.addEventListener('click', (event) => switchAuthTab(event, 'signInTabContent'));
    signUpTab?.addEventListener('click', (event) => switchAuthTab(event, 'signUpTabContent'));

    signInButton?.removeAttribute('disabled');
    signUpButton?.removeAttribute('disabled');

    signInButton?.addEventListener('click', handleAuthStub);
    signUpButton?.addEventListener('click', handleAuthStub);

    isInitialized = true;
}

function showLoginModal() {
    openModal(LOGIN_MODAL_ID);
    activateDefaultTab();
}

function closeLoginModal() {
    closeModal(LOGIN_MODAL_ID);
}

function activateDefaultTab() {
    const signInTab = document.getElementById(SIGN_IN_TAB_ID);
    if (signInTab) {
        signInTab.click();
    }
}

function switchAuthTab(event, tabName) {
    const modalRoot = document.getElementById(LOGIN_MODAL_ID);
    if (!modalRoot) return;

    const tabContent = modalRoot.getElementsByClassName('tab-content');
    for (let i = 0; i < tabContent.length; i++) {
        tabContent[i].classList.toggle('hidden', true);
    }

    const tabLinks = modalRoot.getElementsByClassName('tab-link');
    for (let i = 0; i < tabLinks.length; i++) {
        tabLinks[i].classList.remove('active');
    }

    const currentTab = modalRoot.querySelector(`#${tabName}`);
    if (!currentTab) return;

    currentTab.classList.toggle('hidden', false);
    event.currentTarget.classList.add('active');
}

function handleAuthStub(event) {
    event.preventDefault();
    const buttonId = event.currentTarget?.id || 'unknown';
    console.info(`[LoginModal] Stub handler triggered for ${buttonId}`);
}