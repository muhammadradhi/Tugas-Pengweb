(function (root) {
  var TOKEN_KEY = 'warung_ai_token';
  var TOKEN_USER_KEY = 'warung_ai_user';

  function getApiBase() {
    if (typeof root.WARUNG_AI_API_BASE === 'string') return root.WARUNG_AI_API_BASE;
    try {
      if (root.location && (root.location.protocol === 'http:' || root.location.protocol === 'https:')) {
        if (root.location.port === '3000') return '';
        if (root.location.hostname === 'localhost' || root.location.hostname === '127.0.0.1') {
          return 'http://localhost:3000';
        }
      }
    } catch (err) {
      // abaikan, gunakan default
    }
    return 'http://localhost:3000';
  }

  function setToken(token, user) {
    try {
      if (token) {
        root.sessionStorage.setItem(TOKEN_KEY, token);
        if (user) root.sessionStorage.setItem(TOKEN_USER_KEY, JSON.stringify(user));
      } else {
        root.sessionStorage.removeItem(TOKEN_KEY);
      }
    } catch (err) {
      // sessionStorage tidak tersedia
    }
  }

  function getToken() {
    try {
      return root.sessionStorage.getItem(TOKEN_KEY) || '';
    } catch (err) {
      return '';
    }
  }

  function clearToken() {
    setToken('', null);
  }

  function parseJsonSafe(response) {
    return response.json().catch(function () {
      return null;
    });
  }

  function friendlyNetworkError() {
    return 'Tidak dapat terhubung ke server backend AI. Pastikan backend berjalan di port 3000.';
  }

  function loginBackend(username, password) {
    var base = getApiBase();
    return root.fetch(base + '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: username, password: password })
    }).then(function (response) {
      return parseJsonSafe(response).then(function (data) {
        if (!response.ok || !data || !data.token) {
          var message = data && data.error && data.error.message
            ? data.error.message
            : 'Sesi AI tidak dapat dibuat.';
          return { ok: false, status: response.status, error: message };
        }
        setToken(data.token, data.user);
        return { ok: true, status: response.status, data: data };
      });
    }).catch(function () {
      return { ok: false, status: 0, error: friendlyNetworkError() };
    });
  }

  function requestMenuDraft(idea) {
    var base = getApiBase();
    var token = getToken();
    var headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;

    return root.fetch(base + '/api/ai/menu-draft', {
      method: 'POST',
      headers: headers,
      body: JSON.stringify({ idea: idea })
    }).then(function (response) {
      return parseJsonSafe(response).then(function (data) {
        if (!response.ok || !data || !data.success) {
          var error = data && data.error ? data.error : {};
          return {
            ok: false,
            status: response.status,
            code: error.code || 'REQUEST_FAILED',
            error: error.message || 'Permintaan AI gagal diproses.',
            details: Array.isArray(error.details) ? error.details : []
          };
        }
        return { ok: true, status: response.status, data: data };
      });
    }).catch(function () {
      return {
        ok: false,
        status: 0,
        code: 'NETWORK_ERROR',
        error: friendlyNetworkError(),
        details: []
      };
    });
  }

  root.WarungAI = {
    TOKEN_KEY: TOKEN_KEY,
    getApiBase: getApiBase,
    setToken: setToken,
    getToken: getToken,
    clearToken: clearToken,
    loginBackend: loginBackend,
    requestMenuDraft: requestMenuDraft
  };
}(typeof window !== 'undefined' ? window : globalThis));
