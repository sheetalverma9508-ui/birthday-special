/* =========================================================
   PERSONAL CONTENT UPLOAD STUDIO ("EDIT MY WEBSITE")
   No-code hub for photos, videos, voice recording, dates,
   letters, nicknames, jokes, songs, wishes & surprises.
   ========================================================= */
(function (global) {
  var activeTab = "photos";
  var ctx = null; // { getState, persistState, renderAll, openModal, closeModal, showToast, escapeHtml, handlePhotoFiles, handleVideoFiles, openPhotoEditor, openTimelineEditor, openOpenWhenEditor, openQuizEditorModal, openGiftRevealEditor }

  // Voice Recorder runtime
  var recorderState = {
    mediaRecorder: null,
    stream: null,
    chunks: [],
    timerId: null,
    seconds: 0,
    recordedBlob: null,
    recordedDataUrl: "",
    recordedMime: "audio/webm"
  };

  function $(id) {
    return document.getElementById(id);
  }

  function formatSec(sec) {
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  }

  function stopStream() {
    if (recorderState.timerId) {
      clearInterval(recorderState.timerId);
      recorderState.timerId = null;
    }
    if (recorderState.stream) {
      recorderState.stream.getTracks().forEach(function (t) { t.stop(); });
      recorderState.stream = null;
    }
  }

  function formatDateDisplay(isoDate) {
    if (!isoDate) return "";
    var parts = String(isoDate).split("-");
    if (parts.length !== 3) return isoDate;
    var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    var m = months[Number(parts[1]) - 1] || parts[1];
    return Number(parts[2]) + " " + m + " " + parts[0];
  }

  function saveVoiceMedia(dataUrl, title, caption, mimeType, durationText) {
    var st = ctx.getState();
    var id = "vm-" + Date.now() + "-" + Math.random().toString(36).slice(2, 5);
    var mediaKey = "media_" + id;
    return global.LoveStorage.saveMedia(mediaKey, dataUrl, { name: title, type: mimeType }).then(function () {
      st.voiceMessages = st.voiceMessages || [];
      st.voiceMessages.push({
        id: id,
        mediaKey: mediaKey,
        title: title || "A Voice Note For You",
        caption: caption || "Listen to my voice whenever you miss me.",
        durationText: durationText || "",
        mimeType: mimeType || "audio/webm",
        dataUrl: dataUrl
      });
      ctx.persistState();
      ctx.renderAll();
      renderTab();
      ctx.showToast("Voice message saved! 🎙️❤️");
    });
  }

  function renderPhotosTab(container, st) {
    var html =
      '<h4 class="font-serif" style="margin:0 0 8px;font-size:1.35rem;color:var(--gold);">📸 Our Pictures</h4>' +
      '<p class="share-desc" style="margin-top:0;">Upload your favorite photos together, pick dates, and write sweet notes for the Scrapbook.</p>' +
      '<div style="display:flex;flex-wrap:wrap;gap:10px;margin-bottom:16px;">' +
      '<label class="btn btn-primary btn-sm upload-label">➕ Upload Pictures<input type="file" id="studioPhotoUpload" accept="image/*" multiple hidden /></label>' +
      "</div>" +
      '<div class="studio-list">';

    (st.photos || []).forEach(function (p, idx) {
      html +=
        '<div class="studio-item-row">' +
        '<img class="studio-item-thumb" src="' + ctx.escapeHtml(p.src) + '" alt="" />' +
        '<div class="studio-item-info"><strong>' + ctx.escapeHtml(p.caption || "Memory") + "</strong><span>" +
        ctx.escapeHtml((p.date ? p.date + " • " : "") + (p.note || "")) + "</span></div>" +
        '<div style="display:flex;gap:6px;">' +
        '<button type="button" class="mini-btn" data-st-photo-edit="' + idx + '">✏️</button>' +
        '<button type="button" class="mini-btn mini-btn--danger" data-st-photo-del="' + idx + '">🗑️</button>' +
        "</div></div>";
    });
    html += "</div>";
    container.innerHTML = html;

    $("studioPhotoUpload").addEventListener("change", function (e) {
      ctx.handlePhotoFiles(e.target.files, function () {
        renderTab();
      });
    });
    container.querySelectorAll("[data-st-photo-edit]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        ctx.openPhotoEditor(Number(btn.getAttribute("data-st-photo-edit")), renderTab);
      });
    });
    container.querySelectorAll("[data-st-photo-del]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        ctx.deletePhoto(Number(btn.getAttribute("data-st-photo-del")));
        renderTab();
      });
    });
  }

  function renderVideosTab(container, st) {
    var mainVid = global.__SERVER_VIDEO_INFO__ || { exists: false };
    var html =
      '<div class="studio-recorder-box" style="margin-bottom:18px;">' +
      '<h4 class="font-serif" style="margin:0 0 6px;font-size:1.35rem;color:var(--gold);">🎥 Main Birthday Video (.mp4)</h4>' +
      '<p class="share-desc" style="margin:0 0 12px;">For the <strong>"A Little Video Just For You ❤️"</strong> section. Current status: <strong>' +
      (mainVid.exists ? "Uploaded (" + Math.max(1, Math.round((mainVid.sizeBytes || 0) / 1048576)) + " MB) ✅" : "Not uploaded yet") +
      "</strong></p>" +
      '<label class="btn btn-gold btn-sm upload-label">🎥 Upload Birthday Video (.mp4)<input type="file" id="studioMainVideoUpload" accept="video/mp4,.mp4" hidden /></label>' +
      "</div>" +
      '<h4 class="font-serif" style="margin:0 0 8px;font-size:1.35rem;color:var(--gold);">🎬 Scrapbook Short Videos</h4>' +
      '<p class="share-desc" style="margin-top:0;">Upload short cute clips (.mp4, .mov, .webm). Tip: keep clips under ~15–20 MB each so they load fast on his phone!</p>' +
      '<div style="margin-bottom:14px;">' +
      '<label class="btn btn-primary btn-sm upload-label">🎬 Upload Short Video(s)<input type="file" id="studioVideoUpload" accept="video/*" multiple hidden /></label>' +
      "</div>" +
      '<div class="studio-list">';

    if (!(st.videos || []).length) {
      html += '<p style="color:var(--cream-soft);font-size:0.9rem;">No short videos added yet. Upload a sweet clip above!</p>';
    }
    (st.videos || []).forEach(function (v, idx) {
      html +=
        '<div class="studio-item-row">' +
        '<div class="studio-item-thumb" style="display:grid;place-items:center;background:#1b223d;">🎬</div>' +
        '<div class="studio-item-info"><strong>' + ctx.escapeHtml(v.title || "Our Video") + "</strong><span>" +
        ctx.escapeHtml((v.date ? v.date + " • " : "") + (v.caption || "")) + "</span></div>" +
        '<div style="display:flex;gap:6px;">' +
        '<button type="button" class="mini-btn" data-st-vid-edit="' + idx + '">✏️</button>' +
        '<button type="button" class="mini-btn mini-btn--danger" data-st-vid-del="' + idx + '">🗑️</button>' +
        "</div></div>";
    });
    html += "</div>";
    container.innerHTML = html;

    $("studioMainVideoUpload").addEventListener("change", function (e) {
      var file = e.target.files && e.target.files[0];
      e.target.value = "";
      if (file && typeof global.__uploadMainBirthdayVideo === "function") {
        global.__uploadMainBirthdayVideo(file, renderTab);
      }
    });
    $("studioVideoUpload").addEventListener("change", function (e) {
      ctx.handleVideoFiles(e.target.files, renderTab);
    });
    container.querySelectorAll("[data-st-vid-edit]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var idx = Number(btn.getAttribute("data-st-vid-edit"));
        var v = st.videos[idx];
        ctx.openFormEditor(
          "Edit Video Details",
          [
            { name: "title", label: "Video Title", type: "text", value: v.title, required: true },
            { name: "datePick", label: "Memory Date", type: "date", value: v.dateIso || "" },
            { name: "caption", label: "Caption / Memory Note", type: "textarea", value: v.caption || "" }
          ],
          function (vals) {
            v.title = vals.title;
            v.dateIso = vals.datePick || "";
            v.date = vals.datePick ? formatDateDisplay(vals.datePick) : v.date || "";
            v.caption = vals.caption || "";
            ctx.persistState();
            ctx.renderAll();
            renderTab();
          }
        );
      });
    });
    container.querySelectorAll("[data-st-vid-del]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var idx = Number(btn.getAttribute("data-st-vid-del"));
        var v = st.videos[idx];
        if (v && v.mediaKey) global.LoveStorage.deleteMedia(v.mediaKey).catch(function () {});
        st.videos.splice(idx, 1);
        ctx.persistState();
        ctx.renderAll();
        renderTab();
      });
    });
  }

  function renderVoiceTab(container, st) {
    var html =
      '<h4 class="font-serif" style="margin:0 0 8px;font-size:1.35rem;color:var(--gold);">🎙️ Voice Messages</h4>' +
      '<p class="share-desc" style="margin-top:0;">Record a sweet voice message right here or upload an audio file (.mp3, .m4a, .wav).</p>' +
      '<div class="studio-recorder-box">' +
      '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;">' +
      '<div id="recStatusLabel">Ready to record your voice ❤️</div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
      '<button type="button" class="btn btn-primary btn-sm" id="recStartBtn">🎙️ Start Recording</button>' +
      '<button type="button" class="btn btn-soft btn-sm hidden" id="recStopBtn">⏹️ Stop</button>' +
      '<label class="btn btn-soft btn-sm upload-label">📁 Upload Audio<input type="file" id="studioVoiceUpload" accept="audio/*" hidden /></label>' +
      "</div></div>" +
      '<div id="recPreviewWrap" class="hidden" style="margin-top:12px;">' +
      '<audio id="recPreviewAudio" controls style="width:100%;margin-bottom:8px;"></audio>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
      '<input type="text" id="recTitleInput" class="input-field" style="flex:1;min-width:180px;" placeholder="Title (e.g., Goodnight Wish ❤️)" value="A Voice Note For You" />' +
      '<button type="button" class="btn btn-gold btn-sm" id="recSaveBtn">💾 Save Voice Note</button>' +
      "</div></div></div>" +
      '<div class="form-group" style="margin-bottom:14px;">' +
      '<label>Player Caption (shown to him)</label>' +
      '<div style="display:flex;gap:8px;">' +
      '<input type="text" id="voiceCapInput" class="input-field" value="' + ctx.escapeHtml(st.voiceSectionCaption || "Listen to my voice whenever you miss me.") + '" />' +
      '<button type="button" class="btn btn-soft btn-sm" id="saveVoiceCapBtn">Save</button>' +
      "</div></div>" +
      '<div class="studio-list">';

    (st.voiceMessages || []).forEach(function (vm, idx) {
      html +=
        '<div class="studio-item-row">' +
        '<div class="studio-item-thumb" style="display:grid;place-items:center;background:#481022;">🎙️</div>' +
        '<div class="studio-item-info"><strong>' + ctx.escapeHtml(vm.title) + "</strong><span>" +
        ctx.escapeHtml((vm.durationText ? vm.durationText + " • " : "") + (vm.caption || "")) + "</span></div>" +
        '<button type="button" class="mini-btn mini-btn--danger" data-st-vm-del="' + idx + '">🗑️</button>' +
        "</div>";
    });
    html += "</div>";
    container.innerHTML = html;

    $("saveVoiceCapBtn").addEventListener("click", function () {
      st.voiceSectionCaption = $("voiceCapInput").value.trim() || "Listen to my voice whenever you miss me.";
      ctx.persistState();
      ctx.renderAll();
      ctx.showToast("Caption saved ❤️");
    });

    $("studioVoiceUpload").addEventListener("change", function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      global.LoveStorage.readFileAsDataUrl(file).then(function (dataUrl) {
        var title = file.name.replace(/\.[^.]+$/, "") || "Voice Message";
        return saveVoiceMedia(dataUrl, title, st.voiceSectionCaption, file.type || "audio/mpeg", "");
      });
    });

    $("recStartBtn").addEventListener("click", function () {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !global.MediaRecorder) {
        ctx.showToast("Microphone recording isn't supported here — use Upload Audio instead!");
        return;
      }
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
        recorderState.stream = stream;
        recorderState.chunks = [];
        recorderState.seconds = 0;
        var mr = new MediaRecorder(stream);
        recorderState.mediaRecorder = mr;
        recorderState.recordedMime = mr.mimeType || "audio/webm";

        mr.ondataavailable = function (ev) {
          if (ev.data && ev.data.size > 0) recorderState.chunks.push(ev.data);
        };
        mr.onstop = function () {
          stopStream();
          var blob = new Blob(recorderState.chunks, { type: recorderState.recordedMime });
          global.LoveStorage.readFileAsDataUrl(blob).then(function (dataUrl) {
            recorderState.recordedDataUrl = dataUrl;
            var prev = $("recPreviewAudio");
            if (prev) prev.src = dataUrl;
            var wrap = $("recPreviewWrap");
            if (wrap) wrap.classList.remove("hidden");
            var lbl = $("recStatusLabel");
            if (lbl) lbl.textContent = "Preview your recording (" + formatSec(recorderState.seconds) + ") ✨";
          });
        };

        mr.start();
        $("recStartBtn").classList.add("hidden");
        $("recStopBtn").classList.remove("hidden");
        $("recPreviewWrap").classList.add("hidden");
        $("recStatusLabel").innerHTML = '<span class="recording-dot"></span> Recording… <strong id="recTimer">00:00</strong>';
        recorderState.timerId = setInterval(function () {
          recorderState.seconds += 1;
          var t = $("recTimer");
          if (t) t.textContent = formatSec(recorderState.seconds);
        }, 1000);
      }).catch(function () {
        ctx.showToast("Could not access microphone. Please allow mic permission or upload an audio file.");
      });
    });

    $("recStopBtn").addEventListener("click", function () {
      if (recorderState.mediaRecorder && recorderState.mediaRecorder.state !== "inactive") {
        recorderState.mediaRecorder.stop();
      }
      $("recStopBtn").classList.add("hidden");
      $("recStartBtn").classList.remove("hidden");
    });

    $("recSaveBtn").addEventListener("click", function () {
      if (!recorderState.recordedDataUrl) return;
      var title = ($("recTitleInput").value || "").trim() || "Voice Note From Me";
      saveVoiceMedia(
        recorderState.recordedDataUrl,
        title,
        st.voiceSectionCaption,
        recorderState.recordedMime,
        formatSec(recorderState.seconds)
      );
      recorderState.recordedDataUrl = "";
    });

    container.querySelectorAll("[data-st-vm-del]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var idx = Number(btn.getAttribute("data-st-vm-del"));
        var vm = st.voiceMessages[idx];
        if (vm && vm.mediaKey) global.LoveStorage.deleteMedia(vm.mediaKey).catch(function () {});
        st.voiceMessages.splice(idx, 1);
        ctx.persistState();
        ctx.renderAll();
        renderTab();
      });
    });
  }

  function renderDatesTab(container, st) {
    var html =
      '<h4 class="font-serif" style="margin:0 0 8px;font-size:1.35rem;color:var(--gold);">📅 Memorable Dates &amp; Stories</h4>' +
      '<p class="share-desc" style="margin-top:0;">Add special relationship milestones with exact dates, stories, and optional photos.</p>' +
      '<button type="button" class="btn btn-primary btn-sm" id="studioAddDateBtn">➕ Add Memorable Date</button>' +
      '<div class="studio-list">';
    (st.timeline || []).forEach(function (t, idx) {
      html +=
        '<div class="studio-item-row">' +
        '<div class="studio-item-info"><strong>' + ctx.escapeHtml(t.title) + "</strong><span>" +
        ctx.escapeHtml((t.date ? t.date + " • " : "") + t.story) + "</span></div>" +
        '<div style="display:flex;gap:6px;">' +
        '<button type="button" class="mini-btn" data-st-tl-edit="' + idx + '">✏️</button>' +
        '<button type="button" class="mini-btn mini-btn--danger" data-st-tl-del="' + idx + '">🗑️</button>' +
        "</div></div>";
    });
    html += "</div>";
    container.innerHTML = html;

    $("studioAddDateBtn").addEventListener("click", function () {
      ctx.openTimelineEditor(null, renderTab);
    });
    container.querySelectorAll("[data-st-tl-edit]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        ctx.openTimelineEditor(Number(btn.getAttribute("data-st-tl-edit")), renderTab);
      });
    });
    container.querySelectorAll("[data-st-tl-del]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var idx = Number(btn.getAttribute("data-st-tl-del"));
        var item = st.timeline[idx];
        if (item && item.mediaKey) global.LoveStorage.deleteMedia(item.mediaKey).catch(function () {});
        st.timeline.splice(idx, 1);
        ctx.persistState();
        ctx.renderAll();
        renderTab();
      });
    });
  }

  function renderLettersTab(container, st) {
    container.innerHTML =
      '<h4 class="font-serif" style="margin:0 0 8px;font-size:1.35rem;color:var(--gold);">💌 Love Letters &amp; Final Message</h4>' +
      '<form id="studioLettersForm" class="editor-form">' +
      '<div class="form-group"><label>Opening Title</label><input class="input-field" name="openTitle" value="' + ctx.escapeHtml(st.opening.title) + '" /></div>' +
      '<div class="form-group"><label>Opening Reveal Message</label><textarea class="textarea-field" style="min-height:70px;" name="openMsg">' + ctx.escapeHtml(st.opening.revealMessage) + "</textarea></div>" +
      '<div class="form-group"><label>Birthday Love Letter — Greeting</label><input class="input-field" name="letGreet" value="' + ctx.escapeHtml(st.letter.greeting) + '" /></div>' +
      '<div class="form-group"><label>Birthday Love Letter — Main Body</label><textarea class="textarea-field" style="min-height:150px;" name="letBody">' + ctx.escapeHtml(st.letter.body) + "</textarea></div>" +
      '<div class="form-group"><label>Birthday Love Letter — Closing</label><input class="input-field" name="letClose" value="' + ctx.escapeHtml(st.letter.closing) + '" /></div>' +
      '<div class="form-group"><label>Final Button Text</label><input class="input-field" name="finalBtnText" value="' + ctx.escapeHtml(st.finale.finalButtonText || "You reached the end, but not my love ❤️") + '" /></div>' +
      '<div class="form-group"><label>Final Screen Heading</label><input class="input-field" name="finalScreenTitle" value="' + ctx.escapeHtml(st.finale.finalScreenTitle || "Happy Birthday, My Favorite Person ❤️") + '" /></div>' +
      '<div class="form-group"><label>Final Full-Screen Love Message</label><textarea class="textarea-field" style="min-height:100px;" name="finalScreenMsg">' + ctx.escapeHtml(st.finale.finalScreenMessage) + "</textarea></div>" +
      '<button type="submit" class="btn btn-primary">💾 Save All Letters &amp; Messages</button>' +
      "</form>";

    $("studioLettersForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var fd = new FormData(e.target);
      st.opening.title = fd.get("openTitle") || st.opening.title;
      st.opening.revealMessage = fd.get("openMsg") || st.opening.revealMessage;
      st.letter.greeting = fd.get("letGreet") || st.letter.greeting;
      st.letter.body = fd.get("letBody") || st.letter.body;
      st.letter.closing = fd.get("letClose") || st.letter.closing;
      st.finale.finalButtonText = fd.get("finalBtnText") || st.finale.finalButtonText;
      st.finale.finalScreenTitle = fd.get("finalScreenTitle") || st.finale.finalScreenTitle;
      st.finale.finalScreenMessage = fd.get("finalScreenMsg") || st.finale.finalScreenMessage;
      ctx.persistState();
      ctx.renderAll();
      ctx.showToast("Love letters & final message saved! 💌");
    });
  }

  function renderSimpleCollectionTab(container, config) {
    var list = config.items;
    var html =
      '<h4 class="font-serif" style="margin:0 0 8px;font-size:1.35rem;color:var(--gold);">' + config.heading + "</h4>" +
      '<p class="share-desc" style="margin-top:0;">' + config.desc + "</p>" +
      '<button type="button" class="btn btn-primary btn-sm" id="stColAddBtn">➕ ' + config.addLabel + "</button>" +
      '<div class="studio-list">';
    list.forEach(function (item, idx) {
      html +=
        '<div class="studio-item-row">' +
        '<div class="studio-item-info"><strong>' + ctx.escapeHtml(config.getTitle(item)) + "</strong><span>" +
        ctx.escapeHtml(config.getSub(item)) + "</span></div>" +
        '<div style="display:flex;gap:6px;">' +
        '<button type="button" class="mini-btn" data-st-col-edit="' + idx + '">✏️</button>' +
        '<button type="button" class="mini-btn mini-btn--danger" data-st-col-del="' + idx + '">🗑️</button>' +
        "</div></div>";
    });
    html += "</div>";
    container.innerHTML = html;

    $("stColAddBtn").addEventListener("click", function () { config.onEdit(null); });
    container.querySelectorAll("[data-st-col-edit]").forEach(function (btn) {
      btn.addEventListener("click", function () { config.onEdit(Number(btn.getAttribute("data-st-col-edit"))); });
    });
    container.querySelectorAll("[data-st-col-del]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        list.splice(Number(btn.getAttribute("data-st-col-del")), 1);
        ctx.persistState();
        ctx.renderAll();
        renderTab();
      });
    });
  }

  function renderInteractiveTab(container, st) {
    container.innerHTML =
      '<h4 class="font-serif" style="margin:0 0 8px;font-size:1.35rem;color:var(--gold);">🎁 Gift Reveal, Surprise Buttons, Open When &amp; Quiz</h4>' +
      '<div class="share-action-stack">' +
      '<button type="button" class="btn btn-gold" id="stEditGiftBtn">🎁 Customize Birthday Gift Box Reveal</button>' +
      '<button type="button" class="btn btn-primary" id="stEditQuizBtn">🥰 Edit Memories Quiz Questions &amp; Reward</button>' +
      '<button type="button" class="btn btn-soft" id="stAddOpenWhenBtn">🔒 Add New "Open When…" Envelope</button>' +
      "</div>" +
      '<h5 style="margin:18px 0 8px;color:var(--rose);font-size:1rem;">✨ 5 Surprise Buttons Throughout Website</h5>' +
      '<div class="studio-list">' +
      (st.surpriseButtons || []).map(function (sb, idx) {
        return (
          '<div class="studio-item-row">' +
          '<div class="studio-item-info"><strong>' + ctx.escapeHtml(sb.emoji + " " + sb.label) + "</strong><span>" +
          ctx.escapeHtml(sb.message) + "</span></div>" +
          '<button type="button" class="mini-btn" data-st-sb-edit="' + idx + '">✏️ Edit</button>' +
          "</div>"
        );
      }).join("") +
      "</div>";

    $("stEditGiftBtn").addEventListener("click", function () { ctx.openGiftRevealEditor(renderTab); });
    $("stEditQuizBtn").addEventListener("click", function () { ctx.openQuizEditorModal(); });
    $("stAddOpenWhenBtn").addEventListener("click", function () { ctx.openOpenWhenEditor(null, renderTab); });
    container.querySelectorAll("[data-st-sb-edit]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        ctx.openSurpriseButtonEditor(Number(btn.getAttribute("data-st-sb-edit")), renderTab);
      });
    });
  }

  function renderTab() {
    var container = $("studioTabContent");
    if (!container || !ctx) return;
    var st = ctx.getState();

    document.querySelectorAll("[data-studio-tab]").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-studio-tab") === activeTab);
    });

    if (activeTab === "photos") return renderPhotosTab(container, st);
    if (activeTab === "videos") return renderVideosTab(container, st);
    if (activeTab === "voice") return renderVoiceTab(container, st);
    if (activeTab === "dates") return renderDatesTab(container, st);
    if (activeTab === "letters") return renderLettersTab(container, st);
    if (activeTab === "interactive") return renderInteractiveTab(container, st);

    if (activeTab === "nicknames") {
      return renderSimpleCollectionTab(container, {
        heading: "🥰 Cute Nicknames",
        desc: "Add sweet nicknames you call him and what they mean.",
        addLabel: "Add Nickname",
        items: st.nicknames,
        getTitle: function (x) { return x.name; },
        getSub: function (x) { return x.meaning; },
        onEdit: function (idx) {
          var isNew = idx === null;
          var item = isNew ? { id: "nk-" + Date.now(), name: "", meaning: "" } : st.nicknames[idx];
          ctx.openFormEditor(
            isNew ? "Add Cute Nickname" : "Edit Nickname",
            [
              { name: "name", label: "Nickname", type: "text", value: item.name, required: true },
              { name: "meaning", label: "Why I Call You This", type: "textarea", value: item.meaning }
            ],
            function (vals) {
              item.name = vals.name;
              item.meaning = vals.meaning;
              if (isNew) st.nicknames.push(item);
              ctx.persistState();
              ctx.renderAll();
              renderTab();
            }
          );
        }
      });
    }

    if (activeTab === "jokes") {
      return renderSimpleCollectionTab(container, {
        heading: "😂 Funny Memories & Inside Jokes",
        desc: "Capture those hilarious moments only the two of you understand.",
        addLabel: "Add Funny Memory",
        items: st.insideJokes,
        getTitle: function (x) { return x.title; },
        getSub: function (x) { return (x.date ? x.date + " • " : "") + x.story; },
        onEdit: function (idx) {
          var isNew = idx === null;
          var item = isNew ? { id: "ij-" + Date.now(), title: "", date: "", dateIso: "", story: "" } : st.insideJokes[idx];
          ctx.openFormEditor(
            isNew ? "Add Funny Memory / Inside Joke" : "Edit Funny Memory",
            [
              { name: "title", label: "Title", type: "text", value: item.title, required: true },
              { name: "datePick", label: "Date (optional)", type: "date", value: item.dateIso || "" },
              { name: "story", label: "Funny Story / Inside Joke", type: "textarea", value: item.story, required: true }
            ],
            function (vals) {
              item.title = vals.title;
              item.dateIso = vals.datePick || "";
              item.date = vals.datePick ? formatDateDisplay(vals.datePick) : item.date || "";
              item.story = vals.story;
              if (isNew) st.insideJokes.push(item);
              ctx.persistState();
              ctx.renderAll();
              renderTab();
            }
          );
        }
      });
    }

    if (activeTab === "songs") {
      return renderSimpleCollectionTab(container, {
        heading: "🎵 Favorite Songs & Music Links",
        desc: "Add links to your favorite songs on Spotify, YouTube, or Apple Music (plus upload background music under Publish & Share → Custom Music).",
        addLabel: "Add Favorite Song",
        items: st.songs,
        getTitle: function (x) { return x.title + (x.artist ? " — " + x.artist : ""); },
        getSub: function (x) { return x.note || x.url || "Song memory"; },
        onEdit: function (idx) {
          var isNew = idx === null;
          var item = isNew ? { id: "sg-" + Date.now(), title: "", artist: "", url: "", note: "" } : st.songs[idx];
          ctx.openFormEditor(
            isNew ? "Add Favorite Song" : "Edit Song",
            [
              { name: "title", label: "Song Title", type: "text", value: item.title, required: true },
              { name: "artist", label: "Artist (optional)", type: "text", value: item.artist || "" },
              { name: "url", label: "Spotify / YouTube / Music Link (optional)", type: "url", value: item.url || "", placeholder: "https://..." },
              { name: "note", label: "Why It Reminds Me Of You", type: "textarea", value: item.note || "" }
            ],
            function (vals) {
              item.title = vals.title;
              item.artist = vals.artist;
              item.url = vals.url;
              item.note = vals.note;
              if (isNew) st.songs.push(item);
              ctx.persistState();
              ctx.renderAll();
              renderTab();
            }
          );
        }
      });
    }

    if (activeTab === "wishes") {
      return renderSimpleCollectionTab(container, {
        heading: "🎂 Birthday Wishes",
        desc: "Write special birthday wishes and blessings for his year ahead.",
        addLabel: "Add Birthday Wish",
        items: st.wishes,
        getTitle: function (x) { return x.title; },
        getSub: function (x) { return x.text; },
        onEdit: function (idx) {
          var isNew = idx === null;
          var item = isNew ? { id: "w-" + Date.now(), title: "", text: "" } : st.wishes[idx];
          ctx.openFormEditor(
            isNew ? "Add Birthday Wish" : "Edit Birthday Wish",
            [
              { name: "title", label: "Wish Title", type: "text", value: item.title, required: true },
              { name: "text", label: "Your Birthday Wish", type: "textarea", value: item.text, required: true }
            ],
            function (vals) {
              item.title = vals.title;
              item.text = vals.text;
              if (isNew) st.wishes.push(item);
              ctx.persistState();
              ctx.renderAll();
              renderTab();
            }
          );
        }
      });
    }
  }

  function init(appCtx) {
    ctx = appCtx;
    document.querySelectorAll("[data-studio-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        activeTab = btn.getAttribute("data-studio-tab");
        renderTab();
      });
    });

    var previewBtn = $("studioPreviewSiteBtn");
    if (previewBtn) {
      previewBtn.addEventListener("click", function () {
        ctx.closeModal("studioHubModal");
        ctx.setMode(false);
      });
    }
    var pubBtn = $("studioGoPublishBtn");
    if (pubBtn) {
      pubBtn.addEventListener("click", function () {
        ctx.closeModal("studioHubModal");
        ctx.openModal("shareModal");
      });
    }
  }

  function open(tabName) {
    if (tabName) activeTab = tabName;
    renderTab();
    ctx.openModal("studioHubModal");
  }

  global.LoveStudio = {
    init: init,
    open: open,
    formatDateDisplay: formatDateDisplay
  };
})(window);
