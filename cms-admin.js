// PERWIRA Admin CMS v2 - local prototype only.
(function () {
  const KEYS = {
    overrides: 'perwiraKmsCmsOverrides',
    history: 'perwiraKmsVersionHistory',
    categories: 'perwiraKmsCategories',
    tags: 'perwiraKmsTags',
    scenarios: 'perwiraKmsScenarios',
    analytics: 'perwiraKmsSearchAnalytics',
    feedback: 'perwiraKmsArticleFeedback',
    views: 'perwiraKmsArticleViews',
    activity: 'perwiraKmsAdminActivity',
    generatedArticles: 'perwiraKmsGeneratedArticles',
    notifications: 'perwiraKmsNotifications',
    users: 'perwiraKmsUsers',
    userActivity: 'perwiraKmsUserActivity'
  };
  const LOGIN_KEY = 'perwiraKmsAdminLoggedIn';
  const AUTH_SESSION_KEY = 'perwiraKmsAuthSession';
  const ADMIN_USERNAME = 'admin';
  const ADMIN_PASSWORD = 'password';
  const STORE_USERNAME = 'store';
  const STORE_PASSWORD = 'password';
  const PERNAMA_ADMIN_USERNAME = 'storeadmin';
  const PERNAMA_ADMIN_PASSWORD = 'password';
  const MAX_LOGIN_ATTEMPTS = 5;
  const LOCKOUT_MS = 60 * 1000;
  const IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes
  const IDLE_WARNING_MESSAGE = 'You have been logged out due to inactivity.';
  let idleTimer = null;
  let idleListenersBound = false;
  let cmsInitialized = false;
  let selectedArticleId = null;
  let selectedScenarioId = null;
  let selectedUserId = null;
  let pendingPasswordUser = null;

  function $(id) { return document.getElementById(id); }

  function getDefaultUsers() {
    return [
      { id: 'user-admin', username: 'admin', password: 'password', fullName: 'KMS Admin', role: 'admin', status: 'active', mustChangePassword: false, notes: 'Default KMS Admin CMS access.', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'user-store', username: 'store', password: 'password', fullName: 'Store Personnel', role: 'store', status: 'active', mustChangePassword: false, notes: 'Default PERNAMA Store Personnel learning access.', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'user-storeadmin', username: 'storeadmin', password: 'password', fullName: 'PERNAMA Store Admin', role: 'pernama-admin', status: 'active', mustChangePassword: false, notes: 'Default PERNAMA Store Learning Admin CMS access.', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'user-agent', username: 'agent', password: 'password', fullName: 'Call Center Agent', role: 'agent', status: 'active', mustChangePassword: false, notes: 'Default Call Center Agent KMS access.', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
    ];
  }

  function getUsers() {
    const saved = read(KEYS.users, null);
    if (Array.isArray(saved) && saved.length) {
      const defaults = getDefaultUsers();
      const usernames = new Set(saved.map(u => String(u.username || '').toLowerCase()));
      const merged = saved.concat(defaults.filter(u => !usernames.has(u.username.toLowerCase())));
      if (merged.length !== saved.length) write(KEYS.users, merged);
      return merged;
    }
    const defaults = getDefaultUsers();
    write(KEYS.users, defaults);
    return defaults;
  }

  function saveUsers(users) { write(KEYS.users, users); }
  function normalizeUsername(value) { return String(value || '').trim().toLowerCase().replace(/\s+/g, ''); }
  function findUserByUsername(username) {
    const clean = normalizeUsername(username);
    return getUsers().find(u => normalizeUsername(u.username) === clean);
  }
  function getUserById(id) { return getUsers().find(u => u.id === id); }
  function routeForRole(role) {
    if (role === 'store') return 'pernama-store-personnel.html';
    if (role === 'pernama-admin') return 'pernama-store-admin.html';
    if (role === 'agent') return 'KMS.html';
    if (role === 'superadmin') return 'index.html';
    return 'index.html';
  }
  function roleLabel(role) {
    return ({ admin: 'KMS Admin', 'pernama-admin': 'PERNAMA Store Admin', store: 'Store Personnel', agent: 'Call Center Agent', superadmin: 'Super Admin' })[role] || role || 'User';
  }

  function getUserActivity() { return read(KEYS.userActivity, []); }
  function saveUserActivity(data) { write(KEYS.userActivity, data); }
  function recordUserActivity(eventType, user) {
    if (!user) return;
    const entry = {
      id: 'act-' + Date.now() + '-' + Math.random().toString(16).slice(2),
      type: eventType,
      username: user.username || 'unknown',
      fullName: user.fullName || user.name || user.username || 'Unknown User',
      role: user.role || 'user',
      roleLabel: roleLabel(user.role),
      at: new Date().toISOString()
    };
    const data = getUserActivity();
    data.unshift(entry);
    saveUserActivity(data.slice(0, 300));
  }
  function generateRandomPassword(length = 12) {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%';
    let out = '';
    if (window.crypto && crypto.getRandomValues) {
      const nums = new Uint32Array(length); crypto.getRandomValues(nums);
      nums.forEach(n => out += chars[n % chars.length]);
    } else {
      for (let i = 0; i < length; i++) out += chars[Math.floor(Math.random() * chars.length)];
    }
    return out;
  }

  function getGeneratedArticles() { return read(KEYS.generatedArticles, []); }
  function saveGeneratedArticles(data) { write(KEYS.generatedArticles, data); }
  function getDynamicArticleUrl(id) { return 'cms-article.html?id=' + encodeURIComponent(id); }
  function getNotifications() { return read(KEYS.notifications, []); }
  function saveNotifications(data) { write(KEYS.notifications, data); }
  function pushPublishNotification(article) {
    if (!article || !article.id) return;
    const list = getNotifications();
    list.unshift({
      id: 'notif-' + Date.now(),
      articleId: article.id,
      title: article.title || 'New KMS Article',
      category: article.category || 'General',
      url: getDynamicArticleUrl(article.id),
      at: new Date().toISOString(),
      read: false
    });
    saveNotifications(list.slice(0, 30));
  }
  function upsertGeneratedArticle(meta) {
    const generated = getGeneratedArticles();
    const index = generated.findIndex(function (item) { return item && item.id === meta.id; });
    const next = { ...(index >= 0 ? generated[index] : {}), ...meta, generated: true, url: getDynamicArticleUrl(meta.id) };
    if (index >= 0) generated[index] = next;
    else generated.unshift(next);
    saveGeneratedArticles(generated);
    return next;
  }
  function getArticles() {
    const base = Array.isArray(window.KMS_ARTICLES) ? window.KMS_ARTICLES : [];
    const generated = getGeneratedArticles();
    const ids = new Set(base.map(a => a.id));
    return base.concat(generated.filter(a => a && a.id && !ids.has(a.id)));
  }
  function read(key, fallback) { try { return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback)); } catch (e) { return fallback; } }
  function write(key, value) { localStorage.setItem(key, JSON.stringify(value)); }
  function showOutput(message) { const output = $('cmsOutput'); if (output) output.textContent = message; }
  function setStatus(message) { const status = $('cmsEditorStatus'); if (status) status.textContent = message; }
  function updateArticleActionState() {
    const status = $('cmsStatus')?.value || 'draft';
    const archiveBtn = $('cmsArchiveBtn');
    if (!archiveBtn) return;
    const isArchived = status === 'archived';
    archiveBtn.textContent = isArchived ? 'Restore Article' : 'Archive Article';
    archiveBtn.classList.toggle('is-restore', isArchived);
    archiveBtn.classList.toggle('cms-danger-btn', !isArchived);
    archiveBtn.classList.toggle('cms-secondary-btn', isArchived);
  }
  function getCategoryArticleCounts(categoryName) {
    const articles = getArticles().map(getEnhancedArticle).filter(function (article) {
      return String(article.category || '') === String(categoryName || '');
    });
    return {
      total: articles.length,
      active: articles.filter(function (article) { return article.status !== 'archived'; }).length,
      archived: articles.filter(function (article) { return article.status === 'archived'; }).length
    };
  }
  
    function stripHtml(html) { const temp = document.createElement('div'); temp.innerHTML = html || ''; return temp.textContent.replace(/\s+/g, ' ').trim(); }
  function splitTags(value) { return (value || '').split(',').map(t => t.trim()).filter(Boolean); }
  function formatDate(iso) { if (!iso) return '-'; try { return new Date(iso).toLocaleString(); } catch(e) { return iso; } }
  function getArticle(id) { return getArticles().find(a => a.id === id); }
  function getOverrides() { return read(KEYS.overrides, {}); }
  function saveOverrides(data) { write(KEYS.overrides, data); }
  function showToast(message) { if (window.kmsToast) window.kmsToast(message); else showOutput(message); }
  function updateLivePreview() { const preview = $('cmsLivePreview'); const editor = $('cmsRichEditor'); if (preview && editor) preview.innerHTML = editor.innerHTML || '<p class=\"cms-empty\">Live preview will appear here.</p>'; }
  function sanitizeCredential(value) { return String(value || '').replace(/[\0\r\n\t]/g, '').trim(); }
  function setAuthSession(role, user) {
    sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify({
      loggedIn: true,
      role: role,
      username: user && user.username ? user.username : undefined,
      name: user && user.fullName ? user.fullName : undefined,
      at: Date.now()
    }));
    if (role === 'admin' || role === 'superadmin') sessionStorage.setItem(LOGIN_KEY, 'true');
    else sessionStorage.removeItem(LOGIN_KEY);
    recordUserActivity('login', { ...(user || {}), role: role });
  }
  function getAuthSession() {
    try { return JSON.parse(sessionStorage.getItem(AUTH_SESSION_KEY) || '{}'); } catch (e) { return {}; }
  }
  function clearAuthSession() {
    sessionStorage.removeItem(AUTH_SESSION_KEY);
    sessionStorage.removeItem(LOGIN_KEY);
  }
  function getLoginState() { return read('perwiraKmsAdminLoginState', { attempts: 0, lockedUntil: 0 }); }
  function setLoginState(state) { write('perwiraKmsAdminLoginState', state); }
  function setLoginChecking(isChecking) { const form = $('adminLoginForm'); if (form) form.classList.toggle('is-checking', isChecking); }

  function setLoginMessage(message) {
    const error = $('adminLoginError');
    if (error) error.textContent = message || '';
  }

  function clearIdleTimer() {
    if (idleTimer) {
      window.clearTimeout(idleTimer);
      idleTimer = null;
    }
  }

  function performIdleLogout() {
    clearIdleTimer();
    clearAuthSession();
    showLoginScreen();
    $('adminLoginForm')?.reset();
    setLoginMessage(IDLE_WARNING_MESSAGE);
    showToast(IDLE_WARNING_MESSAGE);
  }

  function resetIdleTimer() {
    if (!['admin','superadmin'].includes(getAuthSession().role) && sessionStorage.getItem(LOGIN_KEY) !== 'true') return;
    clearIdleTimer();
    idleTimer = window.setTimeout(performIdleLogout, IDLE_TIMEOUT_MS);
  }

  function bindIdleActivityListeners() {
    if (idleListenersBound) return;
    idleListenersBound = true;
    ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'click'].forEach(function (eventName) {
      document.addEventListener(eventName, resetIdleTimer, { passive: true });
    });
  }

  function addActivity(text) {
    const activity = read(KEYS.activity, []);
    activity.unshift({ text, at: new Date().toISOString() });
    write(KEYS.activity, activity.slice(0, 25));
    renderDashboard();
  }

  function getDefaultCategories() {
    return Array.from(new Set(getArticles().map(a => a.category).filter(Boolean))).map((name, index) => ({ id: slug(name), name, archived: false, order: index + 1 }));
  }
  function getCategories() {
    const saved = read(KEYS.categories, null);
    if (Array.isArray(saved) && saved.length) return saved;
    const defaults = getDefaultCategories(); write(KEYS.categories, defaults); return defaults;
  }
  function getDefaultTags() {
    return Array.from(new Set(getArticles().flatMap(a => a.tags || []).filter(Boolean))).sort((a,b) => a.localeCompare(b));
  }
  function getTags() {
    const saved = read(KEYS.tags, null);
    if (Array.isArray(saved) && saved.length) return saved;
    const defaults = getDefaultTags(); write(KEYS.tags, defaults); return defaults;
  }
  function slug(text) { return String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || ('item-' + Date.now()); }

  function showAdminApp() {
    const loginScreen = $('adminLoginScreen'); const app = $('adminApp');
    if (loginScreen) loginScreen.hidden = true;
    if (app) app.hidden = false;
    document.body.classList.add('admin-logged-in');
    bindIdleActivityListeners();
    resetIdleTimer();
    initCms();
  }
  function showLoginScreen() {
    const loginScreen = $('adminLoginScreen'); const app = $('adminApp');
    if (loginScreen) loginScreen.hidden = false;
    if (app) app.hidden = true;
    document.body.classList.remove('admin-logged-in');
  }
  function handleLogin(event) {
    event.preventDefault();
    const error = $('adminLoginError');
    const state = getLoginState();
    const now = Date.now();
    if (state.lockedUntil && now < state.lockedUntil) {
      if (error) error.textContent = 'Too many attempts. Please wait 1 minute before trying again.';
      return;
    }

    const username = sanitizeCredential($('adminUsername')?.value);
    const password = sanitizeCredential($('adminPassword')?.value);

    setLoginChecking(true);
    if (error) error.textContent = 'Verifying access…';

    // Prototype-only guard: no SQL query, no eval, no dynamic code execution.
    // Later, replace this with Supabase Auth or another server-side auth provider.
    window.setTimeout(function () {
      const user = findUserByUsername(username);
      const isValid = !!user && user.status === 'active' && sanitizeCredential(user.password) === password;

      if (isValid) {
        setLoginState({ attempts: 0, lockedUntil: 0 });
        if (error) error.textContent = '';
        setLoginChecking(false);

        if (user.mustChangePassword) {
          pendingPasswordUser = user;
          showFirstLoginPasswordModal(user);
          return;
        }

        continueLoginForUser(user);
        return;
      }

      const attempts = (state.attempts || 0) + 1;
      const lockedUntil = attempts >= MAX_LOGIN_ATTEMPTS ? Date.now() + LOCKOUT_MS : 0;
      setLoginState({ attempts: attempts, lockedUntil: lockedUntil });
      setLoginChecking(false);
      if (error) error.textContent = lockedUntil ? 'Too many attempts. Please wait 1 minute before trying again.' : 'Invalid login or inactive user. Please check your username and password.';
    }, 850);
  }

  function showLoginTransition(user, callback) {
    const roleName = roleLabel(user && user.role);
    const isAgent = user && user.role === 'agent';
    const message = isAgent ? 'Preparing Agent KMS workspace...' : 'Preparing ' + (roleName || 'workspace') + '...';
    let overlay = document.getElementById('adminLoginTransition');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'adminLoginTransition';
      overlay.className = 'admin-login-transition';
      overlay.innerHTML = `
        <div class="admin-login-transition-card">
          <img src="perwira-logo.png" alt="PERWIRA Logo" class="transition-logo transition-logo-light" />
          <img src="perwira-logo-white.png" alt="PERWIRA Logo" class="transition-logo transition-logo-dark" />
          <div class="transition-loader" aria-hidden="true"></div>
          <h2 id="adminTransitionTitle">Access verified</h2>
          <p id="adminTransitionMessage">Preparing workspace...</p>
        </div>
      `;
      document.body.appendChild(overlay);
    }

    const title = overlay.querySelector('#adminTransitionTitle');
    const text = overlay.querySelector('#adminTransitionMessage');
    if (title) title.textContent = 'Access verified';
    if (text) text.textContent = message;

    overlay.classList.add('is-visible');

    window.setTimeout(function () {
      if (typeof callback === 'function') callback();
      window.setTimeout(function () {
        overlay.classList.remove('is-visible');
      }, 500);
    }, 1400);
  }

  function continueLoginForUser(user) {
    setAuthSession(user.role, user);
    showLoginTransition(user, function () {
      if (user.role === 'store' || user.role === 'pernama-admin' || user.role === 'agent') {
        try {
          if (user.role === 'agent') sessionStorage.setItem('perwiraKmsPostLoginLoader', 'agent');
          if (user.role === 'pernama-admin') sessionStorage.setItem('perwiraStoreAdminPostLoginLoader', 'true');
          if (user.role === 'store') sessionStorage.setItem('perwiraStoreLearningPostLoginLoader', 'true');
        } catch (error) {}
        window.location.href = routeForRole(user.role);
        return;
      }
      showToast((roleLabel(user.role) || 'Admin') + ' login successful.');
      showAdminApp();
    });
  }

  function showFirstLoginPasswordModal(user) {
    const modal = $('firstLoginPasswordModal');
    const loginScreen = $('adminLoginScreen');
    if (modal) modal.hidden = false;
    if (loginScreen) loginScreen.classList.add('is-dimmed');
    $('firstLoginNewPassword')?.focus();
    setLoginMessage('Please update your temporary password to continue.');
  }

  function hideFirstLoginPasswordModal() {
    const modal = $('firstLoginPasswordModal');
    const loginScreen = $('adminLoginScreen');
    if (modal) modal.hidden = true;
    if (loginScreen) loginScreen.classList.remove('is-dimmed');
    $('firstLoginPasswordForm')?.reset();
    const err = $('firstLoginPasswordError'); if (err) err.textContent = '';
  }

  function handleFirstLoginPasswordUpdate(event) {
    event.preventDefault();
    const err = $('firstLoginPasswordError');
    const newPassword = sanitizeCredential($('firstLoginNewPassword')?.value);
    const confirmPassword = sanitizeCredential($('firstLoginConfirmPassword')?.value);

    if (!pendingPasswordUser) { if (err) err.textContent = 'No pending password update found.'; return; }
    if (newPassword.length < 8) { if (err) err.textContent = 'Password must be at least 8 characters.'; return; }
    if (newPassword !== confirmPassword) { if (err) err.textContent = 'Passwords do not match.'; return; }
    if (newPassword === pendingPasswordUser.password) { if (err) err.textContent = 'Please choose a password different from the temporary password.'; return; }

    const users = getUsers();
    const index = users.findIndex(u => u.id === pendingPasswordUser.id);
    if (index < 0) { if (err) err.textContent = 'User record not found.'; return; }
    users[index] = { ...users[index], password: newPassword, mustChangePassword: false, updatedAt: new Date().toISOString() };
    saveUsers(users);
    const updatedUser = users[index];
    pendingPasswordUser = null;
    hideFirstLoginPasswordModal();
    setLoginMessage('Password updated successfully.');
    continueLoginForUser(updatedUser);
  }

  function logout() {
    const session = getAuthSession();
    if (session && session.loggedIn) {
      recordUserActivity('logout', { username: session.username, fullName: session.name, role: session.role });
    }
    clearIdleTimer();
    clearAuthSession();
    pendingPasswordUser = null;
    hideFirstLoginPasswordModal();
    showLoginScreen();
    $('adminLoginForm')?.reset();
    setLoginMessage('');
  }

  function switchTab(tab) {
    document.querySelectorAll('.admin-nav-btn').forEach(btn => btn.classList.toggle('is-active', btn.dataset.adminTab === tab));
    document.querySelectorAll('.admin-tab-panel').forEach(panel => panel.classList.toggle('is-active', panel.dataset.adminPanel === tab));
    const titles = { dashboard: 'Dashboard', articles: 'Articles', taxonomy: 'Categories & Tags', scenarios: 'Scenario Builder', analytics: 'Analytics & Feedback', users: 'User Management', backup: 'Backup / Import' };
    const title = $('adminPageTitle'); if (title) title.textContent = titles[tab] || 'Admin CMS';
    if (tab === 'dashboard') renderDashboard();
    if (tab === 'taxonomy') renderTaxonomy();
    if (tab === 'scenarios') renderScenarios();
    if (tab === 'analytics') renderAnalytics();
    if (tab === 'users') { renderUsers(); renderUserActivity(); }
  }

  function getEnhancedArticle(article) {
    const overrides = getOverrides();
    const o = overrides[article.id] || {};
    return {
      ...article,
      title: o.title || article.title,
      category: o.category || article.category,
      status: o.status || article.status || 'published',
      version: o.version || article.version || '1.0',
      description: o.description || article.description || '',
      tags: o.tags || article.tags || [],
      updatedAt: o.updatedAt || null,
      hasDraft: Boolean(o.html),
      html: o.html || ''
    };
  }

  function populateCategorySelect() {
    const select = $('cmsCategory'); if (!select) return;
    const categories = getCategories().filter(c => !c.archived).sort((a,b) => (a.order||0)-(b.order||0));
    select.innerHTML = categories.map(c => `<option value="${escapeAttr(c.name)}">${escapeHtml(c.name)}</option>`).join('');
    const filter = $('cmsCategoryFilter');
    if (filter) {
      const current = filter.value || 'all';
      filter.innerHTML = '<option value="all">All categories</option>' + categories.map(c => `<option value="${escapeAttr(c.name)}">${escapeHtml(c.name)}</option>`).join('');
      filter.value = Array.from(filter.options).some(o => o.value === current) ? current : 'all';
    }
  }


  function populateTagFilter() {
    const filter = $('cmsTagFilter');
    if (!filter) return;
    const current = filter.value || 'all';
    const tags = Array.from(new Set(getArticles().map(getEnhancedArticle).flatMap(a => a.tags || []).concat(getTags().filter(t => !t.archived).map(t => t.name)))).filter(Boolean).sort((a,b)=>String(a).localeCompare(String(b)));
    filter.innerHTML = '<option value="all">All tags</option>' + tags.map(tag => `<option value="${escapeAttr(tag)}">${escapeHtml(tag)}</option>`).join('');
    filter.value = Array.from(filter.options).some(o => o.value === current) ? current : 'all';
  }

  function populateArticleList() {
    const list = $('cmsArticleList'); if (!list) return;
    const filter = ($('cmsArticleFilter')?.value || '').toLowerCase();
    const statusFilter = $('cmsStatusFilter')?.value || 'all';
    const categoryFilter = $('cmsCategoryFilter')?.value || 'all';
    const tagFilter = $('cmsTagFilter')?.value || 'all';
    const sortFilter = $('cmsSortFilter')?.value || 'title';
    list.innerHTML = '';

    let articles = getArticles().map(getEnhancedArticle).filter(article => {
      const haystack = [article.title, article.category, article.status, (article.tags||[]).join(' ')].join(' ').toLowerCase();
      const matchesText = !filter || haystack.includes(filter);
      const matchesStatus = statusFilter === 'all' || article.status === statusFilter;
      const matchesCategory = categoryFilter === 'all' || article.category === categoryFilter;
      const matchesTag = tagFilter === 'all' || (article.tags || []).map(t => String(t).toLowerCase()).includes(tagFilter.toLowerCase());
      return matchesText && matchesStatus && matchesCategory && matchesTag;
    });

    articles.sort((a,b) => {
      if (sortFilter === 'updated') return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
      if (sortFilter === 'category') return String(a.category || '').localeCompare(String(b.category || '')) || String(a.title || '').localeCompare(String(b.title || ''));
      if (sortFilter === 'status') return String(a.status || '').localeCompare(String(b.status || '')) || String(a.title || '').localeCompare(String(b.title || ''));
      return String(a.title || '').localeCompare(String(b.title || ''));
    });

    if (!articles.length) {
      list.innerHTML = '<p class="cms-empty">No articles match the selected filters.</p>';
      return;
    }

    articles.forEach(article => {
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'cms-article-btn'; button.dataset.articleId = article.id;
      button.innerHTML = `<strong>${escapeHtml(article.title)}</strong><span>${escapeHtml(article.category)} · ${escapeHtml(article.status)} · v${escapeHtml(article.version)}</span>${article.hasDraft ? '<em>Local edit saved</em>' : ''}`;
      button.addEventListener('click', () => loadArticle(article.id));
      list.appendChild(button);
    });
  }

  async function loadOriginalHtml(article) {
    // Primary source for local/static prototype: embedded article HTML generated from the current files.
    // This lets the editor load content even when the site is opened directly from file://,
    // where browser security may block fetch() from reading local HTML files.
    if (window.KMS_ARTICLE_HTML && window.KMS_ARTICLE_HTML[article.id]) {
      return String(window.KMS_ARTICLE_HTML[article.id]).trim();
    }

    // Fallback for hosted/local-server usage.
    const response = await fetch(article.url, { cache: 'no-store' });
    if (!response.ok) throw new Error('Unable to fetch article file.');
    const htmlText = await response.text();
    const doc = new DOMParser().parseFromString(htmlText, 'text/html');
    const content = doc.querySelector('article.kb-article');
    if (!content) throw new Error('Article content not found.');
    return content.innerHTML.trim();
  }

  async function loadArticle(articleId) {
    const baseArticle = getArticle(articleId); if (!baseArticle) return;
    selectedArticleId = articleId;
    populateCategorySelect();
    populateTagFilter();
    const article = getEnhancedArticle(baseArticle);
    $('cmsArticleId').value = baseArticle.id;
    $('cmsArticleUrl').value = baseArticle.url;
    $('cmsTitle').value = article.title || '';
    $('cmsCategory').value = article.category || '';
    $('cmsStatus').value = article.status || 'draft';
    updateArticleActionState();
    $('cmsVersion').value = article.version || '';
    $('cmsDescription').value = article.description || '';
    $('cmsTags').value = (article.tags || []).join(', ');
    document.querySelectorAll('.cms-article-btn').forEach(button => button.classList.toggle('is-active', button.dataset.articleId === articleId));

    if (article.html) {
      setEditorHtml(article.html);
      setStatus('Loaded local edit for ' + article.title);
      renderVersionHistory(articleId);
      return;
    }
    setStatus('Loading original HTML for ' + article.title + '...');
    try {
      const html = await loadOriginalHtml(baseArticle);
      setEditorHtml(html);
      setStatus('Loaded original HTML. Edit, save draft or publish locally.');
    } catch (error) {
      setEditorHtml('');
      setStatus('Could not load article automatically. Use VS Code Live Server / local web server, then try again.');
      showOutput('Tip: Browser security may block file loading if you open HTML directly from file://. Use VS Code Live Server or host the folder locally.');
    }
    renderVersionHistory(articleId);
  }

  function setEditorHtml(html) { $('cmsRichEditor').innerHTML = html || ''; $('cmsHtml').value = html || ''; updateLivePreview(); }
  function getEditorHtml() { const html = $('cmsRichEditor').innerHTML.trim(); $('cmsHtml').value = html; updateLivePreview(); return html; }

  function buildOverride(status) {
    const articleId = $('cmsArticleId').value;
    const articleUrl = $('cmsArticleUrl').value;
    const html = getEditorHtml();
    if (!articleId || !articleUrl) throw new Error('Please select an article first.');
    if (!html) throw new Error('Article content cannot be empty.');
    const title = $('cmsTitle').value.trim();
    const category = $('cmsCategory').value.trim();
    const version = $('cmsVersion').value.trim() || '1.0';
    const description = $('cmsDescription').value.trim();
    const tags = splitTags($('cmsTags').value);
    return { id: articleId, url: articleUrl, title, category, status, version, description, tags, html, plainText: stripHtml(html + ' ' + title + ' ' + category + ' ' + description + ' ' + tags.join(' ')), updatedAt: new Date().toISOString() };
  }

  function saveArticle(status) {
    try {
      const override = buildOverride(status);
      const overrides = getOverrides();
      const previousStatus = overrides[override.id]?.status || getArticle(override.id)?.status || 'draft';
      overrides[override.id] = override;
      saveOverrides(overrides);

      if (isGeneratedArticle(override.id)) {
        upsertGeneratedArticle({
          id: override.id,
          url: getDynamicArticleUrl(override.id),
          relatedArticles: getArticle(override.id)?.relatedArticles || [],
          title: override.title,
          category: override.category,
          version: override.version,
          lastUpdated: new Date().toLocaleDateString(),
          tags: override.tags,
          status: override.status,
          description: override.description,
          keywords: override.tags.join(' '),
          generated: true,
          sourceFile: getArticle(override.id)?.sourceFile || 'Admin CMS'
        });
      }

      addVersion(override, status);
      if (status === 'published' && isGeneratedArticle(override.id) && previousStatus !== 'published') {
        pushPublishNotification(override);
      }
      addActivity(`${status === 'published' ? 'Published' : 'Saved draft for'} ${override.title}`);
      populateArticleList(); renderDashboard(); renderTaxonomy(); renderVersionHistory(override.id);
      setStatus(`${status === 'published' ? 'Published locally' : 'Draft saved'} for ${override.title}.`);
      updateArticleActionState();
      showOutput(`${status === 'published' ? 'Published locally' : 'Saved draft'}: ${override.title}`); showToast(status === 'published' ? 'Article published locally.' : 'Draft saved.');
    } catch (error) { showOutput(error.message); }
  }

  function archiveArticle() {
    const articleId = $('cmsArticleId')?.value;
    if (!articleId) { showOutput('Please select an article first.'); return; }
    const currentStatus = $('cmsStatus')?.value || getEnhancedArticle(getArticle(articleId) || {}).status || 'draft';

    if (currentStatus === 'archived') {
      restoreArticle(articleId);
      return;
    }

    const title = $('cmsTitle')?.value.trim() || getArticle(articleId)?.title || articleId;
    confirmAction(`Archive “${title}”? It will be hidden from the KMS homepage, sidebar, quick links and search results in this browser.`, function () {
      try {
        const override = buildOverride('archived');
        override.archivedFromStatus = currentStatus === 'archived' ? 'published' : currentStatus;
        const overrides = getOverrides();
        overrides[override.id] = override;
        saveOverrides(overrides);
        if (isGeneratedArticle(override.id)) {
          upsertGeneratedArticle({
            id: override.id,
            title: override.title,
            category: override.category,
            version: override.version,
            status: 'archived',
            description: override.description,
            tags: override.tags,
            keywords: override.tags.join(' '),
            lastUpdated: new Date().toLocaleDateString(),
            generated: true,
            sourceFile: getArticle(override.id)?.sourceFile || 'Admin CMS'
          });
        }
        addVersion(override, 'archived');
        addActivity('Archived article: ' + override.title);
        $('cmsStatus').value = 'archived';
        updateArticleActionState();
        populateArticleList(); renderDashboard(); renderTaxonomy(); renderVersionHistory(override.id);
        setStatus('Archived locally: ' + override.title);
        showOutput('Archived locally: ' + override.title + '. It will no longer appear in KMS navigation/search for this browser.');
        showToast('Article archived locally.');
      } catch (error) { showOutput(error.message); }
    });
  }

  function restoreArticle(articleId) {
    const title = $('cmsTitle')?.value.trim() || getArticle(articleId)?.title || articleId;
    const currentOverride = getOverrides()[articleId];
    const restoredStatus = currentOverride?.archivedFromStatus && currentOverride.archivedFromStatus !== 'archived'
      ? currentOverride.archivedFromStatus
      : 'published';

    confirmAction(`Restore “${title}”? The article will be available again in the KMS when its status is published.`, function () {
      try {
        const override = buildOverride(restoredStatus);
        const overrides = getOverrides();
        delete override.archivedFromStatus;
        overrides[override.id] = override;
        saveOverrides(overrides);
        if (isGeneratedArticle(override.id)) {
          upsertGeneratedArticle({
            id: override.id,
            title: override.title,
            category: override.category,
            version: override.version,
            status: restoredStatus,
            description: override.description,
            tags: override.tags,
            keywords: override.tags.join(' '),
            lastUpdated: new Date().toLocaleDateString(),
            generated: true,
            sourceFile: getArticle(override.id)?.sourceFile || 'Admin CMS'
          });
        }
        addVersion(override, 'restored');
        addActivity('Restored article: ' + override.title);
        $('cmsStatus').value = restoredStatus;
        updateArticleActionState();
        populateArticleList(); renderDashboard(); renderTaxonomy(); renderVersionHistory(override.id);
        setStatus('Restored locally: ' + override.title);
        showOutput('Restored locally: ' + override.title + '.');
        showToast('Article restored locally.');
      } catch (error) { showOutput(error.message); }
    });
  }

  function addVersion(override, action) {
    const history = read(KEYS.history, {});
    const list = history[override.id] || [];
    list.unshift({ action, title: override.title, category: override.category, status: override.status, version: override.version, tags: override.tags, html: override.html, at: new Date().toISOString() });
    history[override.id] = list.slice(0, 20);
    write(KEYS.history, history);
  }

  function renderVersionHistory(articleId) {
    const container = $('cmsVersionHistory'); if (!container) return;
    const history = read(KEYS.history, {})[articleId] || [];
    if (!history.length) { container.innerHTML = '<p class="cms-empty">No local version history yet.</p>'; return; }
    container.innerHTML = history.map((item, idx) => `<div class="cms-version-item"><strong>${escapeHtml(item.action)} · v${escapeHtml(item.version || '-')}</strong><span>${formatDate(item.at)}</span><button type="button" data-version-index="${idx}">Restore</button></div>`).join('');
    container.querySelectorAll('[data-version-index]').forEach(button => button.addEventListener('click', () => restoreVersion(articleId, Number(button.dataset.versionIndex))));
  }

  function restoreVersion(articleId, index) {
    const item = (read(KEYS.history, {})[articleId] || [])[index]; if (!item) return;
    $('cmsTitle').value = item.title || '';
    $('cmsCategory').value = item.category || '';
    $('cmsStatus').value = item.status || 'draft';
    $('cmsVersion').value = item.version || '';
    $('cmsTags').value = (item.tags || []).join(', ');
    setEditorHtml(item.html || '');
    showOutput('Version restored into editor. Click Save Draft or Publish Locally to apply.');
  }

  function clearArticleEditorFields() {
    ['cmsArticleId', 'cmsArticleUrl', 'cmsTitle', 'cmsCategory', 'cmsVersion', 'cmsDescription', 'cmsTags'].forEach(function (id) {
      const el = $(id);
      if (el) el.value = '';
    });
    const status = $('cmsStatus');
    if (status) status.value = 'draft';
    setEditorHtml('');
    const versionHistory = $('cmsVersionHistory');
    if (versionHistory) versionHistory.innerHTML = '<p class="cms-empty">No article selected.</p>';
    document.querySelectorAll('.cms-article-btn').forEach(function (button) { button.classList.remove('is-active'); });
    selectedArticleId = null;
    setStatus('Select an article to edit or upload a document to create a new draft.');
    updateArticleActionState();
  }

  function isGeneratedArticle(articleId) {
    return getGeneratedArticles().some(function (article) { return article && article.id === articleId; });
  }


  function confirmAction(message, onConfirm) {
    const overlay = $('cmsConfirmOverlay');
    const msg = $('cmsConfirmMessage');
    const ok = $('cmsConfirmOk');
    const cancel = $('cmsConfirmCancel');
    if (!overlay || !ok || !cancel) { if (window.confirm(message)) onConfirm(); return; }
    msg.textContent = message;
    overlay.classList.add('is-open');
    function cleanup() { overlay.classList.remove('is-open'); ok.removeEventListener('click', proceed); cancel.removeEventListener('click', cleanup); }
    function proceed() { cleanup(); onConfirm(); }
    ok.addEventListener('click', proceed);
    cancel.addEventListener('click', cleanup);
  }

  function resetDraft() {
    const articleId = $('cmsArticleId').value;
    if (!articleId) { showOutput('Please select an article first.'); return; }

    const article = getArticle(articleId);
    const generatedDraft = isGeneratedArticle(articleId);
    const confirmMessage = generatedDraft
      ? 'Reset this uploaded document draft? This will remove the imported draft from the CMS article list and clear all editor fields. This cannot be undone unless you have exported a backup.'
      : 'Reset the local edit for this article? This will restore the original static article content and metadata. This cannot be undone unless you have exported a backup.';

    confirmAction(confirmMessage, function () {
      const overrides = getOverrides();
      delete overrides[articleId];
      saveOverrides(overrides);

      const history = read(KEYS.history, {});
      delete history[articleId];
      write(KEYS.history, history);

      if (generatedDraft) {
        const generated = getGeneratedArticles().filter(function (item) { return item && item.id !== articleId; });
        saveGeneratedArticles(generated);
        clearArticleEditorFields();
        refreshAll();
        addActivity('Removed imported document draft: ' + ((article && article.title) || articleId));
        showOutput('Imported document draft removed. Editor fields, content and live preview have been cleared.');
        showToast('Imported draft removed.');
        return;
      }

      addActivity('Reset local edit for ' + ((article && article.title) || articleId));
      populateArticleList();
      loadArticle(articleId);
      renderDashboard();
      showOutput('Local edit reset. Original static article content and metadata have been restored.');
      showToast('Local edit reset.');
    });
  }

  function duplicateDraft() {
    try {
      const override = buildOverride('draft');
      override.id = override.id + '-copy-' + Date.now();
      override.url = override.url.replace('.html', '-copy.html');
      override.title = override.title + ' (Copy)';
      const overrides = getOverrides(); overrides[override.id] = override; saveOverrides(overrides);
      showOutput('Draft duplicated locally. Note: this creates a local draft record only; it does not create a new HTML file until backend/export workflow exists.'); showToast('Draft duplicated.');
      addActivity('Duplicated local draft: ' + override.title);
    } catch (error) { showOutput(error.message); }
  }

  function previewArticle() {
    try {
      const override = buildOverride($('cmsStatus').value || 'draft');
      const preview = window.open('', '_blank');
      preview.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(override.title)} Preview</title><link rel="stylesheet" href="styles.css"></head><body><main class="container"><article class="kb-article">${override.html}</article></main></body></html>`);
      preview.document.close();
    } catch (error) { showOutput(error.message); }
  }

  function renderTaxonomy() {
    renderCategories(); renderTags(); populateCategorySelect();
  }
  function renderCategories() {
    const list = $('cmsCategoryList'); if (!list) return;
    const categories = getCategories();
    list.innerHTML = categories.map(function (cat) {
      const counts = getCategoryArticleCounts(cat.name);
      const statusText = cat.archived ? 'Archived' : 'Active';
      return `<div class="cms-list-row cms-category-row ${cat.archived ? 'is-muted' : ''}">
        <strong>${escapeHtml(cat.name)}</strong>
        <span class="cms-category-status">${statusText}</span>
        <span class="cms-category-counts">${counts.active} active · ${counts.archived} archived</span>
      </div>`;
    }).join('');
  }
  function toggleCategory(id) {
    const category = getCategories().find(c => c.id === id);
    if (!category) return;
    const nextState = !category.archived;
    const action = nextState ? 'Archive' : 'Restore';
    confirmAction(`${action} category “${category.name}”? ${nextState ? 'Articles under this category will be hidden from KMS navigation/search in this browser.' : 'Articles under this category will become visible again unless individually archived.'}`, function () {
      const categories = getCategories().map(c => c.id === id ? {...c, archived: nextState} : c);
      write(KEYS.categories,categories);
      renderTaxonomy(); populateArticleList(); renderDashboard();
      addActivity(`${action}d category: ${category.name}`);
      showToast(`Category ${nextState ? 'archived' : 'restored'}.`);
    });
  }
  function addCategory(event) { event.preventDefault(); const name=$('cmsCategoryName').value.trim(); if(!name) return; const categories=getCategories(); if(!categories.some(c=>c.name.toLowerCase()===name.toLowerCase())) categories.push({id:slug(name),name,archived:false,order:categories.length+1}); write(KEYS.categories,categories); $('cmsCategoryName').value=''; renderTaxonomy(); addActivity('Added category: '+name); }
  function renderTags() { const list=$('cmsTagList'); if(!list) return; const tags=getTags(); list.innerHTML=tags.map(tag=>`<span class="cms-tag-pill">${escapeHtml(tag)} <button type="button" data-tag-delete="${escapeAttr(tag)}">×</button></span>`).join(''); list.querySelectorAll('[data-tag-delete]').forEach(btn=>btn.addEventListener('click',()=>deleteTag(btn.dataset.tagDelete))); }
  function addTag(event){ event.preventDefault(); const name=$('cmsTagName').value.trim(); if(!name) return; const tags=getTags(); if(!tags.some(t=>t.toLowerCase()===name.toLowerCase())) tags.push(name); write(KEYS.tags,tags.sort((a,b)=>a.localeCompare(b))); $('cmsTagName').value=''; renderTags(); addActivity('Added tag: '+name); }
  function deleteTag(name){ write(KEYS.tags,getTags().filter(t=>t!==name)); renderTags(); addActivity('Deleted tag: '+name); }

  function getScenarios(){ return read(KEYS.scenarios, []); }
  function renderScenarios(){ const list=$('cmsScenarioList'); if(!list) return; const scenarios=getScenarios(); list.innerHTML = scenarios.length ? scenarios.map(sc=>`<button type="button" class="cms-article-btn" data-scenario-id="${escapeAttr(sc.id)}"><strong>${escapeHtml(sc.title)}</strong><span>${escapeHtml(sc.category || 'General')} · ${(sc.tags||[]).map(escapeHtml).join(', ')}</span></button>`).join('') : '<p class="cms-empty">No scenarios yet.</p>'; list.querySelectorAll('[data-scenario-id]').forEach(btn=>btn.addEventListener('click',()=>loadScenario(btn.dataset.scenarioId))); }
  function newScenario(){ selectedScenarioId=null; $('cmsScenarioForm').reset(); $('scenarioId').value=''; }
  function loadScenario(id){ const sc=getScenarios().find(s=>s.id===id); if(!sc) return; selectedScenarioId=id; $('scenarioId').value=sc.id; $('scenarioTitle').value=sc.title||''; $('scenarioCategory').value=sc.category||''; $('scenarioReply').value=sc.reply||''; $('scenarioEscalation').value=sc.escalation||''; $('scenarioTags').value=(sc.tags||[]).join(', '); document.querySelectorAll('[data-scenario-id]').forEach(btn=>btn.classList.toggle('is-active',btn.dataset.scenarioId===id)); }
  function saveScenario(event){ event.preventDefault(); const id=$('scenarioId').value || ('scenario-'+Date.now()); const scenario={ id, title:$('scenarioTitle').value.trim(), category:$('scenarioCategory').value.trim(), reply:$('scenarioReply').value.trim(), escalation:$('scenarioEscalation').value.trim(), tags:splitTags($('scenarioTags').value), updatedAt:new Date().toISOString() }; if(!scenario.title){ showOutput('Scenario title is required.'); return; } const scenarios=getScenarios().filter(s=>s.id!==id); scenarios.unshift(scenario); write(KEYS.scenarios, scenarios); $('scenarioId').value=id; selectedScenarioId=id; renderScenarios(); addActivity('Saved scenario: '+scenario.title); showOutput('Scenario saved locally.'); }
  function deleteScenario(){ const id=$('scenarioId').value; if(!id){ showOutput('Select a scenario first.'); return; } confirmAction('Delete this scenario? This action only affects local CMS data.', function(){ write(KEYS.scenarios,getScenarios().filter(s=>s.id!==id)); newScenario(); renderScenarios(); addActivity('Deleted a scenario.'); showOutput('Scenario deleted.'); showToast('Scenario deleted.'); }); }

  function renderDashboard(){
    const stats=$('cmsDashboardStats'); if(!stats) return;
    const overrides=Object.values(getOverrides()); const published=overrides.filter(o=>o.status==='published').length; const drafts=overrides.filter(o=>o.status==='draft').length; const archived=overrides.filter(o=>o.status==='archived').length; const scenarios=getScenarios().length; const feedback=read(KEYS.feedback,{}); const feedbackCount=Object.values(feedback).reduce((sum,x)=>sum+(x.helpful||0)+(x.outdated||0)+(x.needsUpdate||0),0);
    stats.innerHTML = [ ['Total Articles', getArticles().length], ['Local Drafts', drafts], ['Published Edits', published], ['Archived', archived], ['Scenarios', scenarios], ['Users', getUsers().length], ['Feedback Items', feedbackCount] ].map(([label,value])=>`<div class="admin-stat-card"><span>${label}</span><strong>${value}</strong></div>`).join('');
    renderPopularArticles(); renderRecentActivity();
  }
  function renderPopularArticles(){ const el=$('cmsPopularArticles'); if(!el) return; const views=read(KEYS.views,{}); const rows=getArticles().map(a=>({title:a.title,url:a.url,count:views[a.id]||0})).sort((a,b)=>b.count-a.count).slice(0,6); el.innerHTML=rows.map(r=>`<div class="cms-list-row"><strong>${escapeHtml(r.title)}</strong><span>${r.count} views</span></div>`).join('') || '<p class="cms-empty">No article views yet.</p>'; }
  function renderRecentActivity(){ const el=$('cmsRecentActivity'); if(!el) return; const activity=read(KEYS.activity,[]); el.innerHTML=activity.slice(0,8).map(a=>`<div class="cms-list-row"><strong>${escapeHtml(a.text)}</strong><span>${formatDate(a.at)}</span></div>`).join('') || '<p class="cms-empty">No activity yet.</p>'; }
  function renderAnalytics(){ renderSearchAnalytics(); renderFeedbackAnalytics(); }
  function removeSearchTypingNoise(entries) {
    const all = Object.entries(entries || {})
      .filter(function ([q, count]) { return String(q || '').trim().length >= 3 && Number(count) > 0; })
      .sort(function (a, b) { return b[0].length - a[0].length; });

    return all.filter(function ([query, count]) {
      return !all.some(function ([longer, longCount]) {
        return longer !== query && longer.startsWith(query) && longer.length > query.length && Number(longCount) >= Number(count);
      });
    });
  }

  function renderSearchAnalytics(){
    const el=$('cmsSearchAnalytics');
    if(!el) return;
    const data=read(KEYS.analytics,{queries:{},zeroResults:{}});
    const rows=removeSearchTypingNoise(data.queries).sort((a,b)=>b[1]-a[1]).slice(0,10);
    const zero=removeSearchTypingNoise(data.zeroResults).sort((a,b)=>b[1]-a[1]).slice(0,8);
    el.innerHTML = '<h3>Top Searches</h3>' + (rows.map(([q,c])=>`<div class="cms-list-row"><strong>${escapeHtml(q)}</strong><span>${c} searches</span></div>`).join('') || '<p class="cms-empty">No searches yet.</p>') + '<h3>Zero Result Searches</h3>' + (zero.map(([q,c])=>`<div class="cms-list-row"><strong>${escapeHtml(q)}</strong><span>${c} times</span></div>`).join('') || '<p class="cms-empty">No zero-result searches yet.</p>');
  }
  function renderFeedbackAnalytics(){ const el=$('cmsFeedbackAnalytics'); if(!el) return; const fb=read(KEYS.feedback,{}); const rows=getArticles().map(a=>({a, f:fb[a.id]||{}})).filter(row=>(row.f.helpful||row.f.outdated||row.f.needsUpdate)); el.innerHTML = rows.map(row=>`<div class="cms-list-row"><strong>${escapeHtml(row.a.title)}</strong><span>Helpful: ${row.f.helpful||0} · Outdated: ${row.f.outdated||0} · Needs update: ${row.f.needsUpdate||0}</span></div>`).join('') || '<p class="cms-empty">No feedback recorded yet.</p>'; }


  function getFileBaseName(fileName) {
    return String(fileName || 'Uploaded Document').replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function sentenceCaseTitle(text) {
    const clean = String(text || 'Uploaded Document').trim();
    return clean.charAt(0).toUpperCase() + clean.slice(1);
  }

  function normalizeExtractedText(text) {
    return String(text || '')
      .replace(/\r/g, '\n')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  function textToParagraphs(text) {
    return normalizeExtractedText(text)
      .split(/\n\s*\n|\n(?=[A-Z0-9][^\n]{0,90}:)/)
      .map(p => p.trim())
      .filter(Boolean)
      .slice(0, 24);
  }

  function getKeyPointsFromText(text, limit = 7) {
    const cleaned = normalizeExtractedText(text);
    const lines = cleaned.split('\n').map(l => l.trim()).filter(Boolean);
    const bulletLike = lines.filter(l => /^[-•*]\s+|^\d+[.)]\s+|^[A-Z]\)\s+/i.test(l)).map(l => l.replace(/^[-•*]\s+|^\d+[.)]\s+|^[A-Z]\)\s+/i, '').trim());
    if (bulletLike.length >= 3) return bulletLike.slice(0, limit);
    return cleaned
      .split(/(?<=[.!?])\s+/)
      .map(s => s.trim())
      .filter(s => s.length > 35 && s.length < 220)
      .slice(0, limit);
  }

  function extractQuestions(text, limit = 8) {
    const lines = normalizeExtractedText(text).split('\n').map(l => l.trim()).filter(Boolean);
    return lines.filter(l => /\?$/.test(l) || /^(q\d*[:.)]|question[:.)]|faq[:.)])/i.test(l)).slice(0, limit);
  }


  function splitIntoDocumentUnits(text) {
    const cleaned = normalizeExtractedText(text);
    const raw = cleaned
      .split(/\n+|(?<=[.!?])\s+(?=[A-Z0-9])/)
      .map(x => x.replace(/^[-•*]\s+|^\d+[.)]\s+|^[A-Z]\)\s+/i, '').trim())
      .filter(Boolean);
    const seen = new Set();
    return raw.filter(unit => {
      const simple = unit.toLowerCase().replace(/\s+/g, ' ');
      if (simple.length < 18 || simple.length > 450) return false;
      if (seen.has(simple)) return false;
      seen.add(simple);
      return true;
    });
  }

  function scoreImportantUnit(unit, type) {
    const text = unit.toLowerCase();
    let score = 0;
    const high = [
      'must', 'shall', 'required', 'eligible', 'not eligible', 'cannot', 'must not', 'should not',
      'refund', 'cooling-off', 'cooling off', 'fee', 'charged', 'charge', 'rm', 'payment', 'limit',
      'maximum', 'minimum', 'within', 'days', 'working days', 'validity', 'coverage', 'covered',
      'excluded', 'exclusion', 'liability', 'responsible', 'not responsible', 'terminate',
      'suspend', 'cancel', 'delivery', 'return', 'replacement', 'warranty', 'privacy', 'pdpa',
      'personal data', 'recorded', 'otp', 'password', 'mykad', 'military id', 'escalate'
    ];
    const medium = ['user', 'member', 'buyer', 'merchant', 'service', 'agent', 'support', 'call', 'email', 'account', 'app', 'vehicle', 'towing', 'insurance', 'road tax'];
    high.forEach(k => { if (text.includes(k)) score += 4; });
    medium.forEach(k => { if (text.includes(k)) score += 1; });
    if (/\bRM\s?\d|\d+\s?(km|kilometre|days|working days|months|year|%)\b/i.test(unit)) score += 6;
    if (/^(section|article|clause|\d+(\.\d+)*|[A-Z]\)|[A-Z]\.)\s/i.test(unit)) score += 2;
    if (type === 'faq' && /\?/.test(unit)) score += 5;
    if (type === 'tnc' && /(terms|condition|policy|liability|refund|shall|must|excluded)/i.test(unit)) score += 4;
    if (type === 'scenario' && /(scenario|tag|next action|response|what user says|mitigation)/i.test(unit)) score += 5;
    return score;
  }

  function classifyImportantUnit(unit) {
    const t = unit.toLowerCase();
    if (/(refund|return|replacement|cancel|cancellation|cooling)/.test(t)) return 'Refunds, returns & cancellations';
    if (/(fee|charge|rm|payment|price|cost|paid|payable|installment|instalment)/.test(t)) return 'Fees, payments & charges';
    if (/(eligible|eligibility|validity|coverage|covered|limit|maximum|minimum|km|kilometre|service start|working days)/.test(t)) return 'Eligibility, limits & coverage';
    if (/(excluded|exclusion|not responsible|liability|shall not|cannot|must not|illegal|unsafe|commercial|not towable)/.test(t)) return 'Exclusions & restrictions';
    if (/(otp|password|mykad|military id|personal data|pdpa|privacy|recording|recorded|security|unauthorised|unauthorized)/.test(t)) return 'Security, privacy & verification';
    if (/(escalate|complaint|dispute|tag|next action|agent|support|callback|email)/.test(t)) return 'Agent actions & escalation';
    return 'Key operational points';
  }

  function extractImportantOverview(text, type, maxItems = 20) {
    const units = splitIntoDocumentUnits(text);
    const ranked = units
      .map((unit, index) => ({ unit, index, score: scoreImportantUnit(unit, type), group: classifyImportantUnit(unit) }))
      .filter(item => item.score >= 3)
      .sort((a, b) => (b.score - a.score) || (a.index - b.index));

    const selected = [];
    const groupCount = {};
    for (const item of ranked) {
      const count = groupCount[item.group] || 0;
      if (count >= 5) continue;
      selected.push(item);
      groupCount[item.group] = count + 1;
      if (selected.length >= maxItems) break;
    }
    selected.sort((a, b) => a.index - b.index);
    return selected;
  }

  function extractDetectedSections(text, limit = 12) {
    const lines = normalizeExtractedText(text).split('\n').map(l => l.trim()).filter(Boolean);
    const sections = lines.filter(line => {
      if (line.length > 100) return false;
      return /^([A-Z]\)|\d+(\.\d+)*\s+|Article\s+\d+|Section\s+\d+|[A-Z][A-Z\s/&-]{5,})/i.test(line)
        || /(policy|terms|conditions|refund|eligibility|coverage|exclusion|faq|scenario|privacy|payment|delivery|login|activation)$/i.test(line);
    });
    const seen = new Set();
    return sections.filter(x => { const k=x.toLowerCase(); if(seen.has(k)) return false; seen.add(k); return true; }).slice(0, limit);
  }

  function buildOverviewHtml(text, type) {
    const overview = extractImportantOverview(text, type, 20);
    if (!overview.length) return '<p>No high-confidence highlights were detected. Please review the extracted source text manually.</p>';
    const groups = {};
    overview.forEach(item => {
      if (!groups[item.group]) groups[item.group] = [];
      groups[item.group].push(item.unit);
    });
    return Object.entries(groups).map(([group, items]) => `
      <h3>${escapeHtml(group)}</h3>
      <ul>${items.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul>
    `).join('');
  }

  function buildSourcePreviewHtml(text) {
    const paragraphs = textToParagraphs(text);
    if (!paragraphs.length) return '<p>No readable text was extracted.</p>';
    const first = paragraphs.slice(0, 4);
    const middleStart = Math.max(0, Math.floor(paragraphs.length / 2) - 2);
    const middle = paragraphs.slice(middleStart, middleStart + 4);
    const last = paragraphs.slice(-4);
    const chunks = [
      ['Opening excerpt', first],
      ['Middle excerpt', middle],
      ['Closing excerpt', last]
    ];
    return chunks.map(([label, items]) => `
      <h3>${escapeHtml(label)}</h3>
      ${items.map(p => `<p>${escapeHtml(p)}</p>`).join('\n')}
    `).join('');
  }

  function rowsToPlainText(rows, sheetName) {
    const cleanRows = (rows || [])
      .map(row => (row || []).map(cell => String(cell ?? '').trim()))
      .filter(row => row.some(Boolean));

    if (!cleanRows.length) return '';

    const lines = [];
    if (sheetName) lines.push('Sheet: ' + sheetName);
    cleanRows.forEach(row => lines.push(row.join(' | ')));
    return lines.join('\n');
  }

  function rowsToHtmlTable(rows, sheetName, maxRows = 80, maxCols = 12) {
    const cleanRows = (rows || [])
      .map(row => (row || []).map(cell => String(cell ?? '').trim()))
      .filter(row => row.some(Boolean))
      .slice(0, maxRows)
      .map(row => row.slice(0, maxCols));

    if (!cleanRows.length) return '';

    const header = cleanRows[0];
    const body = cleanRows.slice(1);
    return `
      <section class="kb-section">
        <h2>${escapeHtml(sheetName || 'Spreadsheet table')}</h2>
        <div class="table-wrap spreadsheet-table-wrap">
          <table class="kms-table spreadsheet-draft-table">
            <thead><tr>${header.map(cell => `<th>${escapeHtml(cell || 'Column')}</th>`).join('')}</tr></thead>
            <tbody>${body.map(row => `<tr>${header.map((_, i) => `<td>${escapeHtml(row[i] || '')}</td>`).join('')}</tr>`).join('')}</tbody>
          </table>
        </div>
        ${cleanRows.length >= maxRows ? '<p class="kb-note">Table preview limited for readability. Review the source file before publishing.</p>' : ''}
      </section>`;
  }

  function parseCsvText(text) {
    const rows = [];
    let row = [];
    let cell = '';
    let quoted = false;
    const input = String(text || '');

    for (let i = 0; i < input.length; i++) {
      const char = input[i];
      const next = input[i + 1];
      if (char === '"') {
        if (quoted && next === '"') { cell += '"'; i++; }
        else quoted = !quoted;
      } else if (char === ',' && !quoted) {
        row.push(cell); cell = '';
      } else if ((char === '\n' || char === '\r') && !quoted) {
        if (char === '\r' && next === '\n') i++;
        row.push(cell); cell = '';
        if (row.some(v => String(v).trim())) rows.push(row);
        row = [];
      } else {
        cell += char;
      }
    }
    row.push(cell);
    if (row.some(v => String(v).trim())) rows.push(row);
    return rows;
  }

  async function extractSpreadsheetContent(file) {
    const name = (file.name || '').toLowerCase();
    const isCsv = name.endsWith('.csv') || file.type.includes('csv');
    let sheetSummaries = [];
    let tableHtml = '';

    if (isCsv) {
      const text = await file.text();
      const rows = parseCsvText(text);
      sheetSummaries.push(rowsToPlainText(rows, 'CSV Data'));
      tableHtml = rowsToHtmlTable(rows, 'Spreadsheet table from CSV');
      return { text: sheetSummaries.join('\n\n'), tableHtml };
    }

    if (!window.XLSX) {
      throw new Error('Excel extraction library is not available. Please connect to the internet or upload CSV/TXT for this prototype.');
    }

    const arrayBuffer = await file.arrayBuffer();
    const workbook = window.XLSX.read(arrayBuffer, { type: 'array' });
    const firstSheets = workbook.SheetNames.slice(0, 5);

    firstSheets.forEach((sheetName, index) => {
      const sheet = workbook.Sheets[sheetName];
      const rows = window.XLSX.utils.sheet_to_json(sheet, { header: 1, blankrows: false, defval: '' });
      sheetSummaries.push(rowsToPlainText(rows, sheetName));
      if (index === 0) tableHtml = rowsToHtmlTable(rows, `Spreadsheet table – ${sheetName}`);
    });

    return { text: sheetSummaries.join('\n\n'), tableHtml };
  }

  async function extractUploadContent(file) {
    const name = (file.name || '').toLowerCase();
    if (name.endsWith('.xlsx') || name.endsWith('.xls') || name.endsWith('.csv') || file.type.includes('spreadsheet') || file.type.includes('excel')) {
      const spreadsheet = await extractSpreadsheetContent(file);
      return { text: spreadsheet.text || '', tableHtml: spreadsheet.tableHtml || '', sourceType: 'spreadsheet' };
    }

    if (name.endsWith('.txt') || name.endsWith('.md') || name.endsWith('.html') || name.endsWith('.htm') || file.type.startsWith('text/')) {
      return { text: await file.text(), tableHtml: '', sourceType: 'document' };
    }
    if (name.endsWith('.docx')) {
      if (!window.mammoth) throw new Error('DOCX extraction library is not available. Please connect to the internet or upload TXT/HTML for this prototype.');
      const arrayBuffer = await file.arrayBuffer();
      const result = await window.mammoth.extractRawText({ arrayBuffer });
      return { text: result.value || '', tableHtml: '', sourceType: 'document' };
    }
    if (name.endsWith('.pdf')) {
      if (!window.pdfjsLib) throw new Error('PDF extraction library is not available. Please connect to the internet or upload TXT/HTML for this prototype.');
      if (window.pdfjsLib.GlobalWorkerOptions) {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      }
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await window.pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      const parts = [];
      const maxPages = Math.min(pdf.numPages, 30);
      for (let i = 1; i <= maxPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        parts.push(content.items.map(item => item.str).join(' '));
      }
      return { text: parts.join('\n\n'), tableHtml: '', sourceType: 'document' };
    }
    throw new Error('Unsupported file type. Please upload TXT, MD, HTML, DOCX, PDF, CSV or Excel files.');
  }

  function buildDraftArticleHtml({ title, category, type, text, fileName, tableHtml, sourceType }) {
    const points = getKeyPointsFromText(text);
    const questions = extractQuestions(text);
    const importantOverview = extractImportantOverview(text, type, 20);
    const detectedSections = extractDetectedSections(text);
    const typeLabel = {
      spreadsheet: 'Spreadsheet Table Draft',
      faq: 'FAQ Article',
      tnc: 'T&C / Policy Summary',
      'agent-guide': 'Agent Guide',
      scenario: 'Scenario Guide'
    }[type] || (sourceType === 'spreadsheet' ? 'Spreadsheet Table Draft' : 'Agent Guide');

    const quickSource = importantOverview.length ? importantOverview.slice(0, 6).map(x => x.unit) : (type === 'faq' && questions.length ? questions.slice(0, 5) : points.slice(0, 5));
    const keyPointHtml = (points.length ? points : ['Review the uploaded source document and refine this draft before publishing.'])
      .map(point => `<li>${escapeHtml(point)}</li>`).join('');
    const quickHtml = (quickSource.length ? quickSource : ['Review this generated draft before publishing.'])
      .map(point => `<li>${escapeHtml(point)}</li>`).join('');
    const overviewHtml = buildOverviewHtml(text, type);
    const sectionHtml = detectedSections.length ? `<ul>${detectedSections.map(x => `<li>${escapeHtml(x)}</li>`).join('')}</ul>` : '<p>No clear section headings were detected.</p>';
    const sourceHtml = buildSourcePreviewHtml(text);

    let whatToSay = 'Thank you for contacting PERWIRA. Let me check the details based on our current reference document and guide you accordingly.';
    if (type === 'tnc') whatToSay = 'Based on the current terms and conditions, I can explain the key points that apply to your case. Please note that the latest official policy document will take precedence.';
    if (type === 'faq') whatToSay = 'I can help answer that based on the current FAQ. Let me explain the relevant point clearly.';
    if (type === 'scenario') whatToSay = 'I understand. Let me guide you based on the correct support scenario and next action.';

    return `
      <p class="kb-breadcrumb"><a href="KMS.html">Home</a> / ${escapeHtml(category || 'Draft')}</p>
      <h1 class="kb-title">${escapeHtml(title)}</h1>
      <div class="kb-meta"><span>Audience: Agents</span><span>Category: ${escapeHtml(category || 'Draft')}</span><span>Draft generated from document</span></div>

      <section class="kb-section quick-answer">
        <h2>Quick answer</h2>
        <ul>${quickHtml}</ul>
      </section>

      <section class="kb-section">
        <h2>Generated draft type</h2>
        <p>This draft was generated as a <strong>${escapeHtml(typeLabel)}</strong> from <strong>${escapeHtml(fileName)}</strong>. Review, edit and validate the content before publishing.</p>
      </section>

      <section class="kb-section quick-answer">
        <h2>Important information overview</h2>
        <p>This overview scans the whole uploaded document and highlights operationally important details such as rules, limits, fees, coverage, exclusions, privacy points, and escalation triggers.</p>
        ${overviewHtml}
      </section>

      ${tableHtml ? `
      <section class="kb-section quick-answer">
        <h2>Spreadsheet overview</h2>
        <p>The uploaded spreadsheet has been interpreted into a draft table. Review row labels, columns and figures before publishing.</p>
      </section>
      ${tableHtml}` : ''}

      <section class="kb-section">
        <h2>Detected document sections</h2>
        ${sectionHtml}
      </section>

      <section class="kb-section">
        <h2>Additional key points extracted</h2>
        <ul>${keyPointHtml}</ul>
      </section>

      <section class="kb-section">
        <h2>What to say</h2>
        <div class="reply-box"><strong>Suggested agent response:</strong><br><br>${escapeHtml(whatToSay)}</div>
      </section>

      <section class="kb-section">
        <h2>Internal handling notes</h2>
        <ul>
          <li>Confirm the user issue and match it against the latest official source document.</li>
          <li>Do not overpromise outcomes, timelines, refunds or eligibility unless confirmed in the official policy.</li>
          <li>Escalate if the case involves complaint, legal concern, payment dispute, privacy concern or unclear policy interpretation.</li>
        </ul>
      </section>

      <section class="kb-section kb-policy">
        <h2>Source reference</h2>
        <p>Generated from uploaded file: <strong>${escapeHtml(fileName)}</strong>.</p>
        <details>
          <summary>Extracted source text preview from multiple parts of document</summary>
          ${sourceHtml || '<p>No readable text was extracted.</p>'}
        </details>
        <p class="kb-note">This is a draft. Admin must review and publish manually before it should be treated as official KMS content.</p>
      </section>
      <p><br></p>`;
  }

  function ensureCategoryExists(name) {
    const clean = String(name || '').trim();
    if (!clean) return;
    const categories = getCategories();
    if (!categories.some(c => c.name.toLowerCase() === clean.toLowerCase())) {
      categories.push({ id: slug(clean), name: clean, archived: false, order: categories.length + 1 });
      write(KEYS.categories, categories);
    }
  }

  function ensureTagsExist(tags) {
    const existing = getTags();
    const merged = existing.slice();
    tags.forEach(tag => {
      if (tag && !merged.some(t => t.toLowerCase() === tag.toLowerCase())) merged.push(tag);
    });
    write(KEYS.tags, merged.sort((a,b)=>a.localeCompare(b)));
  }

  function createGeneratedDraftRecord({ title, category, type, html, text, fileName }) {
    const idBase = slug(title || fileName || 'uploaded-document');
    let id = idBase;
    const existingIds = new Set(getArticles().map(a => a.id));
    if (existingIds.has(id)) id = idBase + '-' + Date.now();
    const tags = Array.from(new Set([type, category, fileName.replace(/\.[^.]+$/, ''), ...getKeyPointsFromText(text, 5).join(' ').split(/\s+/).filter(w => w.length > 6).slice(0, 8)])).filter(Boolean);
    const article = {
      id,
      url: getDynamicArticleUrl(id),
      relatedArticles: [],
      title,
      category,
      version: '0.1',
      lastUpdated: new Date().toLocaleDateString(),
      tags,
      status: 'draft',
      description: `Draft generated from ${fileName}`,
      keywords: tags.join(' '),
      generated: true,
      sourceFile: fileName
    };
    const generated = getGeneratedArticles();
    generated.unshift(article);
    saveGeneratedArticles(generated);

    const overrides = getOverrides();
    overrides[id] = { ...article, html, plainText: stripHtml(html + ' ' + title + ' ' + category + ' ' + tags.join(' ')), updatedAt: new Date().toISOString() };
    saveOverrides(overrides);
    addVersion(overrides[id], 'draft-generated');
    return article;
  }


  function createNewArticleDraft() {
    const categories = getCategories().filter(function (c) { return !c.archived; });
    const category = categories[0]?.name || 'Imported Draft';
    const id = 'new-article-' + Date.now();
    const title = 'Untitled Article';
    const html = `
      <p class="kb-breadcrumb"><a href="KMS.html">Home</a> / ${escapeHtml(category)}</p>
      <h1 class="kb-title">${escapeHtml(title)}</h1>
      <div class="kb-meta"><span>Audience: Agents</span><span>Category: ${escapeHtml(category)}</span></div>
      <section class="kb-section quick-answer"><h2>Quick answer</h2><p>Write the key answer here.</p></section>
      <section class="kb-section"><h2>When to use this article</h2><ul><li>Add scenario or user question here.</li></ul></section>
      <section class="kb-section"><h2>What to say</h2><div class="reply-box">Add agent-ready response here.</div></section>
      <section class="kb-section kb-policy"><h2>Related articles</h2><ul><li>Add related article links here.</li></ul></section>
    `.trim();
    const article = {
      id,
      url: getDynamicArticleUrl(id),
      relatedArticles: [],
      title,
      category,
      version: '0.1',
      lastUpdated: new Date().toLocaleDateString(),
      tags: ['new article', category],
      status: 'draft',
      description: 'New draft article created in Admin CMS.',
      keywords: 'new article draft ' + category,
      generated: true,
      sourceFile: 'Admin CMS'
    };
    upsertGeneratedArticle(article);
    const overrides = getOverrides();
    overrides[id] = { ...article, html, plainText: stripHtml(html + ' ' + title + ' ' + category), updatedAt: new Date().toISOString() };
    saveOverrides(overrides);
    addVersion(overrides[id], 'draft-created');
    populateArticleList();
    populateTagFilter();
    loadArticle(id);
    renderDashboard();
    addActivity('Created new draft article: ' + title);
    showToast('New article draft created.');
  }

  async function generateDraftFromDocument() {
    const fileInput = $('docArticleFile');
    const status = $('docDraftStatus');
    const file = fileInput?.files?.[0];
    if (!file) { if (status) status.textContent = 'Please choose a document first.'; showToast('Choose a document first.'); return; }
    const type = $('docArticleType')?.value || 'agent-guide';
    const category = ($('docArticleCategory')?.value || 'Imported Draft').trim();
    const title = ($('docArticleTitle')?.value || sentenceCaseTitle(getFileBaseName(file.name))).trim();
    try {
      if (status) status.textContent = 'Extracting document text…';
      const extracted = await extractUploadContent(file);
      const text = normalizeExtractedText(extracted.text);
      if (!text || text.length < 20) throw new Error('The document was uploaded, but no readable text could be extracted.');
      if (status) status.textContent = 'Scanning full document and extracting important highlights…';
      ensureCategoryExists(category);
      const effectiveType = extracted.sourceType === 'spreadsheet' ? 'spreadsheet' : type;
      const html = buildDraftArticleHtml({ title, category, type: effectiveType, text, fileName: file.name, tableHtml: extracted.tableHtml, sourceType: extracted.sourceType });
      const article = createGeneratedDraftRecord({ title, category, type, html, text, fileName: file.name });
      ensureTagsExist(article.tags || []);
      refreshAll();
      switchTab('articles');
      loadArticle(article.id);
      addActivity('Generated draft article from document: ' + article.title);
      if (status) status.textContent = `Draft created: ${article.title}. Review it in Articles before publishing.`;
      showOutput(`Draft article created from ${file.name}: ${article.title}`);
      showToast('Document converted into draft article.');
    } catch (error) {
      if (status) status.textContent = 'Draft generation failed: ' + error.message;
      showOutput('Document draft generation failed: ' + error.message);
      showToast('Draft generation failed.');
    }
  }

  function updateSelectedFileName() {
    const input = $('docArticleFile');
    const label = $('docArticleFileName');
    if (!label) return;
    const file = input?.files?.[0];
    if (file) {
      label.textContent = file.name;
      label.classList.add('has-file');
    } else {
      label.textContent = 'No file selected';
      label.classList.remove('has-file');
    }
  }

  function initDocumentDropZone() {
    const dropZone = $('docDropZone');
    const input = $('docArticleFile');
    if (!dropZone || !input || dropZone.dataset.dropReady === 'true') return;
    dropZone.dataset.dropReady = 'true';

    function isAllowedFile(file) {
      const name = (file?.name || '').toLowerCase();
      return /\.(txt|md|html|htm|docx|pdf|csv|xlsx|xls)$/.test(name);
    }

    function setDroppedFile(file) {
      if (!file) return;
      if (!isAllowedFile(file)) {
        showToast('Unsupported file type. Upload TXT, MD, HTML, DOCX, PDF, CSV or Excel.');
        return;
      }
      const transfer = new DataTransfer();
      transfer.items.add(file);
      input.files = transfer.files;
      updateSelectedFileName();
      const status = $('docDraftStatus');
      if (status) status.textContent = 'File ready: ' + file.name + '. Click Generate Draft Article to continue.';
      showToast('File added: ' + file.name);
    }

    ['dragenter', 'dragover'].forEach(function (eventName) {
      dropZone.addEventListener(eventName, function (event) {
        event.preventDefault();
        event.stopPropagation();
        dropZone.classList.add('is-dragover');
      });
    });

    ['dragleave', 'dragend'].forEach(function (eventName) {
      dropZone.addEventListener(eventName, function (event) {
        event.preventDefault();
        event.stopPropagation();
        dropZone.classList.remove('is-dragover');
      });
    });

    dropZone.addEventListener('drop', function (event) {
      event.preventDefault();
      event.stopPropagation();
      dropZone.classList.remove('is-dragover');
      const file = event.dataTransfer?.files?.[0];
      setDroppedFile(file);
    });
  }

  function clearDocumentUpload() {
    if ($('docArticleFile')) $('docArticleFile').value = '';
    if ($('docArticleTitle')) $('docArticleTitle').value = '';
    if ($('docArticleCategory')) $('docArticleCategory').value = '';
    if ($('docDraftStatus')) $('docDraftStatus').textContent = 'No document uploaded yet.';
    updateSelectedFileName();
    bindUserManagement();
    getUsers();
    clearUserForm();
  }

  function exportData(){ const payload={ exportedAt:new Date().toISOString(), overrides:getOverrides(), history:read(KEYS.history,{}), categories:getCategories(), tags:getTags(), scenarios:getScenarios(), analytics:read(KEYS.analytics,{queries:{},zeroResults:{}}), feedback:read(KEYS.feedback,{}), views:read(KEYS.views,{}), activity:read(KEYS.activity,[]), generatedArticles:getGeneratedArticles(), notifications:getNotifications(), users:getUsers(), userActivity:getUserActivity() }; const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='perwira-kms-cms-data.json'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url); showOutput('CMS data exported.'); showToast('CMS data exported.'); }
  function importData(file){ if(!file) return; const reader=new FileReader(); reader.onload=function(){ try{ const data=JSON.parse(reader.result); if(data.overrides) write(KEYS.overrides,data.overrides); if(data.history) write(KEYS.history,data.history); if(data.categories) write(KEYS.categories,data.categories); if(data.tags) write(KEYS.tags,data.tags); if(data.scenarios) write(KEYS.scenarios,data.scenarios); if(data.analytics) write(KEYS.analytics,data.analytics); if(data.feedback) write(KEYS.feedback,data.feedback); if(data.views) write(KEYS.views,data.views); if(data.activity) write(KEYS.activity,data.activity); if(data.generatedArticles) saveGeneratedArticles(data.generatedArticles); if(data.notifications) saveNotifications(data.notifications); if(data.users) saveUsers(data.users); if(data.userActivity) saveUserActivity(data.userActivity); refreshAll(); showOutput('CMS data imported successfully.'); showToast('CMS data imported.'); } catch(e){ showOutput('Import failed: '+e.message); } }; reader.readAsText(file); }
  function clearAll(){ confirmAction('Clear all local CMS data from this browser? Export a backup first if needed.', function(){ Object.values(KEYS).forEach(key=>localStorage.removeItem(key)); refreshAll(); showOutput('All local CMS data cleared.'); showToast('Local CMS data cleared.'); }); }
  function refreshAll(){ populateCategorySelect(); populateArticleList(); renderDashboard(); renderTaxonomy(); renderScenarios(); renderAnalytics(); renderUsers(); if(selectedArticleId) renderVersionHistory(selectedArticleId); }

  function exec(command){ document.execCommand(command,false,null); $('cmsRichEditor').focus(); getEditorHtml(); }
  function formatBlock(tag){ document.execCommand('formatBlock', false, tag); $('cmsRichEditor').focus(); getEditorHtml(); }
  function createEditorLink(){
    const url = window.prompt('Enter link URL');
    if (!url) return;
    const safeUrl = /^https?:\/\//i.test(url) || /^mailto:/i.test(url) ? url : 'https://' + url;
    document.execCommand('createLink', false, safeUrl);
    $('cmsRichEditor').focus();
    getEditorHtml();
  }
  function insertHtml(type){
    const templates={
      'quick-answer':'<section class="kb-section quick-answer"><h2>Quick answer</h2><ul><li>Replace with key answer.</li></ul></section><p><br></p>',
      'reply-box':'<div class="reply-box"><strong>Agent response:</strong><br><br>Replace with copy-ready response.</div><p><br></p>',
      'escalation-box':'<section class="kb-section escalation-box"><h2>Escalate if</h2><ul><li>Replace with escalation trigger.</li></ul></section><p><br></p>',
      'policy-box':'<section class="kb-section kb-policy"><h2>Policy note</h2><p>Replace with policy reference or limitation.</p></section><p><br></p>',
      'checklist':'<section class="kb-section checklist-box"><h2>Admin / Agent checklist</h2><ul><li>Confirm user details.</li><li>Check system status.</li><li>Record next action.</li></ul></section><p><br></p>',
      'table':'<div class="table-wrap"><table class="kms-table"><thead><tr><th>Item</th><th>Details</th></tr></thead><tbody><tr><td>Example</td><td>Replace with content.</td></tr></tbody></table></div><p><br></p>',
      'divider':'<hr class="article-divider"><p><br></p>'
    };
    const editor = $('cmsRichEditor');
    if (!editor) return;
    editor.focus();
    document.execCommand('insertHTML', false, templates[type] || '<p><br></p>');
    ensureEditableLineAfterInsert(editor);
    $('cmsHtml').value = editor.innerHTML;
    updateLivePreview();
  }

  function ensureEditableLineAfterInsert(editor) {
    // Keep a normal editable paragraph after generated components so admins can continue typing
    // after inserting boxes/tables instead of getting stuck inside the inserted element.
    const last = editor.lastElementChild;
    if (!last || last.tagName.toLowerCase() !== 'p') {
      editor.insertAdjacentHTML('beforeend', '<p><br></p>');
    }

    const range = document.createRange();
    const selection = window.getSelection();
    const editableParagraphs = editor.querySelectorAll('p');
    const target = editableParagraphs[editableParagraphs.length - 1] || editor;
    range.selectNodeContents(target);
    range.collapse(false);
    selection.removeAllRanges();
    selection.addRange(range);
  }


  function initLayoutControls() {
    const sidebarToggle = $('adminSidebarToggle');
    const articleListToggle = $('articleListCollapseBtn');
    const workspace = document.querySelector('[data-admin-panel="articles"] .admin-workspace-v2');
    const articlePanel = $('adminArticleListPanel');

    function positionArticleCollapseButton() {
      document.documentElement.style.removeProperty('--article-collapse-left');
    }

    function updateArticleToggleLabel(collapsed) {
      if (!articleListToggle) return;
      const label = articleListToggle.querySelector('.panel-collapse-text');
      if (label) label.textContent = collapsed ? 'Show list' : 'Hide list';
      articleListToggle.setAttribute('aria-label', collapsed ? 'Expand article list' : 'Collapse article list');
    }

    const savedSidebar = localStorage.getItem('perwiraCmsSidebarCollapsed') === 'true';
    document.body.classList.toggle('admin-sidebar-collapsed', savedSidebar);
    if (sidebarToggle) {
      sidebarToggle.setAttribute('aria-expanded', String(!savedSidebar));
      sidebarToggle.title = savedSidebar ? 'Expand menu' : 'Collapse menu';
    }

    const savedArticleList = localStorage.getItem('perwiraCmsArticleListCollapsedV2') === 'true';
    if (workspace && articlePanel) {
      workspace.classList.toggle('article-list-collapsed', savedArticleList);
      articlePanel.classList.toggle('is-collapsed', savedArticleList);
    }
    if (articleListToggle) {
      articleListToggle.setAttribute('aria-expanded', String(!savedArticleList));
      articleListToggle.title = savedArticleList ? 'Expand article list' : 'Collapse article list';
      updateArticleToggleLabel(savedArticleList);
    }

    positionArticleCollapseButton();
    window.addEventListener('resize', positionArticleCollapseButton);
    window.addEventListener('scroll', positionArticleCollapseButton, { passive: true });

    sidebarToggle?.addEventListener('click', function () {
      const collapsed = !document.body.classList.contains('admin-sidebar-collapsed');
      document.body.classList.toggle('admin-sidebar-collapsed', collapsed);
      localStorage.setItem('perwiraCmsSidebarCollapsed', String(collapsed));
      sidebarToggle.setAttribute('aria-expanded', String(!collapsed));
      sidebarToggle.title = collapsed ? 'Expand menu' : 'Collapse menu';
      setTimeout(positionArticleCollapseButton, 320);
      showToast(collapsed ? 'Sidebar collapsed.' : 'Sidebar expanded.');
    });

    articleListToggle?.addEventListener('click', function () {
      if (!workspace || !articlePanel) return;
      const collapsed = !workspace.classList.contains('article-list-collapsed');
      workspace.classList.toggle('article-list-collapsed', collapsed);
      articlePanel.classList.toggle('is-collapsed', collapsed);
      localStorage.setItem('perwiraCmsArticleListCollapsedV2', String(collapsed));
      articleListToggle.setAttribute('aria-expanded', String(!collapsed));
      articleListToggle.title = collapsed ? 'Expand article list' : 'Collapse article list';
      updateArticleToggleLabel(collapsed);
      setTimeout(positionArticleCollapseButton, 320);
      showToast(collapsed ? 'Article list collapsed.' : 'Article list expanded.');
    });
  }


  function clearUserForm() {
    selectedUserId = null;
    if ($('cmsUserId')) $('cmsUserId').value = '';
    if ($('cmsFullName')) $('cmsFullName').value = '';
    if ($('cmsLoginUsername')) $('cmsLoginUsername').value = '';
    if ($('cmsUserRole')) $('cmsUserRole').value = 'agent';
    if ($('cmsUserStatus')) $('cmsUserStatus').value = 'active';
    if ($('cmsTempPassword')) $('cmsTempPassword').value = generateRandomPassword();
    if ($('cmsForcePasswordChange')) $('cmsForcePasswordChange').checked = true;
    if ($('cmsUserNotes')) $('cmsUserNotes').value = '';
    updateDeactivateUserButton();
  }

  function selectUser(id) {
    const user = getUserById(id);
    if (!user) return;
    selectedUserId = id;
    if ($('cmsUserId')) $('cmsUserId').value = user.id;
    if ($('cmsFullName')) $('cmsFullName').value = user.fullName || '';
    if ($('cmsLoginUsername')) $('cmsLoginUsername').value = user.username || '';
    if ($('cmsUserRole')) $('cmsUserRole').value = user.role || 'agent';
    if ($('cmsUserStatus')) $('cmsUserStatus').value = user.status || 'active';
    if ($('cmsTempPassword')) $('cmsTempPassword').value = user.password || '';
    if ($('cmsForcePasswordChange')) $('cmsForcePasswordChange').checked = !!user.mustChangePassword;
    if ($('cmsUserNotes')) $('cmsUserNotes').value = user.notes || '';
    renderUsers();
    updateDeactivateUserButton();
  }

  function updateDeactivateUserButton() {
    const btn = $('cmsDeactivateUserBtn');
    const user = selectedUserId ? getUserById(selectedUserId) : null;
    if (!btn) return;
    btn.textContent = user && user.status === 'inactive' ? 'Reactivate User' : 'Deactivate User';
    btn.disabled = !user || ['admin','store','storeadmin'].includes(user.username);
  }

  function renderUsers() {
    const list = $('cmsUserList');
    if (!list) return;

    const allUsers = getUsers();
    const activeCount = allUsers.filter(u => (u.status || 'active') === 'active').length;
    const inactiveCount = allUsers.filter(u => (u.status || 'active') === 'inactive').length;
    const passwordUpdateCount = allUsers.filter(u => !!u.mustChangePassword).length;
    const roleCount = new Set(allUsers.map(u => u.role || 'agent')).size;

    const stats = $('cmsUserStats');
    if (stats) {
      stats.innerHTML = `
        <div class="user-stat-card"><span>Active Users</span><strong>${activeCount}</strong></div>
        <div class="user-stat-card"><span>Inactive</span><strong>${inactiveCount}</strong></div>
        <div class="user-stat-card"><span>Password Update</span><strong>${passwordUpdateCount}</strong></div>
        <div class="user-stat-card"><span>Access Levels</span><strong>${roleCount}</strong></div>
      `;
    }

    const q = String($('cmsUserFilter')?.value || '').toLowerCase().trim();
    const users = allUsers.filter(function (user) {
      const haystack = [user.fullName, user.username, roleLabel(user.role), user.role, user.status, user.notes].join(' ').toLowerCase();
      return !q || haystack.includes(q);
    }).sort(function (a,b) {
      const activeSort = String(a.status || 'active').localeCompare(String(b.status || 'active'));
      return activeSort || (a.role || '').localeCompare(b.role || '') || (a.username || '').localeCompare(b.username || '');
    });

    list.innerHTML = users.map(function (user) {
      const isActive = (user.status || 'active') === 'active';
      const initials = String(user.fullName || user.username || 'U')
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map(part => part.charAt(0).toUpperCase())
        .join('') || 'U';
      return `<button type="button" class="user-card ${user.id === selectedUserId ? 'is-active' : ''} ${isActive ? 'is-user-active' : 'is-user-inactive'}" data-user-id="${user.id}">
        <span class="user-avatar" aria-hidden="true">${escapeHtml(initials)}</span>
        <span class="user-card-main">
          <strong>${escapeHtml(user.fullName || user.username)}</strong>
          <span class="user-card-meta">@${escapeHtml(user.username)} · ${escapeHtml(roleLabel(user.role))}</span>
          ${user.mustChangePassword ? '<span class="user-card-warning">Password update required</span>' : ''}
        </span>
        <span class="user-status-pill ${isActive ? 'active' : 'inactive'}">${escapeHtml(user.status || 'active')}</span>
      </button>`;
    }).join('') || '<p class="cms-empty">No users found.</p>';
    list.querySelectorAll('[data-user-id]').forEach(btn => btn.addEventListener('click', () => selectUser(btn.dataset.userId)));
    updateDeactivateUserButton();
  }

  function saveUserFromForm(event) {
    event.preventDefault();
    const fullName = String($('cmsFullName')?.value || '').trim();
    const username = normalizeUsername($('cmsLoginUsername')?.value);
    const role = $('cmsUserRole')?.value || 'agent';
    const status = $('cmsUserStatus')?.value || 'active';
    const password = sanitizeCredential($('cmsTempPassword')?.value);
    const mustChangePassword = !!$('cmsForcePasswordChange')?.checked;
    const notes = String($('cmsUserNotes')?.value || '').trim();
    if (!fullName || !username || !password) { showToast('Please complete full name, username and password.'); return; }
    if (password.length < 6) { showToast('Temporary password must be at least 6 characters.'); return; }
    const users = getUsers();
    const duplicate = users.find(u => normalizeUsername(u.username) === username && u.id !== selectedUserId);
    if (duplicate) { showToast('Username already exists. Please choose another username.'); return; }
    const now = new Date().toISOString();
    if (selectedUserId) {
      const idx = users.findIndex(u => u.id === selectedUserId);
      if (idx >= 0) {
        users[idx] = { ...users[idx], fullName, username, role, status, password, mustChangePassword, notes, updatedAt: now };
        saveUsers(users); addActivity('Updated user ' + username); showToast('User updated.'); renderUsers(); return;
      }
    }
    const user = { id: 'user-' + slug(username) + '-' + Date.now(), fullName, username, role, status, password, mustChangePassword, notes, createdAt: now, updatedAt: now };
    users.unshift(user); saveUsers(users); selectedUserId = user.id; addActivity('Created user ' + username); showToast('User created.'); renderUsers(); selectUser(user.id);
  }

  function toggleDeactivateSelectedUser() {
    if (!selectedUserId) return;
    const users = getUsers();
    const idx = users.findIndex(u => u.id === selectedUserId);
    if (idx < 0) return;
    if (['admin','store','storeadmin'].includes(users[idx].username)) { showToast('Default prototype users cannot be deactivated.'); return; }
    const nextStatus = users[idx].status === 'inactive' ? 'active' : 'inactive';
    if (!confirm(`${nextStatus === 'inactive' ? 'Deactivate' : 'Reactivate'} ${users[idx].username}?`)) return;
    users[idx].status = nextStatus; users[idx].updatedAt = new Date().toISOString();
    saveUsers(users); addActivity((nextStatus === 'inactive' ? 'Deactivated ' : 'Reactivated ') + users[idx].username); showToast('User status updated.'); renderUsers(); selectUser(users[idx].id);
  }

  function bindUserManagement() {
    $('cmsUserForm')?.addEventListener('submit', saveUserFromForm);
    $('cmsNewUserBtn')?.addEventListener('click', clearUserForm);
    $('cmsGeneratePasswordBtn')?.addEventListener('click', function () { if ($('cmsTempPassword')) $('cmsTempPassword').value = generateRandomPassword(); if ($('cmsForcePasswordChange')) $('cmsForcePasswordChange').checked = true; showToast('Random temporary password generated.'); });
    $('cmsDeactivateUserBtn')?.addEventListener('click', toggleDeactivateSelectedUser);
    $('cmsUserFilter')?.addEventListener('input', renderUsers);
  }

  function bindEvents(){
    document.querySelectorAll('.admin-nav-btn').forEach(btn=>btn.addEventListener('click',()=>switchTab(btn.dataset.adminTab)));
    $('cmsNewArticleBtn')?.addEventListener('click', createNewArticleDraft);
    $('cmsArticleFilter')?.addEventListener('input', populateArticleList);
    $('cmsStatusFilter')?.addEventListener('change', populateArticleList);
    $('cmsCategoryFilter')?.addEventListener('change', populateArticleList);
    $('cmsTagFilter')?.addEventListener('change', populateArticleList);
    $('cmsSortFilter')?.addEventListener('change', populateArticleList);
    $('cmsSaveDraftBtn')?.addEventListener('click',()=>saveArticle('draft'));
    $('cmsPublishBtn')?.addEventListener('click',()=>saveArticle('published'));
    $('cmsArchiveBtn')?.addEventListener('click', archiveArticle);
    $('cmsStatus')?.addEventListener('change', updateArticleActionState);
    $('cmsPreviewBtn')?.addEventListener('click', previewArticle);
    $('cmsDuplicateBtn')?.addEventListener('click', duplicateDraft);
    $('cmsResetBtn')?.addEventListener('click', resetDraft);
    $('cmsSyncHtmlBtn')?.addEventListener('click',()=>setEditorHtml($('cmsHtml').value));
    $('cmsRichEditor')?.addEventListener('input',()=>{ $('cmsHtml').value=$('cmsRichEditor').innerHTML; updateLivePreview(); });
    $('cmsHtml')?.addEventListener('input',()=>{});
    document.querySelectorAll('.rich-toolbar [data-command]').forEach(btn=>btn.addEventListener('click',()=>exec(btn.dataset.command)));
    document.querySelectorAll('.rich-toolbar [data-block]').forEach(btn=>btn.addEventListener('click',()=>formatBlock(btn.dataset.block)));
    document.querySelectorAll('.rich-toolbar [data-insert]').forEach(btn=>btn.addEventListener('click',()=>insertHtml(btn.dataset.insert)));
    document.querySelectorAll('.rich-toolbar [data-special="link"]').forEach(btn=>btn.addEventListener('click',createEditorLink));
    $('cmsCategoryForm')?.addEventListener('submit', addCategory);
    $('cmsTagForm')?.addEventListener('submit', addTag);
    $('cmsScenarioForm')?.addEventListener('submit', saveScenario);
    $('newScenarioBtn')?.addEventListener('click', newScenario);
    $('deleteScenarioBtn')?.addEventListener('click', deleteScenario);
    $('cmsExportBtn')?.addEventListener('click', exportData);
    $('cmsImportInput')?.addEventListener('change', e=>{ importData(e.target.files[0]); e.target.value=''; });
    $('cmsClearAllBtn')?.addEventListener('click', clearAll);
    $('docArticleFile')?.addEventListener('change', updateSelectedFileName);
    initDocumentDropZone();
    $('docGenerateDraftBtn')?.addEventListener('click', generateDraftFromDocument);
    $('docClearUploadBtn')?.addEventListener('click', clearDocumentUpload);
    updateSelectedFileName();
    bindUserManagement();
    getUsers();
    clearUserForm();
  }



  function initInlinePasswordToggles() {
    document.querySelectorAll('[data-toggle-password]').forEach(function (btn) {
      if (btn.dataset.bound === 'true') return;
      btn.dataset.bound = 'true';
      btn.addEventListener('click', function () {
        const input = $(btn.getAttribute('data-toggle-password'));
        if (!input) return;
        const show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        btn.setAttribute('aria-pressed', String(show));
      });
    });
  }

  function initFirstLoginPasswordForm() {
    initInlinePasswordToggles();
    $('firstLoginPasswordForm')?.addEventListener('submit', handleFirstLoginPasswordUpdate);
  }

  function initPasswordToggle(){
    const passwordInput = $('adminPassword');
    const toggle = $('passwordToggle');
    if(!passwordInput || !toggle) return;

    function syncState(){
      const isVisible = passwordInput.type === 'text';
      toggle.classList.toggle('is-visible', isVisible);
      toggle.setAttribute('aria-pressed', String(isVisible));
      toggle.setAttribute('aria-label', isVisible ? 'Hide password' : 'Show password');
    }

    toggle.addEventListener('click', function(){
      passwordInput.type = passwordInput.type === 'password' ? 'text' : 'password';
      syncState();
      passwordInput.focus();
    });

    syncState();
  }

  function initCms(){
    if(cmsInitialized) return; cmsInitialized=true;
    bindEvents(); initLayoutControls(); refreshAll(); const first=getArticles()[0]; if(first) loadArticle(first.id);
  }
  function initAuth(){ initPasswordToggle(); initFirstLoginPasswordForm(); $('adminLoginForm')?.addEventListener('submit', handleLogin); $('adminLogoutBtn')?.addEventListener('click', logout); const auth = getAuthSession(); if (auth.role === 'store') { window.location.href = 'pernama-store-personnel.html'; return; } if (auth.role === 'pernama-admin') { window.location.href = 'pernama-store-admin.html'; return; } if (auth.role === 'agent') { window.location.href = 'KMS.html'; return; } if(auth.role === 'admin' || auth.role === 'superadmin' || sessionStorage.getItem(LOGIN_KEY)==='true') { showAdminApp(); } else showLoginScreen(); }

  function escapeHtml(value){ return String(value||'').replace(/[&<>"]/g, ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch])); }
  function escapeAttr(value){ return escapeHtml(value).replace(/'/g,'&#39;'); }

  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', initAuth); else initAuth();
})();

// Final safety patch for Articles selector collapse state.
(function () {
  function syncArticleSelectorCollapse() {
    const workspace = document.querySelector('.admin-workspace-v2');
    const panel = document.getElementById('adminArticleListPanel');
    const btn = document.getElementById('articleListCollapseBtn');
    if (!workspace || !panel || !btn) return;

    const collapsed = workspace.classList.contains('article-list-collapsed') || panel.classList.contains('is-collapsed');
    workspace.classList.toggle('article-list-collapsed', collapsed);
    panel.classList.toggle('is-collapsed', collapsed);
    btn.setAttribute('aria-expanded', String(!collapsed));
    btn.title = collapsed ? 'Show article list' : 'Hide article list';
    btn.setAttribute('aria-label', collapsed ? 'Show article list' : 'Hide article list');
  }

  document.addEventListener('DOMContentLoaded', function () {
    syncArticleSelectorCollapse();
    const btn = document.getElementById('articleListCollapseBtn');
    if (!btn) return;
    btn.addEventListener('click', function () {
      setTimeout(syncArticleSelectorCollapse, 0);
    });
  });
})();
