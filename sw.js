const scopeUrl = new URL(self.registration.scope);
const scopePath = scopeUrl.pathname;
const virtualRoot = '/repo';

const virtualFiles = new Map();
let preparePromise = null;

function normalizePath(value) {
  const parts = [];
  for (const part of String(value).split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') parts.pop();
    else parts.push(part);
  }
  return `/${parts.join('/')}`;
}

function toVirtual(pathname) {
  const relative = pathname.startsWith(scopePath) ? pathname.slice(scopePath.length) : pathname.replace(/^\//, '');
  return `${virtualRoot}/${relative}`;
}

async function fetchText(relative) {
  const response = await fetch(new URL(relative, self.registration.scope), { cache: 'no-store' });
  if (!response.ok) throw new Error(`加载 ${relative} 失败：${response.status}`);
  return response.text();
}

async function gunzipBase64(text) {
  const binary = atob(text.trim());
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).text();
}

async function prepare() {
  if (!preparePromise) {
    preparePromise = (async () => {
      const targets = [
        'src/main.js',
        'src/preview.js',
        'src/package.js',
        'src/style.css',
        'carmodel-web-patch/vehicleColors.js',
      ];
      const contents = await Promise.all(targets.map((item) => fetchText(item)));
      targets.forEach((item, index) => virtualFiles.set(`${virtualRoot}/${item}`, contents[index]));

      const packed = await fetchText('carmodel-web-patch/apply-color-patch.mjs.gz.b64');
      let code = await gunzipBase64(packed);
      code = code
        .replace(/^import .*;\n?/gm, '')
        .replace(/import\.meta\.url/g, JSON.stringify(`${virtualRoot}/carmodel-web-patch/apply-color-patch.mjs`));

      const fsShim = {
        existsSync: (file) => virtualFiles.has(file),
        readFileSync: (file) => {
          if (!virtualFiles.has(file)) throw new Error(`文件不存在：${file}`);
          return virtualFiles.get(file);
        },
        writeFileSync: (file, value) => virtualFiles.set(file, value),
        copyFileSync: (from, to) => {
          if (!virtualFiles.has(from)) throw new Error(`文件不存在：${from}`);
          virtualFiles.set(to, virtualFiles.get(from));
        },
      };
      const pathShim = {
        join: (...parts) => normalizePath(parts.join('/')),
        dirname: (file) => file.slice(0, file.lastIndexOf('/')) || '/',
        resolve: (...parts) => normalizePath(parts.join('/')),
      };
      const processShim = {
        argv: ['node', 'apply-color-patch.mjs', virtualRoot],
        exit: (code) => { throw new Error(`patch exit ${code}`); },
      };
      const consoleShim = { log() {}, warn() {}, error() {} };
      new Function('fs', 'path', 'fileURLToPath', 'process', 'console', code)(
        fsShim,
        pathShim,
        () => `${virtualRoot}/carmodel-web-patch/apply-color-patch.mjs`,
        processShim,
        consoleShim,
      );
    })().catch((error) => {
      preparePromise = null;
      throw error;
    });
  }
  return preparePromise;
}

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== scopeUrl.origin) return;
  if (!url.pathname.startsWith(scopePath)) return;

  // 每次打开/刷新页面都重建虚拟补丁文件，避免仓库源码更新后仍使用旧缓存
  if (request.mode === 'navigate') {
    preparePromise = null;
    virtualFiles.clear();
    return;
  }

  const relative = url.pathname.slice(scopePath.length);
  // public 下的静态资源在仓库根目录的 public/ 子目录里
  if (/^(?:templates\/|basis\/|draco\/|logo\.svg$|favicon\.ico$)/.test(relative)) {
    event.respondWith(fetch(new URL(`public/${relative}`, self.registration.scope)));
    return;
  }

  const virtualPath = toVirtual(url.pathname);
  const handled = new Set([
    `${virtualRoot}/src/main.js`,
    `${virtualRoot}/src/preview.js`,
    `${virtualRoot}/src/package.js`,
    `${virtualRoot}/src/style.css`,
    `${virtualRoot}/src/vehicleColors.js`,
  ]);
  if (!handled.has(virtualPath)) return;
  event.respondWith((async () => {
    try {
      await prepare();
      const content = virtualFiles.get(virtualPath);
      if (content === undefined) return fetch(request);
      const type = virtualPath.endsWith('.css') ? 'text/css; charset=utf-8' : 'text/javascript; charset=utf-8';
      return new Response(content, { status: 200, headers: { 'Content-Type': type, 'Cache-Control': 'no-store' } });
    } catch (error) {
      console.error('color patch failed', error);
      return fetch(request);
    }
  })());
});
