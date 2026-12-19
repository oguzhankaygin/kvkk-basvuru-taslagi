import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const docs = new URL('../docs/', import.meta.url);
const worker = readFileSync(new URL('sw.js', docs), 'utf8');

test('çevrimdışı dosya listesi yayımlanacak dosyaları kapsar', () => {
  const assets = [...worker.matchAll(/'\.\/([^']*)'/g)].map(match => match[1]);
  for (const file of ['', 'index.html', 'style.css', 'app.js', 'sw.js', 'manifest.webmanifest', 'ikon.svg',
    'ikon-192.png', 'ikon-512.png', 'lib/petition.js', 'lib/calendar.js', 'lib/notice.js', 'lib/claude.js', 'lib/notice-file.js']) {
    assert.ok(assets.includes(file), file);
  }
  for (const file of assets) {
    const url = new URL(file, docs);
    if (file.endsWith('.png') && !existsSync(url)) continue;
    assert.ok(existsSync(url), file);
    if (file.endsWith('.png')) {
      const image = readFileSync(url);
      const size = Number(/-(\d+)\.png$/.exec(file)[1]);
      assert.equal(image.readUInt32BE(16), size, file);
      assert.equal(image.readUInt32BE(20), size, file);
    }
  }
});

test('servis çalışanı eksik PNG ile kurulur ve GET için ağdan önbelleğe düşer', async () => {
  const handlers = {};
  const calls = [];
  let offline = false;
  const cache = {
    addAll: requests => calls.push(['required', requests.length]),
    add: async () => { throw new Error('PNG henüz yok'); },
    put: (request, response) => calls.push(['put', request.url, response.status]),
    match: (request, options) => {
      calls.push(['match', request.url, options.ignoreSearch]);
      return new Response('önbellek');
    },
  };
  runInNewContext(worker, {
    self: {
      location: { origin: 'https://test.example' },
      addEventListener: (type, callback) => { handlers[type] = callback; },
      skipWaiting: () => calls.push(['installed']),
      clients: { claim: () => calls.push(['claimed']) },
    },
    caches: {
      open: async name => {
        assert.equal(name, 'kvkk-basvuru-taslagi-v3');
        return cache;
      },
      keys: async () => ['kvkk-basvuru-taslagi-v3', 'kvkk-basvuru-taslagi-v2', 'other-v1'],
      delete: async name => calls.push(['delete', name]),
    },
    URL, Response,
    Request: class {
      constructor(path, options) { return new Request(new URL(path, 'https://test.example/site/'), options); }
    },
    fetch: async () => {
      if (offline) throw new Error('Çevrimdışı');
      return new Response('ağ');
    },
  });
  const dispatch = (type, request) => {
    let result;
    handlers[type]({ request, waitUntil: promise => { result = promise; }, respondWith: promise => { result = promise; } });
    return result;
  };
  await dispatch('install');
  await dispatch('activate');
  const url = 'https://test.example/site/?örnek=1';
  const get = new Request(url);
  assert.equal(await (await dispatch('fetch', get)).text(), 'ağ');
  offline = true;
  assert.equal(await (await dispatch('fetch', get)).text(), 'önbellek');
  assert.equal(dispatch('fetch', new Request(url, { method: 'POST' })), undefined);
  assert.equal(dispatch('fetch', new Request('https://other.example/')), undefined);
  assert.deepEqual(calls.slice(1), [
    ['installed'], ['delete', 'kvkk-basvuru-taslagi-v2'], ['claimed'],
    ['put', get.url, 200], ['match', get.url, true],
  ]);
});

test('vendor yoluna dönen HTML yanıtı önbelleğe yazılmaz, gerçek modül yazılır', async () => {
  const handlers = {};
  const puts = [];
  let type = 'text/html; charset=utf-8';
  runInNewContext(worker, {
    self: { location: { origin: 'https://test.example' }, addEventListener: (t, cb) => { handlers[t] = cb; } },
    caches: { open: async () => ({ put: request => puts.push(request.url) }) },
    URL, Response, Request,
    fetch: async () => new Response('x', { headers: { 'content-type': type } }),
  });
  const fetchOnce = async path => {
    let result;
    handlers.fetch({ request: new Request(`https://test.example/site/${path}`), respondWith: p => { result = p; } });
    await result;
  };
  await fetchOnce('lib/vendor/pdf.min.mjs');
  await fetchOnce('index.html');
  type = 'text/javascript';
  await fetchOnce('lib/vendor/pdf.min.mjs');
  assert.deepEqual(puts, ['https://test.example/site/index.html', 'https://test.example/site/lib/vendor/pdf.min.mjs']);
});
