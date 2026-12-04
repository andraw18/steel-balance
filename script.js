const bgTrack = document.querySelector("#bgTrack");
const soundToggle = document.querySelector(".sound-toggle");
const siteHeader = document.querySelector(".site-header");
const siteNav = document.querySelector(".site-nav");
let activeRecording;

function pauseBackgroundTrack() {
  bgTrack?.pause();
  soundToggle?.setAttribute("aria-pressed", "false");
  soundToggle?.setAttribute("aria-label", "Включить фоновый трек");
  const label = soundToggle?.querySelector("strong");
  if (label) label.textContent = "Выкл";
}

if (siteHeader && siteNav) {
  const menuToggle = document.createElement("button");
  menuToggle.className = "menu-toggle";
  menuToggle.type = "button";
  menuToggle.setAttribute("aria-label", "Открыть меню");
  menuToggle.setAttribute("aria-expanded", "false");
  menuToggle.innerHTML = "<span></span><span></span>";
  siteHeader.insertBefore(menuToggle, siteNav);

  const closeMenu = () => {
    siteHeader.classList.remove("is-menu-open");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Открыть меню");
  };

  menuToggle.addEventListener("click", () => {
    const isOpen = siteHeader.classList.toggle("is-menu-open");
    menuToggle.setAttribute("aria-expanded", String(isOpen));
    menuToggle.setAttribute("aria-label", isOpen ? "Закрыть меню" : "Открыть меню");
  });

  siteNav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", closeMenu);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeMenu();
  });
}

document.querySelectorAll(".hang-card[data-recording]").forEach((card) => {
  const button = card.querySelector("button.listen-btn");
  if (!button) return;
  const recording = new Audio();
  recording.preload = "none";
  recording.src = card.dataset.recording;

  const setPlaying = (playing) => {
    const action = playing ? "Поставить на паузу" : "Послушать";
    card.classList.toggle("is-playing", playing);
    button.setAttribute("aria-pressed", String(playing));
    button.setAttribute("aria-label", `${action} ${card.dataset.title}`);
    button.title = action;
  };

  recording.addEventListener("playing", () => setPlaying(true));
  ["pause", "ended", "error"].forEach((name) => {
    recording.addEventListener(name, () => setPlaying(false));
  });
  button.addEventListener("click", () => {
    if (recording.paused) {
      activeRecording?.pause();
      activeRecording = recording;
      pauseBackgroundTrack();
      document.querySelectorAll(".session-video").forEach((video) => video.pause());
      recording.play().catch(() => setPlaying(false));
    } else {
      recording.pause();
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) recording.pause();
  });
});

if (bgTrack && soundToggle) {
  bgTrack.volume = 0.22;

  soundToggle.addEventListener("click", async () => {
    const isActive = soundToggle.getAttribute("aria-pressed") === "true";

    if (isActive) {
      bgTrack.pause();
      soundToggle.setAttribute("aria-pressed", "false");
      soundToggle.setAttribute("aria-label", "Включить фоновый трек");
      soundToggle.querySelector("strong").textContent = "Выкл";
      return;
    }

    try {
      activeRecording?.pause();
      document.querySelectorAll(".detail-main-video, .session-video").forEach((video) => video.pause());
      await bgTrack.play();
      soundToggle.setAttribute("aria-pressed", "true");
      soundToggle.setAttribute("aria-label", "Выключить фоновый трек");
      soundToggle.querySelector("strong").textContent = "Вкл";
    } catch {
      soundToggle.setAttribute("aria-pressed", "false");
      soundToggle.querySelector("strong").textContent = "Выкл";
    }
  });
}

document.querySelectorAll(".detail-gallery").forEach((gallery) => {
  const main = gallery.querySelector(".detail-main-media");
  const thumbs = [...gallery.querySelectorAll(".detail-thumb")];
  if (!main || !thumbs.length) return;

  const select = (thumb, autoplay = false) => {
    const { type, src, poster, alt } = thumb.dataset;
    main.querySelector("video")?.pause();

    thumbs.forEach((item) => {
      item.classList.toggle("is-active", item === thumb);
      item.setAttribute("aria-pressed", String(item === thumb));
    });

    if (type === "video") {
      const video = document.createElement("video");
      video.className = "detail-main-video";
      video.src = src;
      video.controls = true;
      video.playsInline = true;
      video.preload = "metadata";
      video.setAttribute("aria-label", "Видео инструмента");
      video.addEventListener("play", () => {
        activeRecording?.pause();
        pauseBackgroundTrack();
      });
      if (poster) video.poster = poster;
      main.replaceChildren(video);
      if (autoplay) video.play().catch(() => {});
      return;
    }

    const img = new Image();
    img.alt = alt || thumb.getAttribute("aria-label") || "";

    img.src = src;
    main.replaceChildren(img);
  };

  thumbs.forEach((thumb) => {
    thumb.addEventListener("click", () => select(thumb, true));
    thumb.addEventListener("keydown", (event) => {
      const step = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[event.key];
      if (!step) return;
      event.preventDefault();
      const next = thumbs[(thumbs.indexOf(thumb) + step + thumbs.length) % thumbs.length];
      select(next);
      next.focus();
    });
  });

  const videoThumb = thumbs.find((thumb) => thumb.dataset.type === "video");
  const selectVideoFromHash = () => {
    if (location.hash === "#video" && videoThumb) select(videoThumb);
  };
  if (gallery.closest(".instrument-detail")) {
    selectVideoFromHash();
    window.addEventListener("hashchange", selectVideoFromHash);
  }
});

document.querySelectorAll(".session-video").forEach((video) => {
  video.addEventListener("play", () => {
    activeRecording?.pause();
    pauseBackgroundTrack();
    document.querySelectorAll(".session-video").forEach((other) => {
      if (other !== video) other.pause();
    });
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) video.pause();
  });
});

document.querySelectorAll(".workshop-gallery").forEach((gallery) => {
  const track = gallery.querySelector(".workshop-gallery-track");
  const slides = [...gallery.querySelectorAll(".workshop-slide")];
  const previous = gallery.querySelector('[data-direction="-1"]');
  const next = gallery.querySelector('[data-direction="1"]');
  const count = gallery.querySelector(".workshop-gallery-count");
  const progress = gallery.querySelector(".workshop-gallery-progress span");
  if (!track || !slides.length || !previous || !next || !count || !progress) return;

  let activeIndex = 0;
  let pendingIndex = null;
  let scrollTimer;
  const offset = (index) => slides[index].offsetLeft - slides[0].offsetLeft;
  const update = () => {
    count.textContent = `${String(activeIndex + 1).padStart(2, "0")} / ${String(slides.length).padStart(2, "0")}`;
    previous.disabled = activeIndex === 0;
    next.disabled = activeIndex === slides.length - 1;
    progress.style.width = `${((activeIndex + 1) / slides.length) * 100}%`;
    slides.forEach((slide, index) => {
      if (index === activeIndex) slide.setAttribute("aria-current", "true");
      else slide.removeAttribute("aria-current");
    });
  };
  const settle = () => {
    clearTimeout(scrollTimer);
    // A previous smooth scroll may finish after another navigation request.
    if (pendingIndex !== null && Math.abs(offset(pendingIndex) - track.scrollLeft) > 4) return;
    activeIndex = pendingIndex ?? slides.reduce((best, _, index) => (
      Math.abs(offset(index) - track.scrollLeft) < Math.abs(offset(best) - track.scrollLeft) ? index : best
    ), 0);
    pendingIndex = null;
    update();
  };
  const move = (index) => {
    clearTimeout(scrollTimer);
    activeIndex = Math.max(0, Math.min(slides.length - 1, index));
    pendingIndex = activeIndex;
    update();
    track.scrollTo({
      left: offset(activeIndex),
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  };

  previous.addEventListener("click", () => move(activeIndex - 1));
  next.addEventListener("click", () => move(activeIndex + 1));
  track.addEventListener("keydown", (event) => {
    const destinations = { ArrowLeft: activeIndex - 1, ArrowRight: activeIndex + 1, Home: 0, End: slides.length - 1 };
    if (!(event.key in destinations)) return;
    event.preventDefault();
    move(destinations[event.key]);
  });
  track.addEventListener("scroll", () => {
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(settle, 140);
  }, { passive: true });
  track.addEventListener("scrollend", settle);
  ["pointerdown", "touchstart", "wheel"].forEach((name) => {
    track.addEventListener(name, () => { pendingIndex = null; }, { passive: true });
  });
  new ResizeObserver(() => {
    pendingIndex = null;
    track.style.setProperty("--last-slide-width", `${slides[slides.length - 1].getBoundingClientRect().width}px`);
    track.scrollTo({ left: offset(activeIndex), behavior: "auto" });
  }).observe(track);
  update();
});
