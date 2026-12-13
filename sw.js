// Remonta arquivos grandes (index.pck, index.wasm) a partir de pedaços menores que couberam
// no limite de upload do GitHub, direto no navegador de quem visita a página. Não precisa
// juntar nada no PC: cada pedaço foi enviado como um arquivo separado para o mesmo repositório.
const PARTS = {
	'index.pck': { parts: ['index.pck.0', 'index.pck.1'], type: 'application/octet-stream' },
	'index.wasm': { parts: ['index.wasm.0', 'index.wasm.1'], type: 'application/wasm' },
};

self.addEventListener('install', (event) => {
	self.skipWaiting();
});

self.addEventListener('activate', (event) => {
	event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
	const url = new URL(event.request.url);
	const name = url.pathname.split('/').pop();
	const info = PARTS[name];
	if (!info) {
		return; // deixa passar normal
	}
	event.respondWith((async () => {
		const base = url.pathname.slice(0, url.pathname.length - name.length);
		const buffers = [];
		let total = 0;
		for (const partName of info.parts) {
			const resp = await fetch(base + partName, { credentials: 'same-origin' });
			if (!resp.ok) {
				throw new Error('falha ao buscar ' + partName + ': ' + resp.status);
			}
			const buf = await resp.arrayBuffer();
			buffers.push(buf);
			total += buf.byteLength;
		}
		const full = new Uint8Array(total);
		let offset = 0;
		for (const buf of buffers) {
			full.set(new Uint8Array(buf), offset);
			offset += buf.byteLength;
		}
		return new Response(full, {
			status: 200,
			headers: {
				'Content-Type': info.type,
				'Content-Length': String(total),
			},
		});
	})());
});
