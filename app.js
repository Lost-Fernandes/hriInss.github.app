// Consulta SRU no LexML buscando termos relacionados a INSS/Previdência
// Doc do LexML SRU/RSS: ver fontes citadas.
const lista = document.getElementById('lista');
const inputQ = document.getElementById('q');
const selTipo = document.getElementById('tipo');
const btnBuscar = document.getElementById('buscar');
const btnNoti = document.getElementById('ativarNoti');

function montarQuery() {
  // Palavras-chave base
  const base = '(INSS OR "Previdência Social" OR "Instituto Nacional do Seguro Social")';
  const q = inputQ.value ? ` AND (${inputQ.value})` : '';
  return `${base}${q}`;
}

// Heurística simples para classificar tipo pelo título
function tipoPorTitulo(t) {
  t = t.toLowerCase();
  if (t.includes('instrução normativa')) return 'Instrução Normativa';
  if (t.includes('portaria')) return 'Portaria';
  if (t.includes('lei')) return 'Lei';
  if (t.includes('decreto')) return 'Decreto';
  return 'Outro';
}

async function buscarLexML() {
  const query = montarQuery();
  // SRU v1.2: searchRetrieve; maximumRecords limita quantidade.
  const url = `https://www.lexml.gov.br/busca/SRU?operation=searchRetrieve&version=1.2&maximumRecords=30&query=${encodeURIComponent(query)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Falha ao consultar LexML');
  const xmlTxt = await res.text();
  const parser = new DOMParser();
  const xml = parser.parseFromString(xmlTxt, 'text/xml');

  const records = [...xml.getElementsByTagName('record')].map(r => {
    const title = r.querySelector('title, dc\\:title')?.textContent ?? 'Sem título';
    const link = r.querySelector('identifier, dc\\:identifier')?.textContent ?? '#';
    const date = r.querySelector('date, dc\\:date')?.textContent ?? '';
    return { title, link, date, tipo: tipoPorTitulo(title) };
  });

  // Filtro por tipo (opcional)
  const tipo = selTipo.value;
  const filtrados = tipo ? records.filter(x => x.tipo === tipo) : records;

  render(filtrados);
  notificarSeNovos(filtrados);
}

function render(items) {
  lista.innerHTML = '';
  if (!items.length) {
    lista.innerHTML = '<p>Nenhum resultado encontrado.</p>';
    return;
  }
  items.sort((a,b)=> (b.date||'').localeCompare(a.date||''));
  for (const it of items) {
    const el = document.createElement('article');
    el.className = 'card';
    el.innerHTML = `
      <h3>${it.title} <span class="badge">${it.tipo}</span></h3>
      <div class="meta">${it.date ? new Date(it.date).toLocaleDateString() : ''}</div>
      <a href="${it.link}" target="_blank" rel="noopener">Abrir</a>
    `;
    lista.appendChild(el);
  }
}

const STORAGE_KEY = 'ultimosLinks';
function notificarSeNovos(items) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const antigos = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  const atuais = items.map(i => i.link).filter(Boolean);
  const novos = atuais.filter(x => !antigos.includes(x)).slice(0, 3);
  if (novos.length) {
    new Notification('Novidades sobre INSS/Previdência', {
      body: 'Saíram novos atos/normas. Toque para ver.',
    });
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(atuais));
}

btnBuscar.addEventListener('click', buscarLexML);
btnNoti.addEventListener('click', async () => {
  if (!('Notification' in window)) return alert('Seu navegador não suporta notificações.');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') alert('Notificações não ativadas.');
});

window.addEventListener('load', buscarLexML);
