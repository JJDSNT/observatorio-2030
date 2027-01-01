const $ = selector => document.querySelector(selector);
const views = [...document.querySelectorAll('.view')];
const links = [...document.querySelectorAll('nav a')];
const eventsContainer = $('#events');
const shareStatus = document.createElement('div');
shareStatus.className = 'share-status';
shareStatus.setAttribute('role', 'status');
shareStatus.setAttribute('aria-live', 'polite');
eventsContainer.before(shareStatus);
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
const formatDate = date => {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || '');
  return parts ? `${parts[3]}/${parts[2]}/${parts[1]}` : 'não confirmada';
};
let rendered = false;
function showView(name, preserveHash = false) {
  const selected = ['marcos', 'topicos', 'metodologia'].includes(name) ? name : 'marcos';
  views.forEach(view => view.classList.toggle('active', view.id === selected));
  links.forEach(link => link.classList.toggle('active', link.dataset.view === selected));
  if (!preserveHash && location.hash !== '#' + selected) history.replaceState(null, '', '#' + selected);
}
function route() {
  const hash = location.hash.slice(1);
  document.querySelectorAll('.event.targeted').forEach(event => event.classList.remove('targeted'));
  if (hash.startsWith('marco=')) {
    showView('marcos', true);
    if (!rendered) return;
    let id;
    try { id = decodeURIComponent(hash.slice('marco='.length)); } catch (_) { return; }
    const target = document.getElementById('marco-' + id);
    if (target) {
      const archive = target.closest('details.event-year');
      if (archive) archive.open = true;
      const disclosure = target.querySelector('details.event-disclosure');
      if (disclosure) disclosure.open = true;
      target.classList.add('targeted');
      requestAnimationFrame(() => target.scrollIntoView({block:'start'}));
    }
    return;
  }
  showView(hash || 'marcos');
}
links.forEach(link => link.addEventListener('click', event => {
  event.preventDefault();
  showView(link.dataset.view);
  $('main').scrollIntoView({behavior:'smooth',block:'start'});
}));
window.addEventListener('hashchange', route);
route();
async function load(path) {
  const response = await fetch(path, {cache:'no-store'});
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return response.json();
}
const shareIcon = '<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.7 10.7 6.6-4.1M8.7 13.3l6.6 4.1"/></svg>';
Promise.all([load('./data/topics.json'),load('./data/events.json')]).then(([topics,data]) => {
  $('#updated').textContent = data.updated ? 'Última revisão: ' + formatDate(data.updated) : 'Estrutura pronta · aguardando marcos avaliados';
  $('#topics').innerHTML = '<div class="topic-pair">' + topics.topics.map(topic => '<article class="topic"><h3>' + escapeHtml(topic.name) + '</h3><p>' + escapeHtml(topic.watch) + '</p></article>').join('') + '</div>';
  const sorted = [...data.events].sort((a,b) => String(b.published_at || b.date || '').localeCompare(String(a.published_at || a.date || '')));
  const eventYears = new Map();
  for (const item of sorted) {
    const publicationDate = String(item.published_at || item.date || '');
    const year = /^\d{4}-/.test(publicationDate) ? publicationDate.slice(0, 4) : 'Sem ano';
    if (!eventYears.has(year)) eventYears.set(year, []);
    eventYears.get(year).push(item);
  }
  const renderEvent = item => {
    const dates = [
      item.published_at ? 'Divulgado em ' + formatDate(item.published_at) : 'Divulgação original não confirmada',
      item.event_date && item.event_date !== item.published_at ? 'Ocorrido em ' + formatDate(item.event_date) : '',
    ].filter(Boolean).join(' · ');
    const sourceLink = (source, prefix = '') => typeof source?.url === 'string' && /^https?:\/\//i.test(source.url) ? '<a href="' + escapeHtml(source.url) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(prefix + (source.name || 'Consultar')) + '</a>' : '';
    const primarySource = sourceLink(item.source);
    const related = Array.isArray(item.related_sources) ? item.related_sources.map(entry => sourceLink(entry)).filter(Boolean) : [];
    const source = related.length ? '<p><strong>Referências:</strong></p><ul class="event-sources">' + [primarySource, ...related].filter(Boolean).map(link => '<li>' + link + '</li>').join('') + '</ul>' : primarySource ? '<p>' + sourceLink(item.source, 'Fonte: ') + '</p>' : '';
    const summary = String(item.summary ?? '').split(/\r?\n\s*\r?\n/).map(paragraph => '<p>' + escapeHtml(paragraph) + '</p>').join('');
    return '<article class="event" id="marco-' + escapeHtml(item.id) + '"><details class="event-disclosure"><summary class="event-title"><h3>' + escapeHtml(item.title) + '</h3></summary><div class="event-content"><span class="tag">' + escapeHtml(item.stage || item.status || 'Evidência em avaliação') + '</span><small>' + escapeHtml(dates) + '</small>' + summary + (item.barrier ? '<p><strong>Obstáculo enfrentado:</strong> ' + escapeHtml(item.barrier) + '</p>' : '') + (item.impact ? '<p><strong>Impacto na tese 2500:</strong> ' + escapeHtml(item.impact) + '</p>' : '') + (item.limitations ? '<p><strong>Limitações:</strong> ' + escapeHtml(item.limitations) + '</p>' : '') + source + '</div></details><button type="button" class="event-share" data-event-id="' + escapeHtml(item.id) + '" aria-label="Compartilhar marco" title="Compartilhar marco">' + shareIcon + '</button></article>';
  };
  eventsContainer.innerHTML = sorted.length ? [...eventYears.entries()].map(([year, group], index) => {
    const count = group.length + (group.length === 1 ? ' publicação' : ' publicações');
    return '<details class="event-year"' + (index === 0 ? ' open' : '') + '><summary class="event-year-summary"><span class="event-year-title">' + escapeHtml(year) + '</span><span class="event-year-count">' + escapeHtml(count) + '</span></summary><div class="event-year-items">' + group.map(renderEvent).join('') + '</div></details>';
  }).join('') : '<div class="empty">Nenhum marco publicado nesta linha ainda. As áreas de monitoramento já estão disponíveis.</div>';
  rendered = true;
  route();
}).catch(error => {
  console.error(error);
  eventsContainer.innerHTML = '<div class="empty">Não foi possível carregar os dados.</div>';
});
eventsContainer.addEventListener('click', async event => {
  const button = event.target.closest('button.event-share');
  if (!button) return;
  const url = new URL('./#marco=' + encodeURIComponent(button.dataset.eventId), location.href).href;
  const title = button.closest('.event')?.querySelector('h3')?.textContent || 'Observatório Saúde';
  try {
    if (navigator.share) { await navigator.share({title,url}); return; }
    if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(url);
    else {
      const input = document.createElement('textarea');
      input.value = url;
      input.style.position = 'fixed';
      input.style.opacity = '0';
      document.body.append(input);
      input.select();
      const copied = document.execCommand('copy');
      input.remove();
      if (!copied) throw new Error('copy unavailable');
    }
    shareStatus.textContent = 'Link do marco copiado.';
  } catch (error) {
    if (error.name !== 'AbortError') shareStatus.textContent = 'Não foi possível compartilhar o link.';
  }
});
