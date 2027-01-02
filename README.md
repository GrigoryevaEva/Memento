<div align="center">

# Memento

Интервальное повторение по кривой забывания Эббингауза.

**[memento.evagrigoryeva.ru](https://memento.evagrigoryeva.ru)**

<br />

<img src="docs/assets/screenshots/sections.png" alt="Memento — главный экран" width="100%" />

<br /><br />

Напоминания о повторениях можно получать через push-уведомления и подписку на календарь (Apple, Google и другие календари).

</div>

---

## Десктоп

<table>
  <tr>
    <td width="50%">
      <img src="docs/assets/screenshots/cards.png" alt="Карточки раздела" />
    </td>
    <td width="50%">
      <img src="docs/assets/screenshots/repetition.png" alt="Сессия повторения" />
    </td>
  </tr>
  <tr>
    <td align="center"><sub>Карточки и прогресс</sub></td>
    <td align="center"><sub>Сессия повторения</sub></td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/assets/screenshots/plan.png" alt="План и календарь" />
    </td>
    <td width="50%">
      <img src="docs/assets/screenshots/profile.png" alt="Профиль и настройки" />
    </td>
  </tr>
  <tr>
    <td align="center"><sub>План и календарь</sub></td>
    <td align="center"><sub>Профиль и настройки</sub></td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/assets/screenshots/sections-dark.png" alt="Тёмная тема" />
    </td>
    <td width="50%">
      <img src="docs/assets/screenshots/auth.png" alt="Экран входа" />
    </td>
  </tr>
  <tr>
    <td align="center"><sub>Тёмная тема</sub></td>
    <td align="center"><sub>Экран входа</sub></td>
  </tr>
</table>

## Мобильная версия

<table>
  <tr>
    <td width="20%">
      <img src="docs/assets/screenshots/mobile-sections.png" alt="Мобильная версия — разделы" />
    </td>
    <td width="20%">
      <img src="docs/assets/screenshots/mobile-cards.png" alt="Мобильная версия — карточки" />
    </td>
    <td width="20%">
      <img src="docs/assets/screenshots/mobile-repetition.png" alt="Мобильная версия — повторение" />
    </td>
    <td width="20%">
      <img src="docs/assets/screenshots/mobile-plan.png" alt="Мобильная версия — план" />
    </td>
    <td width="20%">
      <img src="docs/assets/screenshots/mobile-profile.png" alt="Мобильная версия — профиль" />
    </td>
  </tr>
  <tr>
    <td align="center"><sub>Разделы</sub></td>
    <td align="center"><sub>Карточки</sub></td>
    <td align="center"><sub>Повторение</sub></td>
    <td align="center"><sub>План</sub></td>
    <td align="center"><sub>Профиль</sub></td>
  </tr>
</table>

---

## Шкала интервалов

| Этапы | Интервалы повторения |
| :---: | :--- |
| **1 – 3** | 20 минут · 1 час · 8 часов |
| **4 – 7** | 1 день · 2 дня · 6 дней · 14 дней |
| **8 – 10** | 30 дней · 60 дней · 6 месяцев |
| **11 – 12** | 1 год · 2 года |

---

<details>
<summary><strong>Для разработчиков</strong></summary>

<br />

Vue 3 · TypeScript · Pinia · Vite

| Переменная | Обязательна | Описание |
| :--- | :---: | :--- |
| `VITE_API_BASE_URL` | Да | URL HTTP API бэкенда (например, `http://localhost:8000`) |
| `VITE_STATIC_BASE_URL` | Нет | Базовый путь статики (по умолчанию `/`) |

```bash
npm ci                 # установка зависимостей
npm run dev            # dev-сервер
npm test               # автотесты
npm run typecheck      # проверка типов
npm run lint           # линтер
npm run build          # production-сборка
```

Релизный процесс: [docs/RELEASING.md](docs/RELEASING.md).

</details>
