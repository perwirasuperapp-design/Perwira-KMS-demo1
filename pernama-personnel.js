(function () {
  const AUTH_KEY = 'perwiraKmsAuthSession';
  const MATERIALS_KEY = 'pernamaLearningMaterials';
  const ACTIVITY_KEY = 'pernamaLearningActivity';

  function $(selector, root) { return (root || document).querySelector(selector); }
  function $all(selector, root) { return Array.from((root || document).querySelectorAll(selector)); }
  function read(key, fallback) { try { return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback)); } catch (e) { return fallback; } }
  function write(key, value) { localStorage.setItem(key, JSON.stringify(value)); }
  function slug(value) { return String(value || 'section').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'section'; }
  function escapeHtml(value) { return String(value || '').replace(/[&<>\"]/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch])); }
  function stripHtml(html) { const temp = document.createElement('div'); temp.innerHTML = html || ''; return temp.textContent.replace(/\s+/g, ' ').trim(); }

  function initPernamaPageLoader() {
    const loader = document.getElementById('pernamaPageLoader');
    if (!loader) return;
    const finish = function () {
      window.setTimeout(function () {
        loader.classList.add('is-hidden');
        window.setTimeout(function () {
          if (loader && loader.parentNode) loader.parentNode.removeChild(loader);
        }, 650);
      }, 1100);
    };
    if (document.readyState === 'complete') finish();
    else window.addEventListener('load', finish, { once: true });
  }


  const defaultSummary = {
    login: 'Login covers first-time access, OTP verification, forgot password, Remember Me and role-based sidebar access.',
    dashboard: 'Dashboard shows store performance, order history, order status and role-based analytics or basic order data.',
    orders: 'Order Management helps users search, filter, export and update Direct, Expired and Cancelled Orders.',
    stores: 'Store Management allows Admins and Store Managers to view and update store information, calendars and operating status.',
    catalog: 'Product Catalog allows Admin users to manage products, categories, images, import/export and archive/draft status.',
    users: 'User Management supports Admin and Store Manager control of users, roles, assigned stores, status and duplicate email checks.',
    inventory: 'Inventory Management supports stock visibility, SKU-based updates, import/export and store-level inventory control.',
    analytics: 'Analytics provides store performance charts including order completion, success rate, spend and best-selling products.',
    audit: 'Audit Log records user actions by timestamp, user, role, feature and action for transparency and compliance.',
    banner: 'Banner Hub allows Admin users to upload JPG/PNG banners, validate file size and set placements for PERNAMA Shop.',
    account: 'Account Management covers profile picture, editable names, locked email/phone and password changes.',
    'order-log': 'Order Log provides quick order lookup by valid Order ID and access to order details and printable summary.',
    support: 'Support Scenarios summarise common errors, messages and support actions across PERNAMA CMS modules.',
    faq: 'FAQ gives quick answers for login, dashboard, order management, store management, catalog, inventory and account questions.'
  };

  function getAuthSession() {
    try { return JSON.parse(sessionStorage.getItem(AUTH_KEY) || '{}'); } catch (e) { return {}; }
  }

  function clearAuthSession() {
    sessionStorage.removeItem(AUTH_KEY);
    sessionStorage.removeItem('perwiraKmsAdminLoggedIn');
  }

  function setTheme(theme) {
    const safe = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', safe);
    localStorage.setItem('perwiraStorePersonnelTheme', safe);
    $all('[data-logo-light]').forEach(function (img) {
      img.src = safe === 'dark' ? img.getAttribute('data-logo-dark') : img.getAttribute('data-logo-light');
    });
    $all('.personnel-theme-toggle, .theme-toggle').forEach(function (btn) {
      const isDark = safe === 'dark';
      btn.classList.toggle('is-dark', isDark);
      btn.setAttribute('aria-pressed', String(isDark));
      btn.setAttribute('aria-label', isDark ? 'Switch to light theme' : 'Switch to dark theme');
      const label = btn.querySelector('.theme-toggle-label') || btn.querySelector('strong');
      const thumb = btn.querySelector('.theme-toggle-thumb') || btn.querySelector('span');
      if (label) label.textContent = isDark ? 'Dark' : 'Light';
      if (thumb) thumb.textContent = isDark ? '☾' : '☀';
    });
  }

  function initTheme() {
    if (document.body.classList.contains('pernama-admin-page')) return;
    setTheme(localStorage.getItem('perwiraStorePersonnelTheme') || 'light');
    $all('.personnel-theme-toggle, .theme-toggle').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
        setTheme(current === 'dark' ? 'light' : 'dark');
      });
    });
  }

  function protectPage() {
    if (!document.body.matches('[data-personnel-protected="true"]')) return;
    const data = getAuthSession();
    if (!data.loggedIn || !['store', 'admin', 'pernama-admin'].includes(data.role)) {
      window.location.replace('index.html');
    }
  }

  function getMaterials() { return read(MATERIALS_KEY, []); }
  function saveMaterials(materials) { write(MATERIALS_KEY, materials); }

  function addActivity(text) {
    const activity = read(ACTIVITY_KEY, []);
    activity.unshift({ text, at: new Date().toISOString() });
    write(ACTIVITY_KEY, activity.slice(0, 30));
  }

  function ensureDefaultSectionMetadata() {
    $all('.personnel-section').forEach(function (section, index) {
      if (!section.dataset.learningId) section.dataset.learningId = section.id || ('section-' + (index + 1));
      if (!section.dataset.originalHtml) section.dataset.originalHtml = section.innerHTML;
      const title = section.querySelector('.section-head h2')?.textContent || section.id || 'Learning Section';
      if (!section.dataset.learningTitle) section.dataset.learningTitle = title;
      if (!section.dataset.learningSummary) section.dataset.learningSummary = defaultSummary[section.id] || stripHtml(section.innerHTML).slice(0, 180);
    });
  }

  function applyLearningOverrides() {
    if (!document.body.classList.contains('personnel-page')) return;
    ensureDefaultSectionMetadata();
    const materials = getMaterials();
    const nav = $('.personnel-nav');
    const main = $('.personnel-content');
    const existingIds = new Set($all('.personnel-section').map(s => s.dataset.learningId || s.id));

    materials.forEach(function (material) {
      if (!material || !material.id) return;
      const target = document.querySelector(`.personnel-section[data-learning-id="${CSS.escape(material.id)}"], #${CSS.escape(material.id)}`);
      if (target) {
        target.dataset.learningId = material.id;
        target.dataset.sectionText = [material.title, material.keywords, stripHtml(material.content)].join(' ');
        if (material.status === 'archived') {
          target.classList.add('is-archived-material');
          target.style.display = 'none';
          const navLink = nav && nav.querySelector(`a[href="#${CSS.escape(target.id)}"]`);
          if (navLink) navLink.style.display = 'none';
          return;
        }
        if (material.status === 'published' && material.content) {
          target.innerHTML = material.content;
          const h2 = target.querySelector('.section-head h2');
          if (h2 && material.title) h2.textContent = material.title;
        }
        return;
      }

      if (material.status === 'published' && !existingIds.has(material.id)) {
        const section = document.createElement('section');
        section.className = 'personnel-section personnel-custom-section';
        section.id = material.id;
        section.dataset.learningId = material.id;
        section.dataset.sectionText = [material.title, material.keywords, stripHtml(material.content)].join(' ');
        section.innerHTML = material.content || `
          <div class="section-head"><span>+</span><h2>${escapeHtml(material.title || 'Learning Material')}</h2></div>
          <div class="personnel-card"><p>No content available.</p></div>
        `;
        const faq = document.getElementById('faq');
        if (faq && faq.parentNode) faq.parentNode.insertBefore(section, faq);
        else if (main) main.appendChild(section);

        if (nav) {
          const link = document.createElement('a');
          link.href = '#' + section.id;
          link.textContent = material.title || 'Learning Material';
          nav.appendChild(link);
        }
        existingIds.add(material.id);
      }
    });
  }


  function readKmsJson(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback)); } catch (error) { return fallback; }
  }

  function isPernamaRelevant(item) {
    const text = [item.title, item.category, item.description, item.keywords, item.html, item.content, (item.tags || []).join(' ')].filter(Boolean).join(' ').toLowerCase();
    return /pernama|perwira shop|pernama shop|store|shop|marketplace|merchant|order|delivery|refund|return|inventory|product catalog/.test(text);
  }

  function getKmsArticleHtml(articleId, override, fallbackHtml) {
    if (override && override.html) return String(override.html);
    if (fallbackHtml) return String(fallbackHtml);
    if (window.KMS_ARTICLE_HTML && window.KMS_ARTICLE_HTML[articleId]) return String(window.KMS_ARTICLE_HTML[articleId]);
    return '';
  }

  function cleanKmsArticleHtml(html) {
    const temp = document.createElement('div');
    temp.innerHTML = html || '';

    temp.querySelectorAll('.kb-breadcrumb, .article-governance').forEach(function (node) { node.remove(); });
    temp.querySelectorAll('p, div').forEach(function (node) {
      const text = (node.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
      if (text === '← back to kms home' || text.includes('back to kms home')) node.remove();
    });
    temp.querySelectorAll('a').forEach(function (anchor) {
      const href = (anchor.getAttribute('href') || '').toLowerCase();
      const span = document.createElement('span');
      span.className = 'personnel-text-link-replacement';
      span.textContent = anchor.textContent || '';
      if (href.endsWith('.html') || href.includes('kms.html') || href.includes('cms-article.html')) {
        anchor.replaceWith(span);
      } else {
        anchor.removeAttribute('href');
        anchor.setAttribute('aria-disabled', 'true');
      }
    });
    temp.querySelectorAll('[style]').forEach(function (node) {
      node.removeAttribute('style');
    });
    return temp.innerHTML.trim();
  }

  function createPernamaKmsSection(item, index) {
    const sectionId = 'kms-pernama-' + slug(item.id || item.title || ('article-' + index));
    const rawHtml = item.html || '';
    const cleaned = cleanKmsArticleHtml(rawHtml);
    const section = document.createElement('section');
    section.className = 'personnel-section personnel-kms-integrated-section';
    section.id = sectionId;
    section.dataset.learningId = sectionId;
    section.dataset.learningTitle = item.title || 'PERNAMA Shop Guidance';
    section.dataset.learningSummary = item.description || 'PERNAMA Shop-related content published from KMS Admin.';
    section.dataset.sectionText = [item.title, item.category, item.description, item.keywords, stripHtml(cleaned)].join(' ');
    section.innerHTML = `
      <div class="section-head"><span>KMS</span><h2>${escapeHtml(item.title || 'PERNAMA Shop Guidance')}</h2></div>
      <div class="personnel-card personnel-kms-source-note">
        <strong>Published from KMS Admin</strong>
        <p>This article is shown directly inside the Store Personnel Learning Page. Store personnel do not need access to the Call Center KMS.</p>
      </div>
      <div class="personnel-card personnel-kms-body">
        ${cleaned || '<p>No article content is available yet. Please update this material in KMS Admin.</p>'}
      </div>
    `;
    return section;
  }

  function renderLinkedKmsArticles() {
    if (!document.body.classList.contains('personnel-page')) return;
    const holder = document.getElementById('pernamaLinkedKmsArticles');
    if (!holder) return;
    const overrides = readKmsJson('perwiraKmsCmsOverrides', {});
    const generated = readKmsJson('perwiraKmsGeneratedArticles', []);
    const items = [];

    if (Array.isArray(window.KMS_ARTICLES)) {
      window.KMS_ARTICLES.forEach(function (article) {
        const override = overrides[article.id] || {};
        const merged = {
          id: article.id,
          title: override.title || article.title,
          category: override.category || article.category,
          description: override.description || article.description || (article.tags || []).join(', '),
          keywords: [article.tags || [], override.tags || [], article.keywords || '', override.keywords || ''].flat().join(' '),
          html: getKmsArticleHtml(article.id, override, ''),
          status: override.status || article.status || 'published'
        };
        if (merged.status !== 'draft' && merged.status !== 'archived' && isPernamaRelevant(merged)) items.push(merged);
      });
    }

    generated.forEach(function (article) {
      const item = {
        id: article.id,
        title: article.title || 'KMS Article',
        category: article.category || 'KMS Article',
        description: article.description || '',
        keywords: [article.keywords || '', (article.tags || []).join(' ')].join(' '),
        html: article.html || article.content || '',
        status: article.status || 'draft'
      };
      if (item.status === 'published' && isPernamaRelevant(item)) items.push(item);
    });

    const unique = [];
    const seen = new Set();
    items.forEach(function (item) {
      const key = item.id || item.title;
      if (!key || seen.has(key)) return;
      seen.add(key);
      unique.push(item);
    });

    holder.innerHTML = '';
    const nav = $('.personnel-nav');
    if (nav) nav.querySelectorAll('.personnel-nav-kms-item, .personnel-nav-kms-label').forEach(function (node) { node.remove(); });

    if (!unique.length) {
      holder.innerHTML = '<p class="personnel-muted">No PERNAMA Shop-related KMS articles are currently published.</p>';
      return;
    }

    holder.innerHTML = '<div class="personnel-kms-overview"><strong>' + unique.length + ' related article' + (unique.length > 1 ? 's' : '') + ' available</strong><p>Content below is imported from KMS Admin and displayed as learning material for store personnel.</p></div>';

    const faq = document.getElementById('faq');
    const parent = holder.closest('.personnel-linked-kms')?.parentNode;
    unique.forEach(function (item, index) {
      const section = createPernamaKmsSection(item, index);
      const old = document.getElementById(section.id);
      if (old) old.remove();
      if (faq && faq.parentNode) faq.parentNode.insertBefore(section, faq);
      else if (parent) parent.appendChild(section);
      else holder.appendChild(section);
    });

    if (nav) {
      const faqLink = nav.querySelector('a[href="#faq"]');
      const label = document.createElement('div');
      label.className = 'personnel-nav-kms-label';
      label.textContent = 'PERNAMA Shop Updates';
      if (faqLink) nav.insertBefore(label, faqLink);
      else nav.appendChild(label);

      unique.forEach(function (item, index) {
        const link = document.createElement('a');
        link.className = 'personnel-nav-kms-item';
        link.href = '#kms-pernama-' + slug(item.id || item.title || ('article-' + index));
        link.textContent = item.title || 'PERNAMA Shop Guidance';
        if (faqLink) nav.insertBefore(link, faqLink);
        else nav.appendChild(link);
      });
    }
  }

  function buildSectionIndex() {
    return $all('.personnel-section').filter(section => section.style.display !== 'none').map(function (section) {
      const title = section.querySelector('.section-head h2')?.textContent || section.dataset.learningTitle || section.id;
      const text = (title + ' ' + section.textContent + ' ' + (section.dataset.sectionText || '')).toLowerCase();
      const summary = section.dataset.learningSummary || stripHtml(section.innerHTML).slice(0, 180);
      return { id: section.id, title, text, summary, section };
    });
  }

  function getSnippet(text, q) {
    if (!q) return text.slice(0, 160);
    const lower = text.toLowerCase();
    const idx = lower.indexOf(q.toLowerCase());
    if (idx < 0) return text.slice(0, 160);
    const start = Math.max(0, idx - 70);
    return (start > 0 ? '…' : '') + text.slice(start, Math.min(text.length, idx + 140)) + (idx + 140 < text.length ? '…' : '');
  }

  function initLearningSearch() {
    const search = document.getElementById('personnelSearch');
    if (!search) return;
    const panel = search.closest('.personnel-search-panel');
    let results = document.getElementById('personnelSearchResults');
    if (!results) {
      results = document.createElement('div');
      results.id = 'personnelSearchResults';
      results.className = 'personnel-search-results';
      panel.appendChild(results);
    }

    function runSearch() {
      const q = search.value.trim().toLowerCase();
      const sections = buildSectionIndex();
      let matches = [];

      sections.forEach(function (item) {
        const show = !q || item.text.includes(q);
        item.section.classList.toggle('is-hidden', !show);
        if (q && show) matches.push(item);
      });

      if (!q) {
        results.innerHTML = '<p class="personnel-search-tip">Type a keyword to filter sections and jump directly to the relevant module.</p>';
        return;
      }

      if (!matches.length) {
        results.innerHTML = '<div class="personnel-search-empty">No matching section found. Try terms like OTP, invalid PIN, SKU, inventory, banner or audit log.</div>';
        return;
      }

      results.innerHTML = `
        <div class="personnel-result-count">${matches.length} matching section${matches.length > 1 ? 's' : ''}</div>
        <div class="personnel-result-list">
          ${matches.map(item => `
            <a href="#${escapeHtml(item.id)}" class="personnel-result-card">
              <strong>${escapeHtml(item.title)}</strong>
              <span>${escapeHtml(getSnippet(stripHtml(item.section.innerHTML), q))}</span>
            </a>
          `).join('')}
        </div>
      `;
    }

    results.innerHTML = '<p class="personnel-search-tip">Type a keyword to filter sections and jump directly to the relevant module.</p>';
    search.addEventListener('input', runSearch);
    search.addEventListener('search', runSearch);
  }

  function initPortal() {
    if (!document.body.classList.contains('personnel-page')) return;
    const auth = getAuthSession();
    const topActions = $('.personnel-top-actions');
    if (topActions && ['pernama-admin', 'admin'].includes(auth.role) && !$('.personnel-admin-link')) {
      const link = document.createElement('a');
      link.href = 'pernama-store-admin.html';
      link.className = 'personnel-admin-link';
      link.textContent = 'Edit Learning Materials';
      topActions.insertBefore(link, topActions.firstChild);
    }

    const logout = $('.personnel-logout');
    if (logout) logout.addEventListener('click', function () {
      clearAuthSession();
      window.location.href = 'index.html';
    });

    const mobile = $('.personnel-mobile-menu');
    if (mobile) mobile.addEventListener('click', function () {
      document.body.classList.toggle('personnel-menu-open');
    });

    $all('.personnel-nav a').forEach(function (link) {
      link.addEventListener('click', function () {
        $all('.personnel-nav a').forEach(function (x) { x.classList.remove('is-active'); });
        link.classList.add('is-active');
        document.body.classList.remove('personnel-menu-open');
      });
    });

    applyLearningOverrides();
    renderLinkedKmsArticles();
    initLearningSearch();
  }

  document.addEventListener('DOMContentLoaded', function () {
    initPernamaPageLoader();
    initTheme();
    protectPage();
    initPortal();
  });
})();
