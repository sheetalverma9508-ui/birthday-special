/* =========================================================
   PRIVATE GIFT HTML, DEPLOYABLE ZIP & LOCAL STUDIO PUBLISHER
   ========================================================= */
(function (global) {
  function downloadBlob(filename, contentOrBlob, mimeType) {
    var blob = contentOrBlob instanceof Blob ? contentOrBlob : new Blob([contentOrBlob], { type: mimeType });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 600);
  }

  function fetchText(path) {
    return fetch(path).then(function (res) {
      if (!res.ok) throw new Error("Failed to load " + path);
      return res.text();
    });
  }

  function safeJsonForHtml(obj) {
    return JSON.stringify(obj).replace(/<\//g, "<\\/");
  }

  function exportJsonBackup(state) {
    var payload = {
      exportedAt: new Date().toISOString(),
      note: "Text & structure backup for To My Favorite Person",
      state: state
    };
    downloadBlob("love-story-backup.json", JSON.stringify(payload, null, 2), "application/json");
  }

  function buildPartnerHtmlString(state) {
    if (window.location.protocol === "file:") {
      return Promise.reject(
        new Error(
          "Please open via Start-Website.bat (http://localhost:8080) or a hosted URL so the browser can package your photos & documents."
        )
      );
    }

    var assetsPromise = Promise.all([
      fetchText("css/theme.css"),
      fetchText("css/animations.css"),
      fetchText("js/default-data.js"),
      fetchText("js/storage.js"),
      fetchText("js/audio.js"),
      fetchText("js/effects.js"),
      fetchText("js/app.js"),
      fetchText("index.html"),
      global.LoveStorage.getAllMediaMap()
    ]);

    return assetsPromise.then(function (results) {
      var themeCss = results[0];
      var animCss = results[1];
      var jsDefault = results[2];
      var jsStorage = results[3];
      var jsAudio = results[4];
      var jsEffects = results[5];
      var jsApp = results[6];
      var indexHtml = results[7];
      var mediaMap = results[8] || {};

      var cleanState = global.LoveStorage.deepClone(state);
      cleanState.photos = (cleanState.photos || []).map(function (p) {
        if (p.mediaKey) {
          var c = Object.assign({}, p);
          delete c.src;
          return c;
        }
        return p;
      });
      cleanState.timeline = (cleanState.timeline || []).map(function (t) {
        if (t.mediaKey) {
          var c = Object.assign({}, t);
          delete c.photo;
          return c;
        }
        return t;
      });
      cleanState.keepsakes = (cleanState.keepsakes || []).map(function (k) {
        if (k.mediaKey) {
          var c = Object.assign({}, k);
          delete c.dataUrl;
          return c;
        }
        return k;
      });

      var embeddedPayload = {
        state: cleanState,
        media: mediaMap
      };

      var parser = new DOMParser();
      var doc = parser.parseFromString(indexHtml, "text/html");

      doc.querySelectorAll('link[rel="stylesheet"][href^="css/"]').forEach(function (el) {
        el.remove();
      });
      doc.querySelectorAll('script[src^="js/"]').forEach(function (el) {
        el.remove();
      });

      var body = doc.body;
      body.classList.add("is-gift-export");
      body.classList.add("mode-preview");

      var styleEl = doc.createElement("style");
      styleEl.textContent = themeCss + "\n" + animCss;
      doc.head.appendChild(styleEl);

      var dataScript = doc.createElement("script");
      dataScript.textContent = "window.__EMBEDDED_GIFT_DATA__ = " + safeJsonForHtml(embeddedPayload) + ";";
      body.appendChild(dataScript);

      [jsDefault, jsStorage, jsAudio, jsEffects, jsApp].forEach(function (code) {
        var s = doc.createElement("script");
        s.textContent = code;
        body.appendChild(s);
      });

      return "<!DOCTYPE html>\n" + doc.documentElement.outerHTML;
    });
  }

  function exportPrivateGiftHtml(state) {
    return buildPartnerHtmlString(state).then(function (finalHtml) {
      downloadBlob("Wish-For-My-Love.html", finalHtml, "text/html;charset=utf-8");
    });
  }

  // Zero-dependency CRC32 & Store-mode ZIP builder
  var crcTable = (function () {
    var table = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) {
        c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      }
      table[n] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    var crc = 0xffffffff;
    for (var i = 0; i < bytes.length; i++) {
      crc = crcTable[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function createZipBlob(filesMap) {
    var encoder = new TextEncoder();
    var localParts = [];
    var centralParts = [];
    var offset = 0;
    var count = 0;

    Object.keys(filesMap).forEach(function (name) {
      var nameBytes = encoder.encode(name);
      var dataBytes = encoder.encode(filesMap[name]);
      var crc = crc32(dataBytes);

      var localHeader = new ArrayBuffer(30 + nameBytes.length);
      var lv = new DataView(localHeader);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, 0, true); // store (no compression)
      lv.setUint16(10, 0, true);
      lv.setUint16(12, 0, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, dataBytes.length, true);
      lv.setUint32(22, dataBytes.length, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      new Uint8Array(localHeader, 30).set(nameBytes);

      localParts.push(new Uint8Array(localHeader), dataBytes);

      var central = new ArrayBuffer(46 + nameBytes.length);
      var cv = new DataView(central);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, 0, true);
      cv.setUint16(14, 0, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, dataBytes.length, true);
      cv.setUint32(24, dataBytes.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      new Uint8Array(central, 46).set(nameBytes);

      centralParts.push(new Uint8Array(central));
      offset += 30 + nameBytes.length + dataBytes.length;
      count += 1;
    });

    var centralSize = centralParts.reduce(function (acc, p) {
      return acc + p.length;
    }, 0);

    var endRecord = new ArrayBuffer(22);
    var ev = new DataView(endRecord);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, count, true);
    ev.setUint16(10, count, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    return new Blob(localParts.concat(centralParts, [new Uint8Array(endRecord)]), {
      type: "application/zip"
    });
  }

  function exportPartnerZip(state) {
    return buildPartnerHtmlString(state).then(function (finalHtml) {
      var files = {
        "index.html": finalHtml,
        ".nojekyll": "",
        "robots.txt": "User-agent: *\nDisallow: /\n",
        "_headers": "/*\n  X-Robots-Tag: noindex, nofollow\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n",
        "netlify.toml": '[build]\n  publish = "."\n'
      };
      var zipBlob = createZipBlob(files);
      downloadBlob("wish-for-my-love-deploy.zip", zipBlob);
    });
  }

  function checkLocalStudioServer() {
    if (window.location.protocol === "file:") return Promise.resolve(false);
    return fetch("/api/health", { method: "GET" })
      .then(function (res) {
        return res.ok;
      })
      .catch(function () {
        return false;
      });
  }

  function publishToLocalServer(state) {
    return buildPartnerHtmlString(state).then(function (finalHtml) {
      return fetch("/api/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ html: finalHtml })
      }).then(function (res) {
        if (!res.ok) throw new Error("Local studio publish failed");
        return res.json();
      });
    });
  }

  global.LoveExporter = {
    exportJsonBackup: exportJsonBackup,
    exportPrivateGiftHtml: exportPrivateGiftHtml,
    exportPartnerZip: exportPartnerZip,
    checkLocalStudioServer: checkLocalStudioServer,
    publishToLocalServer: publishToLocalServer
  };
})(window);
