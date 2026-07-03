const cards = document.querySelectorAll(".hang-card");
const bgTrack = document.querySelector("#bgTrack");
const soundToggle = document.querySelector(".sound-toggle");
const siteHeader = document.querySelector(".site-header");
const siteNav = document.querySelector(".site-nav");
let audioContext;
let activeNodes = [];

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

function getAudioContext() {
  audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
  return audioContext;
}

function stopSound() {
  if (!audioContext) return;

  activeNodes.forEach(({ oscillator, gain }) => {
    const now = audioContext.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0, now, 0.08);
    oscillator.stop(now + 0.35);
  });

  activeNodes = [];
  cards.forEach((card) => {
    card.classList.remove("is-playing");
    const button = card.querySelector(".listen-btn");
    if (button) button.setAttribute("aria-label", `Послушать ${card.dataset.title}`);
  });
}

function playHang(card) {
  const context = getAudioContext();
  stopSound();

  const notes = card.dataset.notes.split(",").map(Number);
  const master = context.createGain();
  master.gain.value = 0.26;
  master.connect(context.destination);

  notes.forEach((frequency, index) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const filter = context.createBiquadFilter();
    const now = context.currentTime + index * 0.12;

    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(frequency, now);

    filter.type = "lowpass";
    filter.frequency.value = 1800;
    filter.Q.value = 0.8;

    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.2 / (index + 1), now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.8);

    oscillator.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    oscillator.start(now);
    oscillator.stop(now + 3);
    activeNodes.push({ oscillator, gain });
  });

  card.classList.add("is-playing");
  card.querySelector(".listen-btn")?.setAttribute("aria-label", `${card.dataset.title} звучит`);
  window.setTimeout(() => stopSound(), 3200);
}

window.playHangFromButton = (button) => {
  const card = button.closest(".hang-card");
  if (card) playHang(card);
};

document.addEventListener("click", (event) => {
  const button = event.target.closest(".listen-btn");
  const card = button?.closest(".hang-card");
  if (card) playHang(card);
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopSound();
});

if (bgTrack && soundToggle) {
  bgTrack.volume = 0.22;

  soundToggle.addEventListener("click", async () => {
    const isActive = soundToggle.getAttribute("aria-pressed") === "true";

    if (isActive) {
      bgTrack.pause();
      soundToggle.setAttribute("aria-pressed", "false");
      soundToggle.setAttribute("aria-label", "Включить фоновый трек");
      soundToggle.querySelector("strong").textContent = "Off";
      return;
    }

    try {
      await bgTrack.play();
      soundToggle.setAttribute("aria-pressed", "true");
      soundToggle.setAttribute("aria-label", "Выключить фоновый трек");
      soundToggle.querySelector("strong").textContent = "On";
    } catch {
      soundToggle.setAttribute("aria-pressed", "false");
      soundToggle.querySelector("strong").textContent = "Tap";
    }
  });
}

document.querySelectorAll(".detail-gallery").forEach((gallery) => {
  const main = gallery.querySelector(".detail-main-media");
  const thumbs = gallery.querySelectorAll(".detail-thumb");

  thumbs.forEach((thumb) => {
    thumb.addEventListener("click", () => {
      const type = thumb.dataset.type;
      const src = thumb.dataset.src;
      const label = thumb.getAttribute("aria-label") || "Медиа инструмента";

      thumbs.forEach((item) => item.classList.remove("is-active"));
      thumb.classList.add("is-active");

      if (type === "video") {
        main.innerHTML = `
          <video class="detail-main-video" controls autoplay muted loop playsinline>
            <source src="${src}" type="video/mp4" />
          </video>
        `;
        return;
      }

      main.innerHTML = `<img src="${src}" alt="${label}" />`;
    });
  });
});
