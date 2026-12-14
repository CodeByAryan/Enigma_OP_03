/* ==========================================================
   THE LAST KEY — js/clue.js
   Page 2: hidden hotspot discovery, classified clue reveal,
   typewriter transmission, atmosphere particles.
   No dependencies.
   ========================================================== */

/* ==========================================================
   ▶▶  EDIT THE NEXT LOCATION HERE  ◀◀
   Change these three values to reuse the site for any event.
   The location is only displayed after the hotspot is found
   and clicked — it is never present in the page HTML.
   ========================================================== */
var CLUE_CONFIG = {
  location: "THE OLD LIBRARY — EAST WING",
  detail: "Ground floor, beside the archives annex. Present this file at the desk.",
  riddle: "YOUR NEXT DESTINATION AWAITS WHERE KNOWLEDGE MEETS CURIOSITY.",
  finalMessage: "Your journey continues. Find the next key."
};
/* ========================================================== */

(function () {
  "use strict";

  var body = document.body;
  var hotspot = document.getElementById("hotspot");
  var reveal = document.getElementById("reveal");
  var classified = document.getElementById("classified");
  var riddle = document.getElementById("riddle");
  var place = document.getElementById("clueLocation");
  var detail = document.getElementById("clueDetail");
  var finalMsg = document.getElementById("clueFinal");
  var closeBtn = document.getElementById("revealClose");
  var announcer = document.getElementById("announcer");
  var searchHint = document.getElementById("searchHint");
  var hudCursor = document.getElementById("hudCursor");

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  var HOVER_REACH = 30;      /* px from the hotspot centre that reveals it (mouse) */
  var TOUCH_REACH = 42;      /* px for touch proximity */
  var TOUCH_RADIUS = 96;     /* px around a tap that counts as hitting the hotspot */

  var discovered = false;
  var isOpen = false;
  var typingTimer = null;
  var lastFocus = null;

  /* --------------------------------------------------------
     Place the hotspot. It sits on a quiet, off-axis spot of the
     environment (lower-right of the viewport) so it is findable
     by investigating — not by accident.
     -------------------------------------------------------- */
  function positionHotspot() {
    var w = window.innerWidth;
    var h = window.innerHeight;
    var pad = 42;
    var x, y;

    if (w < 760) {
      /* On phones: in the empty space below the panel, right of centre */
      var panel = document.querySelector(".panel");
      var rect = panel ? panel.getBoundingClientRect() : null;
      x = Math.min(w - pad - 8, Math.max(w * 0.5, (rect ? rect.right : w) - 60));
      y = rect ? rect.bottom + 46 : h * 0.82;
      if (y > h - pad - 30) y = h - pad - 30;
    } else {
      /* On desktop: lower-right quadrant, deliberately away from UI */
      x = w - Math.max(120, w * 0.17);
      y = h - Math.max(110, h * 0.20);
    }

    x = Math.max(pad, Math.min(w - pad, x));
    y = Math.max(pad, Math.min(h - pad, y));

    hotspot.style.left = Math.round(x) + "px";
    hotspot.style.top = Math.round(y) + "px";
  }

  /* The marker must never sit on top of readable content */
  function hotspotAvoidsPanel() {
    var panel = document.querySelector(".panel");
    if (!panel) return true;
    var a = panel.getBoundingClientRect();
    var b = hotspot.getBoundingClientRect();

    return !(b.right > a.left - 8 && b.left < a.right + 8 &&
             b.bottom > a.top - 8 && b.top < a.bottom + 8);
  }

  function hotspotCentre() {
    var r = hotspot.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  /* --------------------------------------------------------
     Discovery
     -------------------------------------------------------- */
  function revealHotspot() {
    if (discovered || isOpen) return;
    discovered = true;
    hotspot.classList.add("is-revealed");

    if (announcer) {
      announcer.textContent = "A faint signal has surfaced in the environment. Activate it to open the file.";
    }
  }

  function markDiscovered() {
    body.setAttribute("data-hotspot-discovered", "true");
    hotspot.classList.add("is-discovered");
    hotspot.classList.remove("is-revealed");

    if (searchHint) {
      searchHint.textContent = "Signal stored. Activate the marker again to reopen the file.";
    }
  }

  /* On touch there is no hover, so a touch PROXIMITY scan aims to
     reveal only. It is suppressed for the tap that actually lands on
     the marker, so one tap never both reveals and opens. */
  var suppressProximity = false;
  var suppressUntil = 0;

  function watchProximity() {
    function check(x, y) {
      if (discovered || isOpen) return;
      if (suppressProximity) return;

      var c = hotspotCentre();
      var dx = x - c.x;
      var dy = y - c.y;
      var reach = finePointer ? HOVER_REACH : TOUCH_REACH;

      if (Math.sqrt(dx * dx + dy * dy) <= reach) {
        revealHotspot();
      }
    }

    window.addEventListener("mousemove", function (e) {
      check(e.clientX, e.clientY);
    }, { passive: true });

    window.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch" || e.pointerType === "pen") {
        check(e.clientX, e.clientY);
      }
      if (hudCursor && finePointer) {
        var px = String(Math.round(e.clientX)).padStart(4, "0");
        var py = String(Math.round(e.clientY)).padStart(4, "0");
        hudCursor.innerHTML = "X " + px + "&nbsp;&nbsp;Y " + py;
      }
    }, { passive: true });

    if (!finePointer) {
      window.addEventListener("touchstart", function (e) {
        var t = e.touches[0];
        if (!t) return;

        var c = hotspotCentre();
        var dx = t.clientX - c.x;
        var dy = t.clientY - c.y;
        var onMarker = Math.sqrt(dx * dx + dy * dy) <= 56;

        suppressProximity = onMarker;
        suppressUntil = Date.now() + 700;

        if (!onMarker) check(t.clientX, t.clientY);
      }, { passive: true });
    }
  }

  /* Clear the suppression once the tap settles */
  document.addEventListener("touchend", function () {
    window.setTimeout(function () {
      if (Date.now() >= suppressUntil) suppressProximity = false;
    }, 60);
  }, { passive: true });

  /* Single tap on the marker: first activates the signal (a tap on the
     invisible area counts as the hover discovery), second opens the clue. */
  hotspot.addEventListener("click", function (e) {
    e.preventDefault();
    e.stopPropagation();

    if (!discovered) {
      revealHotspot();
      return;
    }

    suppressProximity = true;
    openClue();
  });

  	/* Keyboard path: focus reveals the faint signal (CSS), and
     activating it arms then opens the file. */
  hotspot.addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
      e.preventDefault();
      if (!discovered) {
        revealHotspot();
      } else {
        openClue();
      }
    }
  });

  /* Touch proximity: a tap close to (but not on) the marker reveals it,
     so phones never need precise pixel-hunting. */
  document.addEventListener("click", function (e) {
    if (isOpen || discovered) return;
    if (hotspot.contains(e.target)) return;

    var c = hotspotCentre();
    var dx = e.clientX - c.x;
    var dy = e.clientY - c.y;
    if (Math.sqrt(dx * dx + dy * dy) <= TOUCH_RADIUS) {
      revealHotspot();
    }
  });

  /* --------------------------------------------------------
     Clue reveal
     -------------------------------------------------------- */
  function fillClue() {
    place.textContent = CLUE_CONFIG.location;
    detail.textContent = CLUE_CONFIG.detail || "";
    finalMsg.textContent = CLUE_CONFIG.finalMessage || "Your journey continues. Find the next key.";
    riddle.setAttribute("aria-label", CLUE_CONFIG.riddle);
    riddle.textContent = "";
  }

  function typeRiddle(text, done) {
    riddle.classList.add("is-typing");
    riddle.textContent = "";

    if (reduceMotion) {
      riddle.textContent = text;
      riddle.classList.remove("is-typing");
      riddle.classList.add("is-done");
      if (done) done();
      return;
    }

    var i = 0;
    var step = Math.max(12, Math.min(30, Math.round(1700 / Math.max(text.length, 1))));

    function tick() {
      riddle.textContent = text.slice(0, i);
      i += 1;

      if (i <= text.length) {
        /* Slight uneven rhythm for a transmission feel */
        var jitter = (i % 7 === 0) ? step * 2.2 : step;
        typingTimer = window.setTimeout(tick, jitter);
      } else {
        riddle.classList.remove("is-typing");
        riddle.classList.add("is-done");
        if (done) done();
      }
    }

    tick();
  }

  function openClue() {
    if (isOpen) return;
    isOpen = true;

    lastFocus = document.activeElement;
    fillClue();

    /* 1. Screen glitch + blue pulse */
    body.classList.add("is-glitching");
    window.setTimeout(function () {
      body.classList.remove("is-glitching");
    }, reduceMotion ? 0 : 560);

    /* 2. Panel appears */
    reveal.classList.add("is-open");
    reveal.setAttribute("aria-hidden", "false");
    body.classList.add("is-revealing");
    body.classList.add("is-veiled");

    /* 3. Typewriter transmission */
    window.clearTimeout(typingTimer);
    window.setTimeout(function () {
      typeRiddle(CLUE_CONFIG.riddle, function () {
        if (announcer) {
          announcer.textContent =
            "Location identified: " + CLUE_CONFIG.location + ". " + (CLUE_CONFIG.detail || "");
        }
      });
    }, reduceMotion ? 0 : 1000);

    markDiscovered();

    window.setTimeout(function () {
      if (closeBtn) closeBtn.focus({ preventScroll: true });
    }, reduceMotion ? 50 : 900);
  }

  function closeClue() {
    if (!isOpen) return;
    isOpen = false;

    window.clearTimeout(typingTimer);
    reveal.classList.add("is-closing");
    reveal.setAttribute("aria-hidden", "true");
    body.classList.remove("is-veiled");

    window.setTimeout(function () {
      reveal.classList.remove("is-open", "is-closing");
      body.classList.remove("is-revealing");
      riddle.classList.remove("is-typing", "is-done");

      if (lastFocus && typeof lastFocus.focus === "function" && lastFocus !== document.body) {
        lastFocus.focus({ preventScroll: true });
      } else {
        hotspot.focus({ preventScroll: true });
      }
    }, reduceMotion ? 0 : 650);
  }

  if (closeBtn) closeBtn.addEventListener("click", closeClue);

  reveal.addEventListener("click", function (e) {
    if (e.target === reveal || e.target.classList.contains("reveal__veil")) {
      closeClue();
    }
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && isOpen) {
      closeClue();
      return;
    }

    /* Keep focus inside the dialog while it is open */
    if (e.key === "Tab" && isOpen && classified) {
      var focusables = classified.querySelectorAll("button, a[href], [tabindex]:not([tabindex='-1'])");
      if (!focusables.length) return;
      var first = focusables[0];
      var last = focusables[focusables.length - 1];

      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  /* --------------------------------------------------------
     Atmosphere particles (lighter than the landing page)
     -------------------------------------------------------- */
  function particles() {
    var canvas = document.getElementById("particles");
    if (!canvas || !canvas.getContext) return;

    var ctx = canvas.getContext("2d");
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = 0;
    var h = 0;
    var dots = [];
    var rafId = null;

    function resize() {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = w + "px";
      canvas.style.height = h + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      build();
    }

    function build() {
      var count = Math.round(Math.min(70, Math.max(24, (w * h) / 26000)));
      dots = [];
      for (var i = 0; i < count; i++) {
        dots.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: Math.random() * 1.2 + 0.3,
          vy: -(Math.random() * 0.16 + 0.03),
          a: Math.random() * 0.35 + 0.06,
          tw: Math.random() * Math.PI * 2,
          tws: Math.random() * 0.01 + 0.003
        });
      }
    }

    function draw() {
      ctx.clearRect(0, 0, w, h);

      for (var i = 0; i < dots.length; i++) {
        var p = dots[i];
        p.y += p.vy;
        p.tw += p.tws;
        if (p.y < -5) { p.y = h + 5; p.x = Math.random() * w; }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(150, 200, 255," + (p.a * (0.6 + 0.4 * Math.sin(p.tw))).toFixed(3) + ")";
        ctx.fill();
      }

      rafId = requestAnimationFrame(draw);
    }

    resize();
    window.addEventListener("resize", resize, { passive: true });

    if (reduceMotion) return;

    rafId = requestAnimationFrame(draw);

    document.addEventListener("visibilitychange", function () {
      if (document.hidden && rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      } else if (!document.hidden && !rafId) {
        rafId = requestAnimationFrame(draw);
      }
    });
  }

  /* --------------------------------------------------------
     Init
     -------------------------------------------------------- */
  function init() {
    positionHotspot();
    window.addEventListener("resize", positionHotspot, { passive: true });
    window.addEventListener("orientationchange", positionHotspot);

    watchProximity();
    particles();

    window.setTimeout(function () {
      body.setAttribute("data-state", "ready");
    }, reduceMotion ? 0 : 2100);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
