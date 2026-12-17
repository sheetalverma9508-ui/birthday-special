/* =========================================================
   SERVER-GATED LANDING CONTROLLER
   - Before Dec 25, 2026 (Asia/Kolkata): Countdown Only
   - On/After Dec 25, 2026 (Asia/Kolkata): Secret Code Entry
   - Unlocked: Loads Protected Birthday Surprise & Video
   ========================================================= */
(function (global) {
  var countdownTimer = null;
  var bootPromise = null;
  var PROTECTED_SCRIPTS = [
    "default-data.js",
    "storage.js",
    "audio.js",
    "exporter.js",
    "studio.js",
    "app.js"
  ];

  function $(id) {
    return document.getElementById(id);
  }

  function showGateView(viewId) {
    ["gateLoadingView", "countdownGateView", "secretCodeGateView", "gateUnlockAnimation"].forEach(function (id) {
      var el = $(id);
      if (el) el.classList.toggle("hidden", id !== viewId);
    });
  }

  function loadScriptSequential(list, idx) {
    if (idx >= list.length) return Promise.resolve();
    return new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = "/api/protected-js/" + encodeURIComponent(list[idx]);
      s.async = false;
      s.onload = function () {
        loadScriptSequential(list, idx + 1).then(resolve, reject);
      };
      s.onerror = function () {
        reject(new Error("Failed to load protected script: " + list[idx]));
      };
      document.body.appendChild(s);
    });
  }

  function mountProtectedSurprise(withAnimation) {
    if (bootPromise) return bootPromise;
    bootPromise = fetch("/api/surprise-bundle", {
      credentials: "same-origin",
      cache: "no-store"
    })
      .then(function (res) {
        if (!res.ok) throw new Error("Unable to unlock surprise");
        return res.json();
      })
      .then(function (bundle) {
        global.__SERVER_SURPRISE_DATA__ = bundle.savedData || null;
        global.__SERVER_VIDEO_INFO__ = bundle.video || { exists: false };
        global.__CREATOR_ACTIVE__ = Boolean(bundle.creatorActive);
        global.__CREATOR_CAN_EDIT__ = Boolean(bundle.creatorCanEdit);

        var mount = $("surpriseAppMount");
        mount.innerHTML = bundle.html || "";

        return loadScriptSequential(PROTECTED_SCRIPTS, 0).then(function () {
          if (typeof global.LoveAppBoot === "function") {
            global.LoveAppBoot();
          }

          var revealApp = function () {
            var gate = $("gateScreen");
            if (gate) gate.classList.add("hidden");
            mount.classList.remove("hidden");
            if (global.__CREATOR_CAN_EDIT__) {
              document.body.classList.remove("is-locked-scroll");
            }
          };

          if (withAnimation) {
            setTimeout(revealApp, 1100);
          } else {
            revealApp();
          }
        });
      })
      .catch(function (err) {
        bootPromise = null;
        console.error(err);
        showGateView("secretCodeGateView");
      });

    return bootPromise;
  }

  function startGateCountdown(serverNowMs, unlockAtMs) {
    if (countdownTimer) clearInterval(countdownTimer);
    var clientFetchedAt = Date.now();
    var reachedZero = false;

    function tick() {
      var elapsed = Date.now() - clientFetchedAt;
      var approxNowMs = serverNowMs + elapsed;
      var diff = unlockAtMs - approxNowMs;

      if (diff <= 0) {
        $("gateCdDays").textContent = "00";
        $("gateCdHours").textContent = "00";
        $("gateCdMinutes").textContent = "00";
        $("gateCdSeconds").textContent = "00";
        if (!reachedZero) {
          reachedZero = true;
          clearInterval(countdownTimer);
          setTimeout(checkStatus, 600);
        }
        return;
      }

      var days = Math.floor(diff / (1000 * 60 * 60 * 24));
      var hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
      var mins = Math.floor((diff / (1000 * 60)) % 60);
      var secs = Math.floor((diff / 1000) % 60);

      $("gateCdDays").textContent = String(days).padStart(2, "0");
      $("gateCdHours").textContent = String(hours).padStart(2, "0");
      $("gateCdMinutes").textContent = String(mins).padStart(2, "0");
      $("gateCdSeconds").textContent = String(secs).padStart(2, "0");
    }

    tick();
    countdownTimer = setInterval(tick, 1000);
  }

  function syncCreatorBar(status) {
    var bar = $("localCreatorBar");
    var enterBtn = $("enterLocalCreatorBtn");
    var exitBtn = $("exitLocalCreatorBtn");
    if (!bar || !enterBtn || !exitBtn) return;

    var canShowBar = Boolean(status.creatorAvailable || status.creatorActive);
    if (!canShowBar) {
      bar.classList.add("hidden");
      return;
    }

    bar.classList.remove("hidden");
    enterBtn.classList.toggle("hidden", !status.creatorAvailable || Boolean(status.creatorActive));
    exitBtn.classList.toggle("hidden", !status.creatorActive);
  }

  function maybeShowRemoteCreatorLogin(status) {
    if (status.creatorActive || status.creatorAvailable || !status.creatorKeyConfigured) return;
    var params = new URLSearchParams(window.location.search || "");
    if (params.get("studio") === "1" || params.get("preview") === "1") {
      var modal = $("creatorKeyModal");
      if (modal) modal.classList.remove("hidden");
    }
  }

  function checkStatus() {
    fetch("/api/status", {
      credentials: "same-origin",
      cache: "no-store"
    })
      .then(function (res) {
        if (!res.ok) throw new Error("Server status returned HTTP " + res.status);
        return res.json();
      })
      .then(function (status) {
        syncCreatorBar(status);

        if (status.phase === "unlocked") {
          mountProtectedSurprise(false);
          return;
        }

        maybeShowRemoteCreatorLogin(status);

        if (status.phase === "countdown") {
          showGateView("countdownGateView");
          startGateCountdown(status.serverNowMs, status.unlockAtMs);
          return;
        }

        if (countdownTimer) {
          clearInterval(countdownTimer);
          countdownTimer = null;
        }
        showGateView("secretCodeGateView");
      })
      .catch(function (err) {
        console.error("Failed to check surprise status:", err);
        var loading = $("gateLoadingView");
        if (loading) {
          var p = loading.querySelector(".gate-loading-text");
          if (p) {
            p.textContent = "Could not connect to the surprise server. Please refresh in a moment ❤️";
          }
        }
      });
  }

  function bindGateForm() {
    var form = $("gateSecretForm");
    if (!form) return;

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var input = $("gateSecretInput");
      var errorEl = $("gateCodeError");
      var submitBtn = $("gateSecretSubmitBtn");
      var code = (input.value || "").trim();
      if (!code) return;

      submitBtn.disabled = true;
      errorEl.classList.add("hidden");

      fetch("/api/unlock", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ secretCode: code })
      })
        .then(function (res) {
          return res.json().then(function (body) {
            return { ok: res.ok, status: res.status, body: body };
          });
        })
        .then(function (result) {
          submitBtn.disabled = false;
          if (!result.ok) {
            errorEl.textContent =
              (result.body && result.body.message) ||
              "Oops, that's not quite our secret code, my love! Try again ❤️";
            errorEl.classList.remove("hidden");
            var card = $("secretCodeGateView");
            card.classList.remove("gate-shake");
            void card.offsetWidth;
            card.classList.add("gate-shake");
            input.focus();
            input.select();
            return;
          }

          showGateView("gateUnlockAnimation");
          if (global.LoveEffects) {
            global.LoveEffects.burstAt(window.innerWidth / 2, window.innerHeight / 2, 26);
            setTimeout(function () {
              global.LoveEffects.burstAt(window.innerWidth * 0.3, window.innerHeight * 0.45, 14);
              global.LoveEffects.burstAt(window.innerWidth * 0.7, window.innerHeight * 0.45, 14);
            }, 300);
          }
          mountProtectedSurprise(true);
        })
        .catch(function () {
          submitBtn.disabled = false;
          errorEl.textContent = "Something went wrong checking your code. Please try again ❤️";
          errorEl.classList.remove("hidden");
        });
    });

    var enterBtn = $("enterLocalCreatorBtn");
    if (enterBtn) {
      enterBtn.addEventListener("click", function () {
        fetch("/api/creator/enter", { method: "POST", credentials: "same-origin" }).then(function () {
          window.location.reload();
        });
      });
    }

    var exitBtn = $("exitLocalCreatorBtn");
    if (exitBtn) {
      exitBtn.addEventListener("click", function () {
        fetch("/api/creator/exit", { method: "POST", credentials: "same-origin" }).then(function () {
          window.location.href = window.location.pathname;
        });
      });
    }

    var creatorKeyForm = $("creatorKeyForm");
    if (creatorKeyForm) {
      creatorKeyForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var keyVal = ($("creatorKeyInput").value || "").trim();
        var errEl = $("creatorKeyError");
        errEl.classList.add("hidden");
        fetch("/api/creator/enter", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ key: keyVal })
        })
          .then(function (res) {
            if (!res.ok) throw new Error("Invalid key");
            window.location.href = window.location.pathname;
          })
          .catch(function () {
            errEl.classList.remove("hidden");
          });
      });
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    if (global.LoveEffects) {
      global.LoveEffects.init();
    }
    bindGateForm();
    checkStatus();
  });
})(window);
