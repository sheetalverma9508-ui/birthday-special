/* =========================================================
   DREAMY ATMOSPHERE ENGINE:
   Stars • Snowflakes • Rose Petals • Floating Hearts • Lights
   ========================================================= */
(function (global) {
  var canvas, ctx, width, height;
  var stars = [];
  var snowflakes = [];
  var petals = [];
  var hearts = [];
  var rafId = null;

  function rand(min, max) {
    return Math.random() * (max - min) + min;
  }

  function initChristmasLights() {
    var container = document.getElementById("christmasLights");
    if (!container) return;
    container.innerHTML = "";
    var count = window.innerWidth < 600 ? 14 : 28;
    var palette = ["gold", "rose", "warm", "burgundy"];
    for (var i = 0; i < count; i++) {
      var bulb = document.createElement("span");
      bulb.className = "light-bulb light-bulb--" + palette[i % palette.length];
      bulb.style.animationDelay = ((i % 6) * 0.45).toFixed(2) + "s";
      container.appendChild(bulb);
    }
  }

  function resize() {
    if (!canvas) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function seedParticles() {
    var mobile = window.innerWidth < 640;
    var starCount = mobile ? 45 : 85;
    var snowCount = mobile ? 26 : 48;
    var petalCount = mobile ? 7 : 14;
    var heartCount = mobile ? 6 : 11;

    stars = [];
    for (var i = 0; i < starCount; i++) {
      stars.push({
        x: rand(0, width),
        y: rand(0, height),
        r: rand(0.6, 1.9),
        phase: rand(0, Math.PI * 2),
        speed: rand(0.01, 0.03)
      });
    }

    snowflakes = [];
    for (var j = 0; j < snowCount; j++) {
      snowflakes.push({
        x: rand(0, width),
        y: rand(0, height),
        r: rand(1.1, 3.0),
        vy: rand(0.28, 0.85),
        vx: rand(-0.22, 0.22),
        sway: rand(0, Math.PI * 2),
        alpha: rand(0.22, 0.68)
      });
    }

    petals = [];
    for (var k = 0; k < petalCount; k++) {
      petals.push({
        x: rand(0, width),
        y: rand(0, height),
        size: rand(5, 9),
        vy: rand(0.35, 0.75),
        vx: rand(-0.3, 0.4),
        rot: rand(0, Math.PI * 2),
        vrot: rand(-0.02, 0.02),
        alpha: rand(0.25, 0.55)
      });
    }

    hearts = [];
    for (var h = 0; h < heartCount; h++) {
      hearts.push({
        x: rand(0, width),
        y: rand(0, height),
        size: rand(8, 15),
        vy: rand(-0.55, -0.25),
        sway: rand(0, Math.PI * 2),
        alpha: rand(0.14, 0.36)
      });
    }
  }

  function drawHeartPath(x, y, size) {
    ctx.beginPath();
    var topCurveHeight = size * 0.3;
    ctx.moveTo(x, y + topCurveHeight);
    ctx.bezierCurveTo(x, y, x - size / 2, y, x - size / 2, y + topCurveHeight);
    ctx.bezierCurveTo(
      x - size / 2,
      y + (size + topCurveHeight) / 2,
      x,
      y + (size + topCurveHeight) / 1.1,
      x,
      y + size
    );
    ctx.bezierCurveTo(
      x,
      y + (size + topCurveHeight) / 1.1,
      x + size / 2,
      y + (size + topCurveHeight) / 2,
      x + size / 2,
      y + topCurveHeight
    );
    ctx.bezierCurveTo(x + size / 2, y, x, y, x, y + topCurveHeight);
    ctx.closePath();
  }

  function render() {
    ctx.clearRect(0, 0, width, height);

    // 1. Subtle Stars
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      s.phase += s.speed;
      var a = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(s.phase));
      ctx.fillStyle = "rgba(253, 246, 236, " + a.toFixed(2) + ")";
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Soft Snowflakes
    for (var j = 0; j < snowflakes.length; j++) {
      var f = snowflakes[j];
      f.sway += 0.015;
      f.y += f.vy;
      f.x += f.vx + Math.sin(f.sway) * 0.22;
      if (f.y > height + 8) {
        f.y = -8;
        f.x = rand(0, width);
      }
      if (f.x < -10) f.x = width + 10;
      if (f.x > width + 10) f.x = -10;

      ctx.fillStyle = "rgba(255, 250, 245, " + f.alpha + ")";
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Drifting Rose Petals
    for (var k = 0; k < petals.length; k++) {
      var p = petals[k];
      p.y += p.vy;
      p.x += p.vx + Math.sin(p.y * 0.015) * 0.35;
      p.rot += p.vrot;
      if (p.y > height + 16) {
        p.y = -16;
        p.x = rand(0, width);
      }

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = "rgba(228, 120, 147, " + p.alpha + ")";
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size, p.size * 0.56, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 4. Floating Glowing Hearts
    for (var h = 0; h < hearts.length; h++) {
      var hr = hearts[h];
      hr.sway += 0.02;
      hr.y += hr.vy;
      hr.x += Math.sin(hr.sway) * 0.32;
      if (hr.y < -20) {
        hr.y = height + 20;
        hr.x = rand(0, width);
      }

      ctx.fillStyle = "rgba(243, 166, 184, " + hr.alpha + ")";
      drawHeartPath(hr.x, hr.y, hr.size);
      ctx.fill();
    }

    rafId = requestAnimationFrame(render);
  }

  function burstAt(x, y, count) {
    var emojis = ["❤️", "✨", "💖", "🎄", "🌟"];
    var n = count || 12;
    for (var i = 0; i < n; i++) {
      var el = document.createElement("span");
      el.className = "click-heart-burst";
      el.textContent = emojis[i % emojis.length];
      el.style.left = x + "px";
      el.style.top = y + "px";
      el.style.setProperty("--tx", Math.round(rand(-95, 95)) + "px");
      el.style.setProperty("--ty", Math.round(rand(-115, -25)) + "px");
      document.body.appendChild(el);
      (function (node) {
        setTimeout(function () {
          if (node.parentNode) node.parentNode.removeChild(node);
        }, 1150);
      })(el);
    }
  }

  function celebrateMagic() {
    var colors = ["#f5ca7b", "#f3a6b8", "#fdf6ec", "#e47893", "#9ee6c5"];
    var w = window.innerWidth;
    var h = window.innerHeight;
    burstAt(w * 0.5, h * 0.45, 22);
    setTimeout(function () {
      burstAt(w * 0.25, h * 0.38, 14);
      burstAt(w * 0.75, h * 0.38, 14);
    }, 220);

    var count = w < 600 ? 32 : 52;
    for (var i = 0; i < count; i++) {
      var sp = document.createElement("span");
      sp.className = "confetti-spark";
      sp.style.left = rand(w * 0.15, w * 0.85) + "px";
      sp.style.top = rand(h * 0.12, h * 0.42) + "px";
      sp.style.background = colors[i % colors.length];
      sp.style.setProperty("--cx", Math.round(rand(-180, 180)) + "px");
      sp.style.setProperty("--cy", Math.round(rand(120, 340)) + "px");
      sp.style.setProperty("--cr", Math.round(rand(-360, 360)) + "deg");
      document.body.appendChild(sp);
      (function (node) {
        setTimeout(function () {
          if (node.parentNode) node.parentNode.removeChild(node);
        }, 1950);
      })(sp);
    }
  }

  function heartStream(durationMs) {
    var end = Date.now() + (durationMs || 2200);
    var timer = setInterval(function () {
      if (Date.now() > end) {
        clearInterval(timer);
        return;
      }
      burstAt(rand(window.innerWidth * 0.2, window.innerWidth * 0.8), rand(window.innerHeight * 0.3, window.innerHeight * 0.75), 4);
    }, 360);
  }

  var initialized = false;

  function init() {
    if (initialized) return;
    initialized = true;
    initChristmasLights();
    canvas = document.getElementById("atmosphereCanvas");
    if (!canvas) return;
    ctx = canvas.getContext("2d");
    resize();
    seedParticles();

    var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduceMotion && !rafId) {
      rafId = requestAnimationFrame(render);
    }

    document.addEventListener("visibilitychange", function () {
      if (reduceMotion) return;
      if (document.hidden) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      } else if (!rafId) {
        rafId = requestAnimationFrame(render);
      }
    });

    window.addEventListener("resize", function () {
      resize();
      initChristmasLights();
    });
  }

  global.LoveEffects = {
    init: init,
    burstAt: burstAt,
    celebrateMagic: celebrateMagic,
    heartStream: heartStream
  };
})(window);
