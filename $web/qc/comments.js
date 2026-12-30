(() => {
  const drawer = document.getElementById('comments-drawer');
  const status = document.getElementById('comments-status');
  const latestText = document.getElementById('latest-comment-text');
  const latestAuthor = document.getElementById('latest-comment-author');
  const languageNote = document.getElementById('comments-language-note');
  let latestRequest = 0;
  let started = false;
  let ready = false;

  const syncLanguage = () => {
    const language = window.qcI18n.language;
    languageNote.hidden = language !== 'sr-Latn';
    if (ready) window.__semio__gcSetLang(language === 'cs' ? 'cz' : 'en');
  };
  document.getElementById('language').addEventListener('change', syncLanguage);
  syncLanguage();

  const setLatestMessage = message => {
    latestText.textContent = message;
    latestText.removeAttribute('translate');
    window.qcI18n.translateDOM(latestText);
  };
  async function loadLatestComment() {
    const request = ++latestRequest;
    try {
      const response = await fetch('https://graphcomment.com/api/pub/Igor-Iric-QC/widget?type=last_comments&limit=1', {
        signal: AbortSignal.timeout(10000),
        credentials: 'omit'
      });
      if (!response.ok) throw new Error('GraphComment returned HTTP ' + response.status);
      const comments = await response.json();
      if (!Array.isArray(comments)) throw new Error('GraphComment returned an invalid comment list.');
      if (request !== latestRequest) return;
      const comment = comments.find(item => item && item.status === 'approved' && !item.shadow);
      latestAuthor.hidden = true;
      if (!comment) {
        setLatestMessage('No comments yet. Start the discussion.');
        return;
      }
      if (typeof comment.content !== 'string' || typeof comment.cached_author?.username !== 'string') {
        throw new Error('GraphComment returned an invalid comment.');
      }
      const template = document.createElement('template');
      template.innerHTML = comment.content;
      const text = template.content.textContent.replace(/\s+/g, ' ').trim();
      latestText.setAttribute('translate', 'no');
      latestText.textContent = text.length > 240 ? text.slice(0, 237) + '...' : text;
      latestAuthor.textContent = comment.cached_author.username;
      latestAuthor.hidden = false;
    } catch (error) {
      if (request !== latestRequest) return;
      latestAuthor.hidden = true;
      setLatestMessage('Latest comment unavailable. Open the discussion.');
      console.warn('Could not load the latest GraphComment comment.', error);
    }
  }

  latestText.removeAttribute('translate');
  window.qcI18n.translateDOM(latestText);
  loadLatestComment();

  const openDiscussion = () => {
    drawer.showModal();
    if (!started) {
      started = true;
      loadDiscussion();
    }
  };
  document.getElementById('comments-open').addEventListener('click', openDiscussion);
  document.getElementById('comments-menu-open').addEventListener('click', () => {
    document.getElementById('app-menu').hidePopover();
    openDiscussion();
  });
  document.getElementById('comments-close').addEventListener('click', () => drawer.close());
  drawer.addEventListener('click', event => {
    if (event.target !== drawer) return;
    const rect = drawer.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) drawer.close();
  });

  function loadDiscussion() {
    const showError = () => {
      status.hidden = false;
      status.textContent = 'Comments could not be loaded. Please refresh the page to try again.';
      window.qcI18n.translateDOM(status);
    };
    const timeout = window.setTimeout(showError, 20000);

    window.__semio__params = {
      graphcommentId: 'Igor-Iric-QC',
      behaviour: {
        uid: 'quadratic-curves',
        url: 'https://igor.iric.online/qc/'
      }
    };
    window.__semio__onGcLoaded = () => {
      window.clearTimeout(timeout);
      ready = true;
      syncLanguage();
      status.hidden = true;
    };
    window.__semio__gcOnComment = comment => {
      if (comment?.status === 'approved') loadLatestComment();
    };

    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://integration.graphcomment.com/gc_graphlogin.js';
    script.onload = () => {
      if (typeof window.__semio__gc_graphlogin !== 'function') {
        script.onerror();
        return;
      }
      window.__semio__gc_graphlogin(window.__semio__params);
    };
    script.onerror = () => {
      window.clearTimeout(timeout);
      showError();
    };
    document.head.appendChild(script);
  }
})();
