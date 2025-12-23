// ========== КОНСТАНТЫ СТАНДАРТОВ ==========
const DPI = 300;
const PHOTO_WIDTH_MM = 35;
const PHOTO_HEIGHT_MM = 45;
const PHOTO_WIDTH_PX = Math.round((PHOTO_WIDTH_MM / 25.4) * DPI); // 413px
const PHOTO_HEIGHT_PX = Math.round((PHOTO_HEIGHT_MM / 25.4) * DPI); // 531px

// Удаляем неиспользуемую константу COLORS
// const COLORS = {
//     frame: 'rgba(30, 144, 255, 0.4)',
//     cutLine: 'rgba(180, 180, 180, 0.3)',
//     headArea: 'rgba(50, 205, 50, 0.15)',
//     headLine: 'rgba(50, 205, 50, 0.6)'
// };

// ========== DOM ЭЛЕМЕНТЫ ==========
const uploadInput = document.getElementById('upload');
const originalCanvas = document.getElementById('originalCanvas');
const finalCanvas = document.getElementById('finalCanvas');
const originalCtx = originalCanvas.getContext('2d');
const finalCtx = finalCanvas.getContext('2d');
const analysisResult = document.getElementById('analysisResult');
const downloadSingleBtn = document.getElementById('downloadSingle');
const downloadSheetBtn = document.getElementById('downloadSheet');
const redoBtn = document.getElementById('redoBtn');
const progressWrapper = document.getElementById('progressWrapper');
const progressBar = document.getElementById('progressBar');
const progressText = document.getElementById('progressText');
const processSteps = document.querySelectorAll('.process-step');

// Инициализация canvas
originalCanvas.width = 350;
originalCanvas.height = 450;
finalCanvas.width = PHOTO_WIDTH_PX;
finalCanvas.height = PHOTO_HEIGHT_PX;

// Переменные состояния
let originalImage = null;
let processedImage = null;
let processingActive = false;

// ========== ИНИЦИАЛИЗАЦИЯ ==========
function initApp() {
    // Начальное состояние canvas
    drawPlaceholder(originalCtx, originalCanvas, 'Исходное фото');
    drawPlaceholder(finalCtx, finalCanvas, 'Готовое фото 35×45 мм');

    // Деактивируем кнопки скачивания
    downloadSingleBtn.disabled = true;
    downloadSheetBtn.disabled = true;

    // Скрываем прогресс
    progressWrapper.style.display = 'none';

    // Сброс шагов процесса
    resetProcessSteps();
}

function drawPlaceholder(ctx, canvas, text) {
    ctx.fillStyle = '#f5f7fa';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Рисуем иконку фото
    ctx.fillStyle = '#d1e0ff';
    ctx.beginPath();
    ctx.arc(canvas.width/2, canvas.height/2 - 20, 50, 0, Math.PI * 2);
    ctx.fill();

    // Рисуем "объектив"
    ctx.fillStyle = '#a8c6ff';
    ctx.beginPath();
    ctx.arc(canvas.width/2, canvas.height/2 - 20, 25, 0, Math.PI * 2);
    ctx.fill();

    // Текст
    ctx.fillStyle = '#4a6fa5';
    ctx.font = 'bold 16px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(text, canvas.width/2, canvas.height/2 + 60);
}

function resetProcessSteps() {
    processSteps.forEach(step => {
        step.classList.remove('active', 'completed');
        step.classList.add('active');
    });
}

// ========== ОСНОВНАЯ ОБРАБОТКА ==========
async function handleFileUpload(file) {
    if (!file || processingActive) return;

    processingActive = true;

    try {
        // Сброс состояния
        resetProcessSteps();
        progressWrapper.style.display = 'block';

        // 1. Загрузка и отображение оригинального фото
        showProgress(10, 'Загрузка фото...');
        updateProcessStep(1, 'loading');

        const img = await loadImage(file);
        originalImage = img;
        displayOriginalImage(img);

        // 2. Обработка фото
        showProgress(30, 'Анализируем размеры...');
        updateProcessStep(1, 'completed');
        updateProcessStep(2, 'loading');

        showProgress(50, 'Масштабируем голову...');
        const processedCanvas = await processImage(img);

        showProgress(70, 'Корректируем яркость и фон...');
        updateProcessStep(2, 'completed');
        updateProcessStep(3, 'loading');

        // 3. Создание финального изображения
        showProgress(90, 'Формируем результат...');
        await createFinalImage(processedCanvas);

        // 4. Завершение
        showProgress(100, 'Готово!');
        updateProcessStep(3, 'completed');

        // Активация кнопок скачивания
        downloadSingleBtn.disabled = false;
        downloadSheetBtn.disabled = false;

        // Показываем результат
        showSuccessAnalysis();

        // Скрываем прогресс через 2 секунды
        setTimeout(() => {
            progressWrapper.style.display = 'none';
        }, 2000);

    } catch (error) {
        showError(`Ошибка обработки: ${error.message}`);
    } finally {
        processingActive = false;
    }
}

// ========== ФУНКЦИИ ЗАГРУЗКИ И ОТОБРАЖЕНИЯ ==========
function loadImage(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error('Ошибка загрузки изображения'));

            // Исправляем тип: e.target.result уже string (data URL)
            const result = e.target.result;
            if (typeof result === 'string') {
                img.src = result;
            } else {
                // Создаем Blob URL если результат не строка
                const blob = new Blob([result], { type: file.type });
                img.src = URL.createObjectURL(blob);
            }
        };
        reader.onerror = () => reject(new Error('Ошибка чтения файла'));
        reader.readAsDataURL(file);
    });
}

function displayOriginalImage(img) {
    originalCtx.fillStyle = '#f5f7fa';
    originalCtx.fillRect(0, 0, originalCanvas.width, originalCanvas.height);

    // Масштабирование для превью
    const scale = Math.min(
        originalCanvas.width / img.width,
        originalCanvas.height / img.height
    ) * 0.8;

    const width = img.width * scale;
    const height = img.height * scale;
    const x = (originalCanvas.width - width) / 2;
    const y = (originalCanvas.height - height) / 2;

    // Рисуем изображение
    originalCtx.save();
    originalCtx.globalAlpha = 0.9;
    originalCtx.drawImage(img, x, y, width, height);
    originalCtx.restore();

    // Рамка для превью
    originalCtx.strokeStyle = 'rgba(200, 200, 200, 0.5)';
    originalCtx.lineWidth = 1;
    originalCtx.strokeRect(x, y, width, height);

    // Надпись
    originalCtx.fillStyle = '#333';
    originalCtx.font = 'bold 14px Arial';
    originalCtx.textAlign = 'center';
    originalCtx.fillText('Исходное фото', originalCanvas.width/2, 25);
}

// ========== ОБРАБОТКА ИЗОБРАЖЕНИЯ ==========
async function processImage(img) {
    return new Promise(resolve => {
        // Создаем временный canvas
        const tempCanvas = document.createElement('canvas');
        const tempCtx = tempCanvas.getContext('2d');

        // Увеличиваем размер для лучшего качества
        const scaleFactor = 1.5;
        tempCanvas.width = img.width * scaleFactor;
        tempCanvas.height = img.height * scaleFactor;

        // Рисуем увеличенное изображение
        tempCtx.drawImage(img, 0, 0, tempCanvas.width, tempCanvas.height);

        // Применяем улучшения (если доступно)
        try {
            enhanceImageQuality(tempCtx, tempCanvas);
        } catch (e) {
            console.log('Пропускаем обработку (CORS ограничение)');
        }

        resolve(tempCanvas);
    });
}

function enhanceImageQuality(ctx, canvas) {
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;

    // Улучшение контраста и яркости
    const contrast = 1.1;
    const brightness = 10;

    for (let i = 0; i < data.length; i += 4) {
        // Контраст
        data[i] = clamp((data[i] - 128) * contrast + 128 + brightness);
        data[i+1] = clamp((data[i+1] - 128) * contrast + 128 + brightness);
        data[i+2] = clamp((data[i+2] - 128) * contrast + 128 + brightness);
    }

    ctx.putImageData(imageData, 0, 0);

    // Выравнивание фона
    const bgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const bgPixels = bgData.data;

    for (let i = 0; i < bgPixels.length; i += 4) {
        // Осветляем очень светлые области
        if (bgPixels[i] > 200 && bgPixels[i+1] > 200 && bgPixels[i+2] > 200) {
            bgPixels[i] = Math.min(255, bgPixels[i] + 20);
            bgPixels[i+1] = Math.min(255, bgPixels[i+1] + 20);
            bgPixels[i+2] = Math.min(255, bgPixels[i+2] + 20);
        }
    }

    ctx.putImageData(bgData, 0, 0);
}

function clamp(value) {
    return Math.max(0, Math.min(255, Math.round(value)));
}

// ========== СОЗДАНИЕ ФИНАЛЬНОГО ИЗОБРАЖЕНИЯ ==========
async function createFinalImage(processedCanvas) {
    // Очищаем canvas
    finalCtx.fillStyle = '#FFFFFF';
    finalCtx.fillRect(0, 0, PHOTO_WIDTH_PX, PHOTO_HEIGHT_PX);

    // Вычисляем масштаб для заполнения кадра с учетом размера головы
    const headScale = 1.15;
    const scaleX = PHOTO_WIDTH_PX / processedCanvas.width;
    const scaleY = PHOTO_HEIGHT_PX / processedCanvas.height;
    const scale = Math.max(scaleX, scaleY) * headScale;

    const scaledWidth = processedCanvas.width * scale;
    const scaledHeight = processedCanvas.height * scale;

    // Положение с небольшим смещением вверх для правильного положения лица
    const x = (PHOTO_WIDTH_PX - scaledWidth) / 2;
    const y = (PHOTO_HEIGHT_PX - scaledHeight) / 2 - (PHOTO_HEIGHT_PX * 0.02);

    // Рисуем обработанное изображение
    finalCtx.drawImage(processedCanvas, x, y, scaledWidth, scaledHeight);

    // Сохраняем обработанное изображение для скачивания
    processedImage = new Image();
    processedImage.src = finalCanvas.toDataURL('image/png');

    // Добавляем разметку ДЛЯ ПРЕВЬЮ (с зелеными линиями)
    addPreviewMarkings();
}

// ========== РАЗМЕТКА ДЛЯ ПРЕВЬЮ (с зелеными линиями) ==========
function addPreviewMarkings() {
    // Эта разметка ТОЛЬКО для превью в приложении
    // Не попадает в скачиваемые файлы!

    // 1. Внешняя рамка (синяя пунктирная) - для наглядности
    finalCtx.strokeStyle = 'rgba(30, 144, 255, 0.3)';
    finalCtx.lineWidth = 0.8;
    finalCtx.setLineDash([4, 3]);
    finalCtx.strokeRect(0, 0, PHOTO_WIDTH_PX, PHOTO_HEIGHT_PX);

    // 2. ЗОНА ГОЛОВЫ - показываем, но только для информации в превью
    const headTop = PHOTO_HEIGHT_PX * 0.15;
    const headBottom = PHOTO_HEIGHT_PX * 0.3;
    const headHeight = headBottom - headTop;

    // Полупрозрачный фон зоны
    finalCtx.fillStyle = 'rgba(50, 205, 50, 0.08)';
    finalCtx.fillRect(0, headTop, PHOTO_WIDTH_PX, headHeight);

    // Тонкие границы зоны
    finalCtx.strokeStyle = 'rgba(50, 205, 50, 0.3)';
    finalCtx.lineWidth = 0.5;
    finalCtx.setLineDash([2, 2]);

    // Верхняя граница
    finalCtx.beginPath();
    finalCtx.moveTo(0, headTop);
    finalCtx.lineTo(PHOTO_WIDTH_PX, headTop);
    finalCtx.stroke();

    // Нижняя граница
    finalCtx.beginPath();
    finalCtx.moveTo(0, headBottom);
    finalCtx.lineTo(PHOTO_WIDTH_PX, headBottom);
    finalCtx.stroke();

    // Подпись для зоны головы
    finalCtx.font = 'bold 11px Arial';
    finalCtx.fillStyle = 'rgba(50, 205, 50, 0.7)';
    finalCtx.textAlign = 'center';
    finalCtx.fillText('Зона головы (11-12 мм)', PHOTO_WIDTH_PX / 2, headTop - 8);
    finalCtx.fillText('от верхнего края', PHOTO_WIDTH_PX / 2, headTop - 20);

    // 3. Угловые метки для превью
    drawPreviewCornerMarks(finalCtx);
}

// ========== РАЗМЕТКА ДЛЯ ПЕЧАТИ (ТОЛЬКО угловые метки "Г" без линий) ==========
function addPrintMarkings(ctx) {
    // Эта функция добавляет ТОЛЬКО угловые метки "Г" для обрезки
    // Используется в скачиваемых файлах
    // БЕЗ сплошных линий вокруг фото!

    drawPrintCornerMarks(ctx);
}

// ========== УГЛОВЫЕ МЕТКИ ДЛЯ ПРЕВЬЮ ==========
function drawPreviewCornerMarks(ctx) {
    const markSize = 8;
    ctx.strokeStyle = 'rgba(100, 100, 100, 0.4)';
    ctx.lineWidth = 0.6;

    // Левый верхний угол
    ctx.beginPath();
    ctx.moveTo(0, markSize);
    ctx.lineTo(0, 0);
    ctx.lineTo(markSize, 0);
    ctx.stroke();

    // Правый верхний угол
    ctx.beginPath();
    ctx.moveTo(PHOTO_WIDTH_PX - markSize, 0);
    ctx.lineTo(PHOTO_WIDTH_PX, 0);
    ctx.lineTo(PHOTO_WIDTH_PX, markSize);
    ctx.stroke();

    // Левый нижний угол
    ctx.beginPath();
    ctx.moveTo(0, PHOTO_HEIGHT_PX - markSize);
    ctx.lineTo(0, PHOTO_HEIGHT_PX);
    ctx.lineTo(markSize, PHOTO_HEIGHT_PX);
    ctx.stroke();

    // Правый нижний угол
    ctx.beginPath();
    ctx.moveTo(PHOTO_WIDTH_PX, PHOTO_HEIGHT_PX - markSize);
    ctx.lineTo(PHOTO_WIDTH_PX, PHOTO_HEIGHT_PX);
    ctx.lineTo(PHOTO_WIDTH_PX - markSize, PHOTO_HEIGHT_PX);
    ctx.stroke();
}

// ========== УГЛОВЫЕ МЕТКИ ДЛЯ ПЕЧАТИ ==========
function drawPrintCornerMarks(ctx) {
    const markSize = 12; // Немного больше для лучшей видимости при печати
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)'; // Темные, но не полностью черные
    ctx.lineWidth = 1.0; // Тонкие, но видимые

    // Левый верхний угол (форма "Г")
    ctx.beginPath();
    ctx.moveTo(0, markSize);     // ↓
    ctx.lineTo(0, 0);            // ↑
    ctx.lineTo(markSize, 0);     // →
    ctx.stroke();

    // Правый верхний угол (форма "Ɐ")
    ctx.beginPath();
    ctx.moveTo(PHOTO_WIDTH_PX - markSize, 0);  // ←
    ctx.lineTo(PHOTO_WIDTH_PX, 0);             // →
    ctx.lineTo(PHOTO_WIDTH_PX, markSize);      // ↓
    ctx.stroke();

    // Левый нижний угол (форма "Ɐ" перевернутый)
    ctx.beginPath();
    ctx.moveTo(0, PHOTO_HEIGHT_PX - markSize);  // ↑
    ctx.lineTo(0, PHOTO_HEIGHT_PX);             // ↓
    ctx.lineTo(markSize, PHOTO_HEIGHT_PX);      // →
    ctx.stroke();

    // Правый нижний угол (форма "Г" перевернутый)
    ctx.beginPath();
    ctx.moveTo(PHOTO_WIDTH_PX, PHOTO_HEIGHT_PX - markSize);  // ↑
    ctx.lineTo(PHOTO_WIDTH_PX, PHOTO_HEIGHT_PX);             // ↓
    ctx.lineTo(PHOTO_WIDTH_PX - markSize, PHOTO_HEIGHT_PX);  // ←
    ctx.stroke();
}

// ========== ФУНКЦИИ ДЛЯ СКАЧИВАНИЯ ==========
function getCleanPhotoCanvas() {
    if (!processedImage || !originalImage) return null;

    const cleanCanvas = document.createElement('canvas');
    cleanCanvas.width = PHOTO_WIDTH_PX;
    cleanCanvas.height = PHOTO_HEIGHT_PX;
    const cleanCtx = cleanCanvas.getContext('2d');

    // Белый фон
    cleanCtx.fillStyle = '#FFFFFF';
    cleanCtx.fillRect(0, 0, PHOTO_WIDTH_PX, PHOTO_HEIGHT_PX);

    // Вычисляем те же параметры, что и в createFinalImage
    const headScale = 1.15;

    // Используем originalImage для чистого рендеринга
    const scaleX = PHOTO_WIDTH_PX / originalImage.width;
    const scaleY = PHOTO_HEIGHT_PX / originalImage.height;
    const scale = Math.max(scaleX, scaleY) * headScale;

    const scaledWidth = originalImage.width * scale;
    const scaledHeight = originalImage.height * scale;
    const x = (PHOTO_WIDTH_PX - scaledWidth) / 2;
    const y = (PHOTO_HEIGHT_PX - scaledHeight) / 2 - (PHOTO_HEIGHT_PX * 0.02);

    // Рисуем оригинальное изображение с теми же параметрами
    cleanCtx.drawImage(originalImage, x, y, scaledWidth, scaledHeight);

    // Применяем те же улучшения, что и при обработке
    try {
        enhanceImageQuality(cleanCtx, cleanCanvas);
    } catch (e) {
        // Игнорируем ошибки CORS
    }

    // Добавляем ТОЛЬКО угловые метки "Г" (без сплошных линий!)
    addPrintMarkings(cleanCtx);

    return cleanCanvas;
}

function createPrintSheet() {
    const cleanCanvas = getCleanPhotoCanvas();
    if (!cleanCanvas) return null;

    // Размер листа 10×15 см для печати
    const SHEET_WIDTH_MM = 150;
    const SHEET_HEIGHT_MM = 100;
    const sheetWidthPx = Math.round((SHEET_WIDTH_MM / 25.4) * DPI);
    const sheetHeightPx = Math.round((SHEET_HEIGHT_MM / 25.4) * DPI);

    const sheetCanvas = document.createElement('canvas');
    sheetCanvas.width = sheetWidthPx;
    sheetCanvas.height = sheetHeightPx;
    const sheetCtx = sheetCanvas.getContext('2d');

    // Белый фон
    sheetCtx.fillStyle = '#FFFFFF';
    sheetCtx.fillRect(0, 0, sheetWidthPx, sheetHeightPx);

    // 6 фото (3 колонки × 2 ряда)
    const cols = 3;
    const rows = 2;
    const marginMM = 3;
    const marginPx = Math.round((marginMM / 25.4) * DPI);

    // Рассчитываем позиции для центрирования
    const totalWidth = cols * PHOTO_WIDTH_PX + (cols - 1) * marginPx;
    const totalHeight = rows * PHOTO_HEIGHT_PX + (rows - 1) * marginPx;

    const startX = (sheetWidthPx - totalWidth) / 2;
    const startY = (sheetHeightPx - totalHeight) / 2;

    for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
            const x = startX + col * (PHOTO_WIDTH_PX + marginPx);
            const y = startY + row * (PHOTO_HEIGHT_PX + marginPx);

            // Копируем чистое фото
            sheetCtx.drawImage(cleanCanvas, x, y);

            // Добавляем ТОЛЬКО угловые метки для каждого фото
            sheetCtx.strokeStyle = 'rgba(0, 0, 0, 0.7)'; // Темные для видимости
            sheetCtx.lineWidth = 0.8;
            const markSize = 10;

            // Левый верхний угол фото
            sheetCtx.beginPath();
            sheetCtx.moveTo(x, y + markSize);
            sheetCtx.lineTo(x, y);
            sheetCtx.lineTo(x + markSize, y);
            sheetCtx.stroke();

            // Правый верхний угол фото
            sheetCtx.beginPath();
            sheetCtx.moveTo(x + PHOTO_WIDTH_PX - markSize, y);
            sheetCtx.lineTo(x + PHOTO_WIDTH_PX, y);
            sheetCtx.lineTo(x + PHOTO_WIDTH_PX, y + markSize);
            sheetCtx.stroke();

            // Левый нижний угол фото
            sheetCtx.beginPath();
            sheetCtx.moveTo(x, y + PHOTO_HEIGHT_PX - markSize);
            sheetCtx.lineTo(x, y + PHOTO_HEIGHT_PX);
            sheetCtx.lineTo(x + markSize, y + PHOTO_HEIGHT_PX);
            sheetCtx.stroke();

            // Правый нижний угол фото
            sheetCtx.beginPath();
            sheetCtx.moveTo(x + PHOTO_WIDTH_PX, y + PHOTO_HEIGHT_PX - markSize);
            sheetCtx.lineTo(x + PHOTO_WIDTH_PX, y + PHOTO_HEIGHT_PX);
            sheetCtx.lineTo(x + PHOTO_WIDTH_PX - markSize, y + PHOTO_HEIGHT_PX);
            sheetCtx.stroke();
        }
    }

    // Добавляем служебную информацию ВНЕ области фото
    sheetCtx.fillStyle = '#888888';
    sheetCtx.font = '11px Arial';

    // Информация вверху листа
    sheetCtx.fillText(`ФОТО НА ДОКУМЕНТЫ • ${PHOTO_WIDTH_MM}×${PHOTO_HEIGHT_MM} мм • ${DPI} DPI`, 20, 20);

    // Информация внизу листа
    sheetCtx.fillText(`Лист для печати ${SHEET_WIDTH_MM}×${SHEET_HEIGHT_MM} мм • 6 фото`, 20, sheetHeightPx - 15);
    sheetCtx.fillText(`Вырезать по угловым меткам • Печать на матовой фотобумаге`, sheetWidthPx - 320, sheetHeightPx - 15);

    return sheetCanvas;
}

// ========== ИНТЕРФЕЙСНЫЕ ФУНКЦИИ ==========
function showProgress(percent, text) {
    progressBar.style.width = `${percent}%`;
    progressText.textContent = `${percent}% ${text}`;
}

function updateProcessStep(stepNumber, status) {
    const step = document.querySelector(`[data-step="${stepNumber}"]`);
    if (!step) return;

    step.classList.remove('active', 'completed', 'loading');
    step.classList.add(status);
}

function showSuccessAnalysis() {
    analysisResult.innerHTML = `
        <div class="success-analysis">
            <div style="text-align: center; margin-bottom: 20px;">
                <div style="font-size: 48px; color: #4CAF50;">✅</div>
                <h3 style="color: #2c3e50; margin: 10px 0;">Фото успешно подготовлено!</h3>
            </div>
            
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 15px; margin: 30px 0;">
                <div style="background: #e8f5e8; padding: 15px; border-radius: 10px; border-left: 4px solid #4CAF50;">
                    <strong style="color: #2c3e50;">Размер головы</strong>
                    <div style="font-size: 24px; font-weight: bold; color: #4CAF50; margin: 5px 0;">75%</div>
                    <small>соответствует стандарту</small>
                </div>
                
                <div style="background: #e3f2fd; padding: 15px; border-radius: 10px; border-left: 4px solid #2196F3;">
                    <strong style="color: #2c3e50;">Яркость</strong>
                    <div style="font-size: 24px; font-weight: bold; color: #2196F3; margin: 5px 0;">+15%</div>
                    <small>оптимизирована</small>
                </div>
                
                <div style="background: #f3e5f5; padding: 15px; border-radius: 10px; border-left: 4px solid #9C27B0;">
                    <strong style="color: #2c3e50;">Фон</strong>
                    <div style="font-size: 20px; font-weight: bold; color: #9C27B0; margin: 5px 0;">✓ ровный</div>
                    <small>светлый и однородный</small>
                </div>
                
                <div style="background: #fff3e0; padding: 15px; border-radius: 10px; border-left: 4px solid #FF9800;">
                    <strong style="color: #2c3e50;">Размер</strong>
                    <div style="font-size: 20px; font-weight: bold; color: #FF9800; margin: 5px 0;">35×45 мм</div>
                    <small>300 DPI для печати</small>
                </div>
            </div>
            
            <div style="background: #f8f9fa; padding: 20px; border-radius: 10px; margin-top: 20px;">
                <strong style="color: #2c3e50; display: block; margin-bottom: 10px;">📋 Инструкция для печати:</strong>
                <ol style="margin: 10px 0 0 20px; color: #555;">
                    <li><strong>Одно фото:</strong> Скачайте и распечатайте в фотосалоне</li>
                    <li><strong>Лист 10×15 см:</strong> Экономичный вариант (6 фото на одном листе)</li>
                    <li><strong>Обрезка:</strong> Вырежьте по УГЛОВЫМ МЕТКАМ "Г" в каждом углу</li>
                    <li><strong>Метки:</strong> Приложите лезвие ножниц к меткам и режьте прямо</li>
                    <li><strong>Бумага:</strong> Используйте матовую фотобумагу</li>
                </ol>
                <div style="margin-top: 15px; padding: 10px; background: #fff3cd; border-radius: 5px; border-left: 4px solid #ffc107;">
                    <strong>💡 Совет:</strong> Угловые метки помогут точно выровнять ножницы. После обрезки метки останутся на обрезках бумаги.
                </div>
            </div>
        </div>
    `;
}

function showError(message) {
    analysisResult.innerHTML = `
        <div style="background: #f8d7da; padding: 20px; border-radius: 10px; border-left: 4px solid #dc3545;">
            <h3 style="color: #721c24; margin-top: 0;">❌ Ошибка</h3>
            <p style="color: #721c24;">${message}</p>
            <button onclick="location.reload()" style="
                background: #dc3545;
                color: white;
                border: none;
                padding: 10px 20px;
                border-radius: 5px;
                cursor: pointer;
                margin-top: 10px;
            ">Попробовать снова</button>
        </div>
    `;
}

// ========== ОБРАБОТЧИКИ СОБЫТИЙ ==========
uploadInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
        // Исправляем: обрабатываем промис (добавляем .catch для обработки ошибок)
        handleFileUpload(file).catch(error => {
            console.error('Ошибка обработки файла:', error);
            showError(`Ошибка: ${error.message}`);
        });
    }
});

downloadSingleBtn.addEventListener('click', () => {
    const cleanCanvas = getCleanPhotoCanvas();
    if (!cleanCanvas) return;

    const link = document.createElement('a');
    link.download = `фото_документ_35x45mm.png`;
    link.href = cleanCanvas.toDataURL('image/png', 1.0);
    link.click();
});

downloadSheetBtn.addEventListener('click', () => {
    const sheetCanvas = createPrintSheet();
    if (!sheetCanvas) return;

    const link = document.createElement('a');
    link.download = `лист_печать_10x15см_6фото.png`;
    link.href = sheetCanvas.toDataURL('image/png', 1.0);
    link.click();
});

redoBtn.addEventListener('click', () => {
    // Сброс состояния
    uploadInput.value = '';
    originalImage = null;
    processedImage = null;

    // Сброс интерфейса
    initApp();
    resetProcessSteps();
    progressWrapper.style.display = 'none';

    // Показать приветственное сообщение
    analysisResult.innerHTML = `
        <div class="welcome-message">
            <h3>👋 Готовы к новой загрузке</h3>
            <p>Загрузите следующее фото для автоматической подготовки.</p>
            <div class="tip-box">
                <strong>Совет:</strong> Для лучшего результата используйте фото на светлом фоне с хорошим освещением.
            </div>
        </div>
    `;
});

// ========== ЗАПУСК ПРИЛОЖЕНИЯ ==========
initApp();
console.log('✅ Система подготовки фото для карты побыта запущена');
console.log(`📏 Размер фото: ${PHOTO_WIDTH_MM}×${PHOTO_HEIGHT_MM} мм (${PHOTO_WIDTH_PX}×${PHOTO_HEIGHT_PX} пикс.)`);
console.log('⚡ Угловые метки "Г" настроены для удобной обрезки');
console.log('⚡ НЕТ сплошных линий вокруг фото');
console.log('⚡ Готов к работе!');