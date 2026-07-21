function findDominantColor(workerId, imgUrl, k) {
    return new Promise((resolve, reject) => {
        if (!imgUrl) return resolve(null);
        const worker = workers[workerId];  // Извлекаем worker по ID

        const img = new Image();
        img.crossOrigin = "Anonymous";
        img.src = imgUrl.src;

        img.onload = function () {
            const canvas = document.createElement('canvas');
            const context = canvas.getContext('2d');

            canvas.width = img.width;
            canvas.height = img.height;
            context.drawImage(img, 0, 0, img.width, img.height);

            const imageData = context.getImageData(0, 0, img.width, img.height).data;

            // Создаем Web Worker
//            const worker = new Worker('worker.js');

            // Отправляем данные в worker
            worker.postMessage({
                imageData: Array.from(imageData),  // Преобразуем imageData в обычный массив
                k: k
            });

            // Получаем результаты от worker
            worker.onmessage = function (e) {
                const result = e.data;
                resolve(result);
                worker.terminate();  // Завершаем работу worker
            };

            worker.onerror = function (error) {
                console.error('Worker error: ', error);
                resolve({ error: 'Ошибка при обработке изображения в worker' });
                worker.terminate();
            };
        };

        img.onerror = function () {
            console.error("Failed to load image");
            resolve({ error: 'Ошибка загрузки изображения' });
        };
    });
}
