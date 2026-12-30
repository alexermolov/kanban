import type { BoardBackground, Density, Language, Priority, ThemeMode } from './types'

const ru = {
  // Common
  'common.loading': 'Загрузка',
  'common.add': 'Добавить',
  'common.cancel': 'Отмена',
  'common.close': 'Закрыть',
  'common.delete': 'Удалить',
  'common.clear': 'Очистить',
  'common.duplicate': 'Дублировать',
  'common.save': 'Сохранить',

  // Titlebar
  'titlebar.workspaceMode': 'Режим работы',
  'titlebar.kanbanTitle': 'Канбан-доски',
  'titlebar.kanban': 'Канбан',
  'titlebar.mindmap': 'Карты мыслей',
  'titlebar.undo': 'Отменить (Ctrl+Z)',
  'titlebar.redo': 'Повторить (Ctrl+Shift+Z)',
  'titlebar.lightTheme': 'Светлая тема',
  'titlebar.darkTheme': 'Тёмная тема',
  'titlebar.settings': 'Настройки',
  'titlebar.search': 'Поиск по приложению (Ctrl+K)',

  // Sidebar
  'sidebar.mindmaps': 'Карты мыслей',
  'sidebar.boards': 'Доски',
  'sidebar.mindmapsList': 'Список карт мыслей',
  'sidebar.boardsList': 'Список досок',
  'sidebar.noMindmaps': 'Карт пока нет. Создайте первую!',
  'sidebar.newMindmap': 'Новая карта',
  'sidebar.noBoards': 'Досок пока нет. Создайте первую!',
  'sidebar.newBoard': 'Новая доска',
  'sidebar.localOnly': 'Данные хранятся локально',
  'sidebar.syncConfigured': 'Синхронизация с {provider} настроена, но ещё не выполнялась',
  'sidebar.lastSyncPush': 'Последняя отправка в {provider}: {time}',
  'sidebar.lastSyncPull': 'Последнее получение из {provider}: {time}',

  // Board
  'board.titlePlaceholder': 'Название доски',
  'board.titleLabel': 'Название доски',
  'board.foundCount': 'найдено: {count}',
  'board.addColumnButton': 'Колонка',
  'board.duplicate': 'Дублировать доску',
  'board.manageLabels': 'Управление метками',
  'board.delete': 'Удалить доску',
  'board.actions': 'Действия с доской',
  'board.searchPlaceholder': 'Поиск по карточкам…',
  'board.searchLabel': 'Поиск по карточкам',
  'board.clearSearch': 'Очистить поиск',
  'board.labels': 'Метки',
  'board.reset': 'Сбросить',
  'board.emptyTitleNone': 'Пока нет досок',
  'board.emptyTitleSelect': 'Выберите доску',
  'board.emptyTextNone': 'Создайте первую доску, чтобы начать планировать задачи.',
  'board.emptyTextSelect': 'Выберите доску в списке слева или создайте новую в боковой панели.',
  'board.create': 'Создать доску',
  'board.noColumns': 'В доске пока нет колонок',
  'board.addColumn': 'Добавить колонку',

  // Column
  'column.countWithLimit': 'Карточек в колонке: {total} из {limit} (лимит WIP)',
  'column.count': 'Карточек в колонке: {total}',
  'column.regionLabel': 'Колонка {title}',
  'column.moveLabel': 'Переместить колонку',
  'column.dragTitle': 'Перетащить колонку',
  'column.titlePlaceholder': 'Название колонки',
  'column.titleLabel': 'Название колонки',
  'column.wipLimit': 'Лимит WIP…',
  'column.color': 'Цвет колонки',
  'column.colorNone': 'Без цвета',
  'column.colorGroup': 'Цвет колонки',
  'column.clear': 'Очистить колонку',
  'column.delete': 'Удалить колонку',
  'column.actions': 'Действия с колонкой',
  'column.emptyFiltered': 'Нет подходящих карточек',
  'column.emptyDrop': 'Перетащите карточки сюда или добавьте новую',
  'column.addCard': 'Добавить карточку',
  'column.sort': 'Сортировка',

  // Card composer
  'composer.placeholder': 'Введите название карточки…',
  'composer.aria': 'Название новой карточки',
  'composer.hint': 'Enter — добавить, Esc — закрыть',

  // Card
  'card.priorityTitle': 'Приоритет: {label}',
  'card.dueTitle': 'Срок: {date}',
  'card.checklistTitle': 'Чек-лист',
  'card.hasDescription': 'Есть описание',
  'card.open': 'Открыть',
  'card.actions': 'Действия с карточкой',
  'card.titlePlaceholder': 'Название карточки',
  'card.titleLabel': 'Название карточки',
  'card.inColumn': 'в колонке «{title}»',
  'card.subtitleFallback': 'Карточка',
  'card.description': 'Описание',
  'card.descriptionPlaceholder': 'Добавьте подробное описание…',
  'card.descriptionLabel': 'Описание карточки',
  'card.checklist': 'Чек-лист',
  'card.checklistProgress': '{done} из {total}',
  'card.unmark': 'Снять отметку',
  'card.markDone': 'Отметить выполненным',
  'card.itemPlaceholder': 'Пункт чек-листа',
  'card.itemLabel': 'Пункт чек-листа',
  'card.removeItem': 'Удалить пункт',
  'card.newItemPlaceholder': 'Новый пункт…',
  'card.newItemLabel': 'Новый пункт чек-листа',
  'card.labels': 'Метки',
  'card.noLabel': 'Нет метки',
  'card.noLabels': 'На доске пока нет меток.',
  'card.manageLabels': 'Управление метками',
  'card.priority': 'Приоритет',
  'card.color': 'Цвет карточки',
  'card.colorNone': 'Без цвета',
  'card.colorGroup': 'Цвет карточки',
  'card.due': 'Срок',
  'card.clearDue': 'Убрать срок',
  'card.column': 'Колонка',
  'card.created': 'Создано: {date}',
  'card.updated': 'Обновлено: {date}',
  'card.delete': 'Удалить карточку',
  'card.related': 'Связанные карточки',
  'card.noRelated': 'Нет связанных карточек.',
  'card.addRelation': 'Добавить связь',
  'card.removeRelation': 'Убрать',
  'card.editTab': 'Редактирование',
  'card.previewTab': 'Предпросмотр',
  'card.detailsTab': 'Задача',
  'card.commentsTab': 'Комментарии',
  'card.comments': 'Комментарии',
  'card.noComments': 'Заметок пока нет.',
  'card.commentPlaceholder': 'Добавить заметку…',
  'card.commentLabel': 'Текст заметки',
  'card.addComment': 'Добавить заметку',
  'card.deleteComment': 'Удалить заметку',
  'card.dueTime': 'Время срока',
  'card.clearDueTime': 'Убрать время',
  'card.reminder': 'Напоминание',

  // Filters
  'filters.title': 'Фильтры',
  'filters.labels': 'Метки',
  'filters.noLabels': 'На доске пока нет меток',
  'filters.priority': 'Приоритет',
  'filters.reset': 'Сбросить фильтры',

  // Labels
  'labels.namePlaceholder': 'Название метки',
  'labels.nameLabel': 'Название метки',
  'labels.colorGroup': 'Цвет метки',
  'labels.colorAria': 'Цвет {color}',
  'labels.delete': 'Удалить метку',
  'labels.title': 'Метки доски',
  'labels.hint': 'Метки помогают группировать карточки и быстрее находить нужные через фильтры.',
  'labels.newPlaceholder': 'Название новой метки',
  'labels.newLabel': 'Название новой метки',
  'labels.newColorGroup': 'Цвет новой метки',
  'labels.empty': 'На доске пока нет меток. Добавьте первую метку выше.',

  // WIP limit
  'wip.error': 'Введите целое число больше 0 или оставьте поле пустым.',
  'wip.title': 'Лимит WIP',
  'wip.description':
    'Максимальное количество карточек в колонке «{title}». Оставьте поле пустым, чтобы убрать ограничение.',
  'wip.label': 'Лимит карточек',
  'wip.placeholder': 'Без лимита',
  'wip.hint':
    'Сейчас в колонке: {cards}. Превышение лимита подсвечивается, но не блокирует работу.',

  // Confirm dialogs
  'confirm.deleteCard.title': 'Удалить карточку?',
  'confirm.deleteCard.message':
    'Карточка «{title}» будет удалена. Действие можно отменить через Ctrl+Z.',
  'confirm.clearColumn.title': 'Очистить колонку?',
  'confirm.clearColumn.message':
    'Из колонки «{title}» будут удалены {cards}. Действие можно отменить через Ctrl+Z.',
  'confirm.deleteColumn.title': 'Удалить колонку?',
  'confirm.deleteColumn.message':
    'Колонка «{title}» и {cards} в ней будут удалены. Действие можно отменить через Ctrl+Z.',
  'confirm.deleteBoard.title': 'Удалить доску?',
  'confirm.deleteBoard.message':
    'Доска «{title}» и {cards} на ней будут удалены. Действие можно отменить через Ctrl+Z.',
  'confirm.deleteBranch.title': 'Удалить ветвь?',
  'confirm.deleteBranch.message':
    'Ветвь «{title}» и {nodes} в ней будут удалены. Действие можно отменить через Ctrl+Z.',
  'confirm.deleteMindmap.title': 'Удалить карту?',
  'confirm.deleteMindmap.message':
    'Карта «{title}» будет удалена. Действие можно отменить через Ctrl+Z.',
  'confirm.import.title': 'Импортировать данные?',
  'confirm.import.message':
    'Будет загружено досок: {boards} и карт мыслей: {mindmaps}. Текущие данные и настройки заменятся. Действие можно отменить через Ctrl+Z.',

  // Mindmap
  'mindmap.titlePlaceholder': 'Название карты',
  'mindmap.titleLabel': 'Название карты',
  'mindmap.duplicate': 'Дублировать карту',
  'mindmap.delete': 'Удалить карту',
  'mindmap.actions': 'Действия с картой',
  'mindmap.addChild': 'Дочерний узел',
  'mindmap.addSibling': 'Соседний',
  'mindmap.edit': 'Редактировать (F2)',
  'mindmap.doneBranch': 'Отметить как выполненное (вместе с потомками)',
  'mindmap.undoneBranch': 'Снять отметку о выполнении',
  'mindmap.expandBranchSpace': 'Развернуть ветвь (Space)',
  'mindmap.collapseBranchSpace': 'Свернуть ветвь (Space)',
  'mindmap.flipSide': 'Перенести ветвь на другую сторону',
  'mindmap.deleteNode': 'Удалить узел (Delete)',
  'mindmap.branchColorGroup': 'Цвет ветви',
  'mindmap.defaultColor': 'Цвет по умолчанию',
  'mindmap.autoColor': 'Авто',
  'mindmap.layoutGroup': 'Раскладка карты',
  'mindmap.layoutBalanced': 'С двух сторон',
  'mindmap.layoutRight': 'Вправо',
  'mindmap.emptyTitleNone': 'Пока нет карт мыслей',
  'mindmap.emptyTitleSelect': 'Выберите карту мыслей',
  'mindmap.emptyTextNone': 'Создайте первую карту мыслей, чтобы визуализировать идеи и планы.',
  'mindmap.emptyTextSelect': 'Выберите карту в списке слева или создайте новую в боковой панели.',
  'mindmap.create': 'Создать карту',
  'mindmap.canvasAria': 'Карта мыслей: {title}',
  'mindmap.hint': 'Колесо — масштаб · Фон — панорама · Двойной клик — редактировать',
  'mindmap.zoomOut': 'Уменьшить',
  'mindmap.zoomReset': 'Масштаб 100%',
  'mindmap.zoomIn': 'Увеличить',
  'mindmap.fit': 'Поместить карту в окно',
  'mindmap.nodeText': 'Текст узла',
  'mindmap.expandBranchCount': 'Развернуть ветвь ({count})',
  'mindmap.collapseBranch': 'Свернуть ветвь',
  'mindmap.expand': 'Развернуть',
  'mindmap.collapse': 'Свернуть',
  'mindmap.setLink': 'Добавить ссылку',
  'mindmap.editLink': 'Изменить ссылку',
  'mindmap.openLink': 'Открыть ссылку',
  'mindmap.linkPlaceholder': 'https://...',
  'mindmap.linkLabel': 'URL ссылки',

  // Settings
  'settings.title': 'Настройки',
  'settings.appearance': 'Оформление',
  'settings.theme': 'Тема',
  'settings.themeGroup': 'Тема оформления',
  'settings.accent': 'Акцентный цвет',
  'settings.accentGroup': 'Акцентный цвет',
  'settings.accentAria': 'Акцентный цвет {color}',
  'settings.background': 'Фон доски',
  'settings.backgroundGroup': 'Фон доски',
  'settings.density': 'Плотность карточек',
  'settings.densityGroup': 'Плотность карточек',
  'settings.language': 'Язык',
  'settings.languageGroup': 'Язык интерфейса',
  'settings.behavior': 'Поведение',
  'settings.confirmDelete': 'Подтверждать удаление',
  'settings.confirmDeleteHint':
    'Спрашивать подтверждение перед удалением карточек, колонок, досок и ветвей карт мыслей.',
  'settings.data': 'Данные',
  'settings.export': 'Экспортировать',
  'settings.import': 'Импортировать',
  'settings.exportSuccess': 'Данные экспортированы: {path}',
  'settings.exportError': 'Не удалось экспортировать данные.',
  'settings.readError': 'Не удалось прочитать файл.',
  'settings.invalidImport':
    'Файл не похож на экспорт Kanban. Проверьте, что выбран правильный файл.',
  'settings.importError': 'Не удалось импортировать данные.',
  'settings.importSuccess': 'Данные импортированы. Загружено {boards} и {mindmaps}.',
  'settings.dataHint':
    'Все доски и карты мыслей хранятся локально на этом компьютере. Экспорт сохраняет в JSON-файл выбранные доски и карты мыслей, импорт заменяет текущие данные и настройки данными из файла.',
  'settings.hotkeys': 'Горячие клавиши',
  'settings.hotkeysMindmaps': 'Карты мыслей',

  // Export dialog
  'export.title': 'Экспорт данных',
  'export.hint': 'Выберите доски и карты мыслей, которые нужно сохранить в JSON-файл.',
  'export.boards': 'Доски',
  'export.mindmaps': 'Карты мыслей',
  'export.selectAll': 'Выбрать все',
  'export.clearAll': 'Снять выбор',
  'export.noBoards': 'Нет досок',
  'export.noMindmaps': 'Нет карт мыслей',
  'export.selected': 'Выбрано: {count}',
  'export.nothingSelected': 'Выберите хотя бы одну доску или карту мыслей',
  'export.confirm': 'Экспортировать',

  // Sync
  'sync.section': 'Синхронизация',
  'sync.provider': 'Сервис синхронизации',
  'sync.providerGithub': 'GitHub Gist',
  'sync.providerGitlab': 'GitLab Snippet',
  'sync.githubToken': 'Токен GitHub',
  'sync.githubTokenPlaceholder': 'ghp_… или github_pat_…',
  'sync.githubTokenSavedPlaceholder': 'Токен сохранён — оставьте пустым, чтобы не менять',
  'sync.githubTokenHint':
    'Личный токен доступа GitHub с правом gist. Токен хранится только на этом компьютере.',
  'sync.githubTarget': 'ID gist',
  'sync.githubTargetPlaceholder': 'Оставьте пустым, чтобы создать новый gist',
  'sync.githubTargetHint':
    'Вставьте ID существующего gist или ссылку на него. Без ID при первой отправке будет создан новый приватный gist.',
  'sync.gitlabToken': 'Токен GitLab',
  'sync.gitlabTokenPlaceholder': 'glpat-…',
  'sync.gitlabTokenSavedPlaceholder': 'Токен сохранён — оставьте пустым, чтобы не менять',
  'sync.gitlabTokenHint':
    'Личный токен доступа GitLab с правом api. Токен хранится только на этом компьютере.',
  'sync.gitlabTarget': 'ID snippet',
  'sync.gitlabTargetPlaceholder': 'Оставьте пустым, чтобы создать новый snippet',
  'sync.gitlabTargetHint':
    'Вставьте ID существующего snippet или ссылку на него. Без ID при первой отправке будет создан новый приватный snippet.',
  'sync.gitlabUrl': 'Адрес GitLab',
  'sync.gitlabUrlPlaceholder': 'https://gitlab.com',
  'sync.gitlabUrlHint':
    'Корневой адрес сервера GitLab, например https://gitlab.com. Без пути к проекту или группе.',
  'sync.gitlabProject': 'Проект GitLab',
  'sync.gitlabProjectPlaceholder': 'group/project или ссылка на проект',
  'sync.gitlabProjectHint':
    'Путь проекта или ссылка на него, например https://gitlab.example.com/group/project. Snippet будет создан внутри проекта. Оставьте пустым для личного snippet.',
  'sync.push': 'Отправить в облако',
  'sync.pull': 'Загрузить из облака',
  'sync.clearToken': 'Очистить токен',
  'sync.clearTarget': 'Очистить ID',
  'sync.autoSync': 'Автосинхронизация',
  'sync.autoSyncHint':
    'Периодически отправлять текущие данные в выбранный сервис. Загрузка из облака остаётся ручной.',
  'sync.autoSyncInterval': 'Интервал автосинхронизации, минут',
  'sync.autoSyncIntervalHint':
    'От 1 до 1440 минут. Изменение сохраняется при потере фокуса.',
  'sync.pushSuccess': 'Данные отправлены в {provider}{url}.',
  'sync.lastSync': 'Последняя синхронизация: {time}',
  'sync.neverSynced': 'Синхронизация ещё не выполнялась.',
  'sync.errorTokenRequired': 'Укажите токен доступа.',
  'sync.errorTargetRequired': 'Укажите ID хранилища, чтобы загрузить данные.',
  'sync.errorUnauthorized': 'Сервис отклонил токен. Проверьте токен и его права.',
  'sync.errorNotFound': 'Хранилище не найдено. Проверьте ID.',
  'sync.errorEmpty': 'В хранилище нет файла с данными Kanban.',
  'sync.errorTooLarge': 'Файл в хранилище слишком большой.',
  'sync.errorInvalidData': 'Сервис вернул некорректные данные.',
  'sync.errorNetwork': 'Не удалось связаться с сервисом. Проверьте подключение к интернету.',
  'sync.errorUnknown': 'Ошибка синхронизации.',
  'confirm.syncPush.title': 'Отправить данные в облако?',
  'confirm.syncPush.message':
    'Файл в хранилище «{targetId}» ({provider}) будет заменён текущими досками, картами мыслей и настройками. Данные из других устройств будут перезаписаны.',

  // Hotkeys
  'hotkey.undo': 'Отменить последнее действие',
  'hotkey.redo': 'Повторить действие',
  'hotkey.search': 'Перейти к поиску по доске',
  'hotkey.escape': 'Закрыть диалог или отменить перетаскивание',
  'hotkey.mmAddChild': 'Добавить дочерний узел',
  'hotkey.mmAddSibling': 'Добавить соседний узел',
  'hotkey.mmEdit': 'Редактировать выбранный узел',
  'hotkey.mmToggle': 'Свернуть или развернуть ветвь',
  'hotkey.mmDelete': 'Удалить выбранную ветвь',
  'hotkey.mmNavigate': 'Перемещаться по узлам',

  // Options
  'theme.light': 'Светлая',
  'theme.dark': 'Тёмная',
  'theme.system': 'Системная',
  'density.comfortable': 'Комфортная',
  'density.compact': 'Компактная',
  'background.default': 'По умолчанию',
  'background.aurora': 'Аврора',
  'background.sunset': 'Закат',
  'background.ocean': 'Океан',
  'background.forest': 'Лес',
  'background.mono': 'Моно',
  'language.ru': 'Русский',
  'language.en': 'English',

  // Priorities
  'priority.none': 'Без приоритета',
  'priority.low': 'Низкий',
  'priority.medium': 'Средний',
  'priority.high': 'Высокий',
  'priority.urgent': 'Срочный',

  // Relative dates
  'due.today': 'Сегодня',
  'due.tomorrow': 'Завтра',
  'due.yesterday': 'Вчера',

  // Sort
  'sort.manual': 'Вручную',
  'sort.priority': 'По приоритету',
  'sort.dueDate': 'По сроку',
  'sort.createdAt': 'По дате создания',
  'sort.title': 'По названию',

  // Default names for generated data
  'default.untitled': 'Без названия',
  'default.label': 'Метка',
  'default.column': 'Колонка',
  'default.branch': 'Ветвь',
  'default.boardTitle': 'Новая доска',
  'default.columnTitle': 'Новая колонка',
  'default.mindmapTitle': 'Новая карта',
  'default.copySuffix': ' (копия)',
  'default.newBranch': 'Новая ветвь',
  'default.centralTopic': 'Центральная тема',
  'default.idea1': 'Идея 1',
  'default.idea2': 'Идея 2',
  'default.idea3': 'Идея 3',
  'default.columnTodo': 'К выполнению',
  'default.columnInProgress': 'В работе',
  'default.columnDone': 'Готово',
  'default.labelDesign': 'Дизайн',
  'default.labelDevelopment': 'Разработка',
  'default.labelTesting': 'Тестирование',
  'default.labelDocumentation': 'Документация',
  'default.labelBug': 'Баг',

  // Demo content
  'demo.productLaunch': 'Запуск продукта',
  'demo.boardDescription': 'Планирование релиза новой версии приложения',
  'demo.columnBacklog': 'Бэклог',
  'demo.columnReview': 'На проверке',
  'demo.research': 'Исследование',
  'demo.competitors': 'Конкуренты',
  'demo.userInterviews': 'Интервью с пользователями',
  'demo.marketAnalysis': 'Анализ рынка',
  'demo.prototype': 'Прототип',
  'demo.designSystem': 'Дизайн-система',
  'demo.landing': 'Лендинг',
  'demo.auth': 'Авторизация',
  'demo.mobileVersion': 'Мобильная версия',
  'demo.marketing': 'Маркетинг',
  'demo.promotionChannels': 'Каналы продвижения',
  'demo.budget': 'Бюджет',
  'demo.contentPlan': 'Контент-план',
  'demo.landingCopy': 'Тексты и структура',
  'demo.card1.title': 'Исследование конкурентов',
  'demo.card1.description':
    'Собрать сильные и слабые стороны трёх основных конкурентов и выписать идеи, которые стоит перенять.',
  'demo.card1.check1': 'Выбрать конкурентов для анализа',
  'demo.card1.check2': 'Собрать скриншоты ключевых экранов',
  'demo.card1.check3': 'Подготовить короткую презентацию',
  'demo.card2.title': 'Прототип онбординга',
  'demo.card2.description':
    'Сделать кликабельный прототип первых трёх экранов знакомства с продуктом.',
  'demo.card2.check1': 'Структура экранов',
  'demo.card2.check2': 'Визуальный стиль',
  'demo.card2.check3': 'Проверка на пользователях',
  'demo.card3.title': 'Настроить CI/CD пайплайн',
  'demo.card3.description':
    'Автоматическая сборка, тесты и выкладка на тестовый стенд после каждого пуша в основную ветку.',
  'demo.card3.check1': 'Сборка приложения',
  'demo.card3.check2': 'Запуск тестов',
  'demo.card3.check3': 'Деплой на staging',
  'demo.card4.title': 'Тексты для лендинга',
  'demo.card4.description':
    'Заголовок, описание продукта и три преимущества. Тон — дружелюбный и по делу.',
  'demo.card5.title': 'Дизайн-система: кнопки и поля',
  'demo.card5.description':
    'Единые состояния для кнопок и полей ввода: обычное, наведение, фокус, отключено.',
  'demo.card5.check1': 'Цветовые токены',
  'demo.card5.check2': 'Кнопки',
  'demo.card5.check3': 'Поля ввода',
  'demo.card5.check4': 'Документация компонентов',
  'demo.card6.title': 'API авторизации',
  'demo.card6.description':
    'Регистрация, вход и восстановление пароля. Токены доступа с обновлением.',
  'demo.card6.check1': 'Схема данных',
  'demo.card6.check2': 'Эндпоинты регистрации и входа',
  'demo.card6.check3': 'Обновление токена',
  'demo.card6.check4': 'Тесты',
  'demo.card7.title': 'Проверить адаптивность вёрстки',
  'demo.card7.description':
    'Убедиться, что ключевые экраны корректно выглядят на ширине от 320 до 1920 пикселей.',
  'demo.card7.check1': 'Мобильные ширины',
  'demo.card7.check2': 'Планшеты и десктоп',
  'demo.card8.title': 'Сверстать главную страницу',
  'demo.card8.description': 'Главная страница с блоком преимуществ и призывом к действию.',
  'demo.card8.check1': 'Секция hero',
  'demo.card8.check2': 'Блок преимуществ',
  'demo.card8.check3': 'Подвал',
  'demo.card9.title': 'Согласовать логотип',
  'demo.card9.description': 'Финальный вариант логотипа согласован с командой и заказчиком.',

  // Filters (due date, checklist)
  'filters.due': 'Срок',
  'filters.dueAny': 'Любой',
  'filters.dueOverdue': 'Просрочено',
  'filters.dueToday': 'Сегодня',
  'filters.dueWeek': 'Ближайшая неделя',
  'filters.dueNoDate': 'Без срока',
  'filters.checklist': 'Чек-лист',
  'filters.checklistAny': 'Любой',
  'filters.checklistIncomplete': 'Есть невыполненные',
  'filters.checklistComplete': 'Все выполнены',

  // Archive
  'board.archive': 'Архив',
  'board.archiveWithCount': 'Архив ({count})',
  'card.archive': 'В архив',
  'archive.title': 'Архив карточек',
  'archive.hint': 'Все архивные карточки доски. Старые скрываются из колонки «Архив», но остаются здесь, пока вы их не удалите.',
  'archive.empty': 'Архив пуст',
  'archive.restore': 'Восстановить',
  'archive.delete': 'Удалить навсегда',
  'archive.inColumn': 'Колонка: {title}',
  'archive.columnTitle': 'Архив',
  'archive.columnEmpty': 'Архив пуст. Перетащите сюда карточку или выберите «В архив» в её меню.',
  'archive.open': 'Открыть архив',
  'archive.hiddenCount': 'Старых карточек скрыто: {count}',
  'archive.archivedAt': 'В архиве с {date}',

  // Command palette
  'palette.title': 'Поиск по всему приложению',
  'palette.placeholder': 'Искать доски, карточки и узлы карт…',
  'palette.empty': 'Начните вводить запрос',
  'palette.noResults': 'Ничего не найдено',
  'palette.boards': 'Доски',
  'palette.cards': 'Карточки',
  'palette.mindmaps': 'Карты мыслей',
  'palette.nodes': 'Узлы карт',
  'palette.hint': '↑↓ — выбрать, Enter — открыть, Esc — закрыть',
  'palette.openCard': 'Открыть',

  // Notifications
  'notify.dueTitle': 'Задача на сегодня',
  'notify.overdueTitle': 'Просроченная задача',
  'notify.dueBody': '«{title}» — {date}',
  'notify.overdueBody': '«{title}» — срок был {date}',
  'notify.reminderTitle': 'Напоминание о сроке',
  'notify.reminderBody': '«{title}» — срок {date}',
  'reminder.atDue': 'В момент срока',
  'reminder.min5': 'За 5 минут',
  'reminder.min15': 'За 15 минут',
  'reminder.min30': 'За 30 минут',
  'reminder.hour1': 'За 1 час',
  'reminder.hour2': 'За 2 часа',
  'reminder.day1': 'За 1 день',

  // Mindmap export & settings
  'mindmap.export': 'Экспорт',
  'mindmap.exportPng': 'Экспорт в PNG',
  'mindmap.exportSvg': 'Экспорт в SVG',
  'mindmap.exportFailed': 'Не удалось экспортировать карту',
  'mindmap.import': 'Импорт',
  'mindmap.importMarkdown': 'Импорт из Markdown',
  'mindmap.importOpml': 'Импорт из OPML',
  'mindmap.importFailed': 'Не удалось импортировать карту',
  'mindmap.importEmpty': 'В файле не найдено структуры для карты',
  'settings.dueNotifications': 'Напоминания о сроках',
  'settings.dueNotificationsHint':
    'Показывать системное уведомление, когда срок задачи наступает или уже прошёл.',
  'settings.archiveRetention': 'Хранение в архиве',
  'settings.archiveRetentionHint':
    'Карточки, которые лежат в архиве дольше этого срока, скрываются из колонки «Архив», но не удаляются — их можно найти в окне архива. 0 — не скрывать.',
  'settings.archiveRetentionUnit': 'дн.',

  // Main process
  'menu.edit': 'Правка',
  'menu.window': 'Окно',
  'ipc.invalidState': 'Некорректные данные состояния',
  'ipc.windowNotFound': 'Окно приложения не найдено',
  'ipc.invalidExport': 'Некорректные данные для экспорта',
  'ipc.exportDialogTitle': 'Экспорт данных',
  'ipc.importDialogTitle': 'Импорт данных',
  'ipc.fileTooLarge': 'Файл слишком большой для импорта'
} as const

export type TranslationKey = keyof typeof ru

const en: Record<TranslationKey, string> = {
  // Common
  'common.loading': 'Loading',
  'common.add': 'Add',
  'common.cancel': 'Cancel',
  'common.close': 'Close',
  'common.delete': 'Delete',
  'common.clear': 'Clear',
  'common.duplicate': 'Duplicate',
  'common.save': 'Save',

  // Titlebar
  'titlebar.workspaceMode': 'Workspace mode',
  'titlebar.kanbanTitle': 'Kanban boards',
  'titlebar.kanban': 'Kanban',
  'titlebar.mindmap': 'Mind maps',
  'titlebar.undo': 'Undo (Ctrl+Z)',
  'titlebar.redo': 'Redo (Ctrl+Shift+Z)',
  'titlebar.lightTheme': 'Light theme',
  'titlebar.darkTheme': 'Dark theme',
  'titlebar.settings': 'Settings',
  'titlebar.search': 'Search app (Ctrl+K)',

  // Sidebar
  'sidebar.mindmaps': 'Mind maps',
  'sidebar.boards': 'Boards',
  'sidebar.mindmapsList': 'Mind map list',
  'sidebar.boardsList': 'Board list',
  'sidebar.noMindmaps': 'No mind maps yet. Create the first one!',
  'sidebar.newMindmap': 'New mind map',
  'sidebar.noBoards': 'No boards yet. Create the first one!',
  'sidebar.newBoard': 'New board',
  'sidebar.localOnly': 'Data is stored locally',
  'sidebar.syncConfigured': '{provider} sync configured but never run',
  'sidebar.lastSyncPush': 'Last push to {provider}: {time}',
  'sidebar.lastSyncPull': 'Last pull from {provider}: {time}',

  // Board
  'board.titlePlaceholder': 'Board name',
  'board.titleLabel': 'Board name',
  'board.foundCount': 'found: {count}',
  'board.addColumnButton': 'Column',
  'board.duplicate': 'Duplicate board',
  'board.manageLabels': 'Manage labels',
  'board.delete': 'Delete board',
  'board.actions': 'Board actions',
  'board.searchPlaceholder': 'Search cards…',
  'board.searchLabel': 'Search cards',
  'board.clearSearch': 'Clear search',
  'board.labels': 'Labels',
  'board.reset': 'Reset',
  'board.emptyTitleNone': 'No boards yet',
  'board.emptyTitleSelect': 'Select a board',
  'board.emptyTextNone': 'Create your first board to start planning tasks.',
  'board.emptyTextSelect':
    'Select a board from the list on the left or create a new one in the sidebar.',
  'board.create': 'Create board',
  'board.noColumns': 'This board has no columns yet',
  'board.addColumn': 'Add column',

  // Column
  'column.countWithLimit': 'Cards in column: {total} of {limit} (WIP limit)',
  'column.count': 'Cards in column: {total}',
  'column.regionLabel': 'Column {title}',
  'column.moveLabel': 'Move column',
  'column.dragTitle': 'Drag column',
  'column.titlePlaceholder': 'Column name',
  'column.titleLabel': 'Column name',
  'column.wipLimit': 'WIP limit…',
  'column.color': 'Column color',
  'column.colorNone': 'No color',
  'column.colorGroup': 'Column color',
  'column.clear': 'Clear column',
  'column.delete': 'Delete column',
  'column.actions': 'Column actions',
  'column.emptyFiltered': 'No matching cards',
  'column.emptyDrop': 'Drag cards here or add a new one',
  'column.addCard': 'Add card',
  'column.sort': 'Sort',

  // Card composer
  'composer.placeholder': 'Enter card title…',
  'composer.aria': 'New card title',
  'composer.hint': 'Enter — add, Esc — close',

  // Card
  'card.priorityTitle': 'Priority: {label}',
  'card.dueTitle': 'Due: {date}',
  'card.checklistTitle': 'Checklist',
  'card.hasDescription': 'Has description',
  'card.open': 'Open',
  'card.actions': 'Card actions',
  'card.titlePlaceholder': 'Card title',
  'card.titleLabel': 'Card title',
  'card.inColumn': 'in column “{title}”',
  'card.subtitleFallback': 'Card',
  'card.description': 'Description',
  'card.descriptionPlaceholder': 'Add a detailed description…',
  'card.descriptionLabel': 'Card description',
  'card.checklist': 'Checklist',
  'card.checklistProgress': '{done} of {total}',
  'card.unmark': 'Unmark',
  'card.markDone': 'Mark as done',
  'card.itemPlaceholder': 'Checklist item',
  'card.itemLabel': 'Checklist item',
  'card.removeItem': 'Delete item',
  'card.newItemPlaceholder': 'New item…',
  'card.newItemLabel': 'New checklist item',
  'card.labels': 'Labels',
  'card.noLabel': 'No label',
  'card.noLabels': 'No labels on this board yet.',
  'card.manageLabels': 'Manage labels',
  'card.priority': 'Priority',
  'card.color': 'Card color',
  'card.colorNone': 'No color',
  'card.colorGroup': 'Card color',
  'card.due': 'Due date',
  'card.clearDue': 'Clear due date',
  'card.column': 'Column',
  'card.created': 'Created: {date}',
  'card.updated': 'Updated: {date}',
  'card.delete': 'Delete card',
  'card.related': 'Related cards',
  'card.noRelated': 'No related cards.',
  'card.addRelation': 'Add relation',
  'card.removeRelation': 'Remove',
  'card.editTab': 'Edit',
  'card.previewTab': 'Preview',
  'card.detailsTab': 'Details',
  'card.commentsTab': 'Comments',
  'card.comments': 'Comments',
  'card.noComments': 'No notes yet.',
  'card.commentPlaceholder': 'Add a note…',
  'card.commentLabel': 'Note text',
  'card.addComment': 'Add note',
  'card.deleteComment': 'Delete note',
  'card.dueTime': 'Due time',
  'card.clearDueTime': 'Clear time',
  'card.reminder': 'Reminder',

  // Filters
  'filters.title': 'Filters',
  'filters.labels': 'Labels',
  'filters.noLabels': 'No labels on this board yet',
  'filters.priority': 'Priority',
  'filters.reset': 'Reset filters',

  // Labels
  'labels.namePlaceholder': 'Label name',
  'labels.nameLabel': 'Label name',
  'labels.colorGroup': 'Label color',
  'labels.colorAria': 'Color {color}',
  'labels.delete': 'Delete label',
  'labels.title': 'Board labels',
  'labels.hint': 'Labels help group cards and find them faster with filters.',
  'labels.newPlaceholder': 'New label name',
  'labels.newLabel': 'New label name',
  'labels.newColorGroup': 'New label color',
  'labels.empty': 'No labels on this board yet. Add the first label above.',

  // WIP limit
  'wip.error': 'Enter an integer greater than 0 or leave the field empty.',
  'wip.title': 'WIP limit',
  'wip.description':
    'Maximum number of cards in the column “{title}”. Leave the field empty to remove the limit.',
  'wip.label': 'Card limit',
  'wip.placeholder': 'No limit',
  'wip.hint':
    'Currently in the column: {cards}. Exceeding the limit is highlighted but does not block work.',

  // Confirm dialogs
  'confirm.deleteCard.title': 'Delete card?',
  'confirm.deleteCard.message':
    'The card “{title}” will be deleted. You can undo this action with Ctrl+Z.',
  'confirm.clearColumn.title': 'Clear column?',
  'confirm.clearColumn.message':
    '{cards} will be deleted from the column “{title}”. You can undo this action with Ctrl+Z.',
  'confirm.deleteColumn.title': 'Delete column?',
  'confirm.deleteColumn.message':
    'The column “{title}” and {cards} in it will be deleted. You can undo this action with Ctrl+Z.',
  'confirm.deleteBoard.title': 'Delete board?',
  'confirm.deleteBoard.message':
    'The board “{title}” and {cards} on it will be deleted. You can undo this action with Ctrl+Z.',
  'confirm.deleteBranch.title': 'Delete branch?',
  'confirm.deleteBranch.message':
    'The branch “{title}” and {nodes} in it will be deleted. You can undo this action with Ctrl+Z.',
  'confirm.deleteMindmap.title': 'Delete mind map?',
  'confirm.deleteMindmap.message':
    'The mind map “{title}” will be deleted. You can undo this action with Ctrl+Z.',
  'confirm.import.title': 'Import data?',
  'confirm.import.message':
    'Boards to load: {boards}, mind maps: {mindmaps}. Current data and settings will be replaced. You can undo this action with Ctrl+Z.',

  // Mindmap
  'mindmap.titlePlaceholder': 'Map name',
  'mindmap.titleLabel': 'Map name',
  'mindmap.duplicate': 'Duplicate map',
  'mindmap.delete': 'Delete map',
  'mindmap.actions': 'Map actions',
  'mindmap.addChild': 'Child node',
  'mindmap.addSibling': 'Sibling',
  'mindmap.edit': 'Edit (F2)',
  'mindmap.doneBranch': 'Mark as done (together with descendants)',
  'mindmap.undoneBranch': 'Remove the done mark',
  'mindmap.expandBranchSpace': 'Expand branch (Space)',
  'mindmap.collapseBranchSpace': 'Collapse branch (Space)',
  'mindmap.flipSide': 'Move branch to the other side',
  'mindmap.deleteNode': 'Delete node (Delete)',
  'mindmap.branchColorGroup': 'Branch color',
  'mindmap.defaultColor': 'Default color',
  'mindmap.autoColor': 'Auto',
  'mindmap.layoutGroup': 'Map layout',
  'mindmap.layoutBalanced': 'Both sides',
  'mindmap.layoutRight': 'To the right',
  'mindmap.emptyTitleNone': 'No mind maps yet',
  'mindmap.emptyTitleSelect': 'Select a mind map',
  'mindmap.emptyTextNone': 'Create your first mind map to visualize ideas and plans.',
  'mindmap.emptyTextSelect':
    'Select a mind map from the list on the left or create a new one in the sidebar.',
  'mindmap.create': 'Create mind map',
  'mindmap.canvasAria': 'Mind map: {title}',
  'mindmap.hint': 'Wheel — zoom · Background — pan · Double-click — edit',
  'mindmap.zoomOut': 'Zoom out',
  'mindmap.zoomReset': 'Zoom 100%',
  'mindmap.zoomIn': 'Zoom in',
  'mindmap.fit': 'Fit map to window',
  'mindmap.nodeText': 'Node text',
  'mindmap.expandBranchCount': 'Expand branch ({count})',
  'mindmap.collapseBranch': 'Collapse branch',
  'mindmap.expand': 'Expand',
  'mindmap.collapse': 'Collapse',
  'mindmap.setLink': 'Add link',
  'mindmap.editLink': 'Edit link',
  'mindmap.openLink': 'Open link',
  'mindmap.linkPlaceholder': 'https://...',
  'mindmap.linkLabel': 'Link URL',

  // Settings
  'settings.title': 'Settings',
  'settings.appearance': 'Appearance',
  'settings.theme': 'Theme',
  'settings.themeGroup': 'Theme',
  'settings.accent': 'Accent color',
  'settings.accentGroup': 'Accent color',
  'settings.accentAria': 'Accent color {color}',
  'settings.background': 'Board background',
  'settings.backgroundGroup': 'Board background',
  'settings.density': 'Card density',
  'settings.densityGroup': 'Card density',
  'settings.language': 'Language',
  'settings.languageGroup': 'Interface language',
  'settings.behavior': 'Behavior',
  'settings.confirmDelete': 'Confirm deletion',
  'settings.confirmDeleteHint':
    'Ask for confirmation before deleting cards, columns, boards and mind map branches.',
  'settings.data': 'Data',
  'settings.export': 'Export',
  'settings.import': 'Import',
  'settings.exportSuccess': 'Data exported: {path}',
  'settings.exportError': 'Could not export data.',
  'settings.readError': 'Could not read the file.',
  'settings.invalidImport':
    'This file does not look like a Kanban export. Check that you selected the right file.',
  'settings.importError': 'Could not import data.',
  'settings.importSuccess': 'Data imported. Loaded {boards} and {mindmaps}.',
  'settings.dataHint':
    'All boards and mind maps are stored locally on this computer. Export saves the selected boards and mind maps to a JSON file; import replaces the current data and settings with the data from the file.',
  'settings.hotkeys': 'Keyboard shortcuts',
  'settings.hotkeysMindmaps': 'Mind maps',

  // Export dialog
  'export.title': 'Export data',
  'export.hint': 'Choose the boards and mind maps to save to a JSON file.',
  'export.boards': 'Boards',
  'export.mindmaps': 'Mind maps',
  'export.selectAll': 'Select all',
  'export.clearAll': 'Clear selection',
  'export.noBoards': 'No boards',
  'export.noMindmaps': 'No mind maps',
  'export.selected': 'Selected: {count}',
  'export.nothingSelected': 'Select at least one board or mind map',
  'export.confirm': 'Export',

  // Sync
  'sync.section': 'Sync',
  'sync.provider': 'Sync service',
  'sync.providerGithub': 'GitHub Gist',
  'sync.providerGitlab': 'GitLab Snippet',
  'sync.githubToken': 'GitHub token',
  'sync.githubTokenPlaceholder': 'ghp_… or github_pat_…',
  'sync.githubTokenSavedPlaceholder': 'Token saved — leave blank to keep it',
  'sync.githubTokenHint':
    'Personal GitHub access token with the gist scope. The token is stored only on this computer.',
  'sync.githubTarget': 'Gist ID',
  'sync.githubTargetPlaceholder': 'Leave blank to create a new gist',
  'sync.githubTargetHint':
    'Paste the ID of an existing gist or a link to it. Without an ID a new private gist is created on the first upload.',
  'sync.gitlabToken': 'GitLab token',
  'sync.gitlabTokenPlaceholder': 'glpat-…',
  'sync.gitlabTokenSavedPlaceholder': 'Token saved — leave blank to keep it',
  'sync.gitlabTokenHint':
    'Personal GitLab access token with the api scope. The token is stored only on this computer.',
  'sync.gitlabTarget': 'Snippet ID',
  'sync.gitlabTargetPlaceholder': 'Leave blank to create a new snippet',
  'sync.gitlabTargetHint':
    'Paste the ID of an existing snippet or a link to it. Without an ID a new private snippet is created on the first upload.',
  'sync.gitlabUrl': 'GitLab URL',
  'sync.gitlabUrlPlaceholder': 'https://gitlab.com',
  'sync.gitlabUrlHint':
    'GitLab server root URL, e.g. https://gitlab.com. Without a project or group path.',
  'sync.gitlabProject': 'GitLab project',
  'sync.gitlabProjectPlaceholder': 'group/project or project URL',
  'sync.gitlabProjectHint':
    'Project path or a link to it, e.g. https://gitlab.example.com/group/project. The snippet is created inside the project. Leave blank for a personal snippet.',
  'sync.push': 'Upload to cloud',
  'sync.pull': 'Download from cloud',
  'sync.clearToken': 'Clear token',
  'sync.clearTarget': 'Clear ID',
  'sync.autoSync': 'Auto-sync',
  'sync.autoSyncHint':
    'Periodically upload the current data to the selected service. Downloading from the cloud stays manual.',
  'sync.autoSyncInterval': 'Auto-sync interval, minutes',
  'sync.autoSyncIntervalHint': 'From 1 to 1440 minutes. The change is saved when the field loses focus.',
  'sync.pushSuccess': 'Data uploaded to {provider}{url}.',
  'sync.lastSync': 'Last sync: {time}',
  'sync.neverSynced': 'No sync has been performed yet.',
  'sync.errorTokenRequired': 'Enter an access token.',
  'sync.errorTargetRequired': 'Enter a storage ID to download data.',
  'sync.errorUnauthorized': 'The service rejected the token. Check the token and its scopes.',
  'sync.errorNotFound': 'Storage not found. Check the ID.',
  'sync.errorEmpty': 'The storage has no Kanban data file.',
  'sync.errorTooLarge': 'The file in the storage is too large.',
  'sync.errorInvalidData': 'The service returned invalid data.',
  'sync.errorNetwork': 'Could not reach the service. Check your internet connection.',
  'sync.errorUnknown': 'Sync failed.',
  'confirm.syncPush.title': 'Upload data to the cloud?',
  'confirm.syncPush.message':
    'The file in storage “{targetId}” ({provider}) will be replaced with the current boards, mind maps and settings. Data from other devices will be overwritten.',

  // Hotkeys
  'hotkey.undo': 'Undo last action',
  'hotkey.redo': 'Redo action',
  'hotkey.search': 'Go to board search',
  'hotkey.escape': 'Close dialog or cancel dragging',
  'hotkey.mmAddChild': 'Add child node',
  'hotkey.mmAddSibling': 'Add sibling node',
  'hotkey.mmEdit': 'Edit selected node',
  'hotkey.mmToggle': 'Collapse or expand branch',
  'hotkey.mmDelete': 'Delete selected branch',
  'hotkey.mmNavigate': 'Navigate between nodes',

  // Options
  'theme.light': 'Light',
  'theme.dark': 'Dark',
  'theme.system': 'System',
  'density.comfortable': 'Comfortable',
  'density.compact': 'Compact',
  'background.default': 'Default',
  'background.aurora': 'Aurora',
  'background.sunset': 'Sunset',
  'background.ocean': 'Ocean',
  'background.forest': 'Forest',
  'background.mono': 'Mono',
  'language.ru': 'Русский',
  'language.en': 'English',

  // Priorities
  'priority.none': 'No priority',
  'priority.low': 'Low',
  'priority.medium': 'Medium',
  'priority.high': 'High',
  'priority.urgent': 'Urgent',

  // Relative dates
  'due.today': 'Today',
  'due.tomorrow': 'Tomorrow',
  'due.yesterday': 'Yesterday',

  // Sort
  'sort.manual': 'Manual',
  'sort.priority': 'By priority',
  'sort.dueDate': 'By due date',
  'sort.createdAt': 'By creation date',
  'sort.title': 'By title',

  // Default names for generated data
  'default.untitled': 'Untitled',
  'default.label': 'Label',
  'default.column': 'Column',
  'default.branch': 'Branch',
  'default.boardTitle': 'New board',
  'default.columnTitle': 'New column',
  'default.mindmapTitle': 'New mind map',
  'default.copySuffix': ' (copy)',
  'default.newBranch': 'New branch',
  'default.centralTopic': 'Central topic',
  'default.idea1': 'Idea 1',
  'default.idea2': 'Idea 2',
  'default.idea3': 'Idea 3',
  'default.columnTodo': 'To do',
  'default.columnInProgress': 'In progress',
  'default.columnDone': 'Done',
  'default.labelDesign': 'Design',
  'default.labelDevelopment': 'Development',
  'default.labelTesting': 'Testing',
  'default.labelDocumentation': 'Documentation',
  'default.labelBug': 'Bug',

  // Demo content
  'demo.productLaunch': 'Product launch',
  'demo.boardDescription': 'Planning the release of a new version of the app',
  'demo.columnBacklog': 'Backlog',
  'demo.columnReview': 'In review',
  'demo.research': 'Research',
  'demo.competitors': 'Competitors',
  'demo.userInterviews': 'User interviews',
  'demo.marketAnalysis': 'Market analysis',
  'demo.prototype': 'Prototype',
  'demo.designSystem': 'Design system',
  'demo.landing': 'Landing page',
  'demo.auth': 'Authentication',
  'demo.mobileVersion': 'Mobile version',
  'demo.marketing': 'Marketing',
  'demo.promotionChannels': 'Promotion channels',
  'demo.budget': 'Budget',
  'demo.contentPlan': 'Content plan',
  'demo.landingCopy': 'Copy and structure',
  'demo.card1.title': 'Competitor research',
  'demo.card1.description':
    'Gather the strengths and weaknesses of the three main competitors and note ideas worth adopting.',
  'demo.card1.check1': 'Pick competitors to analyze',
  'demo.card1.check2': 'Capture screenshots of key screens',
  'demo.card1.check3': 'Prepare a short presentation',
  'demo.card2.title': 'Onboarding prototype',
  'demo.card2.description':
    'Build a clickable prototype of the first three onboarding screens.',
  'demo.card2.check1': 'Screen structure',
  'demo.card2.check2': 'Visual style',
  'demo.card2.check3': 'User testing',
  'demo.card3.title': 'Set up CI/CD pipeline',
  'demo.card3.description':
    'Automatic build, tests and deployment to staging after every push to the main branch.',
  'demo.card3.check1': 'Build the app',
  'demo.card3.check2': 'Run tests',
  'demo.card3.check3': 'Deploy to staging',
  'demo.card4.title': 'Landing page copy',
  'demo.card4.description':
    'Headline, product description and three benefits. Friendly, to-the-point tone.',
  'demo.card5.title': 'Design system: buttons and inputs',
  'demo.card5.description':
    'Consistent states for buttons and inputs: default, hover, focus, disabled.',
  'demo.card5.check1': 'Color tokens',
  'demo.card5.check2': 'Buttons',
  'demo.card5.check3': 'Inputs',
  'demo.card5.check4': 'Component documentation',
  'demo.card6.title': 'Authentication API',
  'demo.card6.description':
    'Sign-up, sign-in and password recovery. Access tokens with refresh.',
  'demo.card6.check1': 'Data schema',
  'demo.card6.check2': 'Sign-up and sign-in endpoints',
  'demo.card6.check3': 'Token refresh',
  'demo.card6.check4': 'Tests',
  'demo.card7.title': 'Check responsive layout',
  'demo.card7.description':
    'Make sure key screens look right at widths from 320 to 1920 pixels.',
  'demo.card7.check1': 'Mobile widths',
  'demo.card7.check2': 'Tablets and desktop',
  'demo.card8.title': 'Build the landing page',
  'demo.card8.description': 'Home page with a benefits section and a call to action.',
  'demo.card8.check1': 'Hero section',
  'demo.card8.check2': 'Benefits section',
  'demo.card8.check3': 'Footer',
  'demo.card9.title': 'Approve the logo',
  'demo.card9.description': 'Final logo approved by the team and the client.',

  // Filters (due date, checklist)
  'filters.due': 'Due',
  'filters.dueAny': 'Any',
  'filters.dueOverdue': 'Overdue',
  'filters.dueToday': 'Today',
  'filters.dueWeek': 'Next 7 days',
  'filters.dueNoDate': 'No due date',
  'filters.checklist': 'Checklist',
  'filters.checklistAny': 'Any',
  'filters.checklistIncomplete': 'Has incomplete',
  'filters.checklistComplete': 'All done',

  // Archive
  'board.archive': 'Archive',
  'board.archiveWithCount': 'Archive ({count})',
  'card.archive': 'Archive',
  'archive.title': 'Card archive',
  'archive.hint': 'Every archived card on the board. Old cards disappear from the Archive column but stay here until you delete them.',
  'archive.empty': 'Archive is empty',
  'archive.restore': 'Restore',
  'archive.delete': 'Delete permanently',
  'archive.inColumn': 'Column: {title}',
  'archive.columnTitle': 'Archive',
  'archive.columnEmpty': 'Archive is empty. Drag a card here or choose “Archive” in its menu.',
  'archive.open': 'Open archive',
  'archive.hiddenCount': 'Old cards hidden: {count}',
  'archive.archivedAt': 'Archived {date}',

  // Command palette
  'palette.title': 'Search across the app',
  'palette.placeholder': 'Search boards, cards and mind map nodes…',
  'palette.empty': 'Start typing to search',
  'palette.noResults': 'No results found',
  'palette.boards': 'Boards',
  'palette.cards': 'Cards',
  'palette.mindmaps': 'Mind maps',
  'palette.nodes': 'Mind map nodes',
  'palette.hint': '↑↓ — select, Enter — open, Esc — close',
  'palette.openCard': 'Open',

  // Notifications
  'notify.dueTitle': 'Task due today',
  'notify.overdueTitle': 'Overdue task',
  'notify.dueBody': '“{title}” — {date}',
  'notify.overdueBody': '“{title}” — was due {date}',
  'notify.reminderTitle': 'Due reminder',
  'notify.reminderBody': '“{title}” — due {date}',
  'reminder.atDue': 'At due time',
  'reminder.min5': '5 minutes before',
  'reminder.min15': '15 minutes before',
  'reminder.min30': '30 minutes before',
  'reminder.hour1': '1 hour before',
  'reminder.hour2': '2 hours before',
  'reminder.day1': '1 day before',

  // Mindmap export & settings
  'mindmap.export': 'Export',
  'mindmap.exportPng': 'Export as PNG',
  'mindmap.exportSvg': 'Export as SVG',
  'mindmap.exportFailed': 'Failed to export the map',
  'mindmap.import': 'Import',
  'mindmap.importMarkdown': 'Import from Markdown',
  'mindmap.importOpml': 'Import from OPML',
  'mindmap.importFailed': 'Failed to import the map',
  'mindmap.importEmpty': 'No outline structure found in the file',
  'settings.dueNotifications': 'Due date reminders',
  'settings.dueNotificationsHint':
    'Show a system notification when a card is due today or overdue.',
  'settings.archiveRetention': 'Archive retention',
  'settings.archiveRetentionHint':
    'Cards kept in the archive longer than this disappear from the Archive column but are never deleted automatically — find them in the archive window. 0 disables hiding.',
  'settings.archiveRetentionUnit': 'days',

  // Main process
  'menu.edit': 'Edit',
  'menu.window': 'Window',
  'ipc.invalidState': 'Invalid state data',
  'ipc.windowNotFound': 'Application window not found',
  'ipc.invalidExport': 'Invalid export data',
  'ipc.exportDialogTitle': 'Export data',
  'ipc.importDialogTitle': 'Import data',
  'ipc.fileTooLarge': 'File is too large to import'
}

const messages: Record<Language, Record<TranslationKey, string>> = { ru, en }

export type TranslationParams = Record<string, string | number>

/** Returns the localized message for `key`, interpolating `{name}` params. */
export function translate(
  language: Language,
  key: TranslationKey,
  params?: TranslationParams
): string {
  const template = messages[language][key] ?? ru[key]
  if (!params) return template
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match
  )
}

export type PluralKey = 'card' | 'column' | 'board' | 'mindmap' | 'node' | 'branch'

interface PluralForms {
  one: string
  few: string
  many: string
  other: string
}

const plurals: Record<Language, Record<PluralKey, PluralForms>> = {
  ru: {
    card: { one: 'карточка', few: 'карточки', many: 'карточек', other: 'карточек' },
    column: { one: 'колонка', few: 'колонки', many: 'колонок', other: 'колонок' },
    board: { one: 'доска', few: 'доски', many: 'досок', other: 'досок' },
    mindmap: {
      one: 'карта мыслей',
      few: 'карты мыслей',
      many: 'карт мыслей',
      other: 'карт мыслей'
    },
    node: { one: 'узел', few: 'узла', many: 'узлов', other: 'узлов' },
    branch: { one: 'ветвь', few: 'ветви', many: 'ветвей', other: 'ветвей' }
  },
  en: {
    card: { one: 'card', few: 'cards', many: 'cards', other: 'cards' },
    column: { one: 'column', few: 'columns', many: 'columns', other: 'columns' },
    board: { one: 'board', few: 'boards', many: 'boards', other: 'boards' },
    mindmap: { one: 'mind map', few: 'mind maps', many: 'mind maps', other: 'mind maps' },
    node: { one: 'node', few: 'nodes', many: 'nodes', other: 'nodes' },
    branch: { one: 'branch', few: 'branches', many: 'branches', other: 'branches' }
  }
}

function pluralForm(language: Language, count: number): keyof PluralForms {
  const value = Math.abs(count)
  if (language === 'ru') {
    const mod100 = value % 100
    if (mod100 >= 11 && mod100 <= 19) return 'many'
    const mod10 = mod100 % 10
    if (mod10 === 1) return 'one'
    if (mod10 >= 2 && mod10 <= 4) return 'few'
    return 'many'
  }
  return value === 1 ? 'one' : 'other'
}

/** Formats a count with a correctly pluralized noun, e.g. `3 карточки` / `3 cards`. */
export function countLabel(language: Language, count: number, key: PluralKey): string {
  const forms = plurals[language][key]
  return `${count} ${forms[pluralForm(language, count)]}`
}

const PRIORITY_KEYS: Record<Priority, TranslationKey> = {
  none: 'priority.none',
  low: 'priority.low',
  medium: 'priority.medium',
  high: 'priority.high',
  urgent: 'priority.urgent'
}

const BACKGROUND_KEYS: Record<BoardBackground, TranslationKey> = {
  default: 'background.default',
  aurora: 'background.aurora',
  sunset: 'background.sunset',
  ocean: 'background.ocean',
  forest: 'background.forest',
  mono: 'background.mono'
}

const THEME_KEYS: Record<ThemeMode, TranslationKey> = {
  light: 'theme.light',
  dark: 'theme.dark',
  system: 'theme.system'
}

const DENSITY_KEYS: Record<Density, TranslationKey> = {
  comfortable: 'density.comfortable',
  compact: 'density.compact'
}

export function priorityLabel(language: Language, priority: Priority): string {
  return translate(language, PRIORITY_KEYS[priority])
}

export function backgroundLabel(language: Language, background: BoardBackground): string {
  return translate(language, BACKGROUND_KEYS[background])
}

export function themeLabel(language: Language, theme: ThemeMode): string {
  return translate(language, THEME_KEYS[theme])
}

export function densityLabel(language: Language, density: Density): string {
  return translate(language, DENSITY_KEYS[density])
}

/** Picks the closest supported language for a system locale (e.g. `ru-RU`). */
export function resolveLanguageFromLocale(locale: string | undefined): Language {
  return locale?.toLowerCase().startsWith('ru') ? 'ru' : 'en'
}
