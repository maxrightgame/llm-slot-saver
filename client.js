window.__ModuleLoader__.load({
  id: '@local/llm-slot-saver',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    // Совпадает с ROUTE и SESSIONS_ROUTE из index.js: запросы идут только на origin веб-интерфейса.
    const ROUTE = '/plugin/llm-slot-saver';
    const SESSIONS_ROUTE = '/plugin/llm-slot-saver/sessions';
    // Один ключ для кнопки сайдбара и для панели: строка sidebar.panellist адресует панель с тем же id.
    const PANEL_KEY = 'llm-sessions';
    const NS = 'llm-slot-saver';
    const KNOWN_CODES = new Set([
      'http', 'unreachable', 'missing-filename', 'unknown-action', 'bad-json', 'method-not-allowed', 'network',
      'filesystem', 'bad-name', 'not-found', 'exists', 'unknown',
    ]);

    // Переключатель «Debug mode» живёт между перезагрузками страницы в localStorage,
    // как это делают и половины DSH: проверка доступа и try/catch обязательны.
    const DEBUG_KEY = 'llm-slot-saver:debug';

    function readDebug() {
      if (typeof localStorage === 'undefined') return false;
      try {
        return localStorage.getItem(DEBUG_KEY) === '1';
      } catch {
        return false;
      }
    }

    function writeDebug(on) {
      if (typeof localStorage === 'undefined') return;
      try {
        localStorage.setItem(DEBUG_KEY, on ? '1' : '0');
      } catch {
        // приватный режим браузера: настройка просто не сохранится
      }
    }

    // Имя файла помнится на свою сессию: ключевая строка та же, что у черновиков ввода в DSH.
    const NAME_KEY_PREFIX = 'llm-slot-saver:filename:';

    function nameKey(sessionId) {
      return NAME_KEY_PREFIX + (typeof sessionId === 'string' && sessionId ? sessionId : 'shared');
    }

    function readName(sessionId) {
      if (typeof localStorage === 'undefined') return '';
      try {
        const stored = localStorage.getItem(nameKey(sessionId));
        return typeof stored === 'string' ? stored : '';
      } catch {
        return '';
      }
    }

    function writeName(sessionId, value) {
      if (typeof localStorage === 'undefined') return;
      try {
        localStorage.setItem(nameKey(sessionId), value);
      } catch {
        // приватный режим браузера: имя просто не сохранится
      }
    }

    const DICTIONARIES = {
      en: {
        'title': 'LLM session',
        'label.file': 'File name',
        'placeholder': 'example',
        'action.save': 'Save LLM session',
        'action.restore': 'Restore LLM session',
        'busy.save': 'Saving...',
        'debug.label': 'Debug mode',
        'debug.hint': 'Also show the raw answer of the inference server after a successful operation',
        'trigger.hint': 'Save or restore the session slot of the inference server',
        'busy.restore': 'Restoring...',
        'ok.save': 'Saved {name} (HTTP {status})',
        'ok.restore': 'Restored {name} (HTTP {status})',
        'error.http': 'The inference server refused {name} (HTTP {status})',
        'error.unreachable': 'The inference server did not answer at {endpoint}',
        'error.unknown-action': 'Unknown action',
        'error.missing-filename': 'Enter a file name first',
        'error.bad-json': 'The plugin received a broken request',
        'error.method-not-allowed': 'The plugin route only accepts POST',
        'error.network': 'Harness is unreachable',
        'error.filesystem': 'File system error',
        'error.bad-name': 'Invalid file name',
        'error.not-found': 'That session is no longer there',
        'error.exists': 'That name is already taken',
        'error.unknown': 'The operation failed',
        'sidebar.label': 'LLM sessions',
        'panel.title': 'Saved LLM sessions',
        'panel.hint': 'Files of the directory the inference server saves to. Renaming and deleting change only these files.',
        'refresh': 'Refresh',
        'loading': 'Loading...',
        'empty': 'No saved sessions',
        'col.name': 'Name',
        'col.size': 'Size',
        'col.modified': 'Modified',
        'disk.free': 'Free',
        'disk.of': 'of',
        'disk.unknown': 'disk space unavailable',
        'action.rename': 'Rename',
        'action.delete': 'Delete',
        'action.confirm': 'Confirm delete',
        'action.apply': 'Apply',
        'action.cancel': 'Cancel',
        'status.renamed': 'Renamed to {name}',
        'status.deleted': 'Deleted {name}',
      },
      ru: {
        'title': 'Сессия LLM',
        'label.file': 'Имя файла',
        'placeholder': 'example',
        'action.save': 'Сохранить сессию LLM',
        'action.restore': 'Восстановить сессию LLM',
        'busy.save': 'Сохраняю...',
        'debug.label': 'Режим отладки',
        'debug.hint': 'Показывать и сырой ответ сервера вывода после успешной операции',
        'trigger.hint': 'Сохранить или восстановить слот сессии сервера вывода',
        'busy.restore': 'Восстанавливаю...',
        'ok.save': 'Сохранено {name} (HTTP {status})',
        'ok.restore': 'Восстановлено {name} (HTTP {status})',
        'error.http': 'Сервер вывода отклонил {name} (HTTP {status})',
        'error.unreachable': 'Сервер вывода не ответил по адресу {endpoint}',
        'error.unknown-action': 'Неизвестное действие',
        'error.missing-filename': 'Сначала введите имя файла',
        'error.bad-json': 'Плагин получил некорректный запрос',
        'error.method-not-allowed': 'Маршрут плагина принимает только POST',
        'error.network': 'Нет связи с Harness',
        'error.filesystem': 'Ошибка файловой системы',
        'error.bad-name': 'Недопустимое имя файла',
        'error.not-found': 'Этой сессии уже нет',
        'error.exists': 'Такое имя уже занято',
        'error.unknown': 'Операция не выполнена',
        'sidebar.label': 'Сессии LLM',
        'panel.title': 'Сохранённые сессии LLM',
        'panel.hint': 'Файлы каталога, куда сервер вывода сохраняет сессии. Переименование и удаление меняют только эти файлы.',
        'refresh': 'Обновить',
        'loading': 'Загружаю...',
        'empty': 'Сохранённых сессий нет',
        'col.name': 'Имя',
        'col.size': 'Размер',
        'col.modified': 'Изменён',
        'disk.free': 'Свободно',
        'disk.of': 'из',
        'disk.unknown': 'о месте на диске неизвестно',
        'action.rename': 'Переименовать',
        'action.delete': 'Удалить',
        'action.confirm': 'Подтвердить удаление',
        'action.apply': 'Применить',
        'action.cancel': 'Отмена',
        'status.renamed': 'Переименовано в {name}',
        'status.deleted': 'Удалено {name}',
      },
    };

    const CSS = `
.llmslot-seat { position: relative; display: inline-flex; }
.llmslot-trigger { display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 8px; border: 0; background: transparent; color: var(--dsw-alias-label-secondary, #999); font-family: inherit; font-size: 13px; font-weight: 500; line-height: 20px; border-radius: var(--dsw-radius-sm, 6px); cursor: pointer; }
.llmslot-trigger:hover { background: var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.12)); color: var(--dsw-alias-label-primary, #ddd); }
.llmslot-trigger[aria-expanded='true'] { background: var(--dsw-alias-interactive-bg-active, rgba(127,127,127,.18)); color: var(--dsw-alias-label-primary, #ddd); }
.llmslot-icon { flex: none; display: grid; place-items: center; }
.llmslot-pop { position: absolute; bottom: calc(100% + 8px); left: 0; z-index: 40; box-sizing: border-box; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; width: 344px; padding: 10px; font-size: 12px; color: var(--dsw-alias-label-secondary, #888); background: var(--dsw-specific-menu, #26262a); border: 1px solid var(--dsw-alias-border-l2, rgba(127,127,127,.35)); border-radius: var(--dsw-radius-md, 8px); box-shadow: var(--dsw-elevation-panel, 0 8px 24px rgba(0,0,0,.35)); }
.llmslot-field { display: flex; align-items: center; gap: 6px; width: 100%; }
.llmslot-input { flex: 1 1 auto; min-width: 0; height: 26px; padding: 0 8px; font-size: 12px; font-family: inherit; color: var(--dsw-alias-label-primary, #ddd); background: var(--dsw-alias-bg-layer-1, rgba(127,127,127,.08)); border: 1px solid var(--dsw-alias-border-l1, rgba(127,127,127,.3)); border-radius: 6px; outline: none; }
.llmslot-input:focus { border-color: var(--dsw-alias-brand-primary, #247bbf); }
.llmslot-input::placeholder { color: var(--dsw-alias-label-secondary, #999); opacity: 1; }
.llmslot-actions { display: flex; gap: 8px; width: 100%; }
.llmslot-button { height: 28px; padding: 0 8px; font-size: 12px; font-family: inherit; color: var(--dsw-alias-label-primary, #ddd); background: var(--dsw-alias-bg-layer-1, rgba(127,127,127,.08)); border: 1px solid var(--dsw-alias-border-l1, rgba(127,127,127,.3)); border-radius: 6px; cursor: pointer; }
.llmslot-button:hover:not(:disabled) { border-color: var(--dsw-alias-border-l2, rgba(127,127,127,.5)); }
.llmslot-button:disabled { opacity: .55; cursor: default; }
.llmslot-actions .llmslot-button { flex: 1 1 0; min-width: 0; text-align: center; }
.llmslot-debug { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; color: var(--dsw-alias-label-secondary, #999); cursor: pointer; user-select: none; }
.llmslot-debug input { width: 13px; height: 13px; margin: 0; accent-color: var(--dsw-alias-brand-primary, #247bbf); cursor: pointer; }
.llmslot-status { width: 100%; min-height: 16px; font-size: 12px; word-break: break-word; }
/* Диагностика: Debug mode обводит рамкой элемент плагина и его всплывающую панель. */
.llmslot-seat.llmslot-dbg, .llmslot-dbg .llmslot-pop { outline: 1px dashed #d8a13a; outline-offset: 1px; }
.llmslot-status-ok { color: var(--dsw-alias-state-success-primary, #3a9d5d); }
.llmslot-status-error { color: var(--dsw-alias-state-error-primary, #d64545); }
`;

    const join = (base, extra) => (extra ? `${base} — ${extra}` : base);

    /** Подстановка {name} и {status}: работает и если словарь уже подставлен, и если нет. */
    function fill(text, params) {
      if (!params) return text;
      return Object.keys(params).reduce(
        (acc, key) => acc.split(`{${key}}`).join(String(params[key] ?? '')),
        text,
      );
    }

    /**
     * Один текст результата: сначала смысл, потом текст сервера вывода.
     * Сырый JSON успешного ответа показывается только в режиме отладки; причины ошибок — всегда.
     */
    function describe(t, data, showRaw) {
      if (!data || typeof data !== 'object') return t('error.unknown');
      const detail = typeof data.detail === 'string' ? data.detail : '';
      if (data.ok) {
        return join(fill(t(`ok.${data.action}`), { name: data.filename, status: data.status }), showRaw ? detail : '');
      }
      const code = KNOWN_CODES.has(data.code) ? data.code : 'unknown';
      if (code === 'http') {
        return join(fill(t('error.http'), { name: data.filename, status: data.status }), detail);
      }
      if (code === 'unreachable') {
        return join(fill(t('error.unreachable'), { endpoint: data.endpoint || ROUTE }), detail);
      }
      return join(t(`error.${code}`), detail);
    }

    /** Размер файла как в проводнике: двоичные единицы, один знак после запятой до 100. */
    function formatBytes(value) {
      if (typeof value !== 'number' || !(value >= 0)) return '—';
      const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB'];
      let size = value;
      let unit = 0;
      while (size >= 1024 && unit < units.length - 1) {
        size /= 1024;
        unit += 1;
      }
      return `${size.toFixed(unit === 0 || size >= 100 ? 0 : 1)} ${units[unit]}`;
    }

    /** Время файла в местном формате страницы. */
    function formatDate(iso) {
      const date = new Date(iso);
      return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
    }

    function createPanel(t) {
      return function LlmSlotSaver(props) {
        // Имя файла своя у каждой сессии: sessionId приходит стандартным prop-ом слота,
        // а когда его нет (состояние без выбранной сессии) — общий ключ.
        const sessionId = typeof props?.sessionId === 'string' ? props.sessionId : '';
        const [nameOf, setNameOf] = React.useState(sessionId);
        const [filename, setFilename] = React.useState(() => readName(sessionId));
        if (sessionId !== nameOf) {
          setNameOf(sessionId);
          setFilename(readName(sessionId));
        }
        const [debug, setDebug] = React.useState(readDebug);
        const [busy, setBusy] = React.useState(null);
        const [result, setResult] = React.useState(null);
        const abortRef = React.useRef(null);
        const seatRef = React.useRef(null);
        const inputRef = React.useRef(null);
        const [open, setOpen] = React.useState(false);

        React.useEffect(() => () => abortRef.current?.abort(), []);

        // Панелька живёт над кнопкой, поэтому закрывается по Escape и по клику вне неё.
        React.useEffect(() => {
          if (!open) return undefined;
          inputRef.current?.focus();
          const onPointer = (event) => {
            if (!seatRef.current?.contains(event.target)) setOpen(false);
          };
          const onKey = (event) => {
            if (event.key === 'Escape') setOpen(false);
          };
          document.addEventListener('pointerdown', onPointer, true);
          document.addEventListener('keydown', onKey);
          return () => {
            document.removeEventListener('pointerdown', onPointer, true);
            document.removeEventListener('keydown', onKey);
          };
        }, [open]);

        const run = async (action) => {
          if (busy) return;
          setBusy(action);
          setResult(null);
          const controller = new AbortController();
          abortRef.current = controller;
          try {
            const response = await fetch(ROUTE, {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ action, filename }),
              signal: controller.signal,
            });
            const data = await response.json().catch(() => null);
            const shown = data || { ok: false, code: 'http', action, filename, status: response.status };
            setResult({ kind: shown.ok ? 'ok' : 'error', text: describe(t, shown, debug) });
          } catch (error) {
            if (controller.signal.aborted) return;
            setResult({ kind: 'error', text: join(t('error.network'), String(error?.message || error)) });
          } finally {
            if (abortRef.current === controller) abortRef.current = null;
            setBusy(null);
          }
        };

        const field = h('label', { className: 'llmslot-field' },
          h('span', null, t('label.file')),
          h('input', {
            className: 'llmslot-input',
            ref: inputRef,
            type: 'text',
            value: filename,
            placeholder: t('placeholder'),
            spellCheck: false,
            autoComplete: 'off',
            onChange: (event) => {
              setFilename(event.target.value);
              writeName(sessionId, event.target.value);
            },
          }),
        );

        const action = (name) => h('button', {
          type: 'button',
          className: 'llmslot-button',
          disabled: busy !== null,
          onClick: () => run(name),
        }, busy === name ? t(`busy.${name}`) : t(`action.${name}`));

        return h('div', {
          className: debug ? 'llmslot-seat llmslot-dbg' : 'llmslot-seat',
          ref: seatRef,
        },
          h('style', null, CSS),
          h('button', {
            type: 'button',
            className: 'llmslot-trigger',
            'aria-expanded': open,
            'aria-haspopup': 'dialog',
            title: t('trigger.hint'),
            onClick: () => setOpen((value) => !value),
          },
            h('svg', {
              className: 'llmslot-icon',
              viewBox: '0 0 16 16',
              width: 14,
              height: 14,
              fill: 'none',
              stroke: 'currentColor',
              strokeWidth: 1.3,
              'aria-hidden': true,
            },
              h('ellipse', { cx: 8, cy: 4, rx: 5, ry: 2 }),
              h('path', { d: 'M3 4v8c0 1.1 2.2 2 5 2s5-.9 5-2V4' }),
            ),
            t('title'),
          ),
          open ? h('div', { className: 'llmslot-pop', role: 'dialog', 'aria-label': t('title') },
            field,
            h('div', { className: 'llmslot-actions' }, action('save'), action('restore')),
            h('label', { className: 'llmslot-debug', title: t('debug.hint') },
              h('input', {
                type: 'checkbox',
                checked: debug,
                onChange: (event) => {
                  const on = event.target.checked;
                  setDebug(on);
                  writeDebug(on);
                },
              }),
              h('span', null, t('debug.label')),
            ),
            h('div', {
              className: `llmslot-status llmslot-status-${result ? result.kind : 'ok'}`,
              role: 'status',
              'aria-live': 'polite',
            }, result ? result.text : ''),
          ) : null,
        );
      };
    }

    // Стили панели: те же токены темы, что у панели под полем ввода; кнопка описана заново,
    // чтобы страница не зависела от того, смонтирован ли компонент в доке.
    const PANEL_CSS = `
.llmslot-page { display: flex; flex-direction: column; gap: 10px; padding: 16px 20px 28px; overflow: auto; color: var(--dsw-alias-label-primary, #ddd); font-size: 13px; }
.llmslot-page-head { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.llmslot-page-title { margin: 0; font-size: 17px; font-weight: 600; }
.llmslot-page-note { flex-basis: 100%; font-size: 12px; color: var(--dsw-alias-label-secondary, #999); }
.llmslot-page-dir { font-size: 12px; color: var(--dsw-alias-label-secondary, #999); overflow-wrap: anywhere; }
.llmslot-page-disk { margin-left: auto; font-size: 12px; color: var(--dsw-alias-label-secondary, #999); font-variant-numeric: tabular-nums; }
.llmslot-table { display: grid; gap: 1px; background: var(--dsw-alias-border-l1, rgba(127,127,127,.25)); border: 1px solid var(--dsw-alias-border-l1, rgba(127,127,127,.25)); border-radius: 8px; overflow: hidden; }
.llmslot-row { display: grid; grid-template-columns: minmax(0,1fr) 92px 156px 216px; gap: 10px; align-items: center; padding: 6px 10px; background: var(--dsw-alias-bg-layer-1, rgba(127,127,127,.06)); }
.llmslot-row-head { background: var(--dsw-alias-bg-layer-2, rgba(127,127,127,.12)); font-size: 12px; color: var(--dsw-alias-label-secondary, #999); }
.llmslot-cell-name { overflow-wrap: anywhere; }
.llmslot-cell-num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
.llmslot-cell-actions { display: flex; gap: 6px; justify-content: flex-end; }
.llmslot-empty { padding: 14px 10px; background: var(--dsw-alias-bg-layer-1, rgba(127,127,127,.06)); color: var(--dsw-alias-label-secondary, #999); }
.llmslot-page .llmslot-button { height: 24px; padding: 0 8px; font-size: 12px; font-family: inherit; color: var(--dsw-alias-label-primary, #ddd); background: var(--dsw-alias-bg-layer-1, rgba(127,127,127,.08)); border: 1px solid var(--dsw-alias-border-l1, rgba(127,127,127,.3)); border-radius: 6px; cursor: pointer; }
.llmslot-page .llmslot-button:hover:not(:disabled) { border-color: var(--dsw-alias-border-l2, rgba(127,127,127,.5)); }
.llmslot-page .llmslot-button:disabled { opacity: .55; cursor: default; }
.llmslot-page .llmslot-button-danger { color: var(--dsw-alias-state-error-primary, #d64545); }
.llmslot-page .llmslot-input { height: 24px; min-width: 0; padding: 0 6px; font-size: 12px; font-family: inherit; color: var(--dsw-alias-label-primary, #ddd); background: var(--dsw-alias-bg-layer-2, rgba(127,127,127,.12)); border: 1px solid var(--dsw-alias-border-l1, rgba(127,127,127,.3)); border-radius: 6px; }
.llmslot-page .llmslot-status { font-size: 12px; min-height: 16px; word-break: break-word; }
.llmslot-page .llmslot-status-ok { color: var(--dsw-alias-state-success-primary, #3a9d5d); }
.llmslot-page .llmslot-status-error { color: var(--dsw-alias-state-error-primary, #d64545); }
`;

    /** Значок в сайдбаре: слой ownerProps даёт размер и признак выбранной панели. */
    function createSessionsIcon() {
      return function SessionsIcon(props) {
        const size = typeof props.size === 'number' ? props.size : 20;
        return h('svg', {
          viewBox: '0 0 24 24',
          width: size,
          height: size,
          fill: 'none',
          stroke: props.active ? 'var(--dsw-alias-brand-primary, #247bbf)' : 'currentColor',
          'stroke-width': 1.7,
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
          'aria-hidden': true,
          focusable: 'false',
        },
          h('path', { d: 'M4.5 5.5h15v4.2h-15z' }),
          h('path', { d: 'M4.5 14.3h15v4.2h-15z' }),
          h('path', { d: 'M7.4 7.6h1.6M7.4 16.4h1.6' }),
        );
      };
    }

    /** Страница со списком файлов сессий: размер, время, переименование, удаление, место на диске. */
    function createSessionsPanel(t) {
      return function SessionsPanel() {
        const [payload, setPayload] = React.useState(null);
        const [busy, setBusy] = React.useState('list');
        const [notice, setNotice] = React.useState(null);
        const [editing, setEditing] = React.useState(null);
        const [confirming, setConfirming] = React.useState(null);
        const abortRef = React.useRef(null);
        const disposedRef = React.useRef(false);

        async function post(body) {
          const controller = new AbortController();
          abortRef.current = controller;
          try {
            const response = await fetch(SESSIONS_ROUTE, {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify(body),
              signal: controller.signal,
            });
            const data = await response.json().catch(() => null);
            return data || { ok: false, code: 'unknown', detail: `HTTP ${response.status}` };
          } finally {
            if (abortRef.current === controller) abortRef.current = null;
          }
        }

        const report = (data) => setNotice({ kind: data.ok ? 'ok' : 'error', text: describe(t, data) });

        async function load() {
          setBusy('list');
          try {
            const data = await post({ action: 'list' });
            if (data.ok) {
              setPayload(data);
              setNotice(null);
            } else {
              report(data);
            }
          } catch (error) {
            if (!disposedRef.current) {
              setNotice({ kind: 'error', text: join(t('error.network'), String(error?.message || error)) });
            }
          } finally {
            if (!disposedRef.current) setBusy(null);
          }
        }

        React.useEffect(() => {
          load();
          return () => {
            disposedRef.current = true;
            const controller = abortRef.current;
            if (controller) controller.abort();
          };
          // Один раз при входе на страницу; обновляет кнопка и каждая успешная операция.
        }, []);

        async function applyRename(from) {
          const to = editing.value.trim();
          if (!to || to === from) {
            setEditing(null);
            return;
          }
          setBusy('rename');
          try {
            const data = await post({ action: 'rename', from, to });
            if (data.ok) {
              setEditing(null);
              setNotice({ kind: 'ok', text: fill(t('status.renamed'), { name: data.name }) });
              await load();
            } else {
              report(data);
            }
          } catch (error) {
            setNotice({ kind: 'error', text: join(t('error.network'), String(error?.message || error)) });
          } finally {
            setBusy(null);
          }
        }

        async function remove(name) {
          if (confirming !== name) {
            setConfirming(name);
            return;
          }
          setConfirming(null);
          setBusy('delete');
          try {
            const data = await post({ action: 'delete', name });
            if (data.ok) {
              setNotice({ kind: 'ok', text: fill(t('status.deleted'), { name }) });
              await load();
            } else {
              report(data);
            }
          } catch (error) {
            setNotice({ kind: 'error', text: join(t('error.network'), String(error?.message || error)) });
          } finally {
            setBusy(null);
          }
        }

        const sessions = payload ? payload.sessions : [];
        const disk = payload ? payload.disk : null;
        const rows = [];

        rows.push(h('div', { className: 'llmslot-row llmslot-row-head', key: 'head' },
          h('span', null, t('col.name')),
          h('span', { className: 'llmslot-cell-num' }, t('col.size')),
          h('span', null, t('col.modified')),
          h('span', null),
        ));
        for (const session of sessions) {
          const editingThis = editing && editing.from === session.name;
          rows.push(h('div', { className: 'llmslot-row', key: session.name },
            editingThis
              ? h('input', {
                className: 'llmslot-input',
                type: 'text',
                value: editing.value,
                spellCheck: false,
                autoComplete: 'off',
                autoFocus: true,
                onChange: (event) => setEditing({ from: session.name, value: event.target.value }),
                onKeyDown: (event) => {
                  if (event.key === 'Enter') applyRename(session.name);
                  if (event.key === 'Escape') setEditing(null);
                },
              })
              : h('span', { className: 'llmslot-cell-name', title: session.name }, session.name),
            h('span', { className: 'llmslot-cell-num' }, formatBytes(session.size)),
            h('span', { className: 'llmslot-cell-num' }, formatDate(session.modified)),
            h('span', { className: 'llmslot-cell-actions' },
              editingThis
                ? h('button', {
                  type: 'button',
                  className: 'llmslot-button',
                  disabled: busy !== null,
                  onClick: () => applyRename(session.name),
                }, t('action.apply'))
                : h('button', {
                  type: 'button',
                  className: 'llmslot-button',
                  disabled: busy !== null || confirming !== null,
                  onClick: () => setEditing({ from: session.name, value: session.name }),
                }, t('action.rename')),
              editingThis
                ? h('button', {
                  type: 'button',
                  className: 'llmslot-button',
                  onClick: () => setEditing(null),
                }, t('action.cancel'))
                : h('button', {
                  type: 'button',
                  className: 'llmslot-button llmslot-button-danger',
                  disabled: busy !== null || confirming !== null && confirming !== session.name,
                  onClick: () => remove(session.name),
                }, confirming === session.name ? t('action.confirm') : t('action.delete')),
            ),
          ));
        }

        return h('div', { className: 'llmslot-page' },
          h('style', null, PANEL_CSS),
          h('div', { className: 'llmslot-page-head' },
            h('h1', { className: 'llmslot-page-title' }, t('panel.title')),
            h('button', {
              type: 'button',
              className: 'llmslot-button',
              disabled: busy !== null,
              onClick: () => load(),
            }, busy === 'list' ? t('loading') : t('refresh')),
            disk && typeof disk.free === 'number'
              ? h('span', { className: 'llmslot-page-disk' },
                `${t('disk.free')} ${formatBytes(disk.free)} ${t('disk.of')} ${formatBytes(disk.total)}`)
              : h('span', { className: 'llmslot-page-disk' }, t('disk.unknown')),
            h('span', { className: 'llmslot-page-note' }, t('panel.hint')),
            payload ? h('span', { className: 'llmslot-page-dir' }, payload.dir) : null,
          ),
          h('div', {
            className: `llmslot-status llmslot-status-${notice ? notice.kind : 'ok'}`,
            role: 'status',
            'aria-live': 'polite',
          }, notice ? notice.text : ''),
          busy === 'list' && !payload
            ? h('div', { className: 'llmslot-empty' }, t('loading'))
            : sessions.length === 0
              ? h('div', { className: 'llmslot-table' }, h('div', { className: 'llmslot-empty' }, t('empty')))
              : h('div', { className: 'llmslot-table' }, rows),
        );
      };
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => {
          const disposers = [
            ctx.locale.register(NS, 'en', DICTIONARIES.en),
            ctx.locale.register(NS, 'ru', DICTIONARIES.ru),
          ];
          return () => {
            for (const dispose of disposers) dispose();
          };
        }, 'llm-slot-saver: locale');

        const t = ctx.locale.bind(NS);
        const Panel = createPanel(t);
        // Место в строке инструментов ввода: карточка ввода не двигается, в отличие от центрированного ряда дока.
        ctx.slots.inject('conversation.input.left', () => ctx.slots.register({
          name: 'conversation.input.left',
          id: 'llm-slot-saver',
          order: 10,
          label: () => t('title'),
        }, Panel));

        // Панель занимает глобальный слот main, а строка сайдбара с тем же id даёт кнопку и подпись.
        const Icon = createSessionsIcon();
        const Sessions = createSessionsPanel(t);
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: PANEL_KEY,
        }, Sessions));
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: PANEL_KEY,
          order: 30,
          label: () => t('sidebar.label'),
        }, Icon));
      },
    };
  },
});
