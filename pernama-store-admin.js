(function () {
  const AUTH_KEY = 'perwiraKmsAuthSession';
  const MATERIALS_KEY = 'pernamaLearningMaterials';
  const ACTIVITY_KEY = 'pernamaLearningActivity';
  const KMS_SUGGESTIONS_IGNORED_KEY = 'pernamaKmsSuggestionsIgnored';
  let selectedId = null;
  let selectedFile = null;

  const defaultMaterials = [
    { id: 'login', title: 'Login', status: 'published', description: 'First-time login, OTP, forgot password and role-based access.', keywords: 'login otp forgot password remember me account locked role access', content: defaultContent('01', 'Login', 'Login covers first-time access, password reset enforcement, OTP verification, standard login and role-based navigation.') },
    { id: 'dashboard', title: 'Dashboard', status: 'published', description: 'Role-based dashboard metrics and order status actions.', keywords: 'dashboard order volume pending picked low stock revenue invalid pin', content: defaultContent('02', 'Dashboard', 'Dashboard gives users a centralised view of store performance, order history, latest order status and role-based analytics.') },
    { id: 'orders', title: 'Order Management', status: 'published', description: 'Direct, expired and cancelled orders with filters, exports and status updates.', keywords: 'order management direct orders expired cancelled filters export pin collected processing ready pickup', content: defaultContent('03', 'Order Management', 'Order Management allows users to search, filter, export and update order information across Direct Orders, Expired Orders and Cancelled Orders.') },
    { id: 'stores', title: 'Store Management', status: 'published', description: 'Store list, store details, calendar, operating hours and new store setup.', keywords: 'store management store id manager location calendar operating hours add store duplicate store code', content: defaultContent('04', 'Store Management', 'Store Management allows Admins and Store Managers to view, update and manage store information, store calendars and assigned users.') },
    { id: 'catalog', title: 'Product Catalog', status: 'published', description: 'Product list, SKU, category, import/export, add/edit and archive products.', keywords: 'product catalog sku product name category subcategory price import export archive draft active image jpg png', content: defaultContent('05', 'Product Catalog', 'Product Catalog allows Admin users to manage products, categories, subcategories, images, statuses and bulk import/export via Excel.') },
    { id: 'users', title: 'User Management', status: 'published', description: 'Create and manage users, roles, status, assigned store and duplicate emails.', keywords: 'user management admin store manager clerk add user duplicate email active inactive assigned store', content: defaultContent('06', 'User Management', 'User Management allows Admins and Store Managers to manage profiles, assigned roles, assigned stores and account statuses.') },
    { id: 'inventory', title: 'Inventory Management', status: 'published', description: 'Inventory search, filters, quantity update and SKU-based import/export.', keywords: 'inventory management sku stock quantity reserved available import export low stock price filter', content: defaultContent('07', 'Inventory Management', 'Inventory Management supports stock visibility, quantity updates, SKU matching, store selector and import/export activities.') },
    { id: 'analytics', title: 'Analytics', status: 'published', description: 'Charts for inventory availability, success rate, spend and best-selling products.', keywords: 'analytics dashboard inventory availability order success rate average customer spend best selling products', content: defaultContent('08', 'Analytics', 'Analytics provides visual store performance metrics such as completed orders, success rate, average customer spend and best-selling products.') },
    { id: 'audit', title: 'Audit Log', status: 'published', description: 'Chronological records of user actions for compliance and reporting.', keywords: 'audit log date timestamp user id username access level feature action export filter', content: defaultContent('09', 'Audit Log', 'Audit Log records user actions by date, user, role, feature and action to support transparency, compliance and reporting.') },
    { id: 'banner', title: 'Banner Hub', status: 'published', description: 'Upload and manage promotional banners for PERNAMA Shop.', keywords: 'banner hub promotion image jpg png 64mb 1200x300 header sidebar upload placement', content: defaultContent('10', 'Banner Hub', 'Banner Hub allows Admin users to upload, preview, place and publish promotional banners on the PERNAMA Shop frontend.') },
    { id: 'account', title: 'Account Management', status: 'published', description: 'Profile picture, name updates, locked contact fields and password change.', keywords: 'account management profile picture first name last name password change email phone locked', content: defaultContent('11', 'Account Management', 'Account Management lets users update profile details, profile image and password while keeping sensitive contact fields locked.') },
    { id: 'order-log', title: 'Order Log', status: 'published', description: 'Quick order lookup by valid Order ID and printable order details.', keywords: 'order log order id search submit print summary invalid order id', content: defaultContent('12', 'Order Log', 'Order Log provides quick access to order details by valid Order ID and supports printing or downloading order summaries.') },
    { id: 'support', title: 'Customer Support Scenarios', status: 'published', description: 'Common error messages and support actions across CMS modules.', keywords: 'support scenarios invalid password otp expired invalid pin no data access denied duplicate sku unsupported file format', content: defaultContent('13', 'Customer Support Scenarios', 'Support Scenarios summarise common issues, system messages and recommended actions for store support teams.') },
    { id: 'faq', title: 'Frequently Asked Questions', status: 'published', description: 'FAQ covering login, dashboard, orders, store, catalog, users and account management.', keywords: 'faq frequently asked questions login dashboard order management product catalog inventory analytics account management', content: defaultContent('14', 'Frequently Asked Questions', 'FAQ provides quick answers to common questions from PERNAMA CMS users across all major modules.') }
  ];

  function defaultContent(number, title, description) {
    return `<div class="section-head"><span>${number}</span><h2>${escapeHtml(title)}</h2></div><div class="personnel-card"><p>${escapeHtml(description)}</p><div class="personnel-module-list"><div><strong>Purpose</strong><p>Use this section as a learning reference for store personnel and support teams.</p></div><div><strong>Admin Note</strong><p>Edit this material in the PERNAMA Store Learning CMS before database integration.</p></div></div></div>`;
  }

  function $(id) { return document.getElementById(id); }
  function $all(sel, root) { return Array.from((root || document).querySelectorAll(sel)); }
  function read(key, fallback) { try { return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback)); } catch(e) { return fallback; } }
  function write(key, value) { localStorage.setItem(key, JSON.stringify(value)); }
  function escapeHtml(value) { return String(value || '').replace(/[&<>\"]/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch])); }
  function slug(value) { return String(value || 'material').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'material'; }
  function stripHtml(html) { const tmp = document.createElement('div'); tmp.innerHTML = html || ''; return tmp.textContent.replace(/\s+/g, ' ').trim(); }
  function now() { return new Date().toISOString(); }

  function getAuthSession() { try { return JSON.parse(sessionStorage.getItem(AUTH_KEY) || '{}'); } catch(e) { return {}; } }
  function clearAuthSession() { sessionStorage.removeItem(AUTH_KEY); sessionStorage.removeItem('perwiraKmsAdminLoggedIn'); }

  function protect() {
    if (!document.body.matches('[data-pernama-admin-protected="true"]')) return;
    const auth = getAuthSession();
    if (!auth.loggedIn || !['pernama-admin', 'admin'].includes(auth.role)) window.location.replace('index.html');
  }

  function getMaterials() {
    const saved = read(MATERIALS_KEY, []);
    const map = new Map(defaultMaterials.map(item => [item.id, item]));
    saved.forEach(item => { if (item && item.id) map.set(item.id, { ...(map.get(item.id) || {}), ...item }); });
    return Array.from(map.values());
  }
  function saveOne(material) {
    const saved = read(MATERIALS_KEY, []);
    const idx = saved.findIndex(item => item.id === material.id);
    if (idx >= 0) saved[idx] = material; else saved.unshift(material);
    write(MATERIALS_KEY, saved);
  }
  function addActivity(text) {
    const list = read(ACTIVITY_KEY, []);
    list.unshift({ text, at: now() });
    write(ACTIVITY_KEY, list.slice(0, 30));
    renderDashboard();
  }

  function switchPanel(panelName) {
    const target = panelName || 'dashboard';
    $all('.psa-nav button').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.dataset.panel === target);
    });
    $all('.psa-panel').forEach(function (panel) {
      panel.classList.toggle('is-active', panel.dataset.panel === target);
    });
    const activeBtn = document.querySelector('.psa-nav button.is-active');
    if ($('psaPageTitle') && activeBtn) $('psaPageTitle').textContent = activeBtn.textContent.trim();
  }

  function initTabs() {
    $all('.psa-nav button').forEach(btn => btn.addEventListener('click', function () {
      switchPanel(btn.dataset.panel);
    }));
  }

  function initThemeButton() {
    function applyTheme(theme) {
      const safe = theme === 'dark' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', safe);
      document.body.setAttribute('data-theme', safe);
      localStorage.setItem('perwiraStoreAdminTheme', safe);

      $all('.personnel-theme-toggle').forEach(function (btn) {
        const icon = btn.querySelector('span');
        const label = btn.querySelector('strong');
        if (icon) icon.textContent = safe === 'dark' ? '☾' : '☀';
        if (label) label.textContent = safe === 'dark' ? 'Dark' : 'Light';
        btn.setAttribute('aria-label', safe === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
        btn.classList.toggle('is-dark', safe === 'dark');
      });
    }

    applyTheme(localStorage.getItem('perwiraStoreAdminTheme') || 'light');

    // Use delegated click handling so the button still works even if the header is re-rendered.
    document.addEventListener('click', function (event) {
      const btn = event.target.closest('.personnel-theme-toggle');
      if (!btn) return;
      event.preventDefault();
      const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
      applyTheme(current === 'dark' ? 'light' : 'dark');
    });
  }

  function renderDashboard() {
    const materials = getMaterials();
    const stats = [
      ['Total Materials', materials.length],
      ['Published', materials.filter(m => m.status === 'published').length],
      ['Drafts', materials.filter(m => m.status === 'draft').length],
      ['Archived', materials.filter(m => m.status === 'archived').length]
    ];
    $('psaStats').innerHTML = stats.map(([label, val]) => `<div class="psa-stat"><span>${label}</span><strong>${val}</strong></div>`).join('');
    const activity = read(ACTIVITY_KEY, []);
    $('psaActivity').innerHTML = activity.length ? activity.map(item => `<div class="psa-list-item"><span>${escapeHtml(item.text)}</span><small>${new Date(item.at).toLocaleString()}</small></div>`).join('') : '<p>No activity yet.</p>';
  }

  function enhancedList() {
    const q = ($('psaMaterialSearch')?.value || '').toLowerCase().trim();
    const status = $('psaStatusFilter')?.value || 'all';
    return getMaterials().filter(m => {
      const text = [m.title, m.description, m.keywords, stripHtml(m.content)].join(' ').toLowerCase();
      return (!q || text.includes(q)) && (status === 'all' || m.status === status);
    }).sort((a,b) => String(a.title).localeCompare(String(b.title)));
  }

  function renderMaterialList() {
    const list = enhancedList();
    $('psaMaterialList').innerHTML = list.map(m => `<button class="psa-material-item ${m.id === selectedId ? 'is-active' : ''}" data-id="${escapeHtml(m.id)}" type="button"><strong>${escapeHtml(m.title)}</strong><span>${escapeHtml(m.status || 'draft')} · ${escapeHtml(m.description || 'No description')}</span></button>`).join('') || '<p>No materials found.</p>';
    $all('.psa-material-item').forEach(btn => btn.addEventListener('click', () => loadMaterial(btn.dataset.id)));
  }

  function loadMaterial(id) {
    const material = getMaterials().find(m => m.id === id);
    if (!material) return;
    selectedId = material.id;
    $('psaTitle').value = material.title || '';
    $('psaStatus').value = material.status || 'draft';
    $('psaSlug').value = material.id || '';
    $('psaKeywords').value = material.keywords || '';
    $('psaDescription').value = material.description || '';
    $('psaContentEditor').innerHTML = material.content || '';
    $('psaEditorStatus').textContent = 'Editing: ' + (material.title || material.id);
    renderMaterialList();
  }

  function buildMaterial(statusOverride) {
    const title = $('psaTitle').value.trim() || 'Untitled Learning Material';
    const id = slug($('psaSlug').value.trim() || title);
    return {
      id,
      title,
      status: statusOverride || $('psaStatus').value || 'draft',
      description: $('psaDescription').value.trim(),
      keywords: $('psaKeywords').value.trim(),
      content: $('psaContentEditor').innerHTML.trim() || defaultContent('+', title, 'New learning material.'),
      updatedAt: now()
    };
  }

  function saveMaterial(status) {
    const material = buildMaterial(status);
    selectedId = material.id;
    saveOne(material);
    addActivity((status === 'published' ? 'Published ' : status === 'archived' ? 'Archived ' : 'Saved draft ') + material.title);
    renderMaterialList();
    renderDashboard();
    $('psaEditorStatus').textContent = 'Saved locally: ' + material.title;
    renderKmsSuggestions();
  }

  function newMaterial() {
    selectedId = null;
    $('psaTitle').value = '';
    $('psaStatus').value = 'draft';
    $('psaSlug').value = '';
    $('psaKeywords').value = '';
    $('psaDescription').value = '';
    $('psaContentEditor').innerHTML = '<div class="section-head"><span>+</span><h2>New Learning Material</h2></div><div class="personnel-card"><p>Write the learning content here.</p></div>';
    $('psaEditorStatus').textContent = 'New draft ready.';
    renderMaterialList();
  }

  function initEditor() {
    $('psaNewMaterialBtn').addEventListener('click', newMaterial);
    $('psaSaveDraftBtn').addEventListener('click', () => saveMaterial('draft'));
    $('psaPublishBtn').addEventListener('click', () => saveMaterial('published'));
    $('psaArchiveBtn').addEventListener('click', () => { if (confirm('Archive this learning material?')) saveMaterial('archived'); });
    $('psaClearContentBtn').addEventListener('click', () => {
      if (!confirm('Clear the editor content only? Title, status, description and keywords will remain.')) return;
      $('psaContentEditor').innerHTML = '<p><br></p>';
      $('psaContentEditor').focus();
      $('psaEditorStatus').textContent = 'Editor content cleared. Save draft to keep this change.';
    });
    $('psaPreviewBtn').addEventListener('click', () => { $('psaPreviewContent').innerHTML = $('psaContentEditor').innerHTML; $('psaModal').hidden = false; });
    $('psaClosePreview').addEventListener('click', () => { $('psaModal').hidden = true; });
    $('psaMaterialSearch').addEventListener('input', renderMaterialList);
    $('psaStatusFilter').addEventListener('change', renderMaterialList);
    $all('.psa-toolbar button').forEach(btn => btn.addEventListener('click', function () {
      const format = btn.dataset.format;
      if (format) { document.execCommand(format, false, null); $('psaContentEditor').focus(); return; }
      if (btn.dataset.insert === 'quick') $('psaContentEditor').insertAdjacentHTML('beforeend', '<div class="personnel-card"><h3>Quick Answer</h3><ul><li>Add key point here.</li></ul></div><p><br></p>');
      if (btn.dataset.insert === 'table') $('psaContentEditor').insertAdjacentHTML('beforeend', '<div class="personnel-table-wrap"><table><thead><tr><th>Topic</th><th>Details</th></tr></thead><tbody><tr><td>Edit topic</td><td>Edit details</td></tr></tbody></table></div><p><br></p>');
      $('psaContentEditor').focus();
    }));
    renderMaterialList();
    if (getMaterials()[0]) loadMaterial(getMaterials()[0].id);
  }

  function isSpreadsheetFile(fileName) {
    return /\.(csv|xlsx|xls)$/i.test(fileName || '');
  }

  function escapeAttr(value) {
    return escapeHtml(value).replace(/'/g, '&#39;');
  }

  function parseCsvRows(text) {
    const rows = [];
    let row = [];
    let cell = '';
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const next = text[i + 1];
      if (ch === '"' && inQuotes && next === '"') { cell += '"'; i++; continue; }
      if (ch === '"') { inQuotes = !inQuotes; continue; }
      if (ch === ',' && !inQuotes) { row.push(cell.trim()); cell = ''; continue; }
      if ((ch === '\n' || ch === '\r') && !inQuotes) {
        if (ch === '\r' && next === '\n') i++;
        row.push(cell.trim());
        if (row.some(Boolean)) rows.push(row);
        row = [];
        cell = '';
        continue;
      }
      cell += ch;
    }
    row.push(cell.trim());
    if (row.some(Boolean)) rows.push(row);
    return rows;
  }

  function rowsToHtmlTable(rows, caption) {
    const cleanRows = (rows || []).filter(r => r && r.some(c => String(c || '').trim() !== '')).slice(0, 80);
    if (!cleanRows.length) return '';
    const maxCols = Math.min(12, Math.max(...cleanRows.map(r => r.length)));
    const head = cleanRows[0];
    const body = cleanRows.slice(1);
    return `<div class="personnel-card generated-table-card"><h3>${escapeHtml(caption || 'Uploaded Table')}</h3><div class="personnel-table-wrap"><table><thead><tr>${Array.from({ length: maxCols }).map((_, i) => `<th>${escapeHtml(head[i] || ('Column ' + (i + 1)))}</th>`).join('')}</tr></thead><tbody>${body.map(r => `<tr>${Array.from({ length: maxCols }).map((_, i) => `<td>${escapeHtml(r[i] || '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p><br></p></div>`;
  }

  async function extractFileData(file) {
    const name = file.name.toLowerCase();
    const data = { text: '', tableHtml: '', fileType: name.split('.').pop() || 'document' };

    if (name.endsWith('.docx') && window.mammoth) {
      const buffer = await file.arrayBuffer();
      const result = await window.mammoth.extractRawText({ arrayBuffer: buffer });
      data.text = result.value || '';
      return data;
    }

    if ((name.endsWith('.xlsx') || name.endsWith('.xls')) && window.XLSX) {
      const buffer = await file.arrayBuffer();
      const wb = window.XLSX.read(buffer, { type: 'array' });
      const textBlocks = [];
      const tableBlocks = [];
      wb.SheetNames.forEach(function (sheet) {
        const rows = window.XLSX.utils.sheet_to_json(wb.Sheets[sheet], { header: 1, defval: '' });
        textBlocks.push('Sheet: ' + sheet + '\n' + rows.map(r => r.join(' | ')).join('\n'));
        tableBlocks.push(rowsToHtmlTable(rows, 'Sheet: ' + sheet));
      });
      data.text = textBlocks.join('\n\n');
      data.tableHtml = tableBlocks.join('');
      data.fileType = 'spreadsheet';
      return data;
    }

    if (name.endsWith('.csv')) {
      const text = await file.text();
      data.text = text;
      data.tableHtml = rowsToHtmlTable(parseCsvRows(text), 'Uploaded CSV Table');
      data.fileType = 'spreadsheet';
      return data;
    }

    if (name.endsWith('.pdf') && window.pdfjsLib) {
      const buffer = await file.arrayBuffer();
      const pdf = await window.pdfjsLib.getDocument({ data: buffer }).promise;
      let out = [];
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const text = await page.getTextContent();
        out.push(text.items.map(item => item.str).join(' '));
      }
      data.text = out.join('\n\n');
      return data;
    }

    data.text = await file.text();
    return data;
  }

  async function extractFileText(file) {
    const data = await extractFileData(file);
    return data.text;
  }

  function getSentences(text) {
    return String(text || '')
      .replace(/\s+/g, ' ')
      .split(/(?<=[.!?])\s+|\n+/)
      .map(s => s.trim())
      .filter(s => s.length > 35 && s.length < 280);
  }

  function findImportantSentences(text, keywords, limit) {
    const lowerKeywords = keywords.map(k => k.toLowerCase());
    const sentences = getSentences(text);
    const picked = [];
    sentences.forEach(function (sentence) {
      const lower = sentence.toLowerCase();
      if (lowerKeywords.some(k => lower.includes(k)) && !picked.some(p => p.toLowerCase() === lower)) {
        picked.push(sentence);
      }
    });
    return picked.slice(0, limit || 5);
  }

  function listItems(items, fallback) {
    const arr = (items || []).filter(Boolean);
    if (!arr.length) return `<li>${escapeHtml(fallback || 'Review uploaded content and add key points manually.')}</li>`;
    return arr.map(item => `<li>${escapeHtml(item)}</li>`).join('');
  }

  function buildOverviewGroups(text) {
    const groups = [
      ['Access & Login', ['login','password','otp','remember me','account locked','email','role-based','first time']],
      ['Orders & Collection', ['order','pin','collected','ready for pickup','expired','cancelled','direct order','processing']],
      ['Product & Inventory', ['sku','product','inventory','stock','import','export','excel','catalog','quantity']],
      ['Store Operations', ['store','calendar','operating hours','manager','clerk','dashboard','selector']],
      ['Errors & Support Actions', ['invalid','unable','error','no data','access denied','duplicate','locked','unsupported','failed']]
    ];

    return groups.map(function ([label, words]) {
      const hits = findImportantSentences(text, words, 3);
      if (!hits.length) return '';
      return `<div class="personnel-card"><h3>${escapeHtml(label)}</h3><ul>${listItems(hits)}</ul></div>`;
    }).filter(Boolean).join('');
  }

  function buildSourceExcerpts(text) {
    const compact = String(text || '').replace(/\s+/g, ' ').trim();
    if (!compact) return '<p>No extracted text available. Please review the file manually.</p>';
    const len = compact.length;
    const opening = compact.slice(0, 700);
    const middleStart = Math.max(0, Math.floor(len / 2) - 350);
    const middle = compact.slice(middleStart, middleStart + 700);
    const closing = compact.slice(Math.max(0, len - 700));
    return `<h4>Opening excerpt</h4><p>${escapeHtml(opening)}</p><h4>Middle excerpt</h4><p>${escapeHtml(middle)}</p><h4>Closing excerpt</h4><p>${escapeHtml(closing)}</p>`;
  }

  function guessKeywords(text, title, type) {
    const base = [type, title, 'pernama store', 'learning material', 'cms'].filter(Boolean);
    const common = ['login','otp','dashboard','order management','order pin','collected','expired orders','store management','product catalog','sku','inventory','analytics','audit log','banner hub','account management','user management','import','export','error message','support actions'];
    const lower = String(text || '').toLowerCase();
    common.forEach(word => { if (lower.includes(word)) base.push(word); });
    return Array.from(new Set(base.map(x => String(x).trim()).filter(Boolean))).slice(0, 24).join(', ');
  }

  function generateDraftFromText(fileData, fileName) {
    const text = typeof fileData === 'string' ? fileData : (fileData.text || '');
    const tableHtml = typeof fileData === 'string' ? '' : (fileData.tableHtml || '');
    const chosenType = $('psaUploadType').value || 'guide';
    const title = $('psaUploadTitle').value.trim() || fileName.replace(/\.[^.]+$/, '');
    const id = slug(title + '-' + Date.now());
    const importantOverview = buildOverviewGroups(text) || `<div class="personnel-card"><h3>Important Information Overview</h3><ul>${listItems(findImportantSentences(text, ['must','required','only','cannot','error','admin','manager','clerk','order','product','inventory'], 6))}</ul></div>`;
    const quickPoints = findImportantSentences(text, ['overview','allows','must','required','before using','admin','manager','clerk'], 5);
    const supportPoints = findImportantSentences(text, ['error','invalid','unable','locked','no data','access denied','duplicate','unsupported','contact support'], 6);
    const faqPoints = findImportantSentences(text, ['q1','what should','why','can i','how can','who can'], 6);

    const content = `
      <div class="section-head"><span>Draft</span><h2>${escapeHtml(title)}</h2></div>
      <div class="personnel-card quick-answer"><h3>Quick Answer / Summary</h3><ul>${listItems(quickPoints, 'Add a short summary for store personnel here.')}</ul></div>
      <div class="personnel-card"><h3>How Store Personnel Should Use This Material</h3><ul><li>Review the important overview before using the full guide.</li><li>Check role-based access before advising users.</li><li>Use support actions and FAQ notes when handling store CMS issues.</li></ul></div>
      ${importantOverview}
      ${tableHtml ? `<div class="personnel-card"><h3>Extracted Table</h3><p>Review the imported table before publishing.</p></div>${tableHtml}` : ''}
      <div class="personnel-card"><h3>Common Issues / Support Actions</h3><ul>${listItems(supportPoints, 'Add common issues, error messages and support actions here.')}</ul></div>
      <div class="personnel-card"><h3>FAQ Highlights</h3><ul>${listItems(faqPoints, 'Add FAQ items from the uploaded material here.')}</ul></div>
      <div class="personnel-card"><h3>Source Excerpts for Review</h3>${buildSourceExcerpts(text)}</div>
      <div class="personnel-card"><h3>Admin Review Checklist</h3><ul><li>Confirm the extracted information is accurate.</li><li>Remove any duplicated or irrelevant text.</li><li>Add missing screenshots or operational notes if required.</li><li>Publish only after content owner review.</li></ul></div>
      <p><br></p>`;

    return {
      id,
      title,
      status: 'draft',
      description: 'Draft generated from ' + fileName,
      keywords: guessKeywords(text, title, chosenType),
      content,
      updatedAt: now(),
      sourceFile: fileName
    };
  }

  function initUpload() {
    const zone = $('psaUploadZone');
    const input = $('psaFileInput');
    function setFile(file) { selectedFile = file; $('psaFileName').textContent = file ? file.name : 'No file selected'; }
    input.addEventListener('change', () => setFile(input.files[0]));
    ['dragenter','dragover'].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.add('is-dragging'); }));
    ['dragleave','drop'].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.remove('is-dragging'); }));
    zone.addEventListener('drop', e => { const file = e.dataTransfer.files[0]; if (file) setFile(file); });
    $('psaGenerateDraftBtn').addEventListener('click', async function () {
      if (!selectedFile) { $('psaUploadStatus').textContent = 'Please choose or drop a file first.'; return; }
      $('psaUploadStatus').textContent = 'Extracting file and generating draft...';
      try {
        const fileData = await extractFileData(selectedFile);
        const draft = generateDraftFromText(fileData, selectedFile.name);
        saveOne(draft);
        selectedId = draft.id;
        addActivity('Generated draft from upload: ' + draft.title);
        renderMaterialList();
        renderDashboard();
        switchPanel('materials');
        loadMaterial(draft.id);
        $('psaUploadStatus').textContent = 'Draft generated and opened in the Material Editor. Review before publishing.';
        setTimeout(function () {
          $('psaContentEditor')?.focus();
          document.querySelector('.psa-editor-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 80);
      } catch (err) {
        console.error(err);
        $('psaUploadStatus').textContent = 'Could not extract this file. Try TXT, CSV, HTML, DOCX, PDF or Excel.';
      }
    });
  }

  function initBackup() {
    $('psaExportBtn').addEventListener('click', function () {
      const data = { materials: read(MATERIALS_KEY, []), activity: read(ACTIVITY_KEY, []), ignoredKmsSuggestions: read(KMS_SUGGESTIONS_IGNORED_KEY, []), exportedAt: now() };
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'pernama-learning-cms-backup.json'; a.click(); URL.revokeObjectURL(a.href);
      $('psaBackupStatus').textContent = 'Backup exported.';
    });
    $('psaImportInput').addEventListener('change', async function () {
      const file = this.files[0]; if (!file) return;
      try {
        const data = JSON.parse(await file.text());
        if (Array.isArray(data.materials)) write(MATERIALS_KEY, data.materials);
        if (Array.isArray(data.activity)) write(ACTIVITY_KEY, data.activity);
        if (Array.isArray(data.ignoredKmsSuggestions)) write(KMS_SUGGESTIONS_IGNORED_KEY, data.ignoredKmsSuggestions);
        $('psaBackupStatus').textContent = 'Backup imported.';
        renderMaterialList(); renderDashboard();
      } catch (e) { $('psaBackupStatus').textContent = 'Invalid backup file.'; }
    });
    $('psaClearBtn').addEventListener('click', function () {
      if (!confirm('Clear all local PERNAMA learning CMS data?')) return;
      localStorage.removeItem(MATERIALS_KEY); localStorage.removeItem(ACTIVITY_KEY); localStorage.removeItem(KMS_SUGGESTIONS_IGNORED_KEY);
      $('psaBackupStatus').textContent = 'Local data cleared.';
      renderMaterialList(); renderDashboard(); loadMaterial(getMaterials()[0].id);
    });
  }



  function getKmsOverrides() {
    return read('perwiraKmsCmsOverrides', {});
  }

  function getKmsGeneratedArticles() {
    return read('perwiraKmsGeneratedArticles', []);
  }

  function isKmsStoreRelevant(item) {
    const text = [item.title, item.category, item.description, item.keywords, item.html, item.content, (item.tags || []).join(' ')].filter(Boolean).join(' ').toLowerCase();
    return /pernama|perwira shop|pernama shop|pernama store|store|shop|marketplace|e-marketplace|merchant|order|delivery|shipping|refund|return|inventory|product catalog|checkout|pickup|collected|cancelled|expired order/.test(text);
  }

  function cleanKmsForStoreDraft(html) {
    const temp = document.createElement('div');
    temp.innerHTML = html || '';
    temp.querySelectorAll('.kb-breadcrumb, .article-governance, .article-toc, .global-search-panel').forEach(node => node.remove());
    temp.querySelectorAll('p, div').forEach(function (node) {
      const text = (node.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
      if (text.includes('back to kms home')) node.remove();
    });
    temp.querySelectorAll('a').forEach(function (anchor) {
      const span = document.createElement('span');
      span.className = 'psa-imported-text';
      span.textContent = anchor.textContent || '';
      anchor.replaceWith(span);
    });
    temp.querySelectorAll('[style]').forEach(node => node.removeAttribute('style'));
    return temp.innerHTML.trim();
  }

  function getKmsSuggestionItems() {
    const overrides = getKmsOverrides();
    const generated = getKmsGeneratedArticles();
    const items = [];

    if (Array.isArray(window.KMS_ARTICLES)) {
      window.KMS_ARTICLES.forEach(function (article) {
        const override = overrides[article.id] || {};
        const status = override.status || article.status || 'published';
        const merged = {
          id: 'kms-' + (article.id || slug(article.title)),
          sourceId: article.id || slug(article.title),
          title: override.title || article.title,
          category: override.category || article.category || 'KMS Article',
          description: override.description || article.description || (article.tags || []).join(', '),
          keywords: [article.tags || [], override.tags || [], article.keywords || '', override.keywords || ''].flat().join(' '),
          status,
          html: override.html || (window.KMS_ARTICLE_HTML && window.KMS_ARTICLE_HTML[article.id]) || ''
        };
        if (status === 'published' && isKmsStoreRelevant(merged)) items.push(merged);
      });
    }

    generated.forEach(function (article) {
      const merged = {
        id: 'kms-generated-' + (article.id || slug(article.title)),
        sourceId: article.id || slug(article.title),
        title: article.title || 'KMS Article',
        category: article.category || 'KMS Article',
        description: article.description || '',
        keywords: [article.keywords || '', article.tags || []].flat().join(' '),
        status: article.status || 'draft',
        html: article.html || article.content || ''
      };
      if (merged.status === 'published' && isKmsStoreRelevant(merged)) items.push(merged);
    });

    const unique = new Map();
    items.forEach(function (item) {
      if (!unique.has(item.id)) unique.set(item.id, item);
    });
    return Array.from(unique.values());
  }

  function buildStoreDraftFromKms(item) {
    const cleaned = cleanKmsForStoreDraft(item.html);
    const title = item.title || 'Imported KMS Article';
    const id = 'store-learning-' + slug(item.sourceId || title);
    return {
      id,
      title,
      status: 'draft',
      description: item.description || 'Imported from KMS suggestion for Store Admin review.',
      keywords: ['kms suggestion', 'pernama store', item.category, item.keywords].filter(Boolean).join(', '),
      source: 'kms-review-import',
      sourceId: item.sourceId,
      content: `
        <div class="section-head"><span>KMS</span><h2>${escapeHtml(title)}</h2></div>
        <div class="personnel-card quick-answer"><h3>Store Admin Review Required</h3><ul><li>This draft was imported from a KMS Admin article because it may be relevant to PERNAMA Store personnel.</li><li>Review and adapt the wording before publishing to the Store Personnel Learning Page.</li><li>Remove any call-center-only notes before publishing.</li></ul></div>
        <div class="personnel-card"><h3>Imported Content</h3>${cleaned || '<p>No KMS article content was available. Please write the store learning content here.</p>'}</div>
      `,
      updatedAt: now()
    };
  }

  function renderKmsSuggestions() {
    const holder = $('psaKmsSuggestionList');
    if (!holder) return;
    const ignored = read(KMS_SUGGESTIONS_IGNORED_KEY, []);
    const ignoredSet = new Set(ignored);
    const materials = getMaterials();
    const materialSources = new Set(materials.map(m => m.sourceId).filter(Boolean));
    const suggestions = getKmsSuggestionItems().filter(item => !ignoredSet.has(item.id));

    if (!suggestions.length) {
      holder.innerHTML = '<div class="psa-empty-state"><strong>No KMS suggestions waiting for review.</strong><span>Published PERNAMA Store-related KMS articles will appear here for Store Admin approval.</span></div>';
      return;
    }

    holder.innerHTML = suggestions.map(function (item) {
      const imported = materialSources.has(item.sourceId) || materials.some(m => m.id === 'store-learning-' + slug(item.sourceId || item.title));
      return `
        <article class="psa-suggestion-card" data-suggestion-id="${escapeHtml(item.id)}">
          <div>
            <span class="psa-suggestion-badge">KMS Suggestion</span>
            <h3>${escapeHtml(item.title)}</h3>
            <p>${escapeHtml(item.description || 'No description available.')}</p>
            <small>${escapeHtml(item.category || 'KMS Article')}</small>
          </div>
          <div class="psa-suggestion-actions">
            ${imported ? '<span class="psa-imported-pill">Imported</span>' : '<button class="psa-primary" type="button" data-import-kms="'+escapeHtml(item.id)+'">Import as Draft</button>'}
            <button class="psa-secondary" type="button" data-preview-kms="${escapeHtml(item.id)}">Preview</button>
            <button class="psa-danger ghost" type="button" data-ignore-kms="${escapeHtml(item.id)}">Ignore</button>
          </div>
        </article>`;
    }).join('');
  }

  function initKmsSuggestions() {
    const holder = $('psaKmsSuggestionList');
    if (!holder) return;
    renderKmsSuggestions();
    holder.addEventListener('click', function (event) {
      const importBtn = event.target.closest('[data-import-kms]');
      const previewBtn = event.target.closest('[data-preview-kms]');
      const ignoreBtn = event.target.closest('[data-ignore-kms]');
      const suggestions = getKmsSuggestionItems();
      const getItem = id => suggestions.find(item => item.id === id);

      if (previewBtn) {
        const item = getItem(previewBtn.dataset.previewKms);
        if (!item) return;
        $('psaPreviewContent').innerHTML = `<h2>${escapeHtml(item.title)}</h2><p>${escapeHtml(item.description || '')}</p><div class="personnel-card">${cleanKmsForStoreDraft(item.html) || '<p>No preview content available.</p>'}</div>`;
        $('psaModal').hidden = false;
      }

      if (importBtn) {
        const item = getItem(importBtn.dataset.importKms);
        if (!item) return;
        if (!confirm('Import this KMS article as a Store Learning draft for review?')) return;
        const draft = buildStoreDraftFromKms(item);
        saveOne(draft);
        selectedId = draft.id;
        addActivity('Imported KMS suggestion as draft: ' + draft.title);
        renderMaterialList();
        renderDashboard();
        renderKmsSuggestions();
        switchPanel('materials');
        loadMaterial(draft.id);
      }

      if (ignoreBtn) {
        const item = getItem(ignoreBtn.dataset.ignoreKms);
        if (!item) return;
        if (!confirm('Ignore this KMS suggestion? It will no longer appear in Store Admin suggestions unless local data is reset.')) return;
        const ignored = read(KMS_SUGGESTIONS_IGNORED_KEY, []);
        if (!ignored.includes(item.id)) ignored.push(item.id);
        write(KMS_SUGGESTIONS_IGNORED_KEY, ignored);
        addActivity('Ignored KMS suggestion: ' + item.title);
        renderKmsSuggestions();
      }
    });
  }

  function initLogout() {
    $('psaLogoutBtn').addEventListener('click', function () {
      clearAuthSession();
      window.location.href = 'index.html';
    });
  }


  function initCollapsibleSidebar() {
    const toggle = $('psaSidebarToggle');
    if (!toggle) return;
    const saved = localStorage.getItem('pernamaStoreAdminSidebarCollapsed') === 'true';

    function setCollapsed(collapsed) {
      document.body.classList.toggle('pernama-sidebar-collapsed', collapsed);
      toggle.setAttribute('aria-expanded', String(!collapsed));
      toggle.setAttribute('aria-label', collapsed ? 'Expand sidebar' : 'Collapse sidebar');
      toggle.title = collapsed ? 'Expand menu' : 'Collapse menu';
      localStorage.setItem('pernamaStoreAdminSidebarCollapsed', String(collapsed));
    }

    setCollapsed(saved);
    toggle.addEventListener('click', function () {
      setCollapsed(!document.body.classList.contains('pernama-sidebar-collapsed'));
    });
  }

  function init() {
    protect();
    initCollapsibleSidebar();
    initThemeButton();
    initTabs();
    initLogout();
    initEditor();
    initUpload();
    initBackup();
    initKmsSuggestions();
    renderDashboard();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
