import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * Host-половина бандла «Сохранение и восстановление сессии LLM».
 *
 * Единственная реализация операции живёт здесь: POST на сервер вывода
 * `${endpoint}/slots/${slot}?action=save|restore` с телом {"filename":"<имя>.bin"}.
 * Браузер не обращается к серверу вывода напрямую (у него нет CORS, и чужой Origin он
 * отклоняет) — он вызывает только собственный маршрут этого плагина на том же origin,
 * а маршрут выполняет запрос уже от имени Host.
 */

/** Точный путь маршрута на origin веб-интерфейса; его же зовёт клиентская половина. */
export const ROUTE = '/plugin/llm-slot-saver';

/** Маршрут списка сохранённых сессий: list, rename, delete и состояние диска. */
export const SESSIONS_ROUTE = '/plugin/llm-slot-saver/sessions';

const DEFAULT_ENDPOINT = 'http://127.0.0.1:8080';
const DEFAULT_SLOT = 0;
const DEFAULT_TIMEOUT_MS = 60000;
const DEFAULT_SESSIONS_DIR = 'C:\\Users\\user\\Documents\\Strata\\sessions';
const MAX_DETAIL_LENGTH = 800;
const MAX_BODY_BYTES = 8192;

const ACTIONS = new Set(['save', 'restore']);
const SESSION_ACTIONS = new Set(['list', 'rename', 'delete']);
const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8' };
// Те же правила, что у сервера вывода (serve/server_parts/core.py): имя должно остаться
// простым именем файла внутри каталога, иначе rename/delete уйдёт за его пределы.
const WINDOWS_DEVICES = new Set(['con', 'prn', 'aux', 'nul', 'conin$', 'conout$',
  ...['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => `com${n}`),
  ...['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => `lpt${n}`)]);

/**
 * Приводит ввод к одному виду: пробелы снимаются, расширение .bin добавляется, если
 * его нет. Пустое имя — не подстановка по умолчанию, а ошибка: имя выбирает пользователь.
 * Годность имени судит сам сервер вывода: он отвечает 400 с точной причиной
 * («filename must be a plain file name…»), и мы показываем её.
 */
function normalizeFilename(raw) {
	let name = typeof raw === 'string' ? raw.trim() : '';
	if (!name) return '';
	if (!/\.bin$/i.test(name)) name += '.bin';
	return name;
}

/** Текст ответа сервера вывода для показа пользователю: без концевых пробелов и без хвоста. */
function detail(value) {
	if (typeof value !== 'string') return '';
	const trimmed = value.trim();
	return trimmed.length > MAX_DETAIL_LENGTH ? `${trimmed.slice(0, MAX_DETAIL_LENGTH)}…` : trimmed;
}

/** Из тела ошибки достаётся message: сервер вывода отвечает {"error":{"message":...}}. */
function errorText(body) {
	if (!body) return '';
	try {
		const parsed = JSON.parse(body);
		const message = parsed?.error?.message ?? parsed?.message;
		if (typeof message === 'string' && message.trim()) return detail(message);
	} catch {
		// не JSON — показываем как есть
	}
	return detail(body);
}

/** Тело запроса с ограничением размера: маршрут принимает только короткий JSON. */
function readBody(request, limit = MAX_BODY_BYTES) {
	return new Promise((resolve, reject) => {
		const chunks = [];
		let size = 0;
		request.on('data', (chunk) => {
			size += chunk.length;
			if (size > limit) {
				reject(new Error('request body is too large'));
				return;
			}
			chunks.push(chunk);
		});
		request.once('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
		request.once('error', reject);
	});
}

/**
 * Почему строка не годится как простое имя файла внутри каталога сессий ('', если годится).
 * Возвращает текст на манер сервера вывода: его показывает интерфейс как есть.
 */
function nameProblem(raw) {
	const name = typeof raw === 'string' ? raw : '';
	if (!name.trim()) return 'must be a non-empty string';
	if (Buffer.byteLength(name, 'utf8') > 200) return 'is too long (at most 200 bytes)';
	if ([...name].some((char) => char.codePointAt(0) < 32 || char.codePointAt(0) === 127)) {
		return 'must not contain control characters';
	}
	if ([...name].some((char) => '/\\:*?"<>|'.includes(char))) {
		return 'must be a plain file name (no / \\ : * ? " < > |)';
	}
	if (name.startsWith('.')) return 'must not start with a dot';
	if (/[. ]$/.test(name)) return 'must not end with a dot or a space';
	if (WINDOWS_DEVICES.has(name.split('.')[0].trimEnd().toLowerCase())) return 'names a Windows device';
	return '';
}

/** Имя цели для переименования: то же правило расширения, что у кнопок сохранения. */
function targetName(raw) {
	const name = typeof raw === 'string' ? raw.trim() : '';
	if (!name) return '';
	return /\.bin$/i.test(name) ? name : `${name}.bin`;
}

/** Список файлов сессий: только обычные файлы, по свежести, с размером и временем. */
async function listSessions(dir) {
	const entries = await fs.readdir(dir, { withFileTypes: true });
	const sessions = [];
	for (const entry of entries) {
		if (!entry.isFile() || entry.name.startsWith('.')) continue;
		try {
			const info = await fs.stat(path.join(dir, entry.name));
			sessions.push({ name: entry.name, size: info.size, modified: info.mtime.toISOString() });
		} catch {
			// файл исчез между readdir и stat: показываем то, что осталось
		}
	}
	sessions.sort((a, b) => (a.modified < b.modified ? 1 : -1));
	return sessions;
}

/** Свободное и общее место на разделе, где лежит каталог сессий. */
async function diskState(dir) {
	const stats = await fs.statfs(dir);
	const count = (value) => (typeof value === 'bigint' ? Number(value) : Number(value ?? 0));
	const block = count(stats.bsize);
	return { free: count(stats.bavail) * block, total: count(stats.blocks) * block };
}

/** Переименование внутри каталога: источник должен существовать, цель — нет. */
async function renameSession(dir, rawFrom, rawTo) {
	const problem = nameProblem(rawFrom) || nameProblem(rawTo);
	if (problem) return { ok: false, code: 'bad-name', detail: `filename ${problem}` };
	const to = targetName(rawTo);
	const toProblem = nameProblem(to);
	if (toProblem) return { ok: false, code: 'bad-name', detail: `filename ${toProblem}` };
	const source = path.join(dir, rawFrom);
	const target = path.join(dir, to);
	try {
		await fs.access(source);
	} catch {
		return { ok: false, code: 'not-found', detail: `no saved session named ${rawFrom}` };
	}
	try {
		await fs.stat(target);
		return { ok: false, code: 'exists', detail: `a session named ${to} already exists` };
	} catch {
		// цели нет — можно переименовывать
	}
	await fs.rename(source, target);
	return { ok: true, action: 'rename', from: rawFrom, name: to };
}

/** Удаление одного файла сессии; имя не может выйти за каталог. */
async function deleteSession(dir, rawName) {
	const problem = nameProblem(rawName);
	if (problem) return { ok: false, code: 'bad-name', detail: `filename ${problem}` };
	try {
		await fs.unlink(path.join(dir, rawName));
	} catch (error) {
		if (error?.code === 'ENOENT') return { ok: false, code: 'not-found', detail: `no saved session named ${rawName}` };
		throw error;
	}
	return { ok: true, action: 'delete', name: rawName };
}

export const inject = ['webServer'];

export function apply(ctx, config = {}) {
	const endpoint = String(config?.endpoint ?? DEFAULT_ENDPOINT).replace(/\/+$/, '');
	const slot = Number.isInteger(config?.slot) ? config.slot : DEFAULT_SLOT;
	const timeoutMs = Number.isInteger(config?.timeoutMs) && config.timeoutMs > 0
		? config.timeoutMs
		: DEFAULT_TIMEOUT_MS;
	const sessionsDir = String(config?.sessionsDir ?? DEFAULT_SESSIONS_DIR);

	/**
	 * Та единственная операция, которую вызывают кнопки. Отвечает готовым к показу
	 * статусом либо явной причиной отказа; отдельной логики для других путей нет.
	 */
	async function requestSlot(action, rawFilename) {
		if (!ACTIONS.has(action)) return { ok: false, code: 'unknown-action' };
		const filename = normalizeFilename(rawFilename);
		if (!filename) return { ok: false, code: 'missing-filename' };

		const url = `${endpoint}/slots/${slot}?action=${action}`;
		let response;
		try {
			// Заголовок Origin не отправляется: сервер вывода считает запрос без Origin
			// «клиентом, который не браузер» и пропускает его; чужой Origin он отклоняет.
			response = await fetch(url, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ filename }),
				signal: AbortSignal.timeout(timeoutMs),
			});
		} catch (error) {
			const cause = error?.cause;
			const reason = [cause?.code, cause?.message || error?.message || error]
				.filter(Boolean)
				.join(': ');
			return { ok: false, code: 'unreachable', endpoint: url, detail: detail(reason) };
		}

		const body = await response.text().catch(() => '');
		if (!response.ok) {
			return { ok: false, code: 'http', action, filename, status: response.status, detail: errorText(body) };
		}
		return { ok: true, action, filename, status: response.status, detail: detail(body) };
	}

	ctx.effect(() => {
		// Форма handler, а не resource: ресурс отвечает только GET и HEAD (allow: GET, HEAD).
		const dispose = ctx.webServer.register({
			kind: 'exact',
			path: ROUTE,
			handler: async (request, response) => {
				const reply = (status, payload) => {
					response.writeHead(status, JSON_HEADERS);
					response.end(JSON.stringify(payload));
				};
				if (request.method !== 'POST') {
					reply(405, { ok: false, code: 'method-not-allowed' });
					return;
				}
				let payload;
				try {
					payload = JSON.parse(await readBody(request));
				} catch (error) {
					reply(400, { ok: false, code: 'bad-json', detail: detail(String(error?.message || error)) });
					return;
				}
				const result = await requestSlot(String(payload?.action ?? ''), payload?.filename);
				reply(result.ok ? 200 : 400, result);
			},
		});
		return dispose;
	}, 'llm-slot-saver: route');

	// Каталог сессий читает и меняет сам Host: страница знает только этот маршрут.
	ctx.effect(() => {
		const dispose = ctx.webServer.register({
			kind: 'exact',
			path: SESSIONS_ROUTE,
			handler: async (request, response) => {
				const reply = (status, payload) => {
					response.writeHead(status, JSON_HEADERS);
					response.end(JSON.stringify(payload));
				};
				if (request.method !== 'POST') {
					reply(405, { ok: false, code: 'method-not-allowed' });
					return;
				}
				let payload;
				try {
					payload = JSON.parse(await readBody(request));
				} catch (error) {
					reply(400, { ok: false, code: 'bad-json', detail: detail(String(error?.message || error)) });
					return;
				}
				const action = String(payload?.action ?? '');
				if (!SESSION_ACTIONS.has(action)) {
					reply(400, { ok: false, code: 'unknown-action' });
					return;
				}
				try {
					if (action === 'list') {
						const [sessions, disk] = await Promise.all([
							listSessions(sessionsDir),
							diskState(sessionsDir).catch((error) => ({ error: String(error?.code || error?.message || error) })),
						]);
						reply(200, { ok: true, action, dir: sessionsDir, sessions, disk });
						return;
					}
					const result = action === 'rename'
						? await renameSession(sessionsDir, payload?.from, payload?.to)
						: await deleteSession(sessionsDir, payload?.name);
					reply(result.ok ? 200 : 400, { ...result, dir: sessionsDir });
				} catch (error) {
					reply(500, {
						ok: false,
						code: 'filesystem',
						dir: sessionsDir,
						detail: detail([error?.code, error?.message].filter(Boolean).join(': ')),
					});
				}
			},
		});
		return dispose;
	}, 'llm-slot-saver: sessions route');
}
