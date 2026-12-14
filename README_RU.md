# Yakutsk Cosmic Rays

Веб-лаборатория Якутской установки ШАЛ. [Статистическая устойчивость анизотропии](research/) объединяет контроль качества данных, две гармоники, сканирование по энергии и зениту, проверку устойчивости во времени и моделирование систематических эффектов. Интерфейс поддерживает русский и английский языки, светлую и тёмную темы. В основной части сайта доступны симулятор частиц, карты неба и карта чувствительности.

[Как это работает](docs/HOW-IT-WORKS_RU.md) ведёт от физического смысла карты Рэлея к формулам, графикам и исходным файлам. [Интерактивное руководство](https://merevon.github.io/yakutsk--cosmic-rays/guide/?lang=ru)

Симулятор позволяет повернуть проекцию траектории и глобус, выбрать установку перед входом в атмосферу и посмотреть модельные сигналы наземных станций. [Конфигурации и источники по установкам](docs/OBSERVATORIES.md)

## Запуск сайта

Требуется Node.js 20 или новее. GitHub Actions использует Node.js 22 и Python 3.12.

~~~sh
node --test
node scripts/build-static.mjs
python -m http.server 3000 --directory dist
~~~

Откройте http://localhost:3000/research/. Сборка статическая. Импорт CSV обрабатывается в браузере. В качестве примера используется каталог с заданным начальным числом генератора и модельной гармоникой 18% при фазе 130°. [Схема каталога](docs/DATA-SCHEMA.md)

## Воспроизведение анализа в Python

~~~sh
python -m pip install -r requirements-validation.txt -r requirements-research.txt
python scripts/reference.py --check
python scripts/research_analysis.py --output local-results/demo.json
python scripts/research_analysis.py --catalogue local-catalogues/Yakutsk_events_with_dates.csv --trials 100000 --output local-results/experiment.json
python scripts/research_analysis.py --model-grid --trials 100000 --output local-results/model-grid.json
python scripts/research_analysis.py --simulate --size 523 --amplitude 0.2 --phase 22 --alpha 0.05 --trials 100000
python -m unittest discover -s tests -p 'test_*.py'
python scripts/check_research.py
python -m playwright install chromium
python tests/smoke.py
~~~

Для сверки с числами исходного анализа передайте локальный JSON с контрольными значениями через --reference-targets. Формат приведён в англоязычном руководстве. Папка notebooks/ содержит восемь ноутбуков. Укажите путь к своему каталогу в переменной YAKUTSK_CATALOGUE или оставьте её пустой для демонстрации. Папки local-catalogues/ и local-results/ исключены из Git.

## Публикация и проверка

Рабочий процесс .github/workflows/pages.yml проверяет изменения в pull request. Публикация выполняется из main. Для публикации в **Settings → Pages → Source** должен быть выбран **GitHub Actions**. Используйте адрес из окружения github-pages. Относительные ссылки рассчитаны на сайт в подкаталоге репозитория.

Для физической интерпретации нужны информация о работе установки, шкала времени событий и калибровка. Геометрическая экспозиция Соммерса описывает зависимость от склонения при равномерной работе по звёздному времени. [Методы](docs/STATISTICAL-METHODS.md) · [Научная проверка](docs/SCIENTIFIC-VALIDATION.md) · [Литература](docs/REFERENCES.md) · [План развития](docs/PROJECT-ROADMAP.md)
