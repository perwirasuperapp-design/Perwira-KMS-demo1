// PERWIRA KMS homepage loader + article search

// Remove legacy language preference from older bilingual builds.
try {
  localStorage.removeItem('perwiraKmsLang');
} catch (error) {
  // Ignore localStorage errors in restricted environments.
}

document.documentElement.lang = 'en';

// Landing page loader: shown only on KMS homepage and only once per browser tab.
document.addEventListener('DOMContentLoaded', function () {
  const loader = document.getElementById('pageLoader');
  const isLandingPage = document.body.classList.contains('landing-page');

  if (!loader || !isLandingPage) return;

  const postLoginRole = sessionStorage.getItem('perwiraKmsPostLoginLoader');
  const forcePostLoginLoader = postLoginRole === 'agent';
  if (forcePostLoginLoader) {
    sessionStorage.removeItem('perwiraKmsPostLoginLoader');
    const title = loader.querySelector('.loader-title');
    const subtitle = loader.querySelector('.loader-subtitle');
    if (title) title.textContent = 'AGENT KMS';
    if (subtitle) subtitle.textContent = 'Preparing your knowledge workspace...';
  }

  const alreadySeen = sessionStorage.getItem('perwiraKmsLoaderSeen') === 'true';

  if (alreadySeen && !forcePostLoginLoader) {
    loader.remove();
    document.body.classList.remove('is-loading');
    return;
  }

  document.body.classList.add('is-loading');

  window.addEventListener('load', function () {
    setTimeout(function () {
      loader.classList.add('is-hidden');
      document.body.classList.remove('is-loading');
      sessionStorage.setItem('perwiraKmsLoaderSeen', 'true');

      setTimeout(function () {
        loader.remove();
      }, 650);
    }, 1800);
  });
});

// Search across KMS articles by title, category, description and keywords.
document.addEventListener('DOMContentLoaded', function () {
  const searchInput = document.querySelector('.search-input');
  const searchForm = document.querySelector('.search-box');
  const suggestionItems = document.querySelectorAll('.search-help li');
  const resultsContainer = document.querySelector('.search-results');

  if (!searchInput || !searchForm || !resultsContainer) return;

  let searchIndex = [
    {
      title: 'Getting Started – PERWIRA Super App activation guide',
      url: 'getting-started.html',
      category: 'Getting Started',
      description: 'What PERWIRA is, download options, DeCart login path, non-DeCart registration and activation flow.',
      keywords: 'getting started start here what is perwira super app download activate activation first login military id mykad temporary password website app store play store appgallery huawei onboarding decart pre-registered non-decart new user register sign up create password user guide'
    },
    {
      title: 'Common Issues – fast handling guide',
      url: 'common-issues.html',
      category: 'Common Issues',
      description: 'Fast handling for app not found, login failed, OTP, scam concern, MyKad concern and complaints.',
      keywords: 'common issues app not found cannot find app download fail slow internet login failed invalid credentials decart non-decart pre-registered register sign up create password otp never share otp mykad concern scam suspicious trust concern call recording refused complaint angry email request device constraint second device same phone no answer voicemail wrong number callback tags'
    },
    {
      title: 'Features & Benefits – PERWIRA ecosystem overview',
      url: 'feature-overview.html',
      category: 'Ecosystem Knowledge',
      description: 'Berita, Wallet, Mall, PERNAMA Shop, Bonus, Akademi and KASIH overview.',
      keywords: 'features benefits ecosystem berita dompet wallet mall pernama shop e-marketplace bonus ganjaran loyalty rewards vouchers discounts akademi e-learning kasih health wellbeing official announcements shopping defence community ltat warga kerja pertahanan'
    },
    {
      title: 'Campaigns & Promotions – Lucky Draw handling guide',
      url: 'campaigns-promotions.html',
      category: 'Campaigns',
      description: 'Lucky Draw guidance, eligibility wording and no-overpromise agent rules.',
      keywords: 'campaign promotion lucky draw cabutan bertuah september 2026 prize eligibility user asks prizes official communications do not overpromise luckydraw_query'
    },
    {
      title: 'PERWIRA Wallet – usage, reloads, and limits',
      url: 'wallet-perwira.html',
      category: 'Wallet',
      description: 'Wallet basics, reload methods, balance limits, fees and security.',
      keywords: 'wallet perwira reload topup top-up minimum reload rm10 rm 10 balance limit fee charges payment transfer bank fpx online banking virtual card prepaid card mpay unauthorized transaction dispute refund fraud security pin otp password dormant interest e-money trust account'
    },
    {
      title: 'PERNAMA Store – orders, delivery and returns',
      url: 'pernama-store.html',
      category: 'PERNAMA Store',
      description: 'PERNAMA E-Marketplace order flow, delivery overview, returns and refunds.',
      keywords: 'pernama store marketplace e-marketplace order purchase cart checkout delivery shipping courier return refund exchange damaged wrong item size colour merchant third party vendor cancellation mispriced payment ewallet cod pod installment epp warranty merchant contract delivery delay'
    },
    {
      title: 'QarQal Assist – Basic vs Premium package',
      url: 'qarqal-assist.html',
      category: 'QarQal Assist',
      description: 'Roadside assistance coverage, towing distances, exclusions and refund rules.',
      keywords: 'qarqal assist roadside assistance breakdown accident towing tow distance km coverage basic premium package motorcycle car flood ambulance rental car flight reimbursement funeral compensation claim refund cooling off roadtax insurance gazetted road commercial vehicle ev battery depletion jump start tyre battery rm3 per km'
    },
    {
      title: 'PERWIRA App – sign-up, login and profile',
      url: 'perwira-app.html',
      category: 'PERWIRA App',
      description: 'Sign-up eligibility, OTP issues, login failures, password resets, activation and profile.',
      keywords: 'perwira app account signup sign up register registration login logout password reset forgot otp verification id mykad military id referral family biometric profile delete account activation decart pre-registered non-decart outbound invalid credentials leading zero temporary password first login create password e-kyc facial scan my family'
    },
    {
      title: 'Berita / Perwira Connect CMS – overview',
      url: 'perwira-berita.html',
      category: 'Berita / CMS',
      description: 'CMS roles, dashboards, Message from the Minister, department news and Focused News.',
      keywords: 'berita news announcements message minister focused news perwira connect cms content management dashboard article publish creator admin roles user management approved pending rejected resubmission official updates'
    },
    {
      title: 'Outbound Activation Call Script',
      url: 'outbound-call-script.html',
      category: 'Outbound Project',
      description: 'Outbound call flow for activation, download guidance, login and feature walkthrough.',
      keywords: 'outbound call script activation walkthrough decart pre-registered non-decart new user register sign up create password support recording disclosure download website app store play store appgallery military id mykad temporary password speaker second device kedai pernama berita lucky draw september 2026 greeting verification closing'
    },
    {
      title: 'Outbound Call Scenarios & Mitigations',
      url: 'outbound-call-scenarios.html',
      category: 'Outbound Project',
      description: 'Common objections, device issues, privacy concerns, call tags and next actions.',
      keywords: 'scenario mitigation no answer voicemail wrong number busy callback scam suspicious trust concern call recording refused same phone second device no time app not found download fail military id forgot mykad concern invalid credentials otp never share password update not interested email request complaint angry lucky draw pdpa data use tags no_answer voicemail wrong_number callback_requested trust_concern recording_refused device_constraint app_not_found download_fail missing_username password_concern login_failed otp_flow pdpa_query'
    },
    {
      title: 'Activation Email Template',
      url: 'activation-email-template.html',
      category: 'Outbound Project',
      description: 'Ready-to-send activation email with download instructions, login guide and tutorial links.',
      keywords: 'email template activation guide download instructions app store play store huawei appgallery website tutorial youtube login military id mykad temporary password decart non-decart pre-registered register sign up create password lucky draw live chat support follow up email walkthrough send email guide user wants email'
    },
    {
      title: 'Privacy / PDPA Handling Guide',
      url: 'privacy-pdpa.html',
      category: 'Compliance',
      description: 'Data usage, call recording, PDPA response and privacy escalation guidance.',
      keywords: 'privacy pdpa personal data protection notice consent data use call recording qa quality assurance support onboarding activation personal information mykad military id contact number email unauthorized password otp sensitive credentials supervisor complaint withdraw consent correction access scam trust concern'
    }
  ];


  // Merge CMS-ready article manifest when available. This keeps the static KMS close to the future CMS data model.
  if (Array.isArray(window.KMS_ARTICLES)) {
    const manifestEntries = window.KMS_ARTICLES.map(function (article) {
      return {
        title: article.title,
        url: article.url,
        category: article.category,
        description: [article.version ? ('Version ' + article.version) : '', article.lastUpdated ? ('Updated ' + article.lastUpdated) : ''].filter(Boolean).join(' · '),
        keywords: (article.tags || []).join(' ')
      };
    });

    manifestEntries.forEach(function (entry) {
      const existing = searchIndex.find(function (item) { return item.url === entry.url; });
      if (existing) {
        existing.keywords = existing.keywords + ' ' + entry.keywords;
        existing.description = existing.description || entry.description;
      } else {
        searchIndex.push(entry);
      }
    });
  }

  function readGeneratedArticlesForSearch() {
    try { return JSON.parse(localStorage.getItem('perwiraKmsGeneratedArticles') || '[]'); } catch (error) { return []; }
  }

  readGeneratedArticlesForSearch().forEach(function (article) {
    if (!article || !article.id) return;
    searchIndex.push({
      id: article.id,
      title: article.title || 'Untitled Article',
      url: 'cms-article.html?id=' + encodeURIComponent(article.id),
      category: article.category || 'Imported Draft',
      status: article.status || 'draft',
      description: article.description || '',
      keywords: [article.keywords || '', (article.tags || []).join(' ')].join(' ')
    });
  });


  function readCmsScenariosForSearch() {
    try { return JSON.parse(localStorage.getItem('perwiraKmsScenarios') || '[]'); } catch (error) { return []; }
  }

  readCmsScenariosForSearch().forEach(function (scenario) {
    if (!scenario || !scenario.title) return;
    const status = scenario.status || 'published';
    if (status === 'archived' || status === 'draft') return;
    searchIndex.push({
      id: scenario.id,
      title: 'Scenario: ' + scenario.title,
      url: 'KMS.html#published-scenarios',
      category: scenario.category || 'Scenario Builder',
      status: 'published',
      description: scenario.reply ? scenario.reply.slice(0, 140) : 'Agent-ready scenario response and escalation path.',
      keywords: [scenario.title, scenario.category, scenario.reply, scenario.escalation, (scenario.tags || []).join(' ')].filter(Boolean).join(' ')
    });
  });


  function readCmsOverridesForSearch() {
    try {
      return JSON.parse(localStorage.getItem('perwiraKmsCmsOverrides') || '{}');
    } catch (error) {
      return {};
    }
  }

  function readCmsCategoriesForSearch() {
    try {
      return JSON.parse(localStorage.getItem('perwiraKmsCategories') || '[]');
    } catch (error) {
      return [];
    }
  }

  function isCategoryArchived(categoryName) {
    const categories = readCmsCategoriesForSearch();
    return categories.some(function (category) {
      return category.archived && String(category.name || '').toLowerCase() === String(categoryName || '').toLowerCase();
    });
  }

  function getCmsEnhancedItem(item) {
    const overrides = readCmsOverridesForSearch();
    const manifest = Array.isArray(window.KMS_ARTICLES) ? window.KMS_ARTICLES.find(function (article) { return article.url === item.url || article.id === item.id; }) : null;
    const itemId = item.id || (manifest && manifest.id);
    const override = itemId ? overrides[itemId] : null;
    const status = override ? (override.status || item.status || 'published') : (manifest ? (manifest.status || 'published') : (item.status || 'published'));
    const category = override ? (override.category || item.category) : item.category;
    const url = (override && override.url) ? override.url : item.url;

    return {
      id: itemId,
      title: override && override.title ? override.title : item.title,
      url: url,
      category: category,
      status: isCategoryArchived(category) ? 'archived' : status,
      description: override && override.description ? override.description : item.description,
      keywords: [item.keywords, override ? (override.tags || []).join(' ') : '', override ? (override.plainText || '') : ''].filter(Boolean).join(' ')
    };
  }


  function recordSearchAnalytics(query, resultCount) {
    try {
      const clean = String(query || '').trim().toLowerCase();
      if (!clean || clean.length < 3) return;
      const key = 'perwiraKmsSearchAnalytics';
      const lastKey = 'perwiraKmsLastRecordedSearch';
      const data = JSON.parse(localStorage.getItem(key) || '{"queries":{},"zeroResults":{}}');
      const last = JSON.parse(sessionStorage.getItem(lastKey) || '{}');
      const now = Date.now();

      // If a user typed a longer word shortly after a shorter prefix, remove the prefix noise.
      if (last.query && clean.startsWith(last.query) && clean !== last.query && now - Number(last.time || 0) < 6000) {
        if (data.queries[last.query]) {
          data.queries[last.query] -= 1;
          if (data.queries[last.query] <= 0) delete data.queries[last.query];
        }
        if (last.zero && data.zeroResults[last.query]) {
          data.zeroResults[last.query] -= 1;
          if (data.zeroResults[last.query] <= 0) delete data.zeroResults[last.query];
        }
      }

      data.queries[clean] = (data.queries[clean] || 0) + 1;
      if (resultCount === 0) data.zeroResults[clean] = (data.zeroResults[clean] || 0) + 1;
      localStorage.setItem(key, JSON.stringify(data));
      sessionStorage.setItem(lastKey, JSON.stringify({ query: clean, time: now, zero: resultCount === 0 }));
    } catch (error) {}
  }

  // Expose the same analytics recorder for the global header search.
  // Without this, top-right search can return results but won't update Admin CMS analytics.
  window.recordKmsSearchAnalytics = recordSearchAnalytics;

  function filterSuggestions(query) {
    const q = query.trim().toLowerCase();

    suggestionItems.forEach(function (item) {
      const text = item.textContent.toLowerCase();
      item.style.display = !q || text.includes(q) ? '' : 'none';
    });
  }

  function scoreItem(item, q) {
    const enhanced = getCmsEnhancedItem(item);
    const title = enhanced.title.toLowerCase();
    const category = enhanced.category.toLowerCase();
    const description = enhanced.description.toLowerCase();
    const keywords = enhanced.keywords.toLowerCase();
    let score = 0;

    if (title.includes(q)) score += 10;
    if (category.includes(q)) score += 7;
    if (description.includes(q)) score += 4;
    if (keywords.includes(q)) score += 2;

    return score;
  }

  function runSearch() {
    const q = searchInput.value.trim().toLowerCase();
    resultsContainer.innerHTML = '';

    if (!q) {
      resultsContainer.innerHTML = '<p class="search-note">Type a keyword to see matching articles.</p>';
      return;
    }

    const matches = searchIndex
      .map(function (item) { return { item: item, enhanced: getCmsEnhancedItem(item), score: scoreItem(item, q) }; })
      .filter(function (entry) { return entry.score > 0 && entry.enhanced.status !== 'archived' && entry.enhanced.status !== 'draft'; })
      .sort(function (a, b) { return b.score - a.score; });

    recordSearchAnalytics(q, matches.length);

    if (!matches.length) {
      resultsContainer.innerHTML = '<p class="search-note">No direct matches. Try words like "app not found", "scam", "OTP", "PDPA", "lucky draw", "wallet", "refund" or "towing".</p>';
      return;
    }

    const list = document.createElement('ul');
    list.className = 'search-results-list';

    matches.forEach(function (entry) {
      const item = entry.enhanced || getCmsEnhancedItem(entry.item);
      const li = document.createElement('li');
      li.className = 'search-result-item';
      li.innerHTML = `
        <a href="${item.url}"><strong>${item.title}</strong></a><br />
        <span class="search-result-desc"><b>${item.category}</b> · ${item.description}</span>
      `;
      list.appendChild(li);
    });

    resultsContainer.appendChild(list);
  }

  filterSuggestions('');
  resultsContainer.innerHTML = '<p class="search-note">Type a keyword to see matching articles.</p>';

  searchInput.addEventListener('input', function () {
    filterSuggestions(searchInput.value);
    if (!searchInput.value.trim()) runSearch();
  });

  searchForm.addEventListener('submit', function (event) {
    event.preventDefault();
    runSearch();
  });
});

// Persistent light/dark theme toggle across KMS pages.
// Theme preference is intentionally separated by portal so one role/user area
// does not change another role/user area's display preference.
(function () {
  function getThemeStorageKey() {
    if (document.body.classList.contains('admin-body') || document.body.classList.contains('admin-v2')) {
      return 'perwiraKmsAdminTheme';
    }
    return 'perwiraKmsAgentTheme';
  }
  const STORAGE_KEY = getThemeStorageKey();


  function updatePerwiraLogoForTheme(theme) {
    const isDark = theme === 'dark';
    const lightLogo = 'perwira-logo.png';
    const darkLogo = 'perwira-logo-white.png';

    document.querySelectorAll('img.brand-logo, img.admin-login-logo, .admin-sidebar-brand img').forEach(function (img) {
      img.src = isDark ? darkLogo : lightLogo;
      img.setAttribute('data-theme-logo', isDark ? 'dark' : 'light');
    });
  }

  function applyTheme(theme) {
    const safeTheme = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', safeTheme);
    document.body.classList.toggle('dark-theme', safeTheme === 'dark');
    updatePerwiraLogoForTheme(safeTheme);

    document.querySelectorAll('.theme-toggle').forEach(function (button) {
      const isDark = safeTheme === 'dark';
      button.classList.toggle('is-dark', isDark);
      button.setAttribute('aria-pressed', String(isDark));
      button.setAttribute('aria-label', isDark ? 'Switch to light theme' : 'Switch to dark theme');
      const label = button.querySelector('.theme-toggle-label');
      const icon = button.querySelector('.theme-toggle-thumb');
      if (label) label.textContent = isDark ? 'Dark' : 'Light';
      if (icon) icon.textContent = isDark ? '☾' : '☀';
    });
  }

  function initThemeToggle() {
    const savedTheme = localStorage.getItem(STORAGE_KEY) || 'light';
    applyTheme(savedTheme);

    document.querySelectorAll('.theme-toggle').forEach(function (button) {
      button.addEventListener('click', function () {
        const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
        const next = current === 'dark' ? 'light' : 'dark';
        localStorage.setItem(STORAGE_KEY, next);
        applyTheme(next);
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initThemeToggle);
  } else {
    initThemeToggle();
  }
})();


// Left sidebar navigation toggle
(function () {
  function initSidebar() {
    const body = document.body;
    const menuButton = document.querySelector('.menu-toggle');
    const sidebar = document.getElementById('sideNav');
    const closeTargets = document.querySelectorAll('[data-sidebar-close]');

    if (!menuButton || !sidebar) return;

    function setSidebar(open) {
      body.classList.toggle('sidebar-open', open);
      menuButton.setAttribute('aria-expanded', String(open));
    }

    menuButton.addEventListener('click', function () {
      setSidebar(!body.classList.contains('sidebar-open'));
    });

    closeTargets.forEach(function (target) {
      target.addEventListener('click', function () {
        setSidebar(false);
      });
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        setSidebar(false);
      }
    });

    const currentPage = window.location.pathname.split('/').pop() || 'KMS.html';
    sidebar.querySelectorAll('a').forEach(function (link) {
      const linkPage = link.getAttribute('href');
      if (linkPage === currentPage) {
        link.classList.add('is-active');
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSidebar);
  } else {
    initSidebar();
  }
})();

// Temporary browser-based CMS override layer.
// This allows admins to edit KMS article content locally before a real backend/database is built.
(function () {
  const STORAGE_KEY = 'perwiraKmsCmsOverrides';

  function readOverrides() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    } catch (error) {
      return {};
    }
  }

  function getCurrentFileName() {
    return window.location.pathname.split('/').pop() || 'KMS.html';
  }

  function findCurrentArticle() {
    if (!Array.isArray(window.KMS_ARTICLES)) return null;
    const currentFile = getCurrentFileName();
    return window.KMS_ARTICLES.find(function (article) {
      return article.url === currentFile;
    }) || null;
  }

  function applyCmsOverride() {
    const articleMeta = findCurrentArticle();
    if (!articleMeta) return;

    const overrides = readOverrides();
    const override = overrides[articleMeta.id];
    const article = document.querySelector('article.kb-article');
    if (!article) return;

    if (override && override.status === 'archived') {
      document.title = 'Archived Article – PERWIRA KMS';
      article.innerHTML = `
        <p class="kb-breadcrumb"><a href="KMS.html">Home</a> / Archived</p>
        <h1 class="kb-title">Article Archived</h1>
        <section class="kb-section quick-answer">
          <h2>This article is currently unavailable</h2>
          <p>This article has been archived in the Admin CMS and is hidden from KMS navigation and search results in this browser.</p>
          <p><a href="KMS.html">Return to KMS Home</a> or <a href="index.html">open Admin CMS</a> to restore it.</p>
        </section>`;
      return;
    }

    if (!override || !override.html || override.status !== 'published') return;

    article.innerHTML = override.html;

    if (override.title) {
      document.title = override.title + ' – PERWIRA KMS';
    }

    const banner = document.createElement('div');
    banner.className = 'cms-edit-banner';
    banner.innerHTML = '<strong>Local CMS edit applied.</strong> This article is showing a browser-saved published edit. <a href="index.html">Open Admin CMS</a>';
    article.parentNode.insertBefore(banner, article);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', applyCmsOverride);
  } else {
    applyCmsOverride();
  }
})();


// Lightweight operational intelligence layer: article views, feedback and copy buttons.
(function () {
  function read(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback)); } catch (error) { return fallback; }
  }
  function write(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (error) {} }
  function getCurrentArticle() {
    if (!Array.isArray(window.KMS_ARTICLES)) return null;
    const currentFile = window.location.pathname.split('/').pop() || 'KMS.html';
    return window.KMS_ARTICLES.find(function (article) { return article.url === currentFile; }) || null;
  }
  function trackArticleView() {
    const article = getCurrentArticle();
    if (!article) return;
    const views = read('perwiraKmsArticleViews', {});
    views[article.id] = (views[article.id] || 0) + 1;
    write('perwiraKmsArticleViews', views);
  }
  function addFeedbackWidget() {
    const articleMeta = getCurrentArticle();
    const article = document.querySelector('article.kb-article');
    if (!articleMeta || !article || article.querySelector('.article-feedback')) return;
    const widget = document.createElement('section');
    widget.className = 'article-feedback';
    widget.innerHTML = `
      <strong>Was this article useful?</strong>
      <div class="article-feedback-actions">
        <button type="button" data-feedback="helpful">👍 Helpful</button>
        <button type="button" data-feedback="outdated">⚠ Outdated</button>
        <button type="button" data-feedback="needsUpdate">✏ Needs Update</button>
      </div>
      <p class="article-feedback-note" aria-live="polite"></p>
    `;
    article.appendChild(widget);
    widget.querySelectorAll('[data-feedback]').forEach(function (button) {
      button.addEventListener('click', function () {
        const type = button.dataset.feedback;
        const feedback = read('perwiraKmsArticleFeedback', {});
        feedback[articleMeta.id] = feedback[articleMeta.id] || { helpful: 0, outdated: 0, needsUpdate: 0 };
        feedback[articleMeta.id][type] = (feedback[articleMeta.id][type] || 0) + 1;
        feedback[articleMeta.id].lastSubmittedAt = new Date().toISOString();
        write('perwiraKmsArticleFeedback', feedback);
        const note = widget.querySelector('.article-feedback-note');
        if (note) note.textContent = 'Feedback saved locally. Thank you.';
        if (window.kmsToast) window.kmsToast('Feedback saved locally.');
      });
    });
  }
  function addCopyButtons() {
    document.querySelectorAll('.reply-box, blockquote').forEach(function (box, index) {
      if (box.querySelector('.copy-response-btn')) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'copy-response-btn';
      btn.textContent = 'Copy Response';
      btn.addEventListener('click', function () {
        const clone = box.cloneNode(true);
        clone.querySelectorAll('.copy-response-btn').forEach(function (b) { b.remove(); });
        const text = clone.textContent.replace(/\s+\n/g, '\n').replace(/\n\s+/g, '\n').trim();
        navigator.clipboard?.writeText(text).then(function () {
          btn.textContent = 'Copied';
          if (window.kmsToast) window.kmsToast('Copied to clipboard.');
          setTimeout(function () { btn.textContent = 'Copy Response'; }, 1400);
        }).catch(function () {
          btn.textContent = 'Copy manually';
        });
      });
      box.insertBefore(btn, box.firstChild);
    });
  }
  function init() {
    trackArticleView();
    addFeedbackWidget();
    addCopyButtons();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

// UI/UX upgrades: global search, article table of contents, back-to-top, toast notifications.
(function () {
  function escapeHtml(value) {
    return String(value || '').replace(/[&<>"]/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch];
    });
  }

  function getCmsOverrides() {
    try { return JSON.parse(localStorage.getItem('perwiraKmsCmsOverrides') || '{}'); } catch (error) { return {}; }
  }

  function getCmsCategories() {
    try { return JSON.parse(localStorage.getItem('perwiraKmsCategories') || '[]'); } catch (error) { return []; }
  }

  function isArchivedCategory(name) {
    return getCmsCategories().some(function (category) {
      return category.archived && String(category.name || '').toLowerCase() === String(name || '').toLowerCase();
    });
  }

  function getGeneratedArticlesForKms() {
    try { return JSON.parse(localStorage.getItem('perwiraKmsGeneratedArticles') || '[]'); } catch (error) { return []; }
  }

  function getSearchArticles() {
    const overrides = getCmsOverrides();
    const staticArticles = (window.KMS_ARTICLES || []).map(function (article) {
      const o = overrides[article.id] || {};
      const category = o.category || article.category || 'General';
      const status = isArchivedCategory(category) ? 'archived' : (o.status || article.status || 'published');
      return {
        id: article.id,
        url: o.url || article.url,
        title: o.title || article.title,
        category: category,
        status: status,
        description: o.description || article.description || '',
        tags: o.tags || article.tags || [],
        keywords: [o.keywords || article.keywords || '', o.plainText || ''].filter(Boolean).join(' ')
      };
    });

    const generatedArticles = getGeneratedArticlesForKms().map(function (article) {
      const o = overrides[article.id] || {};
      const category = o.category || article.category || 'Imported Draft';
      const status = isArchivedCategory(category) ? 'archived' : (o.status || article.status || 'draft');
      return {
        id: article.id,
        url: 'cms-article.html?id=' + encodeURIComponent(article.id),
        title: o.title || article.title || 'Untitled Article',
        category: category,
        status: status,
        description: o.description || article.description || '',
        tags: o.tags || article.tags || [],
        keywords: [article.keywords || '', o.keywords || '', o.plainText || ''].filter(Boolean).join(' ')
      };
    });

    return staticArticles.concat(generatedArticles).filter(function (article) {
      return article.status !== 'archived' && article.status !== 'draft';
    });
  }

  function scoreArticle(article, query) {
    const q = query.toLowerCase();
    const title = (article.title || '').toLowerCase();
    const category = (article.category || '').toLowerCase();
    const desc = (article.description || '').toLowerCase();
    const tags = (article.tags || []).join(' ').toLowerCase();
    const keywords = (article.keywords || '').toLowerCase();
    let score = 0;
    if (title.includes(q)) score += 12;
    if (category.includes(q)) score += 8;
    if (tags.includes(q)) score += 6;
    if (desc.includes(q)) score += 4;
    if (keywords.includes(q)) score += 3;
    return score;
  }


  function recordGlobalSearch(query, resultCount) {
    // Reuse the same analytics protection so typed prefixes like p, pa, pay are not counted.
    if (typeof window.recordKmsSearchAnalytics === 'function') {
      window.recordKmsSearchAnalytics(query, resultCount);
      return;
    }

    // Fallback for pages where only the global search module is available.
    try {
      const clean = String(query || '').trim().toLowerCase();
      if (!clean || clean.length < 3) return;
      const key = 'perwiraKmsSearchAnalytics';
      const lastKey = 'perwiraKmsLastRecordedSearch';
      const data = JSON.parse(localStorage.getItem(key) || '{"queries":{},"zeroResults":{}}');
      const last = JSON.parse(sessionStorage.getItem(lastKey) || '{}');
      const now = Date.now();
      if (last.query && clean.startsWith(last.query) && clean !== last.query && now - Number(last.time || 0) < 6000) {
        if (data.queries[last.query]) {
          data.queries[last.query] -= 1;
          if (data.queries[last.query] <= 0) delete data.queries[last.query];
        }
        if (last.zero && data.zeroResults[last.query]) {
          data.zeroResults[last.query] -= 1;
          if (data.zeroResults[last.query] <= 0) delete data.zeroResults[last.query];
        }
      }
      data.queries[clean] = (data.queries[clean] || 0) + 1;
      if (resultCount === 0) data.zeroResults[clean] = (data.zeroResults[clean] || 0) + 1;
      localStorage.setItem(key, JSON.stringify(data));
      sessionStorage.setItem(lastKey, JSON.stringify({ query: clean, time: now, zero: resultCount === 0 }));
    } catch (error) {}
  }

  function applyArchiveVisibility() {
    if (document.body.classList.contains('admin-body')) return;
    const articles = getSearchArticles();
    const visibleUrls = new Set(articles.map(function (article) { return article.url; }));
    const allUrls = new Set((window.KMS_ARTICLES || []).map(function (article) { return article.url; }));

    document.querySelectorAll('a[href]').forEach(function (link) {
      const href = link.getAttribute('href') || '';
      const file = href.split('#')[0];
      if (allUrls.has(file) && !visibleUrls.has(file)) {
        const card = link.closest('.category-card, .featured-card, .link-list a, .quick-links a, .side-nav-section a, .related-article-grid a');
        if (card) card.style.display = 'none';
      }
    });
  }

  function buildGlobalSearch() {
    if (document.body.classList.contains('admin-body')) return;
    if (document.querySelector('.global-search-trigger')) return;
    const headerActions = document.querySelector('.header-inner');
    if (!headerActions) return;
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'global-search-trigger';
    trigger.innerHTML = '⌕ <span>Search</span>';
    const themeToggle = headerActions.querySelector('.theme-toggle');
    if (themeToggle && themeToggle.parentElement) themeToggle.parentElement.insertBefore(trigger, themeToggle);
    else headerActions.appendChild(trigger);

    const modal = document.createElement('div');
    modal.className = 'global-search-modal';
    modal.innerHTML = `
      <div class="global-search-panel" role="dialog" aria-modal="true" aria-label="Search KMS">
        <div class="global-search-head"><h2>Search PERWIRA KMS</h2><button type="button" class="global-search-close" aria-label="Close search">×</button></div>
        <div class="global-search-body">
          <input class="global-search-input" type="search" placeholder="Search articles, tags or scenarios..." />
          <div class="global-search-results"><p class="search-note">Type a keyword to search all articles.</p></div>
        </div>
      </div>`;
    document.body.appendChild(modal);
    const input = modal.querySelector('.global-search-input');
    const results = modal.querySelector('.global-search-results');
    const close = modal.querySelector('.global-search-close');

    function open() { modal.classList.add('is-open'); setTimeout(function () { input.focus(); }, 50); }
    function shut() { modal.classList.remove('is-open'); input.value = ''; results.innerHTML = '<p class="search-note">Type a keyword to search all articles.</p>'; }
    let analyticsTimer = null;
    let lastResultCount = 0;
    function render() {
      const q = input.value.trim();
      if (!q) {
        lastResultCount = 0;
        results.innerHTML = '<p class="search-note">Type a keyword to search all articles.</p>';
        return;
      }
      const matches = getSearchArticles().map(function (item) { return { item: item, score: scoreArticle(item, q) }; }).filter(function (x) { return x.score > 0; }).sort(function (a, b) { return b.score - a.score; }).slice(0, 8);
      lastResultCount = matches.length;
      if (!matches.length) { results.innerHTML = '<p class="search-note">No direct matches. Try login, OTP, PDPA, wallet, refund, towing or lucky draw.</p>'; return; }
      results.innerHTML = matches.map(function (x) {
        const item = x.item;
        return `<a class="global-search-result" href="${escapeHtml(item.url)}"><strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(item.category)} · ${escapeHtml(item.description || (item.tags || []).join(', '))}</span></a>`;
      }).join('');
    }
    function queueAnalyticsRecord() {
      clearTimeout(analyticsTimer);
      const q = input.value.trim();
      if (q.length < 3) return;
      analyticsTimer = setTimeout(function () {
        const finalQuery = input.value.trim();
        if (finalQuery.length >= 3) recordGlobalSearch(finalQuery, lastResultCount);
      }, 900);
    }
    trigger.addEventListener('click', open);
    close.addEventListener('click', shut);
    modal.addEventListener('click', function (event) { if (event.target === modal) shut(); });
    input.addEventListener('input', function () { render(); queueAnalyticsRecord(); });
    input.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') {
        clearTimeout(analyticsTimer);
        render();
        recordGlobalSearch(input.value.trim(), lastResultCount);
      }
    });
    results.addEventListener('click', function () {
      clearTimeout(analyticsTimer);
      recordGlobalSearch(input.value.trim(), lastResultCount);
    });
    document.addEventListener('keydown', function (event) { if (event.key === 'Escape' && modal.classList.contains('is-open')) shut(); if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); open(); } });
  }


  function buildArticleMetaCard() {
    if (document.body.classList.contains('admin-body') || document.body.classList.contains('landing-page')) return;
    const article = document.querySelector('article.kb-article');
    if (!article || article.querySelector('.article-meta-card')) return;
    const currentFile = window.location.pathname.split('/').pop() || 'KMS.html';
    const manifest = (window.KMS_ARTICLES || []).find(function (item) { return item.url === currentFile; });
    if (!manifest) return;
    const title = article.querySelector('.kb-title');
    const tags = (manifest.tags || []).slice(0, 6).map(function (tag) { return '<span>' + escapeHtml(tag) + '</span>'; }).join('');
    const card = document.createElement('section');
    card.className = 'article-meta-card';
    card.innerHTML = `
      <div><strong>Status</strong><span>${escapeHtml(manifest.status || 'published')}</span></div>
      <div><strong>Version</strong><span>v${escapeHtml(manifest.version || '1.0')}</span></div>
      <div><strong>Last Updated</strong><span>${escapeHtml(manifest.lastUpdated || 'Not set')}</span></div>
      <div class="article-meta-tags"><strong>Tags</strong><span class="article-tag-list">${tags || '<span>No tags</span>'}</span></div>
    `;
    if (title) title.insertAdjacentElement('afterend', card);
  }

  function buildRelatedArticles() {
    if (document.body.classList.contains('admin-body') || document.body.classList.contains('landing-page')) return;
    const articleEl = document.querySelector('article.kb-article');
    if (!articleEl || articleEl.querySelector('.auto-related-articles')) return;
    const currentFile = window.location.pathname.split('/').pop() || 'KMS.html';
    const current = (window.KMS_ARTICLES || []).find(function (item) { return item.url === currentFile; });
    if (!current) return;
    let related = (current.relatedArticles || []).map(function(id){ return (window.KMS_ARTICLES || []).find(function(a){ return a.id === id; }); }).filter(Boolean);
    if (!related.length) {
      related = (window.KMS_ARTICLES || []).filter(function(item){ return item.url !== currentFile && item.category === current.category; }).slice(0, 3);
    }
    if (!related.length) return;
    const section = document.createElement('section');
    section.className = 'kb-section auto-related-articles';
    section.innerHTML = '<h2>Related Articles</h2><div class="related-article-grid">' + related.map(function(item){ return `<a href="${escapeHtml(item.url)}"><strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(item.category || '')}</span></a>`; }).join('') + '</div>';
    const backLink = Array.from(articleEl.querySelectorAll('p')).find(function(p){ return p.textContent.includes('Back to KMS Home'); });
    if (backLink) backLink.insertAdjacentElement('beforebegin', section); else articleEl.appendChild(section);
  }

  function buildArticleToc() {
    if (document.body.classList.contains('admin-body') || document.body.classList.contains('landing-page')) return;
    const article = document.querySelector('article.kb-article');
    if (!article || document.querySelector('.article-toc')) return;
    const headings = Array.from(article.querySelectorAll('h2')).filter(function (h) { return h.textContent.trim(); });
    if (headings.length < 3) return;
    const toc = document.createElement('nav');
    toc.className = 'article-toc';
    toc.innerHTML = '<strong>On this page</strong>';
    headings.forEach(function (h, index) {
      if (!h.id) h.id = 'section-' + (index + 1) + '-' + h.textContent.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const a = document.createElement('a');
      a.href = '#' + h.id;
      a.textContent = h.textContent;
      toc.appendChild(a);
    });
    document.body.appendChild(toc);
  }

  function buildBackToTop() {
    if (document.querySelector('.back-to-top')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'back-to-top';
    btn.textContent = '↑';
    btn.setAttribute('aria-label', 'Back to top');
    document.body.appendChild(btn);
    btn.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
    window.addEventListener('scroll', function () { btn.classList.toggle('is-visible', window.scrollY > 500); }, { passive: true });
  }

  function initToast() {
    if (window.kmsToast) return;
    const wrap = document.createElement('div');
    wrap.className = 'kms-toast-wrap';
    document.body.appendChild(wrap);
    window.kmsToast = function (message) {
      const toast = document.createElement('div');
      toast.className = 'kms-toast';
      toast.textContent = message;
      wrap.appendChild(toast);
      setTimeout(function () { toast.remove(); }, 2600);
    };
  }

  function initUiUpgrades() {
    initToast();
    applyArchiveVisibility();
    buildGlobalSearch();
    buildArticleMetaCard();
    buildRelatedArticles();
    applyArchiveVisibility();
    buildArticleToc();
    buildBackToTop();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initUiUpgrades); else initUiUpgrades();
})();


// Agent session widget: shows logout button in KMS when a Call Center Agent is logged in.
(function () {
  const AUTH_SESSION_KEY = 'perwiraKmsAuthSession';
  const USER_ACTIVITY_KEY = 'perwiraKmsUserActivity';

  function readSession() {
    try { return JSON.parse(sessionStorage.getItem(AUTH_SESSION_KEY) || '{}'); } catch (error) { return {}; }
  }

  function getRoleLabel(role) {
    return ({ admin: 'KMS Admin', 'pernama-admin': 'PERNAMA Store Admin', store: 'Store Personnel', agent: 'Call Center Agent', superadmin: 'Super Admin' })[role] || role || 'User';
  }

  function recordUserActivity(type, session) {
    try {
      const data = JSON.parse(localStorage.getItem(USER_ACTIVITY_KEY) || '[]');
      data.unshift({
        id: 'act-' + Date.now() + '-' + Math.random().toString(16).slice(2),
        type: type,
        username: session.username || 'unknown',
        fullName: session.name || session.fullName || session.username || 'Unknown User',
        role: session.role || 'agent',
        roleLabel: getRoleLabel(session.role || 'agent'),
        at: new Date().toISOString()
      });
      localStorage.setItem(USER_ACTIVITY_KEY, JSON.stringify(data.slice(0, 300)));
    } catch (error) {}
  }

  function clearAgentSession() {
    sessionStorage.removeItem(AUTH_SESSION_KEY);
    sessionStorage.removeItem('perwiraKmsAdminLoggedIn');
  }

  function buildAgentSessionWidget() {
    if (document.body.classList.contains('admin-body')) return;
    if (document.querySelector('.agent-session-widget')) return;
    const session = readSession();
    if (!session.loggedIn || session.role !== 'agent') return;

    const header = document.querySelector('.header-inner');
    if (!header) return;

    const widget = document.createElement('div');
    widget.className = 'agent-session-widget';
    widget.innerHTML = `
      <span class="agent-session-name">${String(session.name || session.username || 'Agent').replace(/[&<>"']/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]; })}</span>
      <button type="button" class="agent-logout-btn">Logout</button>
    `;

    const themeToggle = header.querySelector('.theme-toggle');
    if (themeToggle && themeToggle.parentElement) themeToggle.parentElement.insertBefore(widget, themeToggle.nextSibling);
    else header.appendChild(widget);

    widget.querySelector('.agent-logout-btn').addEventListener('click', function () {
      const latest = readSession();
      recordUserActivity('logout', latest && latest.loggedIn ? latest : session);
      clearAgentSession();
      widget.remove();

      // Route agents back to the unified login screen after logout.
      // A small flag is used so the login page can show a logout message if supported.
      try {
        sessionStorage.setItem('perwiraKmsLogoutMessage', 'You have been logged out.');
      } catch (error) {}

      window.location.href = 'index.html';
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', buildAgentSessionWidget);
  else buildAgentSessionWidget();
})();

// CMS-published article notifications and dynamic KMS integration.
(function () {
  const NOTIFICATION_KEY = 'perwiraKmsNotifications';
  const GENERATED_KEY = 'perwiraKmsGeneratedArticles';
  const OVERRIDES_KEY = 'perwiraKmsCmsOverrides';

  function read(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback)); } catch (error) { return fallback; }
  }

  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (error) {}
  }

  function escapeHtml(value) {
    return String(value || '').replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function getPublishedGeneratedArticles() {
    const generated = read(GENERATED_KEY, []);
    const overrides = read(OVERRIDES_KEY, {});
    return generated.map(function (article) {
      const o = overrides[article.id] || {};
      return {
        id: article.id,
        title: o.title || article.title || 'Untitled Article',
        category: o.category || article.category || 'Imported Draft',
        status: o.status || article.status || 'draft',
        description: o.description || article.description || '',
        updatedAt: o.updatedAt || article.lastUpdated || '',
        url: 'cms-article.html?id=' + encodeURIComponent(article.id)
      };
    }).filter(function (article) { return article.status === 'published'; });
  }

  function buildNotificationButton() {
    if (document.body.classList.contains('admin-body')) return;
    if (document.querySelector('.kms-notification-wrap')) return;
    const header = document.querySelector('.header-inner');
    if (!header) return;

    const notifications = read(NOTIFICATION_KEY, []);
    const unreadCount = notifications.filter(function (item) { return !item.read; }).length;
    const wrap = document.createElement('div');
    wrap.className = 'kms-notification-wrap';
    wrap.innerHTML = `
      <button type="button" class="kms-notification-btn" aria-label="New article notifications" aria-expanded="false">
        <span class="kms-notification-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" focusable="false" aria-hidden="true">
            <path d="M12 22a2.4 2.4 0 0 0 2.25-1.6h-4.5A2.4 2.4 0 0 0 12 22Zm7-5.8-1.35-1.8V10a5.7 5.7 0 0 0-4.4-5.55V3.6a1.25 1.25 0 0 0-2.5 0v.85A5.7 5.7 0 0 0 6.35 10v4.4L5 16.2a1 1 0 0 0 .8 1.6h12.4a1 1 0 0 0 .8-1.6Z"/>
          </svg>
        </span>
        <span class="kms-notification-label">Updates</span>
        ${unreadCount ? `<strong>${unreadCount}</strong>` : ''}
      </button>
      <div class="kms-notification-panel" hidden>
        <div class="kms-notification-head">
          <strong>Published Articles</strong>
          <button type="button" class="kms-notification-read">Mark all read</button>
        </div>
        <div class="kms-notification-list"></div>
      </div>
    `;

    const themeToggle = header.querySelector('.theme-toggle');
    if (themeToggle && themeToggle.parentElement) themeToggle.parentElement.insertBefore(wrap, themeToggle);
    else header.appendChild(wrap);

    const button = wrap.querySelector('.kms-notification-btn');
    const panel = wrap.querySelector('.kms-notification-panel');
    const list = wrap.querySelector('.kms-notification-list');
    const markRead = wrap.querySelector('.kms-notification-read');

    function renderList() {
      const currentNotifications = read(NOTIFICATION_KEY, []);
      const published = getPublishedGeneratedArticles();
      const notificationHtml = currentNotifications.slice(0, 8).map(function (item) {
        return `<a class="kms-notification-item ${item.read ? '' : 'is-unread'}" href="${escapeHtml(item.url || ('cms-article.html?id=' + encodeURIComponent(item.articleId)))}"><strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(item.category || 'Published article')} · ${item.at ? new Date(item.at).toLocaleString() : ''}</span></a>`;
      }).join('');
      const fallbackHtml = published.length ? published.slice(0, 8).map(function (article) {
        return `<a class="kms-notification-item" href="${escapeHtml(article.url)}"><strong>${escapeHtml(article.title)}</strong><span>${escapeHtml(article.category)} · CMS-published article</span></a>`;
      }).join('') : '<p class="kms-notification-empty">No new CMS-published articles yet.</p>';
      list.innerHTML = notificationHtml || fallbackHtml;
    }

    button.addEventListener('click', function () {
      const open = panel.hidden;
      panel.hidden = !open;
      button.setAttribute('aria-expanded', String(open));
      if (open) renderList();
    });

    markRead.addEventListener('click', function () {
      const data = read(NOTIFICATION_KEY, []).map(function (item) { return { ...item, read: true }; });
      write(NOTIFICATION_KEY, data);
      const count = button.querySelector('strong');
      if (count) count.remove();
      renderList();
    });

    document.addEventListener('click', function (event) {
      if (!wrap.contains(event.target)) {
        panel.hidden = true;
        button.setAttribute('aria-expanded', 'false');
      }
    });
  }

  function injectPublishedArticleLinks() {
    if (document.body.classList.contains('admin-body')) return;
    const published = getPublishedGeneratedArticles();
    if (!published.length) return;

    const sideContent = document.querySelector('.side-nav-content');
    if (sideContent && !sideContent.querySelector('.cms-published-section')) {
      const section = document.createElement('div');
      section.className = 'side-nav-section cms-published-section';
      section.innerHTML = '<p class="side-nav-label">CMS Published</p>' + published.slice(0, 8).map(function (article) {
        return `<a href="${escapeHtml(article.url)}">${escapeHtml(article.title)}</a>`;
      }).join('');
      sideContent.insertBefore(section, sideContent.firstChild);
    }

    if (document.body.classList.contains('landing-page') && !document.querySelector('.cms-published-home-section')) {
      const main = document.querySelector('main.home-page');
      if (!main) return;
      const section = document.createElement('section');
      section.className = 'home-section compact-section cms-published-home-section';
      section.innerHTML = `
        <div class="section-heading">
          <h2>New CMS Published Articles</h2>
          <p>Articles created from the Admin CMS and published locally.</p>
        </div>
        <div class="link-list">
          ${published.slice(0, 6).map(function (article) {
            return `<a href="${escapeHtml(article.url)}"><strong>${escapeHtml(article.title)}</strong><span>${escapeHtml(article.category)} · ${escapeHtml(article.description || 'CMS-published KMS article')}</span></a>`;
          }).join('')}
        </div>`;
      const quick = document.querySelector('.quick-links')?.closest('.home-section');
      if (quick) main.insertBefore(section, quick);
      else main.appendChild(section);
    }
  }

  function initCmsPublishedUi() {
    buildNotificationButton();
    injectPublishedArticleLinks();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initCmsPublishedUi);
  else initCmsPublishedUi();
})();


// Render published Scenario Builder entries on the KMS landing page.
(function () {
  function escapeHtml(value) {
    return String(value || '').replace(/[&<>'"]/g, function (char) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char];
    });
  }

  function readScenarios() {
    try { return JSON.parse(localStorage.getItem('perwiraKmsScenarios') || '[]'); } catch (error) { return []; }
  }

  function renderKmsScenarios() {
    const list = document.getElementById('kmsScenarioList');
    if (!list) return;
    const scenarios = readScenarios().filter(function (scenario) {
      const status = scenario.status || 'published';
      return scenario && scenario.title && status !== 'draft' && status !== 'archived';
    });

    if (!scenarios.length) {
      list.innerHTML = '<p class="search-note">No published scenarios yet. Add scenarios from Admin CMS &gt; Scenario Builder.</p>';
      return;
    }

    list.innerHTML = scenarios.map(function (scenario) {
      const tags = (scenario.tags || []).slice(0, 4).map(function (tag) { return '<span>' + escapeHtml(tag) + '</span>'; }).join('');
      return '<article class="scenario-card">' +
        '<div class="scenario-card-top"><strong>' + escapeHtml(scenario.title) + '</strong><small>' + escapeHtml(scenario.category || 'Scenario') + '</small></div>' +
        (scenario.reply ? '<p>' + escapeHtml(scenario.reply).slice(0, 220) + (scenario.reply.length > 220 ? '…' : '') + '</p>' : '') +
        (scenario.escalation ? '<div class="scenario-escalation"><b>Escalate:</b> ' + escapeHtml(scenario.escalation).slice(0, 180) + (scenario.escalation.length > 180 ? '…' : '') + '</div>' : '') +
        (tags ? '<div class="scenario-tags">' + tags + '</div>' : '') +
      '</article>';
    }).join('');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', renderKmsScenarios);
  else renderKmsScenarios();
})();
