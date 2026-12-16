/* =========================================================
   PRIVACY-FIRST LOCAL STORAGE & INDEXEDDB MEDIA LAYER
   ========================================================= */
(function (global) {
  var TEXT_KEY = "love_story_state_v1";
  var DB_NAME = "LoveStoryPrivateMediaDB";
  var DB_VERSION = 1;
  var STORE_NAME = "media";

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function openDB() {
    return new Promise(function (resolve, reject) {
      if (!global.indexedDB) {
        reject(new Error("IndexedDB unavailable"));
        return;
      }
      var req = global.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = function (e) {
        var db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "id" });
        }
      };
      req.onsuccess = function () {
        resolve(req.result);
      };
      req.onerror = function () {
        reject(req.error);
      };
    });
  }

  function idbPut(id, dataUrl, meta) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).put({
          id: id,
          dataUrl: dataUrl,
          meta: meta || {},
          updatedAt: Date.now()
        });
        tx.oncomplete = function () {
          db.close();
          resolve();
        };
        tx.onerror = function () {
          db.close();
          reject(tx.error);
        };
      });
    });
  }

  function idbGet(id) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE_NAME, "readonly");
        var req = tx.objectStore(STORE_NAME).get(id);
        req.onsuccess = function () {
          db.close();
          resolve(req.result || null);
        };
        req.onerror = function () {
          db.close();
          reject(req.error);
        };
      });
    });
  }

  function idbDelete(id) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).delete(id);
        tx.oncomplete = function () {
          db.close();
          resolve();
        };
        tx.onerror = function () {
          db.close();
          reject(tx.error);
        };
      });
    });
  }

  function idbClearAll() {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = function () {
          db.close();
          resolve();
        };
        tx.onerror = function () {
          db.close();
          reject(tx.error);
        };
      });
    });
  }

  function idbGetAllMap() {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE_NAME, "readonly");
        var req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = function () {
          db.close();
          var map = {};
          (req.result || []).forEach(function (item) {
            map[item.id] = item;
          });
          resolve(map);
        };
        req.onerror = function () {
          db.close();
          reject(req.error);
        };
      });
    }).catch(function () {
      return {};
    });
  }

  function loadStateSync() {
    var defaults = deepClone(global.LOVE_STORY_DEFAULTS);
    if (global.__EMBEDDED_GIFT_DATA__ && global.__EMBEDDED_GIFT_DATA__.state) {
      var emb = deepClone(global.__EMBEDDED_GIFT_DATA__.state);
      return mergeWithDefaults(defaults, emb);
    }

    if (global.__SERVER_SURPRISE_DATA__ && !global.__CREATOR_ACTIVE__) {
      return mergeWithDefaults(defaults, deepClone(global.__SERVER_SURPRISE_DATA__));
    }

    try {
      var raw = localStorage.getItem(TEXT_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        return mergeWithDefaults(defaults, parsed);
      }
      if (global.__SERVER_SURPRISE_DATA__) {
        return mergeWithDefaults(defaults, deepClone(global.__SERVER_SURPRISE_DATA__));
      }
      return defaults;
    } catch (e) {
      return defaults;
    }
  }

  function mergeWithDefaults(defaults, parsed) {
    var merged = Object.assign({}, defaults, parsed, {
      opening: Object.assign({}, defaults.opening, parsed.opening || {}),
      letter: Object.assign({}, defaults.letter, parsed.letter || {}),
      finale: Object.assign({}, defaults.finale, parsed.finale || {}),
      privacy: Object.assign({}, defaults.privacy, parsed.privacy || {}),
      quizMeta: Object.assign({}, defaults.quizMeta, parsed.quizMeta || {}),
      giftReveal: Object.assign({}, defaults.giftReveal, parsed.giftReveal || {})
    });
    ["videos", "voiceMessages", "nicknames", "insideJokes", "wishes", "songs", "surpriseButtons", "keepsakes"].forEach(function (k) {
      if (!Array.isArray(merged[k])) {
        merged[k] = deepClone(defaults[k] || []);
      }
    });
    return merged;
  }

  function stripInlineMedia(state) {
    var compact = deepClone(state);
    compact.photos = (compact.photos || []).map(function (p) {
      if (p.mediaKey) {
        var copy = Object.assign({}, p);
        delete copy.src;
        return copy;
      }
      return p;
    });
    compact.timeline = (compact.timeline || []).map(function (t) {
      if (t.mediaKey) {
        var copy = Object.assign({}, t);
        delete copy.photo;
        return copy;
      }
      return t;
    });
    compact.keepsakes = (compact.keepsakes || []).map(function (k) {
      if (k.mediaKey) {
        var copy = Object.assign({}, k);
        delete copy.dataUrl;
        return copy;
      }
      return k;
    });
    compact.videos = (compact.videos || []).map(function (v) {
      if (v.mediaKey) {
        var copy = Object.assign({}, v);
        delete copy.src;
        return copy;
      }
      return v;
    });
    compact.voiceMessages = (compact.voiceMessages || []).map(function (vm) {
      if (vm.mediaKey) {
        var copy = Object.assign({}, vm);
        delete copy.dataUrl;
        return copy;
      }
      return vm;
    });
    compact.surpriseButtons = (compact.surpriseButtons || []).map(function (sb) {
      if (sb.mediaKey) {
        var copy = Object.assign({}, sb);
        delete copy.photo;
        return copy;
      }
      return sb;
    });
    if (compact.giftReveal && compact.giftReveal.mediaKey) {
      compact.giftReveal = Object.assign({}, compact.giftReveal);
      delete compact.giftReveal.mediaSrc;
    }
    return compact;
  }

  var serverSyncTimer = null;

  function syncStateToServer(state) {
    if (!global.__CREATOR_ACTIVE__) return Promise.resolve();
    return idbGet("custom_audio")
      .catch(function () { return null; })
      .then(function (customAudio) {
        var payload = deepClone(state);
        if (customAudio && customAudio.dataUrl) {
          payload.__customAudio = customAudio;
        } else {
          delete payload.__customAudio;
        }
        return fetch("/api/creator/save", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ state: payload })
        });
      })
      .catch(function (err) {
        console.warn("Could not sync state to server:", err);
      });
  }

  function saveStateSync(state) {
    if (global.__EMBEDDED_GIFT_DATA__) return;
    try {
      var compact = stripInlineMedia(state);
      localStorage.setItem(TEXT_KEY, JSON.stringify(compact));
    } catch (err) {
      console.warn("Could not persist state to localStorage:", err);
    }
    if (global.__CREATOR_ACTIVE__) {
      clearTimeout(serverSyncTimer);
      serverSyncTimer = setTimeout(function () {
        syncStateToServer(state);
      }, 350);
    }
  }

  function resolveMediaUrl(entry) {
    if (!entry) return "";
    return entry.url || entry.dataUrl || "";
  }

  function applyMediaMap(state, mediaMap) {
    (state.photos || []).forEach(function (p) {
      if (p.mediaKey && mediaMap[p.mediaKey]) {
        p.src = resolveMediaUrl(mediaMap[p.mediaKey]);
      }
    });
    (state.timeline || []).forEach(function (t) {
      if (t.mediaKey && mediaMap[t.mediaKey]) {
        t.photo = resolveMediaUrl(mediaMap[t.mediaKey]);
      }
    });
    (state.keepsakes || []).forEach(function (k) {
      if (k.mediaKey && mediaMap[k.mediaKey]) {
        k.dataUrl = resolveMediaUrl(mediaMap[k.mediaKey]);
      }
    });
    (state.videos || []).forEach(function (v) {
      if (v.mediaKey && mediaMap[v.mediaKey]) {
        v.src = resolveMediaUrl(mediaMap[v.mediaKey]);
      }
    });
    (state.voiceMessages || []).forEach(function (vm) {
      if (vm.mediaKey && mediaMap[vm.mediaKey]) {
        vm.dataUrl = resolveMediaUrl(mediaMap[vm.mediaKey]);
      }
    });
    (state.surpriseButtons || []).forEach(function (sb) {
      if (sb.mediaKey && mediaMap[sb.mediaKey]) {
        sb.photo = resolveMediaUrl(mediaMap[sb.mediaKey]);
      }
    });
    if (state.giftReveal && state.giftReveal.mediaKey && mediaMap[state.giftReveal.mediaKey]) {
      state.giftReveal.mediaSrc = resolveMediaUrl(mediaMap[state.giftReveal.mediaKey]);
    }
    var customAudioEntry = mediaMap["custom_audio"] || null;
    if (customAudioEntry && !customAudioEntry.dataUrl && customAudioEntry.url) {
      customAudioEntry = Object.assign({}, customAudioEntry, { dataUrl: customAudioEntry.url });
    }
    return {
      state: state,
      customAudio: customAudioEntry
    };
  }

  function hydrateMedia(state) {
    if (global.__EMBEDDED_GIFT_DATA__ && global.__EMBEDDED_GIFT_DATA__.media) {
      return Promise.resolve(applyMediaMap(state, global.__EMBEDDED_GIFT_DATA__.media));
    }

    if (global.__SERVER_SURPRISE_DATA__ && !global.__CREATOR_ACTIVE__) {
      return Promise.resolve({
        state: state,
        customAudio: state.__customAudio || null
      });
    }

    return idbGetAllMap().then(function (mediaMap) {
      var res = applyMediaMap(state, mediaMap);
      if (!res.customAudio && state.__customAudio) {
        res.customAudio = state.__customAudio;
      }
      return res;
    });
  }

  // Gently compress/resize uploaded photos for crisp mobile + desktop viewing
  function processImageFile(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function (ev) {
        var img = new Image();
        img.onload = function () {
          var maxDim = 1500;
          var w = img.width;
          var h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w > h) {
              h = Math.round((h * maxDim) / w);
              w = maxDim;
            } else {
              w = Math.round((w * maxDim) / h);
              h = maxDim;
            }
          }
          var canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          var ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          var outUrl = canvas.toDataURL("image/jpeg", 0.86);
          resolve(outUrl);
        };
        img.onerror = function () {
          resolve(ev.target.result);
        };
        img.src = ev.target.result;
      };
      reader.onerror = function () {
        reject(new Error("Failed to read image"));
      };
      reader.readAsDataURL(file);
    });
  }

  function readFileAsDataUrl(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function (e) {
        resolve(e.target.result);
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function resetAll() {
    localStorage.removeItem(TEXT_KEY);
    return idbClearAll().catch(function () {});
  }

  global.LoveStorage = {
    loadStateSync: loadStateSync,
    saveStateSync: saveStateSync,
    syncStateToServer: syncStateToServer,
    stripInlineMedia: stripInlineMedia,
    hydrateMedia: hydrateMedia,
    saveMedia: idbPut,
    getMedia: idbGet,
    deleteMedia: idbDelete,
    getAllMediaMap: idbGetAllMap,
    processImageFile: processImageFile,
    readFileAsDataUrl: readFileAsDataUrl,
    resetAll: resetAll,
    deepClone: deepClone
  };
})(window);
