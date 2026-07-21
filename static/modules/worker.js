self.onmessage = function (e) {
    const { imageData, k } = e.data;

    const colors = [];
    for (let i = 0; i < imageData.length; i += 4) {
        const red = imageData[i];
        const green = imageData[i + 1];
        const blue = imageData[i + 2];
        const alpha = imageData[i + 3];

        if (alpha > 0 && red + green + blue > 50) {
            colors.push([red, green, blue]);
        }
    }

    // Убедимся, что data - это массив
    if (!Array.isArray(imageData)) {
        console.error('ImageData must be an array!');
        return;
    }

    const centroids = kMeansClustering(colors, k);
    centroids.sort((a, b) => b.size - a.size);
    postMessage(centroids);
};


function kMeansClustering(data, k, maxIterations = 100) {
    // Тот же алгоритм kMeansClustering, как раньше
    let centroids = getRandomCentroids(data, k);
    let clusters = [];

    for (let iteration = 0; iteration < maxIterations; iteration++) {
        clusters = assignToClusters(data, centroids);
        const newCentroids = calculateCentroids(data, clusters, k);

        if (centroidsEqual(centroids, newCentroids)) break;

        centroids = newCentroids;
    }

    return centroids.map((centroid, index) => ({
        color: centroid.map(Math.round),
        size: clusters[index]?.length || 0
    }));
}

// Вспомогательная функция: Инициализация центроидов случайным образом
function getRandomCentroids(data, k) {
    const centroids = [];

    for (let i = 0; i < k; i++) {
        const randomIndex = Math.floor(Math.random() * data.length);
        centroids.push(data[randomIndex]);
    }

    return centroids;
}

// Вспомогательная функция: Находим ближайший кластер для каждой точки данных
function assignToClusters(data, centroids) {
    const clusters = new Array(centroids.length).fill([]).map(() => []);

    for (const point of data) {
        const distances = centroids.map((centroid) => euclideanDistance(point, centroid));
        const closestCentroidIndex = distances.indexOf(Math.min(...distances));
        clusters[closestCentroidIndex].push(point);
    }

    return clusters;
}

// Вспомогательная функция: Пересчитываем центроиды
function calculateCentroids(data, clusters, k) {
    const newCentroids = [];

    for (let i = 0; i < k; i++) {
        if (clusters[i].length > 0) {
            const centroid = clusters[i][0].map((_, j) => {
                const sum = clusters[i].reduce((acc, point) => acc + point[j], 0);
                return sum / clusters[i].length;
            });

            newCentroids.push(centroid);
        }
    }

    return newCentroids;
}

// Вспомогательная функция: Расстояние между двумя точками
function euclideanDistance(point1, point2) {
    return Math.sqrt(
        point1.reduce((acc, val, i) => acc + (val - point2[i]) ** 2, 0)
    );
}

// Вспомогательная функция: Проверка сходимости центроидов
function centroidsEqual(centroids1, centroids2) {
    return centroids1.every((centroid, i) =>
        centroid.every((value, j) => value === centroids2[i][j])
    );
}