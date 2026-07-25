export class CustomSelect {
    constructor(container) {
        this.container = container;
        this.selectedDiv = container.querySelector('.custom-select-selected');
        this.listDiv = container.querySelector('.custom-select-dropdown');
        this.options = this.listDiv.querySelectorAll('div');
        this.hiddenInput = container.querySelector('input');
        
        // Сохраняем привязанные обработчики для последующего удаления
        this.boundHandlers = {};
        
        this.init();
    }

    init() {
        // Сохраняем обработчики с правильным контекстом
        this.boundHandlers.toggle = () => this.toggle();
        this.boundHandlers.handleDocumentClick = (e) => {
            if (!this.container.contains(e.target)) {
                this.close();
            }
        };
        
        // Обработчики событий
        this.selectedDiv.addEventListener('click', this.boundHandlers.toggle);
        
        this.optionHandlers = [];
        this.options.forEach(opt => {
            const handler = () => this.selectOption(opt);
            this.optionHandlers.push({ element: opt, handler });
            opt.addEventListener('click', handler);
        });
        
        // Закрытие при клике вне компонента
        document.addEventListener('click', this.boundHandlers.handleDocumentClick);
    }

    toggle() {
        this.container.classList.toggle('active');
    }

    close() {
        this.container.classList.remove('active');
    }

    selectOption(optionDiv) {
        const value = optionDiv.dataset.value;
        const text = optionDiv.textContent;

        // Обновляем отображение
        this.selectedDiv.querySelector('span').textContent = text;
        this.selectedDiv.dataset.value = value;

        // Обновляем скрытое поле
        this.hiddenInput.value = value;
        this.hiddenInput.dispatchEvent(new Event('valueChange'));

        // Обновляем стили опций
        this.options.forEach(opt => {
            opt.classList.toggle('selected', opt === optionDiv);
        });

        // Закрываем список
        this.close();

        // Триггерим кастомное событие
        // this.container.dispatchEvent(new CustomEvent('change', {
        //     detail: { value, text }
        // }));
    }

    // Метод для получения индекса выбранного элемента
    getSelectedIndex() {
        return Array.from(this.options).findIndex(opt => opt.dataset.value === this.selectedDiv.dataset.value);
    }

    // Метод для получения количества опций
    getOptionsLength() {
        return this.options.length;
    }

    // Метод для получения значения
    getValue() {
        return this.selectedDiv.dataset.value;
    }

    // Метод для установки значения
    setValue(value) {
        const option = Array.from(this.options).find(opt => opt.dataset.value === value);
        if (option) {
            this.selectOption(option);
        }
    }

    // Метод для установки значения по индексу
    setValueByIndex(index) {
        if (index >= 0 && index < this.options.length) {
            this.selectOption(this.options[index]);
        }
    }

    // Метод для установки предыдущего значения
    setPreviousValue() {
        const currentIndex = this.getSelectedIndex();
        if (currentIndex > 0) {
            const previousOption = this.options[currentIndex - 1];
            this.selectOption(previousOption);
        }
    }

    // Метод для установки следующего значения
    setNextValue() {
        const currentIndex = this.getSelectedIndex();
        if (currentIndex < this.options.length - 1) {
            const nextOption = this.options[currentIndex + 1];
            this.selectOption(nextOption);
        }
    }

    // Метод для удаления компонента
    destroy() {
        // 1. Удаляем обработчики событий
        if (this.boundHandlers.toggle && this.selectedDiv) {
            this.selectedDiv.removeEventListener('click', this.boundHandlers.toggle);
        }
        
        // 2. Удаляем обработчики опций
        if (this.optionHandlers) {
            this.optionHandlers.forEach(({ element, handler }) => {
                element.removeEventListener('click', handler);
            });
        }
        
        // 3. Удаляем обработчик документа
        if (this.boundHandlers.handleDocumentClick) {
            document.removeEventListener('click', this.boundHandlers.handleDocumentClick);
        }
        
        // 4. Очищаем внутреннее состояние
        this.optionHandlers = null;
        this.boundHandlers = null;
        this.options = null;
        
        // 5. НЕ очищаем контейнер полностью - это может нарушить структуру
        // Вместо этого удаляем только наш компонент или снимаем классы
        this.container.classList.remove('active');
        
        // 6. Обнуляем ссылки на DOM-элементы
        this.selectedDiv = null;
        this.listDiv = null;
        this.hiddenInput = null;
        this.container = null;
    }
}

class CustomSelectList {
    constructor() {
        this.customSelects = {};
    }

    addSelect(containerId, customSelect) {
        const container = document.getElementById(containerId);
        if (container) {
            this.customSelects[containerId] = customSelect;
        } else {
            console.error(`Container with ID ${containerId} not found.`);
        }
    }

    getSelectById(containerId) {
        return this.customSelects[containerId];
    }

    getAllSelects() {
        return this.customSelects;
    }

    getAllIds() {
        return Object.keys(this.customSelects);
    }

    // Метод для удаления селекта
    removeSelect(containerId, destroySelect = true) {
        if (this.customSelects[containerId]) {
            if (destroySelect) {
                this.customSelects[containerId].destroy();
            }
            delete this.customSelects[containerId];
            return true;
        }
        return false;
    }

    // Метод для удаления всех селектов
    destroyAll() {
        Object.keys(this.customSelects).forEach(id => {
            this.removeSelect(id, true);
        });
        this.customSelects = {}; // Очищаем объект
    }
}

export const customSelectList = new CustomSelectList();