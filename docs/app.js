import { makePetition, methods, rights, storageData, subject, validTc } from './lib/petition.js';
import { deadlines, localToday, makeCalendar } from './lib/calendar.js';
import { exampleNotice, inspectNotice, topics } from './lib/notice.js';
import { makePrompt, readClaude } from './lib/claude.js';
import { aydinlatmaDosyasiOku } from './lib/notice-file.js';

const byId = id => document.getElementById(id);
const form = byId('form');
const field = name => form.elements.namedItem(name);
const steps = [...form.querySelectorAll('fieldset')];
const tabs = [...byId('steps').querySelectorAll('button')];
const remember = byId('remember');
const notice = byId('notice');
const storageKey = 'kvkk-basvuru-taslagi-form';
let current = 0;
let questions = [];
let fileRead = 0;

function append(parent, tag, text, className) {
  const item = document.createElement(tag);
  if (text) item.textContent = text;
  if (className) item.className = className;
  parent.append(item);
  return item;
}

function button(parent, text, action) {
  const item = append(parent, 'button', text, 'secondary');
  item.type = 'button';
  item.addEventListener('click', action);
  return item;
}

const checkboxes = Object.entries(rights).map(([key, [label]]) => {
  const row = append(byId('rights'), 'label', '', 'check');
  const box = append(row, 'input');
  box.type = 'checkbox';
  box.name = 'rights';
  box.value = key;
  append(row, 'span', `m.11 (${key}) · ${label}`);
  return box;
});

for (const [key, [label]] of Object.entries(methods)) {
  append(field('method'), 'option', label).value = key;
}

function model() {
  const data = Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, value.trim()]));
  data.rights = checkboxes.filter(box => box.checked).map(box => box.value);
  data.questions = questions;
  return data;
}

function status(message) { byId('status').textContent = message; }

function save(data) {
  try {
    if (remember.checked) localStorage.setItem(storageKey, JSON.stringify(storageData(data)));
    else localStorage.removeItem(storageKey);
    return true;
  } catch {
    status('Tarayıcı depolamasına erişilemedi.');
    return false;
  }
}

function restore() {
  try {
    const stored = localStorage.getItem(storageKey);
    if (!stored) return;
    const data = storageData(JSON.parse(stored) ?? {});
    field('title').value = data.title;
    checkboxes.forEach(box => { box.checked = data.rights.includes(box.value); });
    remember.checked = true;
  } catch {
    status('Tarayıcıdaki kayıt okunamadı.');
  }
}

function displayDate(value) {
  return value.split('-').reverse().join('.');
}

function render() {
  const data = model();
  byId('reason-label').hidden = !data.rights.includes('e');
  byId('foreign-group').hidden = !data.foreign;
  byId('tc-group').hidden = Boolean(data.foreign);
  const invalid = Boolean(!data.foreign && data.tc && !validTc(data.tc));
  field('tc').setAttribute('aria-invalid', String(invalid));
  byId('tc-status').textContent = invalid
    ? 'Kimlik numarası 11 hane veya kontrol hanesi denetiminden geçmedi. Taslağı yine de hazırlayabilirsiniz.' : '';
  byId('method-note').textContent = methods[data.method]?.[1] ?? '';
  byId('draft').textContent = makePetition({ ...data, date: displayDate(data.date ?? ''),
    membership: displayDate(data.membership ?? '') });
  if (!byId('prompt-panel').hidden) byId('prompt').value = makePrompt(notice.value, data);
  return data;
}

function showStep(index, focus = true) {
  current = index;
  steps.forEach((step, position) => { step.hidden = position !== index; });
  tabs.forEach((tab, position) => {
    if (position === index) tab.setAttribute('aria-current', 'step');
    else tab.removeAttribute('aria-current');
  });
  byId('previous').hidden = index === 0;
  byId('next').textContent = index === steps.length - 1 ? 'Taslağa git' : 'Devam et';
  if (focus) steps[index].querySelector('legend').focus();
}

tabs.forEach((tab, index) => tab.addEventListener('click', () => showStep(index)));
byId('previous').addEventListener('click', () => showStep(current - 1));
byId('next').addEventListener('click', () => {
  if (current + 1 < steps.length) showStep(current + 1);
  else byId('draft-heading').focus();
});
form.addEventListener('submit', event => event.preventDefault());
form.addEventListener('input', () => {
  const data = render();
  if (remember.checked) save(data);
});
remember.addEventListener('change', () => {
  if (save(model())) status(remember.checked ? 'Unvan ve talep seçimleri kaydedildi.' : 'Tarayıcıdaki kayıt silindi.');
});

function clearNoticeResults() {
  byId('findings').replaceChildren();
  byId('claude-results').replaceChildren();
  byId('response-status').textContent = '';
  byId('claude-status').textContent = '';
}

function resetView() {
  form.reset();
  field('date').value = localToday();
  questions = [];
  renderQuestions();
  notice.value = '';
  fileRead++;
  byId('notice-file-status').textContent = '';
  byId('claude-response').value = '';
  byId('prompt').value = '';
  byId('prompt-panel').hidden = true;
  byId('claude-import').open = false;
  byId('manual-copy').value = '';
  byId('copy-fallback').hidden = true;
  byId('applied').value = '';
  byId('received').value = '';
  clearNoticeResults();
  renderTracker();
  showStep(0);
}

byId('clear').addEventListener('click', () => {
  resetView();
  remember.checked = false;
  const removed = save(model());
  render();
  status(removed ? 'Form, inceleme ve tarayıcı kaydı temizlendi.' : 'Form temizlendi. Tarayıcı kaydı silinemedi.');
});

byId('example').addEventListener('click', () => {
  resetView();
  notice.value = exampleNotice;
  for (const { topic, value } of inspectNotice(exampleNotice)) {
    if (value) field(topic).value = value;
  }
  checkboxes.forEach(box => { box.checked = ['b', 'e'].includes(box.value); });
  field('reason').value = 'Kurgusal hesabımı kapattığım için, işleme şartları ortadan kalkan verilerin silinmesini istiyorum.';
  field('method').value = 'kep';
  const data = render();
  if (!remember.checked || save(data)) status('Kurgusal örnek dolduruldu. Göndermeden önce bilgileri değiştirin.');
});

function download(content, filename, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function copyDraft(text) {
  try {
    await navigator.clipboard.writeText(text);
    byId('copy-fallback').hidden = true;
    byId('manual-copy').value = '';
    status('Panoya kopyalandı.');
  } catch {
    byId('copy-fallback').hidden = false;
    const area = byId('manual-copy');
    area.value = text;
    area.focus();
    area.select();
    status('Panoya erişilemedi. Seçili metni elle kopyalayabilirsiniz.');
  }
}

byId('copy').addEventListener('click', () => copyDraft(byId('draft').textContent));
byId('copy-subject').addEventListener('click', () => copyDraft(subject));
byId('download').addEventListener('click', () => download(byId('draft').textContent, 'kvkk-basvuru-taslagi.txt', 'text/plain;charset=utf-8'));
byId('print').addEventListener('click', () => window.print());

function renderTracker() {
  const applied = byId('applied').value;
  const received = byId('received').value;
  const result = deadlines(applied, received);
  byId('calendar').disabled = !result;
  byId('deadlines').textContent = result
    ? `Cevap son günü: ${displayDate(result.response)}\nŞikâyet son tarihi${received ? '' : ' (cevap yoksa)'}: ${displayDate(result.complaint)}`
    : applied ? 'Tarihleri kontrol edin. Cevabı öğrendiğiniz tarih başvurudan önce olamaz.' : '';
}

['applied', 'received'].forEach(id => byId(id).addEventListener('input', renderTracker));
byId('calendar').addEventListener('click', () => {
  const content = makeCalendar(byId('applied').value, byId('received').value, new Date(), field('title').value);
  if (content) download(content, 'kvkk-takip.ics', 'text/calendar;charset=utf-8');
});

byId('notice-file').addEventListener('change', async event => {
  const file = event.target.files?.[0];
  if (!file) return;
  event.target.value = '';
  const fileStatus = byId('notice-file-status');
  const order = ++fileRead;
  fileStatus.textContent = 'Dosya okunuyor…';
  try {
    const { metin, atlananSayfa, kisaltildi } = await aydinlatmaDosyasiOku(file);
    if (order !== fileRead) return;
    if (notice.value.trim() && notice.value !== metin && !window.confirm('Alandaki metin dosyadaki metinle değiştirilsin mi?')) {
      fileStatus.textContent = 'Mevcut metin korundu.';
      return;
    }
    notice.value = metin;
    clearNoticeResults();
    render();
    fileStatus.textContent = 'Metin aktarıldı. Okunan metni kontrol edin, ardından “Çevrimdışı incele” düğmesine basın.'
      + (atlananSayfa ? ` Son ${atlananSayfa} sayfa atlandı.` : '')
      + (kisaltildi ? ' Metin 100.000 karaktere kısaltıldı.' : '');
  } catch (error) {
    if (order === fileRead) fileStatus.textContent = error.message;
  }
});

notice.addEventListener('input', () => {
  clearNoticeResults();
  render();
});
byId('inspect').addEventListener('click', () => {
  const parent = byId('findings');
  parent.replaceChildren();
  const findings = inspectNotice(notice.value);
  for (const { topic, quote, value } of findings) {
    const card = append(parent, 'article', '', 'finding');
    append(card, 'strong', `${topics[topic]} · aday`);
    append(card, 'blockquote', quote);
    if (value) {
      button(card, `${topics[topic]} alanına aktar`, () => {
        field(topic).value = value;
        const data = render();
        if (remember.checked) save(data);
        showStep(0);
        status(`${topics[topic]} adayı 1. adıma aktarıldı.`);
      });
    } else {
      append(card, 'p', `Bu cümle ${topics[topic].toLocaleLowerCase('tr')} konusundan söz ediyor. Bu konuda bilgi istemeyi düşünebilirsiniz.`);
    }
  }
  status(findings.length ? `${findings.length} aday bulgu gösteriliyor.` : 'Kural incelemesi aday bulgu üretmedi.');
});

byId('prepare').addEventListener('click', () => {
  if (!notice.value.trim()) {
    status('Önce yayımlanmış aydınlatma metnini yapıştırın.');
    notice.focus();
    return;
  }
  byId('prompt-panel').hidden = false;
  render();
  byId('prompt').focus();
});

byId('open-claude').addEventListener('click', async () => {
  const area = byId('prompt');
  try {
    await navigator.clipboard.writeText(area.value);
  } catch {
    area.focus();
    area.select();
    byId('claude-status').textContent = 'Panoya erişilemedi. Seçili istemi kopyalayıp Claude’da yeni bir sohbet açabilirsiniz.';
    return;
  }
  window.open('https://claude.ai/new', '_blank', 'noopener');
  byId('claude-status').textContent = 'İstem panoya kopyalandı. Yeni sekme açılmazsa Claude’da yeni bir sohbet açıp istemi yapıştırın.';
});

function renderQuestions() {
  const parent = byId('added');
  parent.replaceChildren();
  if (questions.length) append(parent, 'h3', 'Ek sorular');
  questions.forEach((question, index) => {
    const row = append(parent, 'div', '', 'finding');
    append(row, 'p', question);
    button(row, `${index + 1}. ek soruyu kaldır`, () => {
      questions.splice(index, 1);
      renderQuestions();
      render();
      byId('added').querySelector('button')?.focus();
      if (!questions.length) steps[1].querySelector('legend').focus();
    });
  });
}

byId('read-claude').addEventListener('click', () => {
  const parent = byId('claude-results');
  parent.replaceChildren();
  try {
    const result = readClaude(byId('claude-response').value, notice.value);
    append(parent, 'h3', 'Claude özeti');
    append(parent, 'p', result.summary, 'finding');
    for (const item of result.findings) {
      const card = append(parent, 'article', '', 'finding');
      append(card, 'strong', `${topics[item.konu]} · aday`);
      append(card, 'blockquote', item.alinti);
      append(card, 'p', item.aciklama);
    }
    if (result.questions.length) append(parent, 'h3', 'Önerilen ek sorular');
    result.questions.forEach(question => {
      const card = append(parent, 'div', '', 'finding');
      append(card, 'p', question);
      button(card, 'Dilekçeye ekle', () => {
        if (!questions.includes(question)) questions.push(question);
        renderQuestions();
        render();
        byId('response-status').textContent = 'Soru dilekçeye eklendi. Talepler adımında kaldırabilirsiniz.';
      });
    });
    byId('response-status').textContent = `${result.findings.length} bulgu gösterildi. ${result.discarded} bulgu elendi.`;
  } catch (error) {
    byId('response-status').textContent = error.message;
  }
});

field('date').value = localToday();
restore();
showStep(0, false);
render();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      status('Çevrimdışı kullanım bu tarayıcıda etkinleştirilemedi.');
    });
  });
}
