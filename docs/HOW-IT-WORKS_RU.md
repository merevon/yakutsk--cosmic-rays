# Как работает Yakutsk Cosmic Rays

Для новой версии см. [параметры](PARAMETERS_RU.md) и [описание лаборатории](../README_RU.md). Ниже описаны сохранённые классические инструменты.

[English version](HOW-IT-WORKS.md) · [Интерактивное руководство](https://merevon.github.io/yakutsk--cosmic-rays/guide/?lang=ru)

Начните с ячейки **A = 20% и N = 288**. Её цвет показывает долю модельных выборок с номинальным p < 0,05. Установите A = 0, чтобы увидеть частоту ложных срабатываний. Карта неба показывает направления прихода и отклонения числа событий от ожидания по модели экспозиции.

## От физической величины к рисунку

| Шаг | Что вычисляется | Где подключён код |
|---|---|---|
| Отбор | E в ЭэВ равно 10^(sd_energy−18), θ = arccos(sd_theta). Основные отборы используют θ ≤ 60° и строгую нижнюю границу энергии. | [CSV в браузере](../src/lab/catalogue.mjs) · [Аудит в Python](../analysis/data.py) |
| Гармоника | aₖ = (2/N) Σ cos(kαᵢ), bₖ = (2/N) Σ sin(kαᵢ). Длина вектора даёт амплитуду, atan2(bₖ,aₖ)/k — фазу. При равномерной экспозиции по α номинальное p ≈ exp(−Nrₖ²/4). | [Рэлей в браузере](../src/lab/rayleigh.mjs) · [Python](../analysis/harmonics.py) · [Ноутбук](../notebooks/02_rayleigh_analysis.ipynb) |
| Чувствительность | Генерируем α с плотностью [1+A cos(α−α₀)]/(2π). Для M испытаний и K срабатываний мощность равна K/M, стандартная ошибка √[P̂(1−P̂)/M]. | [Генератор](../scripts/generate_data.py) · [Таблица JSON](../data/power-map.json) · [Цвет и контур](../src/heatmap.mjs) |
| Карта неба | В угловом круге суммируем события и нормированные веса Соммерса. Относительный поток C/(Nf), знаковая значимость Li–Ma из C и N−C. Поворачиваем координаты и используем проекцию Хаммера. | [Экспозиция и статистика](../src/lab/maps.mjs) · [Координаты](../src/sky/coordinates.mjs) · [Отрисовка](../src/lab/map-view.mjs) |
| Симулятор | Вычисляем ларморовский радиус и угловые приращения, интегрируем атмосферную глубину X = ∫ρ ds. Разыгрываем первое взаимодействие, строим профиль ливня и считаем сигналы модельных станций. | [Формулы модели](../src/particle/model.mjs) · [Траектория, каскад и станции](../src/particle/views.mjs) |
| Устойчивость | Повторяем расчёт для разных отборов. Монте-Карло использует одно α на событие во всех перекрывающихся отборах. Для временных диагностик вычитаем вклад года или события. | [Веб-анализ](../src/research/statistics.mjs) · [Python](../analysis/study.py) · [Ноутбуки](../notebooks/) |

## Как получить те же графики

Карта чувствительности в браузере читает готовые значения из JSON. Canvas рисует клетки по их мощности. Линейная интерполяция между соседними амплитудами указывает первое пересечение уровня 80%. Исследовательские графики строятся в SVG из рассчитанных агрегатов. PNG получается растеризацией SVG. Python формирует публикационные графики Matplotlib из тех же типов агрегатов.

~~~sh
python -m pip install -r requirements-validation.txt -r requirements-research.txt
python scripts/generate_data.py --trials 20000 --seed 20261207 --output local-results/power-map.json
python scripts/research_analysis.py --output local-results/demo.json
python scripts/research_analysis.py --systematics --size 1200 --trials 2000 --energy 4 --amplitude 0 --output local-results/systematics.json
python scripts/research_figures.py --analysis local-results/demo.json --systematics local-results/systematics.json
python scripts/check_research.py
node scripts/build-static.mjs
~~~

Команды используют синтетический каталог и сохранённый модельный эталон. Для анализа наблюдений загрузите CSV локально. Для физической интерпретации нужны сведения об экспозиции и калибровке установки. [Схема данных](DATA-SCHEMA.md) · [Вывод формул и допущения](STATISTICAL-METHODS.md) · [Литература](REFERENCES.md) · [Научная проверка](SCIENTIFIC-VALIDATION.md)
