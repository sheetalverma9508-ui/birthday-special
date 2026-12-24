/* =========================================================
   MAIN APPLICATION CONTROLLER
   ========================================================= */
(function (global) {
  var state = null;
  var isEditMode = false;
  var revealedReasons = new Set();
  var openedEnvelopes = new Set();
  var visitedSections = new Set(["opening"]);

  // Scrapbook & About Us views
  var scrapbookView = "swipe"; // swipe | polaroid | collage | videos
  var swipeIndex = 0;
  var aboutTab = "nicknames"; // nicknames | jokes | wishes | songs

  // Letter typing state
  var letterTypingTimer = null;
  var isLetterTyping = false;

  // Voice message player state
  var voiceRuntime = {
    activeIdx: 0,
    audioEl: null,
    isPlaying: false
  };

  // Quiz runtime state
  var quizState = {
    index: 0,
    score: 0,
    answered: false,
    selectedIdx: -1,
    finished: false
  };

  // Photo lightbox / slideshow state
  var photoViewer = {
    index: 0,
    isSlideshow: false,
    isPlaying: false,
    timer: null
  };

  // Countdown state
  var countdownTimer = null;
  var forceZeroPreview = false;

  // Helpers
  function $(id) {
    return document.getElementById(id);
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showToast(message) {
    var container = $("toastContainer");
    if (!container) return;
    var el = document.createElement("div");
    el.className = "toast";
    el.textContent = message;
    container.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 3400);
  }

  function persistState() {
    global.LoveStorage.saveStateSync(state);
  }

  function unlockScroll() {
    document.body.classList.remove("is-locked-scroll");
    var cue = $("scrollCue");
    if (cue) cue.classList.add("visible");
  }

  function openModal(id) {
    var el = $(id);
    if (el) el.classList.remove("hidden");
  }

  function closeModal(id) {
    var el = $(id);
    if (el) el.classList.add("hidden");
    if (id === "photoModal") {
      stopSlideshowTimer();
    }
  }

  /* =========================================================
     PASSCODE GATE
     ========================================================= */
  function initPasscodeGate() {
    // When delivered behind server-side date & secret code gate, skip client-side duplicate gate
    if (typeof global.__SERVER_VIDEO_INFO__ !== "undefined") {
      return;
    }
    var privacy = state.privacy || {};
    var gate = $("passcodeGate");
    if (!gate) return;

    if (privacy.passcodeEnabled && privacy.passcode) {
      $("passcodeHintText").textContent =
        privacy.passcodeHint || "Enter our secret passcode to unlock your birthday surprise.";
      gate.classList.remove("hidden");

      $("passcodeForm").addEventListener("submit", function (e) {
        e.preventDefault();
        var entered = ($("passcodeInput").value || "").trim();
        if (entered.toLowerCase() === String(privacy.passcode).trim().toLowerCase()) {
          gate.classList.add("hidden");
          $("passcodeError").classList.add("hidden");
          global.LoveEffects.burstAt(window.innerWidth / 2, window.innerHeight / 2, 16);
        } else {
          $("passcodeError").classList.remove("hidden");
        }
      });
    }
  }

  /* =========================================================
     MODE SWITCHING (PREVIEW VS EDIT)
     ========================================================= */
  function setMode(edit) {
    isEditMode = Boolean(edit);
    document.body.classList.toggle("mode-edit", isEditMode);
    document.body.classList.toggle("mode-preview", !isEditMode);

    var btnPrev = $("btnPreviewMode");
    var btnEdit = $("btnEditMode");
    if (btnPrev) btnPrev.classList.toggle("active", !isEditMode);
    if (btnEdit) btnEdit.classList.toggle("active", isEditMode);

    if (isEditMode) {
      unlockScroll();
      showToast("Edit Mode active — customize anything you like ✨");
    } else {
      showToast("Preview Mode — viewing exactly what he will see ❤️");
    }

    renderAll();
  }

  /* =========================================================
     1. OPENING SURPRISE
     ========================================================= */
  function renderOpening() {
    $("openingTitle").textContent = state.opening.title;
    $("openingSubtitle").textContent = state.opening.subtitle;
    $("openingRevealMessage").textContent = state.opening.revealMessage;
  }

  function triggerOpenSurprise(ev) {
    var box = $("giftBox");
    var stage = $("giftStage");
    var reveal = $("openingReveal");
    if (!box || box.classList.contains("is-opened")) return;

    box.classList.add("is-opening");
    var rect = box.getBoundingClientRect();
    var cx = ev && ev.clientX ? ev.clientX : rect.left + rect.width / 2;
    var cy = ev && ev.clientY ? ev.clientY : rect.top + rect.height / 2;
    global.LoveEffects.burstAt(cx, cy, 18);

    setTimeout(function () {
      box.classList.remove("is-opening");
      box.classList.add("is-opened");
      $("openSurpriseBtn").classList.add("hidden");
      reveal.classList.remove("hidden");
      reveal.classList.add("animate-reveal");
      stage.style.marginBottom = "4px";
    }, 450);
  }

  /* =========================================================
     2. OUR MEMORY SCRAPBOOK (SWIPE DECK, POLAROID, COLLAGE, VIDEOS)
     ========================================================= */
  function switchScrapbookView(view) {
    scrapbookView = view || "swipe";
    document.querySelectorAll("[data-scrapbook-view]").forEach(function (tab) {
      var active = tab.getAttribute("data-scrapbook-view") === scrapbookView;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-selected", String(active));
    });
    $("scrapbookSwipeStage").classList.toggle("hidden", scrapbookView !== "swipe");
    $("polaroidGrid").classList.toggle("hidden", scrapbookView !== "polaroid");
    $("collageGrid").classList.toggle("hidden", scrapbookView !== "collage");
    $("videosPanel").classList.toggle("hidden", scrapbookView !== "videos");
  }

  function renderSwipeDeck() {
    var container = $("swipeCardContainer");
    var dotsEl = $("swipeDots");
    if (!container || !dotsEl) return;
    var photos = state.photos || [];
    container.innerHTML = "";
    dotsEl.innerHTML = "";

    if (!photos.length) {
      container.innerHTML = '<div class="glass-card" style="padding:36px 20px;">Upload photos in Edit My Website to start your scrapbook! 📸</div>';
      return;
    }

    if (swipeIndex < 0) swipeIndex = photos.length - 1;
    if (swipeIndex >= photos.length) swipeIndex = 0;
    var photo = photos[swipeIndex];

    var card = document.createElement("div");
    card.className = "swipe-flip-card";
    card.innerHTML =
      '<div class="swipe-face swipe-face--front">' +
      '<div class="swipe-photo-wrap"><img src="' + escapeHtml(photo.src) + '" alt="' + escapeHtml(photo.caption) + '" /></div>' +
      '<div class="swipe-front-meta">' +
      (photo.date ? '<div class="polaroid-date">' + escapeHtml(photo.date) + "</div>" : "") +
      '<h3 class="polaroid-caption">' + escapeHtml(photo.caption) + "</h3>" +
      '<p class="polaroid-note" style="font-size:1.15rem;">Tap card to read memory 💌</p>' +
      "</div></div>" +
      '<div class="swipe-face swipe-face--back">' +
      '<div class="polaroid-date">' + escapeHtml(photo.date || "Our Special Memory") + "</div>" +
      '<h3 class="polaroid-caption" style="font-size:1.5rem;">' + escapeHtml(photo.caption) + "</h3>" +
      '<p class="swipe-back-note">' + escapeHtml(photo.note || "One of my favorite moments with you ❤️") + "</p>" +
      '<button type="button" class="btn btn-primary btn-sm" id="swipeOpenFullBtn">🔍 View Full Photo</button>' +
      "</div>";

    card.addEventListener("click", function (e) {
      if (e.target.closest("#swipeOpenFullBtn")) {
        e.stopPropagation();
        openPhotoLightbox(swipeIndex, false);
        return;
      }
      card.classList.toggle("is-flipped");
    });

    container.appendChild(card);

    photos.forEach(function (_, i) {
      var dot = document.createElement("button");
      dot.type = "button";
      dot.className = "swipe-dot" + (i === swipeIndex ? " active" : "");
      dot.setAttribute("aria-label", "Photo " + (i + 1));
      dot.addEventListener("click", function () {
        swipeIndex = i;
        renderSwipeDeck();
      });
      dotsEl.appendChild(dot);
    });
  }

  function renderCollage() {
    var grid = $("collageGrid");
    if (!grid) return;
    grid.innerHTML = "";
    (state.photos || []).forEach(function (photo, idx) {
      var tile = document.createElement("div");
      tile.className = "collage-tile";
      tile.innerHTML =
        '<img src="' + escapeHtml(photo.src) + '" alt="' + escapeHtml(photo.caption) + '" loading="lazy" />' +
        '<div class="collage-caption-bar">' +
        "<strong>" + escapeHtml(photo.caption) + "</strong>" +
        (photo.note ? "<span>" + escapeHtml(photo.note) + "</span>" : "") +
        "</div>";
      tile.addEventListener("click", function () {
        openPhotoLightbox(idx, false);
      });
      grid.appendChild(tile);
    });
  }

  function renderVideos() {
    var grid = $("videosGrid");
    if (!grid) return;
    var videos = state.videos || [];
    var videoTabBtn = document.querySelector('[data-scrapbook-view="videos"]');
    if (videoTabBtn) {
      videoTabBtn.classList.toggle("hidden", !videos.length && !isEditMode);
    }
    if (!videos.length && !isEditMode && scrapbookView === "videos") {
      scrapbookView = "swipe";
    }
    grid.innerHTML = "";

    if (!videos.length) {
      grid.innerHTML =
        '<div class="glass-card" style="grid-column:1/-1;padding:30px 20px;text-align:center;">' +
        '<p style="margin:0;color:var(--cream-muted);">No short videos added yet. Upload cute clips in <strong>Edit My Website → Short Videos</strong>! 🎬</p>' +
        "</div>";
      return;
    }

    videos.forEach(function (vid, idx) {
      var card = document.createElement("div");
      card.className = "video-memory-card";
      card.innerHTML =
        '<video controls playsinline preload="metadata" src="' + escapeHtml(vid.src || "") + '"></video>' +
        '<div class="video-memory-meta">' +
        (vid.date ? '<div class="polaroid-date" style="color:var(--gold);">' + escapeHtml(vid.date) + "</div>" : "") +
        "<h4>" + escapeHtml(vid.title || "Our Video Memory") + "</h4>" +
        (vid.caption ? "<p>" + escapeHtml(vid.caption) + "</p>" : "") +
        (isEditMode
          ? '<div class="reason-edit-bar" style="justify-content:center;margin-top:10px;">' +
            '<button type="button" class="mini-btn mini-btn--danger" data-vid-del="' + idx + '">🗑️ Delete</button>' +
            "</div>"
          : "") +
        "</div>";
      var delBtn = card.querySelector("[data-vid-del]");
      if (delBtn) {
        delBtn.addEventListener("click", function () {
          if (vid.mediaKey) global.LoveStorage.deleteMedia(vid.mediaKey).catch(function () {});
          state.videos.splice(idx, 1);
          persistState();
          renderVideos();
          showToast("Video removed");
        });
      }
      grid.appendChild(card);
    });
  }

  function renderPhotos() {
    renderSwipeDeck();
    renderCollage();
    renderVideos();
    switchScrapbookView(scrapbookView);

    var grid = $("polaroidGrid");
    if (!grid) return;
    grid.innerHTML = "";

    (state.photos || []).forEach(function (photo, idx) {
      var card = document.createElement("article");
      card.className = "polaroid-card";
      card.setAttribute("tabindex", "0");
      card.setAttribute("aria-label", "View memory: " + photo.caption);

      var html =
        '<div class="polaroid-tape" aria-hidden="true"></div>' +
        '<div class="polaroid-frame">' +
        '<img src="' + escapeHtml(photo.src) + '" alt="' + escapeHtml(photo.caption) + '" loading="lazy" />' +
        "</div>" +
        '<div class="polaroid-meta">' +
        (photo.date ? '<div class="polaroid-date">' + escapeHtml(photo.date) + "</div>" : "") +
        '<h3 class="polaroid-caption">' + escapeHtml(photo.caption) + "</h3>" +
        (photo.note ? '<p class="polaroid-note">' + escapeHtml(photo.note) + "</p>" : "") +
        "</div>";

      if (isEditMode) {
        html +=
          '<div class="card-edit-overlay">' +
          '<button type="button" class="mini-btn mini-btn--light" data-photo-edit="' + idx + '">✏️ Edit</button>' +
          '<button type="button" class="mini-btn mini-btn--danger" data-photo-del="' + idx + '">🗑️</button>' +
          "</div>";
      }

      card.innerHTML = html;

      card.addEventListener("click", function (e) {
        var editBtn = e.target.closest("[data-photo-edit]");
        var delBtn = e.target.closest("[data-photo-del]");
        if (editBtn) {
          e.stopPropagation();
          openPhotoEditor(idx);
          return;
        }
        if (delBtn) {
          e.stopPropagation();
          deletePhoto(idx);
          return;
        }
        openPhotoLightbox(idx, false);
      });

      card.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openPhotoLightbox(idx, false);
        }
      });

      grid.appendChild(card);
    });
  }

  function handlePhotoFiles(fileList, onDone) {
    var files = Array.prototype.slice.call(fileList || []).filter(function (f) {
      return f.type && f.type.indexOf("image/") === 0;
    });
    if (!files.length) return;

    showToast("Adding " + files.length + " photo(s) privately…");

    Promise.all(
      files.map(function (file, i) {
        return global.LoveStorage.processImageFile(file).then(function (dataUrl) {
          var id = "photo-" + Date.now() + "-" + i + "-" + Math.random().toString(36).slice(2, 6);
          var mediaKey = "media_" + id;
          return global.LoveStorage.saveMedia(mediaKey, dataUrl, { name: file.name, type: "image/jpeg" }).then(function () {
            return {
              id: id,
              mediaKey: mediaKey,
              date: "",
              dateIso: "",
              caption: "Our Sweet Memory",
              note: "One of my favorite memories with you ❤️",
              src: dataUrl
            };
          });
        });
      })
    )
      .then(function (newPhotos) {
        state.photos = newPhotos.concat(state.photos || []);
        swipeIndex = 0;
        persistState();
        renderPhotos();
        showToast("Added " + newPhotos.length + " photo(s)! 📸");
        if (onDone) onDone();
      })
      .catch(function () {
        showToast("Could not add one of the photos. Please try another image.");
      });
  }

  function handleVideoFiles(fileList, onDone) {
    var files = Array.prototype.slice.call(fileList || []).filter(function (f) {
      return f.type && f.type.indexOf("video/") === 0;
    });
    if (!files.length) return;

    showToast("Adding " + files.length + " short video(s)… 🎬");
    Promise.all(
      files.map(function (file, i) {
        return global.LoveStorage.readFileAsDataUrl(file).then(function (dataUrl) {
          var id = "vid-" + Date.now() + "-" + i + "-" + Math.random().toString(36).slice(2, 5);
          var mediaKey = "media_" + id;
          return global.LoveStorage.saveMedia(mediaKey, dataUrl, { name: file.name, type: file.type }).then(function () {
            return {
              id: id,
              mediaKey: mediaKey,
              title: file.name.replace(/\.[^.]+$/, "") || "Our Video Memory",
              date: "",
              dateIso: "",
              caption: "A favorite moment caught on video ❤️",
              mimeType: file.type || "video/mp4",
              src: dataUrl
            };
          });
        });
      })
    ).then(function (newVids) {
      state.videos = (state.videos || []).concat(newVids);
      persistState();
      scrapbookView = "videos";
      renderPhotos();
      showToast("Short video(s) saved! 🎬");
      if (onDone) onDone();
    }).catch(function () {
      showToast("Could not read one of the videos.");
    });
  }

  function deletePhoto(idx) {
    var photo = state.photos[idx];
    if (!photo) return;
    if (photo.mediaKey) {
      global.LoveStorage.deleteMedia(photo.mediaKey).catch(function () {});
    }
    state.photos.splice(idx, 1);
    persistState();
    renderPhotos();
    showToast("Photo removed");
  }

  function openPhotoEditor(idx, onDone) {
    var photo = state.photos[idx];
    if (!photo) return;
    openFormEditor(
      "Edit Photo Memory",
      [
        { name: "caption", label: "Caption", type: "text", value: photo.caption },
        { name: "datePick", label: "Pick Date (optional)", type: "date", value: photo.dateIso || "" },
        { name: "date", label: "Or Custom Date Label", type: "text", value: photo.date || "", placeholder: "e.g., 14 Feb 2026" },
        { name: "note", label: "Cute Note Attached to Photo", type: "textarea", value: photo.note || "", placeholder: "e.g., One of my favorite memories with you ❤️" },
        { name: "replacePhoto", label: "Replace Photo (optional)", type: "file", accept: "image/*" }
      ],
      function (values, filesMap) {
        photo.caption = values.caption || "Our Memory";
        photo.dateIso = values.datePick || "";
        photo.date = values.datePick && global.LoveStudio ? global.LoveStudio.formatDateDisplay(values.datePick) : (values.date || "");
        photo.note = values.note || "";

        if (filesMap.replacePhoto) {
          return global.LoveStorage.processImageFile(filesMap.replacePhoto).then(function (dataUrl) {
            var mediaKey = photo.mediaKey || "media_" + photo.id;
            return global.LoveStorage.saveMedia(mediaKey, dataUrl, { type: "image/jpeg" }).then(function () {
              photo.mediaKey = mediaKey;
              photo.src = dataUrl;
              persistState();
              renderPhotos();
              if (onDone) onDone();
              showToast("Photo memory updated ❤️");
            });
          });
        } else {
          persistState();
          renderPhotos();
          if (onDone) onDone();
          showToast("Caption saved ❤️");
        }
      }
    );
  }

  function stopSlideshowTimer() {
    if (photoViewer.timer) {
      clearInterval(photoViewer.timer);
      photoViewer.timer = null;
    }
    photoViewer.isPlaying = false;
  }

  function updatePhotoModalView() {
    var list = state.photos || [];
    if (!list.length) return;
    if (photoViewer.index < 0) photoViewer.index = list.length - 1;
    if (photoViewer.index >= list.length) photoViewer.index = 0;

    var p = list[photoViewer.index];
    var img = $("photoModalImg");
    img.src = p.src;
    img.alt = p.caption || "Memory";
    img.classList.toggle("is-slideshow-active", photoViewer.isSlideshow && photoViewer.isPlaying);

    $("photoModalDate").textContent = p.date || "";
    $("photoModalCaption").textContent = p.caption || "";
    $("photoModalNote").textContent = p.note || "";

    var controls = $("slideshowControls");
    controls.classList.toggle("hidden", !photoViewer.isSlideshow);
    $("toggleSlideshowPlayBtn").textContent = photoViewer.isPlaying ? "⏸️ Pause Slideshow" : "▶️ Resume Slideshow";
  }

  function startSlideshowTimer() {
    stopSlideshowTimer();
    photoViewer.isPlaying = true;
    photoViewer.timer = setInterval(function () {
      photoViewer.index += 1;
      updatePhotoModalView();
    }, 4200);
    updatePhotoModalView();
  }

  function openPhotoLightbox(idx, slideshow) {
    if (!(state.photos || []).length) {
      showToast("Upload a photo first to view it!");
      return;
    }
    photoViewer.index = idx || 0;
    photoViewer.isSlideshow = Boolean(slideshow);
    openModal("photoModal");
    if (photoViewer.isSlideshow) {
      startSlideshowTimer();
    } else {
      stopSlideshowTimer();
      updatePhotoModalView();
    }
  }

  /* =========================================================
     2B. SPECIAL KEEPSAKES & DOCUMENTS (PDFs, NOTES, AUDIO)
     ========================================================= */
  function getKeepsakeIcon(mime, fileName) {
    var m = (mime || "").toLowerCase();
    var f = (fileName || "").toLowerCase();
    if (m.indexOf("image/") === 0) return "🖼️";
    if (m.indexOf("pdf") !== -1 || f.endsWith(".pdf")) return "📄";
    if (m.indexOf("audio/") === 0) return "🎙️";
    return "💌";
  }

  function renderKeepsakes() {
    var block = $("keepsakesBlock");
    var grid = $("keepsakesGrid");
    if (!block || !grid) return;

    var items = state.keepsakes || [];
    block.classList.toggle("hidden", !items.length && !isEditMode);
    grid.innerHTML = "";

    items.forEach(function (item, idx) {
      var card = document.createElement("div");
      card.className = "keepsake-card";
      card.setAttribute("tabindex", "0");

      card.innerHTML =
        '<div class="keepsake-icon">' + getKeepsakeIcon(item.mimeType, item.fileName) + "</div>" +
        '<h4 class="keepsake-title">' + escapeHtml(item.title || item.fileName || "Special Keepsake") + "</h4>" +
        (item.note ? '<p class="keepsake-note">' + escapeHtml(item.note) + "</p>" : "") +
        '<span class="keepsake-badge">' + escapeHtml(item.fileName || "Open Keepsake ✨") + "</span>" +
        (isEditMode
          ? '<div class="reason-edit-bar" style="margin-top:6px;">' +
            '<button type="button" class="mini-btn" data-ks-edit="' + idx + '">✏️ Edit</button>' +
            '<button type="button" class="mini-btn mini-btn--danger" data-ks-del="' + idx + '">🗑️</button>' +
            "</div>"
          : "");

      card.addEventListener("click", function (e) {
        var editBtn = e.target.closest("[data-ks-edit]");
        var delBtn = e.target.closest("[data-ks-del]");
        if (editBtn) {
          e.stopPropagation();
          openKeepsakeEditor(idx);
          return;
        }
        if (delBtn) {
          e.stopPropagation();
          if (item.mediaKey) global.LoveStorage.deleteMedia(item.mediaKey).catch(function () {});
          state.keepsakes.splice(idx, 1);
          persistState();
          renderKeepsakes();
          showToast("Document removed");
          return;
        }
        openKeepsakeViewer(idx);
      });

      card.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openKeepsakeViewer(idx);
        }
      });

      grid.appendChild(card);
    });
  }

  function handleDocumentFiles(fileList) {
    var files = Array.prototype.slice.call(fileList || []);
    if (!files.length) return;
    showToast("Uploading " + files.length + " document(s) privately…");

    Promise.all(
      files.map(function (file, i) {
        var isImage = file.type && file.type.indexOf("image/") === 0;
        var readerPromise = isImage
          ? global.LoveStorage.processImageFile(file)
          : global.LoveStorage.readFileAsDataUrl(file);

        return readerPromise.then(function (dataUrl) {
          var id = "ks-" + Date.now() + "-" + i + "-" + Math.random().toString(36).slice(2, 6);
          var mediaKey = "media_" + id;
          return global.LoveStorage.saveMedia(mediaKey, dataUrl, { name: file.name, type: file.type }).then(function () {
            var baseName = file.name.replace(/\.[^.]+$/, "");
            return {
              id: id,
              mediaKey: mediaKey,
              title: baseName || "Special Keepsake",
              note: "Saved just for you ❤️",
              fileName: file.name,
              mimeType: file.type || "application/octet-stream",
              dataUrl: dataUrl
            };
          });
        });
      })
    )
      .then(function (newDocs) {
        state.keepsakes = (state.keepsakes || []).concat(newDocs);
        persistState();
        renderKeepsakes();
        showToast("Added " + newDocs.length + " keepsake document(s)! 📄❤️");
      })
      .catch(function () {
        showToast("Could not upload one of the files.");
      });
  }

  function openKeepsakeEditor(idx) {
    var item = state.keepsakes[idx];
    if (!item) return;
    openFormEditor(
      "Edit Keepsake Document",
      [
        { name: "title", label: "Title", type: "text", value: item.title || "", required: true },
        { name: "note", label: "Sweet Note", type: "text", value: item.note || "" }
      ],
      function (values) {
        item.title = values.title;
        item.note = values.note;
        persistState();
        renderKeepsakes();
        showToast("Keepsake updated ❤️");
      }
    );
  }

  function openKeepsakeViewer(idx) {
    var item = (state.keepsakes || [])[idx];
    if (!item || !item.dataUrl) {
      showToast("File data not found.");
      return;
    }

    $("keepsakeModalTitle").textContent = item.title || item.fileName || "Special Keepsake";
    $("keepsakeModalNote").textContent = item.note || "";
    var dl = $("keepsakeDownloadLink");
    dl.href = item.dataUrl;
    dl.setAttribute("download", item.fileName || "keepsake");

    var viewer = $("keepsakeViewer");
    viewer.innerHTML = "";
    var mime = (item.mimeType || "").toLowerCase();
    var fname = (item.fileName || "").toLowerCase();

    if (mime.indexOf("image/") === 0) {
      var img = document.createElement("img");
      img.src = item.dataUrl;
      img.alt = item.title || "Keepsake";
      viewer.appendChild(img);
    } else if (mime.indexOf("pdf") !== -1 || fname.endsWith(".pdf")) {
      var frame = document.createElement("iframe");
      frame.src = item.dataUrl;
      frame.title = item.title || "PDF Document";
      viewer.appendChild(frame);
    } else if (mime.indexOf("audio/") === 0) {
      var audio = document.createElement("audio");
      audio.controls = true;
      audio.src = item.dataUrl;
      audio.style.width = "100%";
      viewer.appendChild(audio);
    } else if (mime.indexOf("text/") === 0 || fname.endsWith(".txt")) {
      try {
        var b64 = item.dataUrl.split(",")[1] || "";
        var txt = decodeURIComponent(escape(atob(b64)));
        var pre = document.createElement("pre");
        pre.textContent = txt;
        viewer.appendChild(pre);
      } catch (e) {
        viewer.innerHTML = "<p>Tap <strong>Download File</strong> below to open this document.</p>";
      }
    } else {
      viewer.innerHTML = "<p>Tap <strong>Download File</strong> below to view this keepsake.</p>";
    }

    openModal("keepsakeModal");
  }

  /* =========================================================
     3. LOVE STORY TIMELINE
     ========================================================= */
  function renderTimeline() {
    var list = $("timelineList");
    if (!list) return;
    list.innerHTML = "";

    (state.timeline || []).forEach(function (item, idx) {
      var wrapper = document.createElement("div");
      wrapper.className = "timeline-item" + (idx === 0 ? " is-open" : "");

      var html =
        '<div class="timeline-dot" aria-hidden="true"></div>' +
        '<div class="timeline-card glass-card">' +
        '<div class="timeline-top">' +
        "<div>" +
        (item.date ? '<div class="timeline-date">' + escapeHtml(item.date) + "</div>" : "") +
        '<h3 class="timeline-title font-serif">' + escapeHtml(item.title) + "</h3>" +
        "</div>" +
        '<span class="timeline-toggle-icon" aria-hidden="true">⌄</span>' +
        "</div>" +
        '<div class="timeline-body"><div class="timeline-body-inner"><div class="timeline-story-wrap">' +
        '<p class="timeline-story">' + escapeHtml(item.story) + "</p>" +
        (item.photo ? '<img class="timeline-photo" src="' + escapeHtml(item.photo) + '" alt="' + escapeHtml(item.title) + '" />' : "") +
        (isEditMode
          ? '<div class="reason-edit-bar">' +
            '<button type="button" class="mini-btn" data-tl-edit="' + idx + '">✏️ Edit</button>' +
            '<button type="button" class="mini-btn mini-btn--danger" data-tl-del="' + idx + '">🗑️ Delete</button>' +
            "</div>"
          : "") +
        "</div></div></div>" +
        "</div>";

      wrapper.innerHTML = html;

      wrapper.querySelector(".timeline-card").addEventListener("click", function (e) {
        var editBtn = e.target.closest("[data-tl-edit]");
        var delBtn = e.target.closest("[data-tl-del]");
        if (editBtn) {
          e.stopPropagation();
          openTimelineEditor(idx);
          return;
        }
        if (delBtn) {
          e.stopPropagation();
          if (item.mediaKey) global.LoveStorage.deleteMedia(item.mediaKey).catch(function () {});
          state.timeline.splice(idx, 1);
          persistState();
          renderTimeline();
          return;
        }
        wrapper.classList.toggle("is-open");
      });

      list.appendChild(wrapper);
    });
  }

  function openTimelineEditor(idx, onDone) {
    var isNew = idx === null || idx === undefined;
    var item = isNew
      ? { id: "tl-" + Date.now(), date: "", dateIso: "", title: "", story: "", photo: "" }
      : state.timeline[idx];

    openFormEditor(
      isNew ? "Add a Memory Moment" : "Edit Memory Moment",
      [
        { name: "datePick", label: "Pick Date (optional)", type: "date", value: item.dateIso || "" },
        { name: "date", label: "Or Custom Date / Chapter Label", type: "text", value: item.date || "", placeholder: "e.g., October 12 or Chapter One" },
        { name: "title", label: "Moment Title", type: "text", value: item.title, required: true },
        { name: "story", label: "Short Story", type: "textarea", value: item.story, required: true },
        { name: "photo", label: "Optional Photo", type: "file", accept: "image/*" }
      ],
      function (values, filesMap) {
        item.dateIso = values.datePick || "";
        item.date = values.datePick && global.LoveStudio
          ? global.LoveStudio.formatDateDisplay(values.datePick)
          : (values.date || "");
        item.title = values.title;
        item.story = values.story;

        var finish = function () {
          if (isNew) state.timeline.push(item);
          persistState();
          renderTimeline();
          if (typeof onDone === "function") onDone();
          showToast("Timeline updated 🫶");
        };

        if (filesMap.photo) {
          return global.LoveStorage.processImageFile(filesMap.photo).then(function (dataUrl) {
            var mediaKey = item.mediaKey || "media_" + item.id;
            return global.LoveStorage.saveMedia(mediaKey, dataUrl, { type: "image/jpeg" }).then(function () {
              item.mediaKey = mediaKey;
              item.photo = dataUrl;
              finish();
            });
          });
        }
        finish();
      }
    );
  }

  /* =========================================================
     4. 100 LITTLE REASONS WHY I LOVE YOU
     ========================================================= */
  function updateReasonsCounter() {
    var total = (state.reasons || []).length;
    $("totalReasonsCount").textContent = String(total);
    $("revealedReasonsCount").textContent = String(revealedReasons.size);
  }

  function renderReasons() {
    var grid = $("reasonsGrid");
    if (!grid) return;
    grid.innerHTML = "";

    (state.reasons || []).forEach(function (reason, idx) {
      var card = document.createElement("div");
      var isRev = revealedReasons.has(reason.id) || isEditMode;
      card.className = "reason-card" + (isRev ? " is-revealed" : "");

      card.innerHTML =
        '<div class="reason-card-inner">' +
        '<div class="reason-face reason-front">' +
        '<span class="reason-heart-icon">💌</span>' +
        '<span class="reason-number">Reason #' + (idx + 1) + "</span>" +
        "</div>" +
        '<div class="reason-face reason-back">' +
        '<span class="reason-number">#' + (idx + 1) + "</span>" +
        '<p class="reason-text">' + escapeHtml(reason.text) + "</p>" +
        (isEditMode
          ? '<div class="reason-edit-bar">' +
            '<button type="button" class="mini-btn" data-reason-edit="' + idx + '">✏️</button>' +
            '<button type="button" class="mini-btn mini-btn--danger" data-reason-del="' + idx + '">🗑️</button>' +
            "</div>"
          : '<span style="font-size:0.8rem;opacity:0.75">❤️</span>') +
        "</div>" +
        "</div>";

      card.addEventListener("click", function (e) {
        var editBtn = e.target.closest("[data-reason-edit]");
        var delBtn = e.target.closest("[data-reason-del]");
        if (editBtn) {
          e.stopPropagation();
          openReasonEditor(idx);
          return;
        }
        if (delBtn) {
          e.stopPropagation();
          revealedReasons.delete(reason.id);
          state.reasons.splice(idx, 1);
          persistState();
          renderReasons();
          return;
        }

        if (revealedReasons.has(reason.id)) {
          revealedReasons.delete(reason.id);
          card.classList.remove("is-revealed");
        } else {
          revealedReasons.add(reason.id);
          card.classList.add("is-revealed");
          global.LoveEffects.burstAt(e.clientX, e.clientY, 5);
        }
        updateReasonsCounter();
      });

      grid.appendChild(card);
    });

    updateReasonsCounter();
  }

  function openReasonEditor(idx) {
    var isNew = idx === null || idx === undefined;
    var item = isNew ? { id: "r-" + Date.now(), text: "" } : state.reasons[idx];
    openFormEditor(
      isNew ? "Add a Reason Why I Love You" : "Edit Reason",
      [{ name: "text", label: "Reason", type: "textarea", value: item.text, required: true }],
      function (values) {
        item.text = values.text;
        if (isNew) {
          state.reasons.push(item);
          revealedReasons.add(item.id);
        }
        persistState();
        renderReasons();
        showToast("Reason saved ❤️");
      }
    );
  }

  /* =========================================================
     5. LETTER FROM MY HEART (WITH TYPING ANIMATION & REPLAY)
     ========================================================= */
  function stopLetterTyping(showFull) {
    if (letterTypingTimer) {
      clearTimeout(letterTypingTimer);
      letterTypingTimer = null;
    }
    isLetterTyping = false;
    var skipBtn = $("skipLetterTypingBtn");
    if (skipBtn) skipBtn.classList.add("hidden");
    if (showFull && $("letterBody")) {
      $("letterBody").textContent = state.letter.body || "";
    }
  }

  function startLetterTyping() {
    var bodyEl = $("letterBody");
    var skipBtn = $("skipLetterTypingBtn");
    if (!bodyEl) return;

    stopLetterTyping(false);
    var fullText = String(state.letter.body || "");
    if (!fullText) return;

    var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) {
      bodyEl.textContent = fullText;
      return;
    }

    isLetterTyping = true;
    if (skipBtn) skipBtn.classList.remove("hidden");
    bodyEl.innerHTML = "";

    var textNode = document.createTextNode("");
    var cursor = document.createElement("span");
    cursor.className = "typing-cursor";
    bodyEl.appendChild(textNode);
    bodyEl.appendChild(cursor);

    var pos = 0;
    var stepSize = fullText.length > 500 ? 3 : 2;
    function typeNext() {
      if (!isLetterTyping) return;
      pos = Math.min(fullText.length, pos + stepSize);
      textNode.nodeValue = fullText.slice(0, pos);
      if (pos < fullText.length) {
        var ch = fullText.charAt(pos - 1);
        var delay = (ch === "." || ch === "!" || ch === "?" || ch === "\n") ? 75 : 22;
        letterTypingTimer = setTimeout(typeNext, delay);
      } else {
        stopLetterTyping(true);
        if (global.LoveEffects) {
          var rect = bodyEl.getBoundingClientRect();
          global.LoveEffects.burstAt(rect.left + rect.width / 2, Math.max(120, rect.top + 80), 10);
        }
      }
    }
    typeNext();
  }

  function renderLetter() {
    $("letterSectionTitle").textContent = state.letter.title + " 💌";
    $("letterGreeting").textContent = state.letter.greeting;
    if (!isLetterTyping) {
      $("letterBody").textContent = state.letter.body;
    }
    $("letterClosing").textContent = state.letter.closing;
  }

  function openMainEnvelope(ev) {
    var env = $("mainEnvelope");
    var paper = $("letterPaper");
    if (!env || env.classList.contains("is-open")) return;

    env.classList.add("is-open");
    if (ev && ev.clientX) {
      global.LoveEffects.burstAt(ev.clientX, ev.clientY, 16);
    } else if (global.LoveEffects) {
      var rect = env.getBoundingClientRect();
      global.LoveEffects.burstAt(rect.left + rect.width / 2, rect.top + rect.height / 2, 16);
    }

    setTimeout(function () {
      paper.classList.remove("hidden");
      paper.classList.add("animate-reveal");
      startLetterTyping();
    }, 620);
  }

  function readLetterAgain() {
    var env = $("mainEnvelope");
    var paper = $("letterPaper");
    stopLetterTyping(false);
    paper.classList.add("hidden");
    paper.classList.remove("animate-reveal");
    env.classList.remove("is-open");
    env.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(function () {
      openMainEnvelope();
    }, 550);
  }

  /* =========================================================
     6. OPEN WHEN ENVELOPES (LOCKED-LOOKING REVEALS)
     ========================================================= */
  function renderOpenWhen() {
    var grid = $("openWhenGrid");
    if (!grid) return;
    grid.innerHTML = "";

    (state.openWhen || []).forEach(function (item, idx) {
      var card = document.createElement("div");
      var opened = openedEnvelopes.has(item.id);
      card.className = "open-when-card" + (opened ? " is-opened" : "");
      card.setAttribute("tabindex", "0");

      card.innerHTML =
        '<span class="open-when-lock-badge">' + (opened ? "🔓 Opened" : "🔒 Sealed") + "</span>" +
        '<div class="open-when-icon">' + (opened ? "💌" : "✉️") + "</div>" +
        '<h3 class="open-when-title">' + escapeHtml(item.title) + "</h3>" +
        '<div class="open-when-status">' + (opened ? "Opened ❤️ Tap to read again" : "Tap to unlock envelope ✨") + "</div>" +
        (isEditMode
          ? '<div class="reason-edit-bar" style="justify-content:center;margin-top:12px;">' +
            '<button type="button" class="mini-btn" data-ow-edit="' + idx + '">✏️ Edit</button>' +
            '<button type="button" class="mini-btn mini-btn--danger" data-ow-del="' + idx + '">🗑️</button>' +
            "</div>"
          : "");

      function triggerOpen(e) {
        openedEnvelopes.add(item.id);
        if (global.LoveEffects) {
          var rect = card.getBoundingClientRect();
          global.LoveEffects.burstAt(
            e && e.clientX ? e.clientX : rect.left + rect.width / 2,
            e && e.clientY ? e.clientY : rect.top + rect.height / 2,
            12
          );
        }
        $("openWhenModalTitle").textContent = item.title;
        $("openWhenModalBody").textContent = item.message;
        var modalCard = $("openWhenModal").querySelector(".modal-card");
        if (modalCard) {
          modalCard.classList.remove("animate-reveal");
          void modalCard.offsetWidth;
          modalCard.classList.add("animate-reveal");
        }
        openModal("openWhenModal");
        renderOpenWhen();
      }

      card.addEventListener("click", function (e) {
        var editBtn = e.target.closest("[data-ow-edit]");
        var delBtn = e.target.closest("[data-ow-del]");
        if (editBtn) {
          e.stopPropagation();
          openOpenWhenEditor(idx);
          return;
        }
        if (delBtn) {
          e.stopPropagation();
          state.openWhen.splice(idx, 1);
          persistState();
          renderOpenWhen();
          return;
        }
        triggerOpen(e);
      });

      card.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          triggerOpen(e);
        }
      });

      grid.appendChild(card);
    });
  }

  function openOpenWhenEditor(idx, onDone) {
    var isNew = idx === null || idx === undefined;
    var item = isNew ? { id: "ow-" + Date.now(), title: "Open when ", message: "" } : state.openWhen[idx];
    openFormEditor(
      isNew ? 'Add "Open When…" Envelope' : 'Edit "Open When…" Message',
      [
        { name: "title", label: "Envelope Title", type: "text", value: item.title, required: true },
        { name: "message", label: "Heartfelt Message Inside", type: "textarea", value: item.message, required: true }
      ],
      function (values) {
        item.title = values.title;
        item.message = values.message;
        if (isNew) state.openWhen.push(item);
        persistState();
        renderOpenWhen();
        if (typeof onDone === "function") onDone();
        showToast("Envelope saved 💌");
      }
    );
  }

  /* =========================================================
     7. CUTE COUPLE QUIZ (DYNAMIC QUESTIONS & REWARD VOUCHER)
     ========================================================= */
  function renderQuiz() {
    var container = $("quizContainer");
    if (!container) return;
    var questions = state.quiz || [];

    if (!questions.length) {
      container.innerHTML = "<p>No quiz questions yet. Add one in Edit My Website!</p>";
      return;
    }

    if (quizState.finished) {
      var qMeta = state.quizMeta || {};
      var rewardTitle = qMeta.rewardTitle || "Your Birthday Reward Voucher 🎟️❤️";
      var rewardMsg = qMeta.rewardMessage || "Redeemable anytime for one giant warm hug, your favorite treat, and a cozy movie night where you pick everything!";

      container.innerHTML =
        '<div class="quiz-result animate-reveal">' +
        '<div class="quiz-result-hearts">🥰❤️🎄</div>' +
        '<div class="quiz-result-score">You remembered ' + quizState.score + " of " + questions.length + " sweet moments</div>" +
        '<p class="quiz-result-message">"No matter how many answers you get right, you will always have a special place in my heart. ❤️"</p>' +
        '<div class="quiz-reward-voucher">' +
        "<h4>" + escapeHtml(rewardTitle) + "</h4>" +
        "<p>" + escapeHtml(rewardMsg) + "</p>" +
        "</div>" +
        '<button type="button" class="btn btn-gold" id="replayQuizBtn">Play Again ✨</button>' +
        "</div>";

      $("replayQuizBtn").addEventListener("click", function () {
        quizState = { index: 0, score: 0, answered: false, selectedIdx: -1, finished: false };
        renderQuiz();
      });
      return;
    }

    if (quizState.index >= questions.length) {
      quizState.index = 0;
    }

    var q = questions[quizState.index];
    var html =
      '<div class="quiz-progress-row">' +
      "<span>Question " + (quizState.index + 1) + " of " + questions.length + "</span>" +
      "<span>Our Memories Quiz</span>" +
      "</div>" +
      '<h3 class="quiz-question">' + escapeHtml(q.question) + "</h3>" +
      '<div class="quiz-options">';

    (q.options || []).forEach(function (opt, i) {
      var cls = "quiz-option-btn" + (quizState.selectedIdx === i ? " selected" : "");
      html +=
        '<button type="button" class="' + cls + '" data-quiz-opt="' + i + '" ' +
        (quizState.answered ? "disabled" : "") + ">" +
        escapeHtml(opt) +
        "</button>";
    });

    html += "</div>";

    if (quizState.answered) {
      html +=
        '<div class="quiz-reaction animate-reveal">' +
        "<p style='margin:0 0 12px;'>" + escapeHtml(q.reaction || "Every memory with you is my favorite ❤️") + "</p>" +
        '<button type="button" class="btn btn-primary btn-sm" id="quizNextBtn">' +
        (quizState.index + 1 < questions.length ? "Next Question →" : "See Sweet Result & Reward ❤️") +
        "</button>" +
        "</div>";
    }

    container.innerHTML = html;

    container.querySelectorAll("[data-quiz-opt]").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        if (quizState.answered) return;
        var chosen = Number(btn.getAttribute("data-quiz-opt"));
        quizState.answered = true;
        quizState.selectedIdx = chosen;
        if (chosen === Number(q.correctIndex)) {
          quizState.score += 1;
        }
        global.LoveEffects.burstAt(e.clientX, e.clientY, 8);
        renderQuiz();
      });
    });

    var nextBtn = $("quizNextBtn");
    if (nextBtn) {
      nextBtn.addEventListener("click", function () {
        if (quizState.index + 1 < questions.length) {
          quizState.index += 1;
          quizState.answered = false;
          quizState.selectedIdx = -1;
        } else {
          quizState.finished = true;
          global.LoveEffects.burstAt(window.innerWidth / 2, window.innerHeight / 2, 18);
        }
        renderQuiz();
      });
    }
  }

  function openQuizEditorModal() {
    var form = $("editorModalForm");
    $("editorModalTitle").textContent = "Customize Memories Quiz & Reward";
    var draftQuestions = global.LoveStorage.deepClone(state.quiz || []);
    var qMeta = state.quizMeta || {};

    function renderQuizEditorRows() {
      form.innerHTML = "";

      var rewardBox = document.createElement("div");
      rewardBox.className = "glass-card";
      rewardBox.style.padding = "14px";
      rewardBox.style.marginBottom = "12px";
      rewardBox.innerHTML =
        '<div class="form-group"><label>End-of-Quiz Reward Title</label>' +
        '<input class="input-field" name="rewardTitle" value="' + escapeHtml(qMeta.rewardTitle || "Your Birthday Reward Voucher 🎟️❤️") + '" required /></div>' +
        '<div class="form-group"><label>End-of-Quiz Reward Message</label>' +
        '<textarea class="textarea-field" style="min-height:70px" name="rewardMessage" required>' +
        escapeHtml(qMeta.rewardMessage || "") + "</textarea></div>";
      form.appendChild(rewardBox);

      draftQuestions.forEach(function (q, idx) {
        var box = document.createElement("div");
        box.className = "glass-card";
        box.style.padding = "14px";
        box.style.marginBottom = "10px";
        box.innerHTML =
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">' +
          '<strong style="color:var(--gold);">Question ' + (idx + 1) + "</strong>" +
          (draftQuestions.length > 1
            ? '<button type="button" class="mini-btn mini-btn--danger" data-q-del="' + idx + '">🗑️ Remove</button>'
            : "") +
          "</div>" +
          '<div class="form-group"><label>Question</label>' +
          '<input class="input-field" name="q_' + idx + '" value="' + escapeHtml(q.question) + '" required /></div>' +
          '<div class="form-group"><label>Answer Choices (one per line)</label>' +
          '<textarea class="textarea-field" style="min-height:80px" name="opts_' + idx + '">' +
          escapeHtml((q.options || []).join("\n")) +
          "</textarea></div>" +
          '<div class="form-group"><label>Sweetest / Correct Option # (1 to 4)</label>' +
          '<input type="number" min="1" max="6" class="input-field" name="ans_' + idx + '" value="' +
          ((Number(q.correctIndex) || 0) + 1) + '" /></div>' +
          '<div class="form-group"><label>Cute Reaction After Answering</label>' +
          '<input class="input-field" name="react_' + idx + '" value="' + escapeHtml(q.reaction || "") + '" /></div>';
        form.appendChild(box);
      });

      var addRow = document.createElement("div");
      addRow.style.marginBottom = "10px";
      addRow.innerHTML = '<button type="button" class="btn btn-soft btn-sm" id="addQuizQuestionBtn">➕ Add Another Question</button>';
      form.appendChild(addRow);

      var actions = document.createElement("div");
      actions.className = "form-actions";
      actions.innerHTML =
        '<button type="button" class="btn btn-soft" data-close-modal="editorModal">Cancel</button>' +
        '<button type="submit" class="btn btn-primary">Save Quiz &amp; Reward ❤️</button>';
      form.appendChild(actions);

      function syncDraftFromInputs() {
        var fd = new FormData(form);
        qMeta.rewardTitle = fd.get("rewardTitle") || qMeta.rewardTitle;
        qMeta.rewardMessage = fd.get("rewardMessage") || qMeta.rewardMessage;
        draftQuestions.forEach(function (q, idx) {
          q.question = fd.get("q_" + idx) || q.question;
          var rawOpts = String(fd.get("opts_" + idx) || "")
            .split(/\n/)
            .map(function (s) { return s.trim(); })
            .filter(Boolean);
          if (rawOpts.length >= 2) q.options = rawOpts;
          q.correctIndex = Math.max(0, Math.min(q.options.length - 1, (Number(fd.get("ans_" + idx)) || 1) - 1));
          q.reaction = fd.get("react_" + idx) || "";
        });
      }

      form.querySelectorAll("[data-q-del]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          syncDraftFromInputs();
          draftQuestions.splice(Number(btn.getAttribute("data-q-del")), 1);
          renderQuizEditorRows();
        });
      });

      $("addQuizQuestionBtn").addEventListener("click", function () {
        syncDraftFromInputs();
        draftQuestions.push({
          id: "q-" + Date.now(),
          question: "New sweet question about us?",
          options: ["Option 1", "Option 2", "Option 3", "All of the above ❤️"],
          correctIndex: 3,
          reaction: "Aww, I love how well you remember us! ❤️"
        });
        renderQuizEditorRows();
      });

      form.onsubmit = function (e) {
        e.preventDefault();
        syncDraftFromInputs();
        state.quizMeta = Object.assign({}, state.quizMeta || {}, qMeta);
        state.quiz = draftQuestions;
        persistState();
        quizState = { index: 0, score: 0, answered: false, selectedIdx: -1, finished: false };
        renderQuiz();
        closeModal("editorModal");
        showToast("Quiz & reward updated 🥰");
      };
    }

    renderQuizEditorRows();
    openModal("editorModal");
  }

  /* =========================================================
     8. COUNTDOWN TO 25 DECEMBER 2026
     ========================================================= */
  function updateCountdown() {
    var target = new Date(2026, 11, 25, 0, 0, 0).getTime(); // Dec 25, 2026 local midnight
    var now = Date.now();
    var diff = target - now;

    var grid = $("countdownGrid");
    var celeb = $("countdownCelebration");

    if (forceZeroPreview || diff <= 0) {
      grid.classList.add("hidden");
      celeb.classList.remove("hidden");
      return;
    }

    grid.classList.remove("hidden");
    celeb.classList.add("hidden");

    var days = Math.floor(diff / (1000 * 60 * 60 * 24));
    var hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    var mins = Math.floor((diff / (1000 * 60)) % 60);
    var secs = Math.floor((diff / 1000) % 60);

    $("cdDays").textContent = String(days).padStart(2, "0");
    $("cdHours").textContent = String(hours).padStart(2, "0");
    $("cdMinutes").textContent = String(mins).padStart(2, "0");
    $("cdSeconds").textContent = String(secs).padStart(2, "0");
  }

  /* =========================================================
     9. FUTURE DREAMS
     ========================================================= */
  function renderDreams() {
    var grid = $("dreamsGrid");
    if (!grid) return;
    grid.innerHTML = "";

    (state.dreams || []).forEach(function (dream, idx) {
      var card = document.createElement("div");
      card.className = "dream-card";
      card.innerHTML =
        '<div class="dream-emoji">' + escapeHtml(dream.emoji || "✨") + "</div>" +
        '<h3 class="dream-title">' + escapeHtml(dream.title) + "</h3>" +
        '<p class="dream-note">' + escapeHtml(dream.note || "") + "</p>" +
        (isEditMode
          ? '<div class="reason-edit-bar" style="justify-content:center;margin-top:12px;">' +
            '<button type="button" class="mini-btn" data-dream-edit="' + idx + '">✏️ Edit</button>' +
            '<button type="button" class="mini-btn mini-btn--danger" data-dream-del="' + idx + '">🗑️</button>' +
            "</div>"
          : "");

      card.addEventListener("click", function (e) {
        var editBtn = e.target.closest("[data-dream-edit]");
        var delBtn = e.target.closest("[data-dream-del]");
        if (editBtn) {
          openDreamEditor(idx);
        } else if (delBtn) {
          state.dreams.splice(idx, 1);
          persistState();
          renderDreams();
        }
      });

      grid.appendChild(card);
    });
  }

  function openDreamEditor(idx) {
    var isNew = idx === null || idx === undefined;
    var item = isNew ? { id: "d-" + Date.now(), emoji: "✨", title: "", note: "" } : state.dreams[idx];
    openFormEditor(
      isNew ? "Add a Future Dream" : "Edit Dream",
      [
        { name: "emoji", label: "Emoji", type: "text", value: item.emoji || "✨" },
        { name: "title", label: "Dream Title", type: "text", value: item.title, required: true },
        { name: "note", label: "Short Note", type: "textarea", value: item.note || "" }
      ],
      function (values) {
        item.emoji = values.emoji || "✨";
        item.title = values.title;
        item.note = values.note;
        if (isNew) state.dreams.push(item);
        persistState();
        renderDreams();
        showToast("Dream saved ✨");
      }
    );
  }

  /* =========================================================
     10. FINAL SURPRISE
     ========================================================= */
  function renderFinale() {
    $("finaleQuote").textContent = '"' + state.finale.quote + '"';
    $("finaleHeading").textContent = state.finale.heading;
    $("finaleSubtext").textContent = state.finale.subtext;
    $("hiddenSurpriseText").textContent = state.finale.hiddenSurprise;
    if ($("finalLoveExperienceBtn")) {
      $("finalLoveExperienceBtn").textContent =
        state.finale.finalButtonText || "You reached the end, but not my love ❤️";
    }
  }

  /* =========================================================
     GENERIC FORM EDITOR MODAL
     ========================================================= */
  function openFormEditor(title, fields, onSave) {
    $("editorModalTitle").textContent = title;
    var form = $("editorModalForm");
    form.innerHTML = "";

    fields.forEach(function (f) {
      var group = document.createElement("div");
      group.className = "form-group";
      var label = document.createElement("label");
      label.textContent = f.label;
      group.appendChild(label);

      var input;
      if (f.type === "textarea") {
        input = document.createElement("textarea");
        input.className = "textarea-field";
        input.value = f.value || "";
      } else if (f.type === "file") {
        input = document.createElement("input");
        input.type = "file";
        input.className = "input-field";
        if (f.accept) input.accept = f.accept;
      } else {
        input = document.createElement("input");
        input.type = f.type || "text";
        input.className = "input-field";
        input.value = f.value || "";
      }
      input.name = f.name;
      if (f.placeholder) input.placeholder = f.placeholder;
      if (f.required) input.required = true;
      group.appendChild(input);
      form.appendChild(group);
    });

    var actions = document.createElement("div");
    actions.className = "form-actions";
    actions.innerHTML =
      '<button type="button" class="btn btn-soft" data-close-modal="editorModal">Cancel</button>' +
      '<button type="submit" class="btn btn-primary">Save Changes ❤️</button>';
    form.appendChild(actions);

    form.onsubmit = function (e) {
      e.preventDefault();
      var values = {};
      var filesMap = {};
      fields.forEach(function (f) {
        var el = form.elements[f.name];
        if (f.type === "file") {
          filesMap[f.name] = el.files && el.files[0] ? el.files[0] : null;
        } else {
          values[f.name] = el.value;
        }
      });
      Promise.resolve(onSave(values, filesMap)).then(function () {
        closeModal("editorModal");
      });
    };

    openModal("editorModal");
  }

  /* =========================================================
     SCROLL PROGRESS, EXPLORATION TRACKER & NAV HIGHLIGHT
     ========================================================= */
  function initScrollAndProgress() {
    var sections = Array.prototype.slice.call(document.querySelectorAll("[data-track-section]"));
    var navLinks = Array.prototype.slice.call(document.querySelectorAll(".nav-links a"));

    function onScroll() {
      var docH = document.documentElement.scrollHeight - window.innerHeight;
      var pct = docH > 0 ? Math.min(100, Math.max(0, (window.scrollY / docH) * 100)) : 0;
      $("scrollProgressBar").style.width = pct.toFixed(1) + "%";

      var backBtn = $("backToTopBtn");
      if (backBtn) {
        backBtn.classList.toggle("hidden", window.scrollY < 450);
      }

      var currentId = "opening";
      sections.forEach(function (sec) {
        var rect = sec.getBoundingClientRect();
        if (rect.top <= window.innerHeight * 0.55) {
          currentId = sec.id;
        }
        if (rect.top <= window.innerHeight * 0.72 && rect.bottom >= 80) {
          visitedSections.add(sec.id);
        }
      });

      navLinks.forEach(function (link) {
        link.classList.toggle("active", link.getAttribute("data-section") === currentId);
      });

      var exploredPct = Math.round((visitedSections.size / sections.length) * 100);
      $("exploreProgressText").textContent =
        exploredPct >= 100 ? "100% explored ❤️" : exploredPct + "% explored";
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  /* =========================================================
     SHARE, PRIVACY & AUDIO SETTINGS MODAL
     ========================================================= */
  function initShareModal() {
    document.querySelectorAll("[data-share-tab]").forEach(function (tab) {
      tab.addEventListener("click", function () {
        var target = tab.getAttribute("data-share-tab");
        document.querySelectorAll("[data-share-tab]").forEach(function (t) {
          t.classList.toggle("active", t === tab);
        });
        document.querySelectorAll("[data-share-panel]").forEach(function (panel) {
          panel.classList.toggle("hidden", panel.getAttribute("data-share-panel") !== target);
        });
      });
    });

    // Sync passcode fields
    $("enablePasscodeCheckbox").checked = Boolean(state.privacy.passcodeEnabled);
    $("setPasscodeValue").value = state.privacy.passcode || "";
    $("setPasscodeHint").value = state.privacy.passcodeHint || "";

    $("passcodeSettingsForm").addEventListener("submit", function (e) {
      e.preventDefault();
      state.privacy.passcodeEnabled = $("enablePasscodeCheckbox").checked;
      state.privacy.passcode = ($("setPasscodeValue").value || "").trim();
      state.privacy.passcodeHint = ($("setPasscodeHint").value || "").trim();
      if (state.privacy.passcodeEnabled && !state.privacy.passcode) {
        showToast("Please enter a passcode word or number first!");
        return;
      }
      persistState();
      showToast("Passcode settings saved 🔐");
    });

    // Share link button (only visible on http/https deployments)
    if (window.location.protocol.indexOf("http") === 0 && window.location.hostname !== "localhost" && window.location.hostname !== "127.0.0.1") {
      $("copyShareLinkBtn").classList.remove("hidden");
      $("copyShareLinkBtn").addEventListener("click", function () {
        navigator.clipboard.writeText(window.location.href).then(function () {
          showToast("Link copied! Remember to enable Passcode if keeping it private 🔗");
        });
      });
    }

    function refreshReadinessSummary() {
      var el = $("shareReadinessSummary");
      if (!el) return;
      var uploadedPhotos = (state.photos || []).filter(function (p) { return Boolean(p.mediaKey); }).length;
      var totalPhotos = (state.photos || []).length;
      var docsCount = (state.keepsakes || []).length;
      var lockText = state.privacy && state.privacy.passcodeEnabled && state.privacy.passcode ? "Enabled 🔐" : "Off";
      el.innerHTML =
        "<strong>Ready for Your Partner:</strong> " +
        uploadedPhotos + " uploaded photo(s) (" + totalPhotos + " total) • " +
        docsCount + " keepsake document(s) • " +
        "Passcode: " + lockText + " • " +
        escapeHtml(global.LoveAudio.getStatusLabel());
    }
    refreshReadinessSummary();

    global.LoveExporter.checkLocalStudioServer().then(function (hasStudio) {
      var btn = $("publishLocalFolderBtn");
      if (!btn || !hasStudio) return;
      btn.classList.remove("hidden");
      btn.addEventListener("click", function () {
        showToast("Saving all your uploads into partner-ready folders… 🚀");
        global.LoveExporter.publishToLocalServer(state)
          .then(function (res) {
            showToast("Saved! Your partner-ready folder in Downloads is updated ❤️");
            if (res && res.paths) {
              alert(
                "Partner-ready website updated with all your uploaded photos & documents!\n\n" +
                "Upload this folder to Netlify or GitHub Pages:\n" +
                res.paths.join("\n")
              );
            }
          })
          .catch(function (err) {
            showToast(err.message || "Could not publish locally.");
          });
      });
    });

    // Export Ready-to-Deploy ZIP
    $("exportPartnerZipBtn").addEventListener("click", function () {
      showToast("Building ready-to-deploy website .zip… 🌐");
      global.LoveExporter.exportPartnerZip(state)
        .then(function () {
          showToast("Downloaded wish-for-my-love-deploy.zip! ❤️");
        })
        .catch(function (err) {
          showToast(err.message || "Could not build .zip package.");
          alert(err.message);
        });
    });

    // Export Private Gift HTML
    $("exportPrivateHtmlBtn").addEventListener("click", function () {
      showToast("Packaging your private birthday gift… 🎁");
      global.LoveExporter.exportPrivateGiftHtml(state)
        .then(function () {
          showToast("Downloaded Wish-For-My-Love.html! ❤️");
        })
        .catch(function (err) {
          showToast(err.message || "Could not export bundle.");
          alert(err.message);
        });
    });

    // Keep readiness summary fresh when opening Share modal
    $("btnSharePrivacy").addEventListener("click", refreshReadinessSummary);

    // Custom Music Upload
    function refreshMusicStatus() {
      $("musicSettingsStatus").innerHTML = "Using: <strong>" + escapeHtml(global.LoveAudio.getStatusLabel()) + "</strong>";
      $("removeCustomAudioBtn").classList.toggle("hidden", !global.LoveAudio.hasCustomAudio());
    }
    refreshMusicStatus();

    $("customAudioInput").addEventListener("change", function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      global.LoveStorage.readFileAsDataUrl(file).then(function (dataUrl) {
        var mediaObj = { id: "custom_audio", dataUrl: dataUrl, meta: { name: file.name } };
        return global.LoveStorage.saveMedia("custom_audio", dataUrl, { name: file.name }).then(function () {
          global.LoveAudio.setCustomAudio(mediaObj);
          refreshMusicStatus();
          showToast("Custom song saved privately! 🎵");
        });
      });
    });

    $("removeCustomAudioBtn").addEventListener("click", function () {
      global.LoveStorage.deleteMedia("custom_audio").then(function () {
        global.LoveAudio.setCustomAudio(null);
        refreshMusicStatus();
        showToast("Reverted to built-in romantic lullaby ✨");
      });
    });

    // Backup & Reset
    $("exportJsonBackupBtn").addEventListener("click", function () {
      global.LoveExporter.exportJsonBackup(state);
      showToast("Backup downloaded 💾");
    });

    $("importJsonBackupInput").addEventListener("change", function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function (ev) {
        try {
          var parsed = JSON.parse(ev.target.result);
          if (parsed && parsed.state) {
            state = Object.assign({}, global.LoveStorage.deepClone(global.LOVE_STORY_DEFAULTS), parsed.state);
            persistState();
            renderAll();
            showToast("Backup restored! ❤️");
          }
        } catch (err) {
          showToast("Invalid backup file.");
        }
      };
      reader.readAsText(file);
    });

    $("resetAllDataBtn").addEventListener("click", function () {
      if (!confirm("Reset all customized text and uploaded photos back to the original sample?")) return;
      global.LoveStorage.resetAll().then(function () {
        state = global.LoveStorage.deepClone(global.LOVE_STORY_DEFAULTS);
        global.LoveAudio.setCustomAudio(null);
        revealedReasons.clear();
        openedEnvelopes.clear();
        renderAll();
        closeModal("shareModal");
        showToast("Reset to defaults ✨");
      });
    });
  }

  /* =========================================================
     WIRE UP EVENTS & INITIALIZE
     ========================================================= */
  function bindEvents() {
    // Mode toggles
    $("btnPreviewMode").addEventListener("click", function () { setMode(false); });
    $("btnEditMode").addEventListener("click", function () { setMode(true); });
    $("btnSharePrivacy").addEventListener("click", function () { openModal("shareModal"); });

    // Music toggle (user-initiated only)
    $("musicToggleBtn").addEventListener("click", function () {
      var playing = global.LoveAudio.toggle();
      showToast(playing ? "Playing soft romantic music 🎵" : "Music paused");
    });

    $("openingMusicHintBtn").addEventListener("click", function () {
      if (!global.LoveAudio.isPlaying()) {
        global.LoveAudio.play();
        showToast("Music playing softly 🎵");
      } else {
        global.LoveAudio.stop();
      }
    });

    // Mobile Menu
    $("mobileMenuBtn").addEventListener("click", function () {
      var nav = $("mobileNav");
      var isHidden = nav.classList.toggle("hidden");
      this.setAttribute("aria-expanded", String(!isHidden));
    });

    document.querySelectorAll(".mobile-nav-link, .nav-links a").forEach(function (link) {
      link.addEventListener("click", function () {
        unlockScroll();
        $("mobileNav").classList.add("hidden");
      });
    });

    // Opening Surprise
    $("openSurpriseBtn").addEventListener("click", triggerOpenSurprise);
    $("giftBox").addEventListener("click", triggerOpenSurprise);
    $("giftBox").addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        triggerOpenSurprise(e);
      }
    });

    $("beginStoryBtn").addEventListener("click", function (e) {
      unlockScroll();
      global.LoveEffects.burstAt(e.clientX, e.clientY, 14);
      $("memories").scrollIntoView({ behavior: "smooth" });
    });

    // Inline Edit Buttons (Opening & Finale)
    document.querySelectorAll("[data-edit-target='opening']").forEach(function (btn) {
      btn.addEventListener("click", function () {
        openFormEditor(
          "Edit Opening Surprise",
          [
            { name: "title", label: "Main Title", type: "text", value: state.opening.title, required: true },
            { name: "subtitle", label: "Subtitle", type: "text", value: state.opening.subtitle, required: true },
            { name: "revealMessage", label: "Message Revealed After Opening Gift", type: "textarea", value: state.opening.revealMessage, required: true }
          ],
          function (values) {
            state.opening.title = values.title;
            state.opening.subtitle = values.subtitle;
            state.opening.revealMessage = values.revealMessage;
            persistState();
            renderOpening();
            showToast("Opening surprise updated ❤️");
          }
        );
      });
    });

    document.querySelectorAll("[data-edit-target='finale']").forEach(function (btn) {
      btn.addEventListener("click", function () {
        openFormEditor(
          "Edit Final Surprise & Final Screen",
          [
            { name: "quote", label: "Opening Quote", type: "textarea", value: state.finale.quote, required: true },
            { name: "heading", label: "Main Heading", type: "text", value: state.finale.heading, required: true },
            { name: "subtext", label: "Subtext", type: "textarea", value: state.finale.subtext, required: true },
            { name: "hiddenSurprise", label: "Hidden Message ('One Last Little Note 🎁')", type: "textarea", value: state.finale.hiddenSurprise, required: true },
            { name: "finalButtonText", label: "Final Button Label", type: "text", value: state.finale.finalButtonText || "You reached the end, but not my love ❤️", required: true },
            { name: "finalScreenTitle", label: "Final Screen Heading", type: "text", value: state.finale.finalScreenTitle || "Happy Birthday, My Favorite Person ❤️", required: true },
            { name: "finalScreenMessage", label: "Final Screen Love Message", type: "textarea", value: state.finale.finalScreenMessage || "", required: true }
          ],
          function (values) {
            state.finale = Object.assign({}, state.finale, values);
            persistState();
            renderFinale();
            showToast("Final surprise updated 🎆");
          }
        );
      });
    });

    // Photos & Keepsake Documents
    $("photoUploadInput").addEventListener("change", function (e) {
      handlePhotoFiles(e.target.files);
      e.target.value = "";
    });

    $("docUploadInput").addEventListener("change", function (e) {
      handleDocumentFiles(e.target.files);
      e.target.value = "";
    });

    var dropzone = $("photoDropzone");
    if (dropzone) {
      dropzone.addEventListener("dragover", function (e) {
        e.preventDefault();
        dropzone.classList.add("is-dragover");
      });
      dropzone.addEventListener("dragleave", function () {
        dropzone.classList.remove("is-dragover");
      });
      dropzone.addEventListener("drop", function (e) {
        e.preventDefault();
        dropzone.classList.remove("is-dragover");
        handlePhotoFiles(e.dataTransfer.files);
      });
    }

    $("startSlideshowBtn").addEventListener("click", function () {
      openPhotoLightbox(0, true);
    });
    $("photoPrevBtn").addEventListener("click", function () {
      photoViewer.index -= 1;
      updatePhotoModalView();
    });
    $("photoNextBtn").addEventListener("click", function () {
      photoViewer.index += 1;
      updatePhotoModalView();
    });
    $("toggleSlideshowPlayBtn").addEventListener("click", function () {
      if (photoViewer.isPlaying) {
        stopSlideshowTimer();
        updatePhotoModalView();
      } else {
        startSlideshowTimer();
      }
    });

    // Touch swipe support for mobile photo lightbox
    var touchStartX = 0;
    var photoStage = $("photoModal").querySelector(".photo-modal-stage");
    if (photoStage) {
      photoStage.addEventListener("touchstart", function (e) {
        touchStartX = e.changedTouches[0].clientX;
      }, { passive: true });
      photoStage.addEventListener("touchend", function (e) {
        var dx = e.changedTouches[0].clientX - touchStartX;
        if (Math.abs(dx) > 40) {
          photoViewer.index += dx < 0 ? 1 : -1;
          updatePhotoModalView();
        }
      }, { passive: true });
    }

    // Timeline
    $("addTimelineBtn").addEventListener("click", function () {
      openTimelineEditor(null);
    });

    // Reasons
    $("addReasonBtn").addEventListener("click", function () {
      openReasonEditor(null);
    });
    $("revealAllReasonsBtn").addEventListener("click", function () {
      (state.reasons || []).forEach(function (r) { revealedReasons.add(r.id); });
      renderReasons();
    });
    $("resetReasonsBtn").addEventListener("click", function () {
      revealedReasons.clear();
      renderReasons();
    });

    // Main Letter
    $("mainEnvelope").addEventListener("click", openMainEnvelope);
    $("mainEnvelope").addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openMainEnvelope(e);
      }
    });
    $("readLetterAgainBtn").addEventListener("click", readLetterAgain);
    if ($("skipLetterTypingBtn")) {
      $("skipLetterTypingBtn").addEventListener("click", function () {
        stopLetterTyping(true);
      });
    }
    $("editLetterBtn").addEventListener("click", function () {
      openFormEditor(
        "Edit Love Letter",
        [
          { name: "title", label: "Section Title", type: "text", value: state.letter.title, required: true },
          { name: "greeting", label: "Greeting", type: "text", value: state.letter.greeting, required: true },
          { name: "body", label: "Letter Body", type: "textarea", value: state.letter.body, required: true },
          { name: "closing", label: "Closing Signature", type: "text", value: state.letter.closing, required: true }
        ],
        function (values) {
          state.letter = Object.assign({}, state.letter, values);
          persistState();
          renderLetter();
          showToast("Love letter saved 💌");
        }
      );
    });

    // Open When
    $("addOpenWhenBtn").addEventListener("click", function () {
      openOpenWhenEditor(null);
    });

    // Quiz
    $("editQuizBtn").addEventListener("click", openQuizEditorModal);

    // Countdown test toggle
    $("previewBirthdayZeroToggle").addEventListener("change", function (e) {
      forceZeroPreview = e.target.checked;
      updateCountdown();
    });

    // Dreams
    $("addDreamBtn").addEventListener("click", function () {
      openDreamEditor(null);
    });

    // Final Surprise Button
    $("oneLastSurpriseBtn").addEventListener("click", function (e) {
      var box = $("hiddenSurpriseBox");
      box.classList.remove("hidden");
      box.classList.add("animate-reveal");
      global.LoveEffects.burstAt(e.clientX, e.clientY, 24);
      setTimeout(function () {
        global.LoveEffects.burstAt(window.innerWidth * 0.3, window.innerHeight * 0.45, 14);
        global.LoveEffects.burstAt(window.innerWidth * 0.7, window.innerHeight * 0.45, 14);
      }, 250);
    });

    // Back to top
    $("backToTopBtn").addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    // Modal close handlers
    document.addEventListener("click", function (e) {
      var closeTarget = e.target.getAttribute("data-close-modal");
      if (closeTarget) {
        closeModal(closeTarget);
      } else if (e.target.classList.contains("modal-overlay")) {
        closeModal(e.target.id);
      }
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        ["photoModal", "keepsakeModal", "openWhenModal", "editorModal", "shareModal", "surpriseModal", "studioHubModal"].forEach(closeModal);
        if ($("finalLoveOverlay")) $("finalLoveOverlay").classList.add("hidden");
      } else if (!$("photoModal").classList.contains("hidden")) {
        if (e.key === "ArrowLeft") {
          photoViewer.index -= 1;
          updatePhotoModalView();
        } else if (e.key === "ArrowRight") {
          photoViewer.index += 1;
          updatePhotoModalView();
        }
      }
    });
  }

  /* =========================================================
     2C. BIRTHDAY VIDEO ("A LITTLE VIDEO JUST FOR YOU")
     ========================================================= */
  function syncBirthdayVideoPlayButton() {
    var player = $("birthdayVideoPlayer");
    var btn = $("birthdayVideoPlayBtn");
    if (!player || !btn) return;
    btn.textContent = player.paused ? "▶️ Play Video ❤️" : "⏸️ Pause Video";
  }

  function renderBirthdayVideo() {
    var section = $("birthday-video");
    var frame = $("birthdayVideoFrame");
    var empty = $("birthdayVideoEmpty");
    var player = $("birthdayVideoPlayer");
    if (!frame || !empty || !player) return;

    var info = global.__SERVER_VIDEO_INFO__ || { exists: false };
    var hasVideo = Boolean(info.exists && info.url);
    if (section) {
      section.classList.toggle("hidden", !hasVideo && !isEditMode);
    }
    document.querySelectorAll('a[href="#birthday-video"]').forEach(function (link) {
      link.classList.toggle("hidden", !hasVideo && !isEditMode);
    });
    if (hasVideo) {
      var targetSrc = info.url + (info.cacheBust ? "?v=" + info.cacheBust : "");
      if (player.getAttribute("data-loaded-src") !== targetSrc) {
        player.setAttribute("data-loaded-src", targetSrc);
        player.src = targetSrc;
      }
      frame.classList.remove("hidden");
      empty.classList.add("hidden");
      syncBirthdayVideoPlayButton();
    } else {
      frame.classList.add("hidden");
      empty.classList.remove("hidden");
    }
  }

  function bindBirthdayVideoEvents() {
    var player = $("birthdayVideoPlayer");
    var playBtn = $("birthdayVideoPlayBtn");
    var uploadInput = $("birthdayVideoUploadInput");

    if (player) {
      player.addEventListener("play", function () {
        if (global.LoveAudio && global.LoveAudio.isPlaying()) {
          global.LoveAudio.stop();
        }
        syncBirthdayVideoPlayButton();
      });
      player.addEventListener("pause", syncBirthdayVideoPlayButton);
      player.addEventListener("ended", syncBirthdayVideoPlayButton);
    }

    if (playBtn && player) {
      playBtn.addEventListener("click", function () {
        if (player.paused) {
          player.play().catch(function () {
            showToast("Tap the video player to start playback ❤️");
          });
        } else {
          player.pause();
        }
      });
    }

    function uploadMainBirthdayVideo(file, cb) {
      if (!file) return;
      if (!file.name.toLowerCase().endsWith(".mp4") && file.type !== "video/mp4") {
        showToast("Please select an MP4 (.mp4) video file.");
        return;
      }
      showToast("Uploading birthday video (" + Math.max(1, Math.round(file.size / 1048576)) + " MB)… 🎥");
      fetch("/api/creator/video", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/octet-stream",
          "X-Filename": file.name
        },
        body: file
      })
        .then(function (res) {
          return res.json().then(function (data) {
            if (!res.ok) throw new Error(data.error || "Video upload failed");
            return data;
          });
        })
        .then(function (data) {
          global.__SERVER_VIDEO_INFO__ = Object.assign({}, data.video || {}, { cacheBust: Date.now() });
          renderBirthdayVideo();
          if (typeof cb === "function") cb();
          showToast("Birthday video uploaded! 🎥❤️");
        })
        .catch(function (err) {
          showToast(err.message || "Could not upload video.");
        });
    }

    global.__uploadMainBirthdayVideo = uploadMainBirthdayVideo;

    if (uploadInput) {
      uploadInput.addEventListener("change", function (e) {
        var file = e.target.files && e.target.files[0];
        e.target.value = "";
        uploadMainBirthdayVideo(file);
      });
    }
  }

  /* =========================================================
     2D. EXTRA SECTIONS (VOICE, ABOUT US, GIFT REVEAL, SURPRISES)
     ========================================================= */
  function handleVideoFiles(fileList, cb) {
    var files = Array.prototype.slice.call(fileList || []).filter(function (f) {
      return f.type && f.type.indexOf("video/") === 0;
    });
    if (!files.length) return;
    showToast("Adding " + files.length + " short video(s)… 🎬");

    Promise.all(
      files.map(function (file, i) {
        return global.LoveStorage.readFileAsDataUrl(file).then(function (dataUrl) {
          var id = "vid-" + Date.now() + "-" + i;
          var mediaKey = "media_" + id;
          return global.LoveStorage.saveMedia(mediaKey, dataUrl, { name: file.name, type: file.type }).then(function () {
            return {
              id: id,
              mediaKey: mediaKey,
              title: file.name.replace(/\.[^.]+$/, "") || "Our Video Memory",
              date: "",
              caption: "One of our favorite moments ❤️",
              src: dataUrl
            };
          });
        });
      })
    ).then(function (items) {
      state.videos = (state.videos || []).concat(items);
      persistState();
      renderVideos();
      switchScrapbookView("videos");
      if (typeof cb === "function") cb();
      showToast("Added " + items.length + " short video(s)! 🎬❤️");
    });
  }

  function formatAudioTime(sec) {
    if (!isFinite(sec) || sec < 0) return "0:00";
    var m = Math.floor(sec / 60);
    var s = Math.floor(sec % 60);
    return m + ":" + String(s).padStart(2, "0");
  }

  function renderVoiceMessages() {
    var section = $("voice-message");
    var stage = $("voicePlayerStage");
    var cap = $("voiceSectionCaption");
    if (!stage) return;
    if (cap) cap.textContent = state.voiceSectionCaption || "Listen to my voice whenever you miss me.";

    if (voiceRuntime.audioEl) {
      voiceRuntime.audioEl.pause();
      voiceRuntime.audioEl = null;
    }
    voiceRuntime.isPlaying = false;

    var msgs = state.voiceMessages || [];
    if (section) {
      section.classList.toggle("hidden", !msgs.length && !isEditMode);
    }
    document.querySelectorAll('a[href="#voice-message"]').forEach(function (link) {
      link.classList.toggle("hidden", !msgs.length && !isEditMode);
    });
    if (!msgs.length) {
      stage.innerHTML =
        '<div style="padding:18px;text-align:center;">' +
        '<div style="font-size:2.2rem;margin-bottom:8px;">🎙️❤️</div>' +
        '<p class="font-serif" style="font-size:1.3rem;margin:0 0 6px;">A quiet space waiting for my voice note</p>' +
        '<p style="margin:0;color:var(--cream-muted);font-size:0.9rem;">Listen to my voice whenever you miss me — record or upload a voice note in Edit My Website.</p>' +
        "</div>";
      return;
    }

    if (voiceRuntime.activeIdx >= msgs.length) voiceRuntime.activeIdx = 0;
    var active = msgs[voiceRuntime.activeIdx];

    var bars = "";
    var barHeights = [28, 52, 74, 42, 86, 60, 34, 78, 92, 50, 64, 82, 44, 70, 56, 88, 38, 62, 46, 72];
    for (var b = 0; b < barHeights.length; b++) {
      bars += '<span class="waveform-bar" style="height:' + barHeights[b] + '%"></span>';
    }

    var html =
      '<div class="voice-player-card" id="voicePlayerCard">' +
      '<div class="voice-player-top">' +
      '<button type="button" class="voice-play-btn" id="voicePlayToggleBtn" aria-label="Play voice message">▶️</button>' +
      '<div class="voice-meta">' +
      '<h3 class="voice-title">' + escapeHtml(active.title || "Voice Message") + "</h3>" +
      '<p class="voice-sub">' + escapeHtml(active.caption || state.voiceSectionCaption || "Listen to my voice whenever you miss me.") + "</p>" +
      "</div>" +
      "</div>" +
      '<div class="waveform-bars" aria-hidden="true">' + bars + "</div>" +
      '<div class="voice-progress-row">' +
      '<span id="voiceCurTime">0:00</span>' +
      '<input type="range" class="voice-seek" id="voiceSeekBar" min="0" max="100" value="0" aria-label="Seek voice message" />' +
      '<span id="voiceDurTime">' + escapeHtml(active.durationText || "0:00") + "</span>" +
      "</div>" +
      '<audio id="voiceHiddenAudio" preload="metadata" playsinline src="' + escapeHtml(active.dataUrl || "") + '"></audio>';

    if (msgs.length > 1) {
      html += '<div class="voice-playlist">';
      msgs.forEach(function (m, i) {
        html +=
          '<button type="button" class="voice-chip-btn' + (i === voiceRuntime.activeIdx ? " active" : "") + '" data-voice-pick="' + i + '">' +
          "🎙️ " + escapeHtml(m.title || "Note " + (i + 1)) + "</button>";
      });
      html += "</div>";
    }
    html += "</div>";
    stage.innerHTML = html;

    var audioEl = $("voiceHiddenAudio");
    var playBtn = $("voicePlayToggleBtn");
    var card = $("voicePlayerCard");
    var seekBar = $("voiceSeekBar");
    var curEl = $("voiceCurTime");
    var durEl = $("voiceDurTime");
    voiceRuntime.audioEl = audioEl;

    if (audioEl && playBtn) {
      playBtn.addEventListener("click", function () {
        if (audioEl.paused) {
          audioEl.play().catch(function () {
            showToast("Tap again to play voice message 🎙️");
          });
        } else {
          audioEl.pause();
        }
      });

      audioEl.addEventListener("loadedmetadata", function () {
        if (isFinite(audioEl.duration) && audioEl.duration > 0) {
          durEl.textContent = formatAudioTime(audioEl.duration);
        }
      });

      audioEl.addEventListener("timeupdate", function () {
        curEl.textContent = formatAudioTime(audioEl.currentTime);
        if (isFinite(audioEl.duration) && audioEl.duration > 0) {
          seekBar.value = String(Math.round((audioEl.currentTime / audioEl.duration) * 100));
        }
      });

      seekBar.addEventListener("input", function () {
        if (isFinite(audioEl.duration) && audioEl.duration > 0) {
          audioEl.currentTime = (Number(seekBar.value) / 100) * audioEl.duration;
        }
      });

      audioEl.addEventListener("play", function () {
        if (global.LoveAudio && global.LoveAudio.isPlaying()) global.LoveAudio.stop();
        voiceRuntime.isPlaying = true;
        playBtn.textContent = "⏸️";
        if (card) card.classList.add("is-playing");
      });

      audioEl.addEventListener("pause", function () {
        voiceRuntime.isPlaying = false;
        playBtn.textContent = "▶️";
        if (card) card.classList.remove("is-playing");
      });

      audioEl.addEventListener("ended", function () {
        voiceRuntime.isPlaying = false;
        playBtn.textContent = "▶️";
        seekBar.value = "0";
        if (card) card.classList.remove("is-playing");
      });
    }

    stage.querySelectorAll("[data-voice-pick]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        voiceRuntime.activeIdx = Number(btn.getAttribute("data-voice-pick"));
        renderVoiceMessages();
      });
    });
  }

  function renderAboutUs() {
    var section = $("about-us");
    var grid = $("aboutUsGrid");
    if (!grid) return;

    var tabMap = {
      nicknames: state.nicknames || [],
      jokes: state.insideJokes || [],
      wishes: state.wishes || [],
      songs: state.songs || []
    };
    var tabOrder = ["nicknames", "jokes", "wishes", "songs"];
    var nonEmptyTabs = tabOrder.filter(function (k) { return tabMap[k].length > 0; });

    if (section) {
      section.classList.toggle("hidden", !nonEmptyTabs.length && !isEditMode);
      var titleEl = section.querySelector(".section-title");
      if (titleEl && !isEditMode) {
        var labels = [];
        if (tabMap.nicknames.length) labels.push("Nicknames");
        if (tabMap.jokes.length) labels.push("Inside Jokes");
        if (tabMap.wishes.length) labels.push("Wishes");
        if (tabMap.songs.length) labels.push("Our Songs");
        if (labels.length > 1) {
          var last = labels.pop();
          titleEl.textContent = labels.join(", ") + " & " + last + " 💕";
        } else if (labels.length === 1) {
          titleEl.textContent = labels[0] + " 💕";
        }
      } else if (titleEl && isEditMode) {
        titleEl.textContent = "Inside Jokes, Wishes & Our Songs 💕";
      }
    }
    document.querySelectorAll('a[href="#about-us"]').forEach(function (link) {
      link.classList.toggle("hidden", !nonEmptyTabs.length && !isEditMode);
    });

    if (!isEditMode && nonEmptyTabs.length && (tabMap[aboutTab] || []).length === 0) {
      aboutTab = nonEmptyTabs[0];
    }

    document.querySelectorAll("[data-about-tab]").forEach(function (btn) {
      var tabKey = btn.getAttribute("data-about-tab");
      var hasItems = (tabMap[tabKey] || []).length > 0;
      btn.classList.toggle("hidden", !hasItems && !isEditMode);
      btn.classList.toggle("active", tabKey === aboutTab);
    });
    grid.innerHTML = "";

    var list = tabMap[aboutTab] || [];

    if (!list.length) {
      grid.innerHTML =
        '<div class="glass-card" style="grid-column:1/-1;padding:24px;text-align:center;color:var(--cream-muted);">' +
        "Nothing added here yet — open <strong>Edit My Website</strong> to add your own! ❤️</div>";
      return;
    }

    list.forEach(function (item) {
      var card = document.createElement("div");
      card.className = "about-card";
      if (aboutTab === "nicknames") {
        card.innerHTML =
          '<span class="about-card-kicker">🥰 Cute Nickname</span>' +
          '<h3 class="about-card-title">' + escapeHtml(item.name) + "</h3>" +
          '<p class="about-card-body">' + escapeHtml(item.meaning) + "</p>";
      } else if (aboutTab === "jokes") {
        card.innerHTML =
          '<span class="about-card-kicker">😂 ' + escapeHtml(item.date || "Inside Joke") + "</span>" +
          '<h3 class="about-card-title">' + escapeHtml(item.title) + "</h3>" +
          '<p class="about-card-body">' + escapeHtml(item.story) + "</p>";
      } else if (aboutTab === "wishes") {
        card.innerHTML =
          '<span class="about-card-kicker">🎂 Birthday Wish</span>' +
          '<h3 class="about-card-title">' + escapeHtml(item.title) + "</h3>" +
          '<p class="about-card-body">' + escapeHtml(item.text) + "</p>";
      } else {
        card.innerHTML =
          '<span class="about-card-kicker">🎵 ' + escapeHtml(item.artist || "Our Song") + "</span>" +
          '<h3 class="about-card-title">' + escapeHtml(item.title) + "</h3>" +
          '<p class="about-card-body">' + escapeHtml(item.note || "") + "</p>" +
          (item.url
            ? '<a class="btn btn-soft btn-sm song-link-btn" href="' + escapeHtml(item.url) + '" target="_blank" rel="noopener noreferrer">🎧 Listen to Song</a>'
            : "");
      }
      grid.appendChild(card);
    });
  }

  function renderGiftReveal() {
    var g = state.giftReveal || {};
    if ($("giftSectionTitle")) $("giftSectionTitle").textContent = g.title || "Your Special Birthday Gift 🎁";
    if ($("giftSectionPrompt")) $("giftSectionPrompt").textContent = g.prompt || "";
  }

  function unwrapBirthdayGift(ev) {
    var box = $("bdayGiftBox");
    var rev = $("bdayGiftReveal");
    if (!box || !rev) return;
    box.classList.add("is-shaking");
    if (global.LoveEffects) {
      var rect = box.getBoundingClientRect();
      global.LoveEffects.burstAt(
        ev && ev.clientX ? ev.clientX : rect.left + rect.width / 2,
        ev && ev.clientY ? ev.clientY : rect.top + rect.height / 2,
        24
      );
    }
    setTimeout(function () {
      box.classList.remove("is-shaking");
      box.classList.add("is-unwrapped");
      var g = state.giftReveal || {};
      var html = "";
      if (g.mediaSrc) {
        if ((g.mediaMime || "").indexOf("video/") === 0) {
          html += '<video controls playsinline src="' + escapeHtml(g.mediaSrc) + '"></video>';
        } else {
          html += '<img src="' + escapeHtml(g.mediaSrc) + '" alt="Birthday Gift" />';
        }
      }
      html +=
        '<p class="font-serif" style="font-size:1.35rem;line-height:1.6;margin:0 0 10px;">' + escapeHtml(g.message || "") + "</p>" +
        (g.caption ? '<p class="font-cursive" style="font-size:1.6rem;color:var(--gold);margin:0;">' + escapeHtml(g.caption) + "</p>" : "");
      rev.innerHTML = html;
      rev.classList.remove("hidden");
      rev.classList.add("animate-reveal");
    }, 480);
  }

  function openGiftRevealEditor(onDone) {
    var g = state.giftReveal || {};
    openFormEditor(
      "Customize Birthday Gift Box",
      [
        { name: "title", label: "Section Heading", type: "text", value: g.title || "", required: true },
        { name: "prompt", label: "Prompt Under Heading", type: "text", value: g.prompt || "" },
        { name: "message", label: "Birthday Surprise Message", type: "textarea", value: g.message || "", required: true },
        { name: "caption", label: "Sweet Bottom Note", type: "text", value: g.caption || "" },
        { name: "giftMedia", label: "Optional Surprise Photo or Short Video", type: "file", accept: "image/*,video/*" }
      ],
      function (vals, filesMap) {
        state.giftReveal = Object.assign({}, g, vals);
        var finish = function () {
          persistState();
          renderGiftReveal();
          if (typeof onDone === "function") onDone();
          showToast("Birthday gift box updated 🎁");
        };

        var file = filesMap && filesMap.giftMedia;
        if (file) {
          var isVideo = file.type && file.type.indexOf("video/") === 0;
          var readerP = isVideo
            ? global.LoveStorage.readFileAsDataUrl(file)
            : global.LoveStorage.processImageFile(file);
          return readerP.then(function (dataUrl) {
            var mediaKey = "media_gift_reveal";
            var mime = isVideo ? (file.type || "video/mp4") : "image/jpeg";
            return global.LoveStorage.saveMedia(mediaKey, dataUrl, { name: file.name, type: mime }).then(function () {
              state.giftReveal.mediaKey = mediaKey;
              state.giftReveal.mediaSrc = dataUrl;
              state.giftReveal.mediaMime = mime;
              finish();
            });
          });
        }
        finish();
      }
    );
  }

  function openSurpriseButtonEditor(idx, onDone) {
    var items = state.surpriseButtons || [];
    var sb = items[idx];
    if (!sb) return;
    openFormEditor(
      "Edit Surprise Button #" + (idx + 1),
      [
        { name: "label", label: "Button Text", type: "text", value: sb.label || "", required: true },
        { name: "emoji", label: "Emoji", type: "text", value: sb.emoji || "💌" },
        { name: "title", label: "Popup Heading", type: "text", value: sb.title || "", required: true },
        { name: "message", label: "Surprise Message", type: "textarea", value: sb.message || "", required: true },
        { name: "photo", label: "Optional Surprise Photo", type: "file", accept: "image/*" }
      ],
      function (vals, filesMap) {
        sb.label = vals.label;
        sb.emoji = vals.emoji || "💌";
        sb.title = vals.title;
        sb.message = vals.message;
        var finish = function () {
          persistState();
          renderSurpriseButtons();
          if (typeof onDone === "function") onDone();
          showToast("Surprise button updated ✨");
        };
        if (filesMap && filesMap.photo) {
          return global.LoveStorage.processImageFile(filesMap.photo).then(function (dataUrl) {
            var mediaKey = sb.mediaKey || "media_" + sb.id;
            return global.LoveStorage.saveMedia(mediaKey, dataUrl, { type: "image/jpeg" }).then(function () {
              sb.mediaKey = mediaKey;
              sb.photo = dataUrl;
              finish();
            });
          });
        }
        finish();
      }
    );
  }

  function renderSurpriseButtons() {
    var items = state.surpriseButtons || [];
    document.querySelectorAll("[data-surprise-slot]").forEach(function (slot) {
      var idx = Number(slot.getAttribute("data-surprise-slot"));
      var sb = items[idx];
      slot.innerHTML = "";
      if (!sb) return;
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "surprise-trigger-btn";
      btn.innerHTML = '<span>' + escapeHtml(sb.emoji || "💌") + "</span><span>" + escapeHtml(sb.label || "Click for a surprise") + "</span>";
      btn.addEventListener("click", function (e) {
        if (global.LoveEffects) global.LoveEffects.burstAt(e.clientX, e.clientY, 12);
        $("surpriseModalEmoji").textContent = sb.emoji || "💌";
        $("surpriseModalTitle").textContent = sb.title || "For You ❤️";
        $("surpriseModalMessage").textContent = sb.message || "";
        var mediaBox = $("surpriseModalMedia");
        if (sb.photo) {
          mediaBox.innerHTML = '<img src="' + escapeHtml(sb.photo) + '" alt="" />';
          mediaBox.classList.remove("hidden");
        } else {
          mediaBox.innerHTML = "";
          mediaBox.classList.add("hidden");
        }
        openModal("surpriseModal");
      });
      slot.appendChild(btn);
    });
  }

  function bindExtraSectionEvents() {
    // Scrapbook tabs & swipe deck arrows + touch swipe
    document.querySelectorAll("[data-scrapbook-view]").forEach(function (tab) {
      tab.addEventListener("click", function () {
        switchScrapbookView(tab.getAttribute("data-scrapbook-view"));
      });
    });

    if ($("swipePrevBtn")) {
      $("swipePrevBtn").addEventListener("click", function () {
        swipeIndex -= 1;
        renderSwipeDeck();
      });
    }
    if ($("swipeNextBtn")) {
      $("swipeNextBtn").addEventListener("click", function () {
        swipeIndex += 1;
        renderSwipeDeck();
      });
    }

    var swipeContainer = $("swipeCardContainer");
    if (swipeContainer) {
      var swipeStartX = 0;
      swipeContainer.addEventListener("touchstart", function (e) {
        swipeStartX = e.changedTouches[0].clientX;
      }, { passive: true });
      swipeContainer.addEventListener("touchend", function (e) {
        var dx = e.changedTouches[0].clientX - swipeStartX;
        if (Math.abs(dx) > 42) {
          swipeIndex += dx < 0 ? 1 : -1;
          renderSwipeDeck();
        }
      }, { passive: true });
    }

    if ($("videoUploadInput")) {
      $("videoUploadInput").addEventListener("change", function (e) {
        handleVideoFiles(e.target.files);
        e.target.value = "";
      });
    }

    // About Us tabs
    document.querySelectorAll("[data-about-tab]").forEach(function (tab) {
      tab.addEventListener("click", function () {
        aboutTab = tab.getAttribute("data-about-tab");
        renderAboutUs();
      });
    });

    // Birthday Gift Box
    if ($("bdayGiftBox")) $("bdayGiftBox").addEventListener("click", unwrapBirthdayGift);
    if ($("unwrapGiftBtn")) $("unwrapGiftBtn").addEventListener("click", unwrapBirthdayGift);
    if ($("editGiftRevealBtn")) $("editGiftRevealBtn").addEventListener("click", openGiftRevealEditor);

    // Countdown celebration fireworks button
    if ($("celebrateMagicBtn")) {
      $("celebrateMagicBtn").addEventListener("click", function () {
        if (global.LoveEffects && global.LoveEffects.celebrateMagic) {
          global.LoveEffects.celebrateMagic();
        }
      });
    }

    // Final Love Experience overlay
    if ($("finalLoveExperienceBtn")) {
      $("finalLoveExperienceBtn").addEventListener("click", function () {
        var fin = state.finale || {};
        if ($("finalOverlayTitle")) $("finalOverlayTitle").textContent = fin.finalScreenTitle || "Happy Birthday, My Favorite Person ❤️";
        if ($("finalOverlayMessage")) $("finalOverlayMessage").textContent = fin.finalScreenMessage || fin.subtext || "";
        $("finalLoveOverlay").classList.remove("hidden");
        if (global.LoveEffects && global.LoveEffects.celebrateMagic) global.LoveEffects.celebrateMagic();
      });
    }
    if ($("finalOverlayReplayBtn")) {
      $("finalOverlayReplayBtn").addEventListener("click", function () {
        if (global.LoveEffects && global.LoveEffects.celebrateMagic) global.LoveEffects.celebrateMagic();
      });
    }
    if ($("finalOverlayCloseBtn")) {
      $("finalOverlayCloseBtn").addEventListener("click", function () {
        $("finalLoveOverlay").classList.add("hidden");
      });
    }

    // Studio shortcuts inside sections
    if ($("openVoiceRecorderBtn")) {
      $("openVoiceRecorderBtn").addEventListener("click", function () {
        if (global.LoveStudio) global.LoveStudio.open("voice");
      });
    }
    if ($("editAboutUsBtn")) {
      $("editAboutUsBtn").addEventListener("click", function () {
        if (global.LoveStudio) global.LoveStudio.open(aboutTab === "jokes" ? "jokes" : aboutTab);
      });
    }
  }

  function renderAll() {
    renderOpening();
    renderPhotos();
    renderBirthdayVideo();
    renderKeepsakes();
    renderTimeline();
    renderVoiceMessages();
    renderReasons();
    renderAboutUs();
    renderLetter();
    renderOpenWhen();
    renderGiftReveal();
    renderQuiz();
    renderDreams();
    renderFinale();
    renderSurpriseButtons();
  }

  function bootstrap() {
    state = global.LoveStorage.loadStateSync();

    // Hide Creator Studio edit UI unless authorized for local editing
    var creatorActive = Boolean(global.__CREATOR_ACTIVE__);
    var creatorCanEdit = Boolean(global.__CREATOR_CAN_EDIT__);
    var creatorBar = $("creatorBar");
    var footerTrigger = $("footerCreatorTrigger");
    if (!creatorCanEdit && typeof global.__SERVER_VIDEO_INFO__ !== "undefined") {
      document.body.classList.add("is-gift-export");
      if (creatorBar) creatorBar.classList.add("hidden");
      if (footerTrigger) footerTrigger.classList.add("hidden");
    }

    global.LoveStorage.hydrateMedia(state).then(function (hydrated) {
      state = hydrated.state;
      if (hydrated.customAudio) {
        global.LoveAudio.setCustomAudio(hydrated.customAudio);
      }
      global.LoveEffects.init();
      initPasscodeGate();
      bindEvents();
      bindBirthdayVideoEvents();
      bindExtraSectionEvents();
      initShareModal();

      if (creatorCanEdit && global.LoveStudio) {
        global.LoveStudio.init({
          getState: function () { return state; },
          persistState: persistState,
          renderAll: renderAll,
          openModal: openModal,
          closeModal: closeModal,
          showToast: showToast,
          escapeHtml: escapeHtml,
          setMode: setMode,
          handlePhotoFiles: handlePhotoFiles,
          handleVideoFiles: handleVideoFiles,
          openPhotoEditor: openPhotoEditor,
          deletePhoto: deletePhoto,
          openTimelineEditor: openTimelineEditor,
          openOpenWhenEditor: openOpenWhenEditor,
          openQuizEditorModal: openQuizEditorModal,
          openGiftRevealEditor: openGiftRevealEditor,
          openSurpriseButtonEditor: openSurpriseButtonEditor,
          openFormEditor: openFormEditor
        });
        var studioHubBtn = $("btnOpenStudioHub");
        if (studioHubBtn) {
          studioHubBtn.addEventListener("click", function () {
            global.LoveStudio.open();
          });
        }
      }

      var hideStudioBtn = $("btnHideStudioBar");
      if (hideStudioBtn && creatorBar) {
        hideStudioBtn.addEventListener("click", function () {
          creatorBar.classList.add("hidden");
        });
      }
      if (footerTrigger && creatorBar) {
        footerTrigger.addEventListener("click", function () {
          if (creatorCanEdit || typeof global.__SERVER_VIDEO_INFO__ === "undefined") {
            creatorBar.classList.remove("hidden");
          }
        });
      }

      renderAll();
      initScrollAndProgress();

      if (creatorCanEdit) {
        setMode(true);
      }

      updateCountdown();
      countdownTimer = setInterval(updateCountdown, 1000);
    });
  }

  global.LoveAppBoot = bootstrap;
  document.addEventListener("DOMContentLoaded", function () {
    if ($("openingTitle")) {
      bootstrap();
    }
  });
})(window);
