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
    if (global.__EMBEDDED_GIFT_DATA__ && global.__EMBEDDED_GIFT_DATA__.state) {
      return deepClone(global.__EMBEDDED_GIFT_DATA__.state);
    }

    var defaults = deepClone(global.LOVE_STORY_DEFAULTS);
    try {
      var raw = localStorage.getItem(TEXT_KEY);
      if (!raw) return defaults;
      var parsed = JSON.parse(raw);
      return Object.assign({}, defaults, parsed, {
        opening: Object.assign({}, defaults.opening, parsed.opening || {}),
        letter: Object.assign({}, defaults.letter, parsed.letter || {}),
        finale: Object.assign({}, defaults.finale, parsed.finale || {}),
        privacy: Object.assign({}, defaults.privacy, parsed.privacy || {})
      });
    } catch (e) {
      return defaults;
    }
  }

  function saveStateSync(state) {
    if (global.__EMBEDDED_GIFT_DATA__) return;
    try {
      // Strip inline base64 from IndexedDB-backed items so localStorage stays lightweight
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
      localStorage.setItem(TEXT_KEY, JSON.stringify(compact));
    } catch (err) {
      console.warn("Could not persist state to localStorage:", err);
    }
  }

  function hydrateMedia(state) {
    if (global.__EMBEDDED_GIFT_DATA__ && global.__EMBEDDED_GIFT_DATA__.media) {
      var embeddedMedia = global.__EMBEDDED_GIFT_DATA__.media;
      (state.photos || []).forEach(function (p) {
        if (p.mediaKey && embeddedMedia[p.mediaKey]) {
          p.src = embeddedMedia[p.mediaKey].dataUrl;
        }
      });
      (state.timeline || []).forEach(function (t) {
        if (t.mediaKey && embeddedMedia[t.mediaKey]) {
          t.photo = embeddedMedia[t.mediaKey].dataUrl;
        }
      });
      (state.keepsakes || []).forEach(function (k) {
        if (k.mediaKey && embeddedMedia[k.mediaKey]) {
          k.dataUrl = embeddedMedia[k.mediaKey].dataUrl;
        }
      });
      return Promise.resolve({
        state: state,
        customAudio: embeddedMedia["custom_audio"] || null
      });
    }

    return idbGetAllMap().then(function (mediaMap) {
      (state.photos || []).forEach(function (p) {
        if (p.mediaKey && mediaMap[p.mediaKey]) {
          p.src = mediaMap[p.mediaKey].dataUrl;
        }
      });
      (state.timeline || []).forEach(function (t) {
        if (t.mediaKey && mediaMap[t.mediaKey]) {
          t.photo = mediaMap[t.mediaKey].dataUrl;
        }
      });
      (state.keepsakes || []).forEach(function (k) {
        if (k.mediaKey && mediaMap[k.mediaKey]) {
          k.dataUrl = mediaMap[k.mediaKey].dataUrl;
        }
      });
      return {
        state: state,
        customAudio: mediaMap["custom_audio"] || null
      };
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
