/* ==========================================================
   THE LAST KEY — js/main.js
   Landing page: atmosphere particles, pointer-reactive 3D key,
   cinematic unlock sequence, transition into clue.html.
   No dependencies.
   ========================================================== */
(function () {
  "use strict";

  var body = document.body;
  var keyButton = document.getElementById("keyButton");
  var transition = document.getElementById("transition");
  var announcer = document.getElementById("announcer");

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var coarse = window.matchMedia("(hover: none), (pointer: coarse)").matches;

  var NEXT_PAGE = "clue.html";
  var UNLOCK_MS = reduceMotion ? 700 : 1750;

  var state = "loading";
  var unlocked = false;

  /* --------------------------------------------------------
     Loaded state — after the title sequence settles
     -------------------------------------------------------- */
  window.setTimeout(function () {
    if (unlocked) return;
    state = "ready";
    body.setAttribute("data-state", "ready");
    body.classList.add("has-entered");
  }, reduceMotion ? 0 : 2600);

  /* Also un-veil the CTA as soon as the key is pressed early */
  function revealCta() {
    body.classList.add("has-entered");
  }

  /* --------------------------------------------------------
     Solidify the key: clone each plate along Z so the object
     reads as one extruded metal piece while it spins.
     -------------------------------------------------------- */
  function extrudeKey() {
    var key = document.querySelector(".key");
    if (!key) return;

    var plates = key.querySelectorAll(
      ".key__ring-metal, .key__shaft-metal, .key__collar, .key__tooth"
    );

    var LAYERS = (coarse || reduceMotion) ? 2 : 4;
    var STEP = 0.7;

    Array.prototype.forEach.call(plates, function (plate) {
      for (var i = 1; i < LAYERS; i++) {
        var clone = plate.cloneNode(true);
        clone.classList.add("edge-plate");
        clone.setAttribute("aria-hidden", "true");
        clone.style.transform = "translateZ(" + (-i * STEP).toFixed(2) + "px)";
        clone.style.pointerEvents = "none";

        try {
          if (plate.parentNode && plate.parentNode.insertBefore) {
            plate.parentNode.insertBefore(clone, plate.nextSibling);
          } else {
            plate.parentNode.appendChild(clone);
          }
        } catch (err) {
          plate.parentNode.appendChild(clone);
        }
      }
    });
  }

  /* --------------------------------------------------------
     Slow cinematic orbit. The key never turns to edge-on, so the
     extrusion reads as depth rather than as a stack of slices.
     The float lives HERE, in 3D, and only ever moves the key parallel
     to its face — never in the page plane, so it cannot drift into
     the title. It also eases to the front before unlocking.
     -------------------------------------------------------- */
  var spinState = { angle: -32, tilt: 5, settle: false };

  function spinKey() {
    if (reduceMotion) return;

    var spin = document.getElementById("keySpin");
    if (!spin) return;

    var start = null;

    function frame(now) {
      if (start === null) start = now;
      var t = (now - start) / 1000;

      /* A gentle figure-eight orbit, always facing the viewer */
      var targetY = -32 + Math.sin(t * 0.20) * 46;
      var targetX = 5 + Math.sin(t * 0.16 + 1) * 9;

      /* Vertical bob, expressed in 3D space so it shifts the key
         along its own local Y instead of moving it down the page */
      var bob = Math.sin(t * 0.9) * 5;

      /* Settle smoothly to a straight-on hero angle for the unlock */
      if (spinState.settle) {
        targetY = 0;
        targetX = 0;
        bob = 0;
      }

      spinState.angle += (targetY - spinState.angle) * (spinState.settle ? 0.09 : 0.05);
      spinState.tilt += (targetX - spinState.tilt) * 0.05;

      spin.style.transform =
        "translate3d(0, 0, 0)" +
        " rotateY(" + spinState.angle.toFixed(2) + "deg)" +
        " rotateX(" + spinState.tilt.toFixed(2) + "deg)" +
        " translateY(" + bob.toFixed(2) + "px)";

      requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);
  }

  /* --------------------------------------------------------
     Pointer parallax tilt (mouse only)
     -------------------------------------------------------- */
  function pointerTilt() {
    if (reduceMotion || coarse) return;

    var tilt = document.querySelector(".key-tilt");
    var button = keyButton;
    var raf = null;
    var targetX = 0;
    var targetY = 0;
    var currentX = 0;
    var currentY = 0;

    function onMove(e) {
      var rect = button.getBoundingClientRect();
      var cx = rect.left + rect.width / 2;
      var cy = rect.top + rect.height / 2;
      targetX = Math.max(-1, Math.min(1, (e.clientX - cx) / (rect.width * 0.9)));
      targetY = Math.max(-1, Math.min(1, (e.clientY - cy) / (rect.height * 0.9)));

      if (!raf) raf = requestAnimationFrame(update);
    }

    function reset() {
      targetX = 0;
      targetY = 0;
      if (!raf) raf = requestAnimationFrame(update);
    }

    function update() {
      raf = null;
      currentX += (targetX - currentX) * 0.08;
      currentY += (targetY - currentY) * 0.08;

      if (tilt) {
        tilt.style.transform =
          "rotateY(" + (currentX * 16).toFixed(2) + "deg) " +
          "rotateX(" + (-currentY * 12).toFixed(2) + "deg)";
      }

      if (Math.abs(targetX - currentX) > 0.001 || Math.abs(targetY - currentY) > 0.001) {
        raf = requestAnimationFrame(update);
      }
    }

    button.addEventListener("pointermove", onMove);
    button.addEventListener("pointerleave", reset);
    button.addEventListener("blur", reset);
  }

  /* --------------------------------------------------------
     Unlock sequence → clue.html
     -------------------------------------------------------- */
  function beginKey() {
    if (state === "loading") {
      /* Let participants skip the intro by clicking early */
      if (unlocked) return;
    }
    if (unlocked) return;

    unlocked = true;
    state = "unlocking";
    revealCta();
    spinState.settle = true;
    body.setAttribute("data-state", "unlocking");
    keyButton.setAttribute("aria-disabled", "true");

    if (announcer) {
      announcer.textContent = "The key is turning. Accessing the first clue.";
    }

    transition.classList.add("is-active");
    transition.setAttribute("aria-hidden", "false");

    window.setTimeout(function () {
      window.location.href = NEXT_PAGE;
    }, UNLOCK_MS + 150);
  }

  /* The button's native click fires for Enter/Space too, so the
     key is fully keyboard operable without extra handlers. */
  keyButton.addEventListener("click", beginKey);

  /* Preload the next page so the hand-off is instant */
  window.addEventListener("load", function () {
    var link = document.createElement("link");
    link.rel = "prefetch";
    link.href = NEXT_PAGE;
    document.head.appendChild(link);
  });

  /* --------------------------------------------------------
     Atmosphere particles on canvas
     -------------------------------------------------------- */
  function particles() {
    var canvas = document.getElementById("particles");
    if (!canvas || !canvas.getContext) return;

    var ctx = canvas.getContext("2d");
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = 0;
    var h = 0;
    var dots = [];
    var dust = [];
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
      var count = Math.round(Math.min(110, Math.max(36, (w * h) / 16000)));
      dots = [];
      for (var i = 0; i < count; i++) {
        dots.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: Math.random() * 1.5 + 0.35,
          vy: -(Math.random() * 0.22 + 0.05),
          vx: (Math.random() - 0.5) * 0.08,
          a: Math.random() * 0.5 + 0.12,
          tw: Math.random() * Math.PI * 2,
          tws: Math.random() * 0.012 + 0.004,
          hue: Math.random() > 0.72 ? "124, 210, 255" : "170, 196, 235"
        });
      }

      /* Fine dust motes for depth */
      var dustCount = Math.round(count * 1.6);
      dust = [];
      for (var j = 0; j < dustCount; j++) {
        dust.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: Math.random() * 0.7 + 0.2,
          vy: -(Math.random() * 0.1 + 0.02),
          a: Math.random() * 0.22 + 0.03
        });
      }
    }

    function draw() {
      ctx.clearRect(0, 0, w, h);

      var i, p;

      for (i = 0; i < dust.length; i++) {
        p = dust[i];
        p.y += p.vy;
        p.x += Math.sin((p.y + p.x) * 0.005) * 0.06;
        if (p.y < -4) { p.y = h + 4; p.x = Math.random() * w; }
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(180, 205, 240," + p.a.toFixed(3) + ")";
        ctx.fill();
      }

      for (i = 0; i < dots.length; i++) {
        p = dots[i];
        p.y += p.vy;
        p.x += p.vx;
        p.tw += p.tws;
        if (p.y < -6) { p.y = h + 6; p.x = Math.random() * w; }
        if (p.x < -6) p.x = w + 6;
        if (p.x > w + 6) p.x = -6;

        var alpha = p.a * (0.55 + 0.45 * Math.sin(p.tw));
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(" + p.hue + "," + alpha.toFixed(3) + ")";
        ctx.shadowBlur = p.r > 1.1 ? 8 : 0;
        ctx.shadowColor = "rgba(" + p.hue + ",0.55)";
        ctx.fill();
        ctx.shadowBlur = 0;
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
    extrudeKey();
    spinKey();
    pointerTilt();
    particles();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
