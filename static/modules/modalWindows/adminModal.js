import { openModal, closeModal } from './modalUtils.js';
import { initAdminBackupTab, onBackupAdminOpened, onBackupAdminClosed } from './adminBackupTab.js';
import { initSegSlider } from '../utils.js';
import { initAdminMetaTab, refreshAdminMetaTab, resetMetaSelection } from './adminMetaTab.js';
import { initAdminDatabaseSummaryTab, onAdminDatabaseTabOpened } from './adminDatabaseSummaryTab.js';

export function initAdminModal() {
    document.getElementById('adminModalButton')?.addEventListener('click', showAdminModal);
    document.getElementById('closeAdminModalBtn')?.addEventListener('click', closeAdminModal);
    initSegSlider(document.getElementById('adminTabs'));
    initAdminBackupTab();
    initAdminMetaTab();
    initAdminDatabaseSummaryTab();

    //Вкладки
    document.getElementById('backupTab')?.addEventListener('click', (evt) => {switchAdminTab(evt, 'backupTabContent');});
    document.getElementById('metaTab')?.addEventListener('click', (evt) => {switchAdminTab(evt, 'metaTabContent');});
    document.getElementById('usersTab')?.addEventListener('click', (evt) => {switchAdminTab(evt, 'usersTabContent');});
    document.getElementById('databaseTab')?.addEventListener('click', (evt) => {switchAdminTab(evt, 'databaseTabContent');});
}

function showAdminModal() {
    openModal('adminModal');
    refreshAdminMetaTab();
    onBackupAdminOpened();

    const databaseTab = document.getElementById('databaseTab');
    if (databaseTab?.checked || databaseTab?.classList.contains('active')) {
        onAdminDatabaseTabOpened();
    }
}

function closeAdminModal() {
    closeModal('adminModal');
    onBackupAdminClosed();
    resetMetaSelection();
}

function switchAdminTab(evt, tabName) {
    const modalRoot = document.getElementById('adminModal')
    if (!modalRoot) return;

    const backupTabContent = modalRoot.querySelector('#backupTabContent');
    const metaTabContent = modalRoot.querySelector('#metaTabContent');
    const usersTabContent = modalRoot.querySelector('#usersTabContent');
    const databaseTabContent = modalRoot.querySelector('#databaseTabContent');
    if (backupTabContent) backupTabContent.classList.toggle('hidden', tabName !== 'backupTabContent');
    if (metaTabContent) metaTabContent.classList.toggle('hidden', tabName !== 'metaTabContent');
    if (usersTabContent) usersTabContent.classList.toggle('hidden', tabName !== 'usersTabContent');
    if (databaseTabContent) databaseTabContent.classList.toggle('hidden', tabName !== 'databaseTabContent');

    const backupTab = modalRoot.querySelector('#backupTab');
    const metaTab = modalRoot.querySelector('#metaTab');
    const usersTab = modalRoot.querySelector('#usersTab');
    const databaseTab = modalRoot.querySelector('#databaseTab');
    if (backupTab) backupTab.classList.toggle('active', tabName === 'backupTabContent');
    if (metaTab) metaTab.classList.toggle('active', tabName === 'metaTabContent');
    if (usersTab) usersTab.classList.toggle('active', tabName === 'usersTabContent');
    if (databaseTab) databaseTab.classList.toggle('active', tabName === 'databaseTabContent');

    const currentTab = modalRoot.querySelector(`#${tabName}`);
    if (!currentTab) return;

    currentTab.classList.toggle('hidden', false);
    evt.currentTarget.classList.add('active');

    if (tabName === 'databaseTabContent') {
        onAdminDatabaseTabOpened();
    }
    else if (tabName === 'metaTabContent') {
        refreshAdminMetaTab();
    }
}
