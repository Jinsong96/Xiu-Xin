// 「一念 · Xiu Xin」核心交互逻辑
(function () {
  const DATA = window.DHARMA_DATA;
  const STORAGE_KEY = "scroll_dharma_demo_v2";
  const PRO_FREE_TRIALS = 3;

  const CHEVRON_RIGHT = `<svg class="chev-svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>`;
  const SUN_SVG = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><line x1="12" y1="2.5" x2="12" y2="4.5"/><line x1="12" y1="19.5" x2="12" y2="21.5"/><line x1="4.93" y1="4.93" x2="6.34" y2="6.34"/><line x1="17.66" y1="17.66" x2="19.07" y2="19.07"/><line x1="2.5" y1="12" x2="4.5" y2="12"/><line x1="19.5" y1="12" x2="21.5" y2="12"/><line x1="4.93" y1="19.07" x2="6.34" y2="17.66"/><line x1="17.66" y1="6.34" x2="19.07" y2="4.93"/></svg>`;
  const MOON_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;
  const PLAY_SVG = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polygon points="10 8.5 16 12 10 15.5 10 8.5" fill="currentColor" stroke="none"/></svg>`;
  const PAUSE_SVG = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="10" y1="9" x2="10" y2="15"/><line x1="14" y1="9" x2="14" y2="15"/></svg>`;

  const BUILTIN_SUTRA_DEFS = [
    { id: "xinjing", label: "心经", fullTitle: "般若波罗蜜多心经", subtitle: "唐 · 玄奘译" },
    { id: "jingang", label: "金刚经", fullTitle: "金刚般若波罗蜜经", subtitle: "姚秦 · 鸠摩罗什译" },
    { id: "dizang", label: "地藏经", fullTitle: "地藏菩萨本愿经", subtitle: "唐 · 实叉难陀译" },
    { id: "yaoshi", label: "药师经", fullTitle: "药师琉璃光如来本愿功德经", subtitle: "唐 · 玄奘译" },
    { id: "sirui", label: "思睿教导", fullTitle: "思睿老师教导", subtitle: "思睿老师 · 修行与处世" },
    { id: "daoxin", label: "道心与道场", fullTitle: "道心与道场", subtitle: "睿思斋 · 道心与红尘炼心" },
    { id: "jianxing33", label: "践行三十三", fullTitle: "践行会议三十三", subtitle: "人然老师 · 思睿老师开示" }
  ];
  const MODERN_SUTRA_IDS = new Set(["sirui", "daoxin", "jianxing33"]);

  function getTodayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function getCurrentTimeStr() {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }

  const defaultState = {
    activeTab: "feed",
    sutraMode: "xinjing",
    currentVerseId: "xj-1",
    theme: "light",
    likedIds: [],
    readIds: ["xj-1"],
    todayDate: getTodayKey(),
    todayReadIds: ["xj-1"],
    lastVerseBySutra: {},
    customComments: {},
    customSutras: [],
    customVerseNotes: {},
    activePlanId: "plan-xinjing",
    mineSubTab: "liked",
    proUnlocked: false,
    proPreviewCount: 0,
    posterSkin: "paper",
    onboardDone: false
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem("scroll_dharma_demo_v1");
      if (!raw) return { ...defaultState };
      const parsed = JSON.parse(raw);
      const merged = { ...defaultState, ...parsed };
      if (merged.todayDate !== getTodayKey()) {
        merged.todayDate = getTodayKey();
        merged.todayReadIds = [];
      }
      // 兼容旧版 filterLikedOnly 状态
      if (parsed.filterLikedOnly && (merged.likedIds || []).length > 0) {
        merged.sutraMode = "liked";
      }
      return merged;
    } catch (_) {
      return { ...defaultState };
    }
  }

  let state = loadState();
  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  let autoScrollTimer = null;
  let autoScrollProgress = 0;
  let shuffleVerseIds = [];
  let studyVerseId = null;
  let studySubView = "menu";
  let commentVerseId = null;
  let editingCustomId = null;
  let pendingDeleteCustomId = null;
  let pendingDeleteTimer = null;
  let selectedPaywallPlan = "yearly";
  let uploadSplitMode = "newline";
  let toastTimer = null;

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));
  const ESC_MAP = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  const escapeHtml = (str) => String(str ?? "").replace(/[&<>"']/g, (ch) => ESC_MAP[ch]);
  const isModernTeaching = (v) => MODERN_SUTRA_IDS.has(v.sutra);

  function syncClock() {
    const el = $("#statusTime");
    if (el) el.textContent = getCurrentTimeStr();
  }

  // ==================== 自建经文整合 ====================
  function getCustomVerses() {
    const out = [];
    (state.customSutras || []).forEach((cs) => {
      cs.segments.forEach((seg, idx) => {
        const vid = `${cs.id}-${idx + 1}`;
        const note = (state.customVerseNotes && state.customVerseNotes[vid]) || "";
        out.push({
          id: vid,
          sutra: cs.id,
          sutraName: cs.title,
          sutraFullName: cs.title,
          chapter: `第 ${idx + 1} 屏`,
          text: seg,
          isRedLetter: idx === 0,
          moodTags: ["自建"],
          isCustom: true,
          author: cs.author || "个人上传",
          plain: { literal: note, takeaway: "" },
          didYouKnow: "",
          relatedIds: [],
          likes: 0,
          comments: []
        });
      });
    });
    return out;
  }

  function getAllVerses() {
    return [...DATA.VERSES, ...getCustomVerses()];
  }

  function getVerseById(id) {
    return getAllVerses().find((v) => v.id === id) || DATA.VERSES[0];
  }

  function getAllSutrasMeta() {
    const counts = {};
    DATA.VERSES.forEach((v) => {
      counts[v.sutra] = (counts[v.sutra] || 0) + 1;
    });
    const builtIn = BUILTIN_SUTRA_DEFS.map((d) => ({ ...d, count: counts[d.id] || 0, isCustom: false }));
    const custom = (state.customSutras || []).map((cs) => ({
      id: cs.id,
      label: cs.title,
      fullTitle: cs.title,
      subtitle: cs.author || "个人上传",
      count: cs.segments.length,
      isCustom: true
    }));
    return [...builtIn, ...custom];
  }

  function getCommentsForVerse(verse) {
    const extra = state.customComments[verse.id] || [];
    return [...extra, ...(verse.comments || [])];
  }

  function getNoteVerseIds() {
    const commentIds = Object.keys(state.customComments || {}).filter((k) => (state.customComments[k] || []).length > 0);
    const customNoteIds = Object.keys(state.customVerseNotes || {}).filter((k) => (state.customVerseNotes[k] || "").trim().length > 0);
    const validIds = new Set(getAllVerses().map((v) => v.id));
    return Array.from(new Set([...commentIds, ...customNoteIds])).filter((id) => validIds.has(id));
  }

  function formatCount(n) {
    if (n >= 1000) {
      return (n / 1000).toFixed(1).replace(/\.0$/, "") + "k";
    }
    return String(n);
  }

  function shortChapter(v) {
    return v.chapter.split(" · ")[1] || v.chapter;
  }

  function showToast(msg, actionLabel, onAction) {
    const el = $("#toast");
    clearTimeout(toastTimer);
    if (actionLabel && typeof onAction === "function") {
      el.classList.add("interactive");
      el.innerHTML = `<span>${escapeHtml(msg)}</span><button class="toast-action" type="button">${escapeHtml(actionLabel)}</button>`;
      el.querySelector(".toast-action").addEventListener("click", () => {
        el.classList.remove("show", "interactive");
        clearTimeout(toastTimer);
        onAction();
      });
    } else {
      el.classList.remove("interactive");
      el.textContent = msg;
    }
    el.classList.add("show");
    toastTimer = setTimeout(() => {
      el.classList.remove("show", "interactive");
    }, actionLabel ? 3200 : 1800);
  }

  function getTopicVerses(topicId) {
    const mood = DATA.MOOD_TOPICS.find((m) => m.id === topicId);
    if (!mood) return [];
    const all = getAllVerses();
    const byId = new Map(all.map((v) => [v.id, v]));
    const extraIds = all.filter((v) => (v.moodTags || []).includes(mood.title)).map((v) => v.id);
    const orderedIds = Array.from(new Set([...mood.verseIds, ...extraIds]));
    return orderedIds.map((id) => byId.get(id)).filter(Boolean);
  }

  function getFeedList() {
    const all = getAllVerses();

    if (state.sutraMode === "liked") {
      const liked = all.filter((v) => state.likedIds.includes(v.id));
      if (liked.length > 0) return liked;
      state.sutraMode = "xinjing";
      saveState();
    }

    if (state.sutraMode === "shuffle") {
      const byId = new Map(all.map((v) => [v.id, v]));
      const list = shuffleVerseIds.map((id) => byId.get(id)).filter(Boolean);
      if (list.length > 0) return list;
      state.sutraMode = "mixed";
    }

    if (state.sutraMode.startsWith("topic:")) {
      const list = getTopicVerses(state.sutraMode.slice(6));
      if (list.length > 0) return list;
      state.sutraMode = "xinjing";
    }

    if (state.sutraMode !== "mixed") {
      const list = all.filter((v) => v.sutra === state.sutraMode);
      if (list.length > 0) return list;
      state.sutraMode = "xinjing";
      return all.filter((v) => v.sutra === "xinjing");
    }

    const sutraOrder = getAllSutrasMeta().map((s) => s.id);
    const buckets = sutraOrder.map((id) => all.filter((v) => v.sutra === id));
    const maxLen = Math.max(0, ...buckets.map((b) => b.length));
    const list = [];
    for (let i = 0; i < maxLen; i++) {
      buckets.forEach((b) => {
        if (b[i]) list.push(b[i]);
      });
    }
    return list;
  }

  function getFeedModePrefix(activeVerse) {
    if (state.sutraMode === "liked") return "珍藏";
    if (state.sutraMode === "mixed") return "合流";
    if (state.sutraMode === "shuffle") return "随缘";
    if (state.sutraMode.startsWith("topic:")) {
      const mood = DATA.MOOD_TOPICS.find((m) => m.id === state.sutraMode.slice(6));
      return mood ? mood.title : "心境";
    }
    return activeVerse.sutraName;
  }

  // ==================== 桌面视口自适配缩放 ====================
  function updatePhoneScale() {
    const container = $("#phoneScaleContainer");
    if (!container) return;
    if (window.innerWidth <= 480) {
      container.style.transform = "none";
      return;
    }
    const maxH = window.innerHeight - 36;
    const maxW = window.innerWidth > 900 ? window.innerWidth - 320 : window.innerWidth - 32;
    const scaleH = maxH / 872;
    const scaleW = maxW / 413;
    const scale = Math.max(0.58, Math.min(1, scaleH, scaleW));
    container.style.transform = `scale(${scale.toFixed(3)})`;
  }

  // ==================== 主题切换 ====================
  function applyTheme() {
    document.documentElement.setAttribute("data-theme", state.theme);
    const btn = $("#btnThemeToggle");
    if (btn) btn.innerHTML = state.theme === "dark" ? MOON_SVG : SUN_SVG;
  }

  function toggleTheme() {
    state.theme = state.theme === "light" ? "dark" : "light";
    applyTheme();
    saveState();
    showToast(state.theme === "dark" ? "静夜" : "宣纸");
  }

  // ==================== Onboarding 引导 ====================
  function initOnboarding() {
    const overlay = $("#onboardingOverlay");
    if (state.onboardDone) {
      overlay.classList.add("hidden");
    } else {
      overlay.classList.remove("hidden");
      $("#onboardStep1").classList.add("active");
      $("#onboardStep2").classList.remove("active");
    }
  }

  function finishOnboarding(targetVerseId) {
    state.onboardDone = true;
    saveState();
    $("#onboardingOverlay").classList.add("hidden");
    if (targetVerseId) {
      const v = getVerseById(targetVerseId);
      state.sutraMode = v.sutra;
      state.currentVerseId = targetVerseId;
      saveState();
      renderFeed();
    }
  }

  // ==================== TAB 1: 主经流渲染与观测 ====================
  let feedObserver = null;

  function buildRulerAnchors(total) {
    if (total <= 20) {
      return Array.from({ length: total }, (_, i) => i);
    }
    const count = 15;
    const anchors = [];
    for (let k = 0; k < count; k++) {
      anchors.push(Math.round((k * (total - 1)) / (count - 1)));
    }
    return Array.from(new Set(anchors));
  }

  function renderFeed() {
    const scrollEl = $("#feedScroll");
    const rulerEl = $("#verseRuler");
    const list = getFeedList();

    scrollEl.innerHTML = list
      .map((v, idx) => {
        const isLong = v.text.length > 52;
        const swipeCue =
          idx === 0
            ? `<div class="swipe-cue" id="swipeCue" aria-hidden="true">
                 <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><polyline points="6 9 12 15 18 9"/></svg>
               </div>`
            : "";

        return `
          <article class="verse-slide" data-id="${v.id}" data-idx="${idx}">
            <div class="verse-stage" data-open-study="${v.id}">
              <div class="enso-badge">
                <svg class="enso-bare" width="40" height="40" viewBox="0 0 100 100" fill="none" aria-hidden="true">
                  <path d="M74 26C62 14 40 13 26 26C12 39 12 62 25 75C38 88 61 88 75 74C86 63 87 43 77 32" stroke="currentColor" stroke-width="4.6" stroke-linecap="round"/>
                </svg>
                <span class="enso-hint">轻触解经</span>
              </div>
              <p class="verse-text ${v.isRedLetter ? "red-letter" : ""} ${isLong ? "long-verse" : ""}">${escapeHtml(v.text)}</p>
              <div class="verse-citation">${escapeHtml(v.sutraName)} · ${escapeHtml(shortChapter(v))}</div>
            </div>
            ${swipeCue}
          </article>
        `;
      })
      .join("");

    // 智能左侧标尺（<=20 全显；>20 等距采样 15 个锚点）
    const anchors = buildRulerAnchors(list.length);
    rulerEl.classList.toggle("dense", list.length > 12 && list.length <= 20);
    rulerEl.innerHTML = anchors
      .map((anchorIdx) => {
        const v = list[anchorIdx];
        const label = String(anchorIdx + 1).padStart(2, "0");
        const isEdge = anchorIdx === 0 || anchorIdx === list.length - 1;
        return `<button class="ruler-tick" data-jump-idx="${anchorIdx}" data-label="${label}" data-edge="${isEdge}" type="button" aria-label="${escapeHtml(v.sutraName)} 第${anchorIdx + 1}句">${isEdge ? label : '<span class="ruler-dot"></span>'}</button>`;
      })
      .join("");

    rulerEl.querySelectorAll(".ruler-tick").forEach((btn) => {
      btn.addEventListener("click", () => {
        scrollToVerseIndex(Number(btn.dataset.jumpIdx), true);
      });
    });

    scrollEl.querySelectorAll("[data-open-study]").forEach((stage) => {
      stage.addEventListener("click", () => {
        openStudySheet(stage.dataset.openStudy, "menu");
      });
    });

    if (feedObserver) feedObserver.disconnect();
    feedObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.55) {
            const vid = entry.target.dataset.id;
            const vidx = Number(entry.target.dataset.idx);
            onActiveVerseChanged(vid, vidx, list.length);
          }
        });
      },
      { root: scrollEl, threshold: [0.6] }
    );

    scrollEl.querySelectorAll(".verse-slide").forEach((slide) => feedObserver.observe(slide));

    const targetIdx = Math.max(0, list.findIndex((v) => v.id === state.currentVerseId));
    onActiveVerseChanged(list[targetIdx].id, targetIdx, list.length);
    scrollToVerseIndex(targetIdx, false);
  }

  function recordVerseRead(verseId) {
    const today = getTodayKey();
    if (state.todayDate !== today) {
      state.todayDate = today;
      state.todayReadIds = [];
    }
    if (!state.todayReadIds.includes(verseId)) state.todayReadIds.push(verseId);
    if (!state.readIds.includes(verseId)) state.readIds.push(verseId);
  }

  function onActiveVerseChanged(verseId, idx, total) {
    state.currentVerseId = verseId;
    recordVerseRead(verseId);
    const v = getVerseById(verseId);
    if (!state.lastVerseBySutra) state.lastVerseBySutra = {};
    state.lastVerseBySutra[v.sutra] = verseId;
    saveState();

    $("#sutraPillLabel").textContent = `${getFeedModePrefix(v)} ${idx + 1}/${total}`;

    const ticks = $$(".ruler-tick");
    let closestTick = ticks[0];
    let minDist = Infinity;
    ticks.forEach((t) => {
      const dist = Math.abs(Number(t.dataset.jumpIdx) - idx);
      if (dist < minDist) {
        minDist = dist;
        closestTick = t;
      }
    });

    const activeLabel = String(idx + 1).padStart(2, "0");
    ticks.forEach((t) => {
      const isActive = t === closestTick;
      const isEdge = t.dataset.edge === "true";
      t.classList.toggle("active", isActive);
      if (isActive) {
        t.textContent = activeLabel;
      } else {
        t.innerHTML = isEdge ? t.dataset.label : `<span class="ruler-dot"></span>`;
      }
    });

    const isLiked = state.likedIds.includes(verseId);
    $("#actLike").classList.toggle("liked", isLiked);
    $("#actLikeCount").textContent = formatCount(v.likes + (isLiked ? 1 : 0));
    $("#actCommentCount").textContent = String(getCommentsForVerse(v).length);

    const cue = $("#swipeCue");
    if (cue && idx > 0) cue.style.opacity = "0";

    if (autoScrollTimer) autoScrollProgress = 0;
  }

  function scrollToVerseIndex(idx, smooth = true) {
    const scrollEl = $("#feedScroll");
    const slides = scrollEl.querySelectorAll(".verse-slide");
    if (!slides[idx]) return;
    scrollEl.scrollTo({
      top: slides[idx].offsetTop,
      behavior: smooth ? "smooth" : "auto"
    });
  }

  function scrollToVerseId(id, smooth = true) {
    if (state.activeTab !== "feed") switchTab("feed");
    const list = getFeedList();
    const idx = list.findIndex((v) => v.id === id);
    if (idx === -1) {
      const target = getVerseById(id);
      state.sutraMode = target.sutra;
      state.currentVerseId = id;
      saveState();
      renderFeed();
      return;
    }
    scrollToVerseIndex(idx, smooth);
  }

  // ==================== 珍藏联动 ====================
  function toggleLike(id) {
    const i = state.likedIds.indexOf(id);
    if (i >= 0) {
      state.likedIds.splice(i, 1);
      showToast("已移出珍藏");
    } else {
      state.likedIds.push(id);
      showToast("已珍藏");
    }
    saveState();

    if (state.sutraMode === "liked") {
      if (state.likedIds.length === 0) state.sutraMode = "xinjing";
      saveState();
      renderFeed();
      if (state.activeTab === "plans") renderPlans();
      if (state.activeTab === "mine") renderMine();
      return;
    }

    if (id === state.currentVerseId) {
      const list = getFeedList();
      const idx = Math.max(0, list.findIndex((v) => v.id === id));
      onActiveVerseChanged(id, idx, list.length);
    }
    if (state.activeTab === "plans") renderPlans();
    if (state.activeTab === "mine") renderMine();
  }

  // ==================== Bottom Sheet: 轻触解经 ====================
  function openStudySheet(verseId, subView = "menu") {
    studyVerseId = verseId;
    studySubView = subView;
    renderStudySheet();
    $("#studySheetBackdrop").classList.remove("hidden");
  }

  function closeStudySheet() {
    $("#studySheetBackdrop").classList.add("hidden");
  }

  function handleProSanskritAccess(callback) {
    if (state.proUnlocked) {
      callback();
      return;
    }
    if (state.proPreviewCount < PRO_FREE_TRIALS) {
      state.proPreviewCount += 1;
      saveState();
      const remain = PRO_FREE_TRIALS - state.proPreviewCount;
      if (remain > 0) showToast(`免费体验 · 余 ${remain} 次`);
      callback();
    } else {
      closeStudySheet();
      openPaywallModal("3 次梵文词源免费体验已用完，开启 Pro 解锁全部词根拆解");
    }
  }

  function renderStudySheet() {
    const v = getVerseById(studyVerseId);
    const wrap = $("#studySheetContent");
    const modern = isModernTeaching(v);

    if (studySubView === "menu") {
      const remain = Math.max(0, PRO_FREE_TRIALS - state.proPreviewCount);
      const sanskritBadge =
        state.proUnlocked || modern || v.isCustom
          ? ""
          : `<span class="pro-micro-tag">${remain > 0 ? `余 ${remain} 次` : "PRO"}</span>`;

      const studyRows = v.isCustom
        ? `
          <button class="sheet-menu-item" data-study-action="plain" type="button">
            <span class="sheet-item-left">
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
              <span>个人批注</span>
            </span>
            <span class="sheet-item-right">${CHEVRON_RIGHT}</span>
          </button>
        `
        : `
          <button class="sheet-menu-item" data-study-action="plain" type="button">
            <span class="sheet-item-left">
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"><path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7c.7.6 1 1.4 1 2.3h6c0-.9.3-1.7 1-2.3A7 7 0 0 0 12 2z"/></svg>
              <span>${modern ? "白话解义" : "白话释义"}</span>
            </span>
            <span class="sheet-item-right">${CHEVRON_RIGHT}</span>
          </button>

          <button class="sheet-menu-item" data-study-action="sanskrit" type="button">
            <span class="sheet-item-left">
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><path d="M9 10h6"/><path d="M12 7v6"/></svg>
              <span>${modern ? "核心法义" : "梵文词源"}</span>
            </span>
            <span class="sheet-item-right">${sanskritBadge}${CHEVRON_RIGHT}</span>
          </button>

          <button class="sheet-menu-item" data-study-action="deep" type="button">
            <span class="sheet-item-left">
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>
              <span>${modern ? "深解践行" : "深解义理"}</span>
            </span>
            <span class="sheet-item-right">${CHEVRON_RIGHT}</span>
          </button>

          ${
            v.relatedIds.length > 0
              ? `<button class="sheet-menu-item" data-study-action="related" type="button">
                  <span class="sheet-item-left">
                    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
                    <span>${modern ? "关联开示" : "关联经句"}</span>
                  </span>
                  <span class="sheet-item-right">${CHEVRON_RIGHT}</span>
                </button>`
              : ""
          }
        `;

      wrap.innerHTML = `
        <div class="sheet-top-row">
          <button class="sheet-text-btn" id="btnCancelStudySheet" type="button">取消</button>
          <span class="sheet-top-spacer"></span>
        </div>
        <div class="sheet-verse-header">
          <h3>${escapeHtml(v.sutraName)} · ${escapeHtml(shortChapter(v))}</h3>
          <p class="sheet-quote-clamp">“${escapeHtml(v.text)}”</p>
        </div>

        <div class="sheet-menu-group">${studyRows}</div>

        <div class="sheet-divider"></div>

        <div class="sheet-menu-group">
          <button class="sheet-menu-item" data-util-action="context" type="button">
            <span class="sheet-item-left">
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>
              <span>全经上下文</span>
            </span>
            <span class="sheet-item-right">${CHEVRON_RIGHT}</span>
          </button>

          <button class="sheet-menu-item" data-util-action="widget" type="button">
            <span class="sheet-item-left">
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"><rect x="6" y="2" width="12" height="20" rx="2.5"/><line x1="10" y1="18" x2="14" y2="18"/></svg>
              <span>锁屏组件</span>
            </span>
            <span class="sheet-item-right">${CHEVRON_RIGHT}</span>
          </button>

          <button class="sheet-menu-item" data-util-action="snapshot" type="button">
            <span class="sheet-item-left">
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"><path d="M4 8V6a2 2 0 0 1 2-2h2"/><path d="M4 16v2a2 2 0 0 0 2 2h2"/><path d="M16 4h2a2 2 0 0 1 2 2v2"/><path d="M16 20h2a2 2 0 0 0 2-2v-2"/><circle cx="12" cy="12" r="3"/></svg>
              <span>禅意日签</span>
            </span>
            <span class="sheet-item-right">${CHEVRON_RIGHT}</span>
          </button>
        </div>
      `;

      $("#btnCancelStudySheet").addEventListener("click", closeStudySheet);
      wrap.querySelectorAll("[data-study-action]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const act = btn.dataset.studyAction;
          if (act === "sanskrit" && !modern && !v.isCustom) {
            handleProSanskritAccess(() => {
              studySubView = "sanskrit";
              renderStudySheet();
            });
          } else {
            studySubView = act;
            renderStudySheet();
          }
        });
      });

      wrap.querySelectorAll("[data-util-action]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const act = btn.dataset.utilAction;
          closeStudySheet();
          if (act === "context") openContextModal(v.sutra, v.id);
          if (act === "widget") openWidgetModal(v.id);
          if (act === "snapshot") openSnapshotModal(v.id);
        });
      });
      return;
    }

    const titles = {
      plain: v.isCustom ? "个人批注" : modern ? "白话解义" : "白话释义",
      sanskrit: modern ? "核心法义" : "梵文词源",
      deep: modern ? "深解践行" : "深解义理",
      related: modern ? "关联开示" : "关联经句"
    };

    const subTopBar = `
      <div class="sheet-top-row">
        <button class="sheet-text-btn" id="btnBackStudyMenu" type="button">‹ 返回</button>
        <span class="sheet-nav-title">${titles[studySubView] || ""}</span>
        <button class="sheet-text-btn accent" id="btnCloseStudyDetail" type="button">完成</button>
      </div>
    `;

    let bodyHtml = "";
    if (studySubView === "plain") {
      if (v.isCustom) {
        const currentNote = (state.customVerseNotes && state.customVerseNotes[v.id]) || "";
        bodyHtml = `
          <div class="study-detail-body">
            <div class="editorial-sec first">
              <div class="ed-label">原文</div>
              <p class="ed-body serif">${escapeHtml(v.text)}</p>
            </div>
            <div class="editorial-sec">
              <div class="ed-label">写下我的批注</div>
              <div class="custom-note-form">
                <textarea id="customNoteInput" placeholder="记录你对这句自建经文的理解或感想…">${escapeHtml(currentNote)}</textarea>
                <button class="black-cta-btn" id="btnSaveCustomNote" type="button" style="height:40px;font-size:13.5px;">保存批注</button>
              </div>
            </div>
          </div>
        `;
      } else {
        bodyHtml = `
          <div class="study-detail-body">
            <div class="editorial-sec first">
              <div class="ed-label">${modern ? "解读" : "译文"}</div>
              <p class="ed-body">${escapeHtml(v.plain.literal)}</p>
            </div>
            <div class="editorial-sec ed-callout sage">
              <div class="ed-label">点破</div>
              <p class="ed-body">${escapeHtml(v.plain.takeaway)}</p>
            </div>
            <div class="editorial-sec">
              <div class="ed-label">${escapeHtml(v.altVersion.translator)}</div>
              <p class="ed-body serif">${escapeHtml(v.altVersion.text)}</p>
            </div>
          </div>
        `;
      }
    } else if (studySubView === "sanskrit") {
      bodyHtml = `
        <div class="study-detail-body">
          <div class="sanskrit-monograph">
            <div class="sanskrit-devanagari">${escapeHtml(v.sanskrit.term)}</div>
            <div class="sanskrit-roman">${escapeHtml(v.sanskrit.roman)}</div>
          </div>
          <div class="editorial-sec">
            <div class="ed-label">${modern ? "要义" : "词根"}</div>
            <p class="ed-body">${escapeHtml(v.sanskrit.literal)}</p>
          </div>
          <div class="editorial-sec">
            <div class="ed-label">${modern ? "点睛" : "微意"}</div>
            <p class="ed-body">${escapeHtml(v.sanskrit.insight)}</p>
          </div>
        </div>
      `;
    } else if (studySubView === "deep") {
      bodyHtml = `
        <div class="study-detail-body">
          <div class="editorial-sec first">
            <div class="ed-label">义理</div>
            <p class="ed-body">${escapeHtml(v.deepStudy.meaning)}</p>
          </div>
          <div class="editorial-sec">
            <div class="ed-label">${modern ? "出处" : "典故"}</div>
            <p class="ed-body">${escapeHtml(v.deepStudy.history)}</p>
          </div>
          <div class="editorial-sec ed-callout cinnabar">
            <div class="ed-label">${modern ? "当下践行" : "当下"}</div>
            <p class="ed-body">${escapeHtml(v.deepStudy.applyIt)}</p>
          </div>
        </div>
      `;
    } else if (studySubView === "related") {
      const relatedCards = v.relatedIds
        .map((rid) => {
          const rv = getVerseById(rid);
          return `
            <button class="editorial-related-row" data-jump-verse="${rv.id}" type="button">
              <div>
                <div class="er-meta">${escapeHtml(rv.sutraName)} · ${escapeHtml(shortChapter(rv))}</div>
                <div class="er-text">${escapeHtml(rv.text)}</div>
              </div>
              ${CHEVRON_RIGHT}
            </button>
          `;
        })
        .join("");

      bodyHtml = `<div class="study-detail-body">${relatedCards}</div>`;
    }

    wrap.innerHTML = subTopBar + bodyHtml;
    $("#btnBackStudyMenu").addEventListener("click", () => {
      studySubView = "menu";
      renderStudySheet();
    });
    $("#btnCloseStudyDetail").addEventListener("click", closeStudySheet);

    const saveNoteBtn = $("#btnSaveCustomNote");
    if (saveNoteBtn) {
      saveNoteBtn.addEventListener("click", () => {
        if (!state.customVerseNotes) state.customVerseNotes = {};
        const noteText = $("#customNoteInput").value.trim();
        if (noteText) {
          state.customVerseNotes[v.id] = noteText;
        } else {
          delete state.customVerseNotes[v.id];
        }
        saveState();
        showToast(noteText ? "批注已保存" : "已清空批注");
        if (state.activeTab === "mine") renderMine();
      });
    }

    wrap.querySelectorAll("[data-jump-verse]").forEach((card) => {
      card.addEventListener("click", () => {
        const targetId = card.dataset.jumpVerse;
        closeStudySheet();
        scrollToVerseId(targetId, true);
      });
    });
  }

  // ==================== 经卷选择抽屉（纯标题） ====================
  function openSutraSheet() {
    renderSutraSheet();
    $("#sutraSheetBackdrop").classList.remove("hidden");
  }

  function closeSutraSheet() {
    $("#sutraSheetBackdrop").classList.add("hidden");
  }

  function renderSutraSheet() {
    const wrap = $("#sutraSheetContent");
    const metas = getAllSutrasMeta();
    const totalCount = getAllVerses().length;
    const likedCount = state.likedIds.length;
    const checkSvg = `<svg class="sutra-title-check" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;

    wrap.innerHTML = `
      <div class="sheet-top-row">
        <button class="sheet-text-btn" id="btnOpenUploadFromSutra" type="button">+ 上传</button>
        <span class="sheet-nav-title">经卷</span>
        <button class="sheet-text-btn accent" id="btnCloseSutraSheet" type="button">关闭</button>
      </div>
      <div class="sutra-title-list">
        ${metas
          .map((m) => {
            const isActive = state.sutraMode === m.id;
            return `
              <button class="sutra-title-row ${isActive ? "active" : ""}" data-sutra-mode="${m.id}" type="button">
                <span class="sutra-title-text">${escapeHtml(m.fullTitle)}</span>
                <span class="sutra-title-meta">
                  <span>${m.count} 屏</span>
                  ${isActive ? checkSvg : ""}
                </span>
              </button>
            `;
          })
          .join("")}
        <button class="sutra-title-row mixed-row ${state.sutraMode === "mixed" ? "active" : ""}" data-sutra-mode="mixed" type="button">
          <span class="sutra-title-text">全部合流</span>
          <span class="sutra-title-meta">
            <span>${totalCount} 屏</span>
            ${state.sutraMode === "mixed" ? checkSvg : ""}
          </span>
        </button>
        <button class="sutra-title-row ${state.sutraMode === "liked" ? "active" : ""} ${likedCount === 0 ? "muted-row" : ""}" data-sutra-mode="liked" type="button">
          <span class="sutra-title-text">我的珍藏</span>
          <span class="sutra-title-meta">
            <span>${likedCount} 屏</span>
            ${state.sutraMode === "liked" ? checkSvg : ""}
          </span>
        </button>
      </div>
    `;

    $("#btnCloseSutraSheet").addEventListener("click", closeSutraSheet);
    $("#btnOpenUploadFromSutra").addEventListener("click", () => {
      closeSutraSheet();
      openUploadModal();
    });

    wrap.querySelectorAll("[data-sutra-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetMode = btn.dataset.sutraMode;
        if (targetMode === "liked" && state.likedIds.length === 0) {
          showToast("暂无珍藏");
          return;
        }
        if (state.sutraMode !== targetMode) {
          state.sutraMode = targetMode;
          const nextList = getFeedList();
          const savedVid = state.lastVerseBySutra && state.lastVerseBySutra[targetMode];
          state.currentVerseId = nextList.some((v) => v.id === savedVid) ? savedVid : nextList[0].id;
          saveState();
          renderFeed();
        }
        closeSutraSheet();
      });
    });
  }

  // ==================== 自定义经文上传 / 编辑 Modal ====================
  function splitCustomText(raw, mode) {
    const clean = raw.trim();
    if (!clean) return [];
    if (mode === "newline") {
      return clean
        .split(/\r?\n+/)
        .map((s) => s.trim())
        .filter(Boolean);
    }
    const rawPieces = clean
      .replace(/\r?\n+/g, "")
      .split(/([。！？；]+)/)
      .reduce((acc, part, idx) => {
        if (idx % 2 === 0) {
          if (part.trim()) acc.push(part.trim());
        } else if (acc.length > 0) {
          acc[acc.length - 1] += part;
        }
        return acc;
      }, []);

    const merged = [];
    let buf = "";
    rawPieces.forEach((p) => {
      if (!buf) {
        buf = p;
      } else if (buf.length < 16 && buf.length + p.length <= 54) {
        buf += p;
      } else {
        merged.push(buf);
        buf = p;
      }
    });
    if (buf) merged.push(buf);
    return merged;
  }

  function updateUploadPreview() {
    const segments = splitCustomText($("#uploadTextArea").value, uploadSplitMode);
    $("#uploadPreviewCount").textContent = `将切分为 ${segments.length} 屏`;
    const sampleWrap = $("#uploadPreviewSamples");
    if (segments.length === 0) {
      sampleWrap.innerHTML = `<div style="font-size:11.5px;color:var(--ink-muted);">输入或导入经文后在此预览分屏效果</div>`;
      return;
    }
    sampleWrap.innerHTML = segments
      .slice(0, 2)
      .map((seg, i) => `<div class="up-sample-item">${String(i + 1).padStart(2, "0")} · ${escapeHtml(seg)}</div>`)
      .join("");
  }

  function openUploadModal(editSutraId = null) {
    editingCustomId = editSutraId;
    const existing = editSutraId ? (state.customSutras || []).find((c) => c.id === editSutraId) : null;
    $("#uploadModalTitle").textContent = existing ? "编辑经卷" : "上传经文";
    $("#btnSaveUpload").textContent = existing ? "保存修改" : "保存并开始阅读";
    $("#uploadTitleInput").value = existing ? existing.title : "";
    $("#uploadAuthorInput").value = existing ? existing.author || "" : "";
    $("#uploadTextArea").value = existing ? existing.segments.join("\n") : "";
    uploadSplitMode = "newline";
    $$("[data-split-mode]").forEach((b) => b.classList.toggle("active", b.dataset.splitMode === "newline"));
    updateUploadPreview();
    $("#uploadModalBackdrop").classList.remove("hidden");
  }

  function closeUploadModal() {
    editingCustomId = null;
    $("#uploadModalBackdrop").classList.add("hidden");
  }

  function purgeStaleCustomIds(sutraId, maxSegments) {
    const prefix = `${sutraId}-`;
    const isStale = (id) => {
      if (!id.startsWith(prefix)) return false;
      const num = Number(id.slice(prefix.length));
      return Number.isNaN(num) || num > maxSegments;
    };
    state.likedIds = state.likedIds.filter((id) => !isStale(id));
    state.readIds = state.readIds.filter((id) => !isStale(id));
    state.todayReadIds = (state.todayReadIds || []).filter((id) => !isStale(id));
    Object.keys(state.customComments || {}).forEach((k) => {
      if (isStale(k)) delete state.customComments[k];
    });
    Object.keys(state.customVerseNotes || {}).forEach((k) => {
      if (isStale(k)) delete state.customVerseNotes[k];
    });
    if (state.lastVerseBySutra && state.lastVerseBySutra[sutraId] && isStale(state.lastVerseBySutra[sutraId])) {
      delete state.lastVerseBySutra[sutraId];
    }
  }

  function saveUploadedSutra() {
    const title = $("#uploadTitleInput").value.trim();
    const author = $("#uploadAuthorInput").value.trim();
    const rawText = $("#uploadTextArea").value.trim();
    const segments = splitCustomText(rawText, uploadSplitMode);

    if (!title) {
      showToast("请填写经卷名称");
      return;
    }
    if (segments.length === 0) {
      showToast("请先填写经文正文");
      return;
    }

    if (!state.customSutras) state.customSutras = [];
    let targetId = editingCustomId;

    if (targetId) {
      const target = state.customSutras.find((c) => c.id === targetId);
      if (target) {
        target.title = title;
        target.author = author;
        target.segments = segments;
        purgeStaleCustomIds(targetId, segments.length);
      }
      saveState();
      closeUploadModal();
      renderMine();
      if (state.sutraMode === targetId || state.sutraMode === "mixed" || state.sutraMode === "liked") {
        renderFeed();
      }
      showToast(`已更新《${title}》${segments.length} 屏`);
      return;
    }

    targetId = `custom-${Date.now()}`;
    state.customSutras.unshift({
      id: targetId,
      title,
      author,
      segments,
      createdAt: Date.now()
    });
    state.sutraMode = targetId;
    state.currentVerseId = `${targetId}-1`;
    saveState();

    closeUploadModal();
    switchTab("feed");
    renderFeed();
    showToast(`已收录《${title}》${segments.length} 屏`);
  }

  // ==================== 感悟抽屉 ====================
  function openCommentSheet(verseId) {
    commentVerseId = verseId;
    renderCommentSheet();
    $("#commentSheetBackdrop").classList.remove("hidden");
  }

  function closeCommentSheet() {
    $("#commentSheetBackdrop").classList.add("hidden");
  }

  function renderCommentSheet() {
    const v = getVerseById(commentVerseId);
    const comments = getCommentsForVerse(v);
    const wrap = $("#commentSheetContent");

    wrap.innerHTML = `
      <div class="sheet-top-row">
        <span class="sheet-nav-title">感悟 · ${comments.length}</span>
        <button class="sheet-text-btn" id="btnCloseCommentSheet" type="button">关闭</button>
      </div>
      <p class="sheet-quote-sub">“${escapeHtml(v.text)}”</p>
      <div class="comment-list">
        ${
          comments.length > 0
            ? comments
                .map(
                  (c) => `
                <div class="comment-item">
                  <div class="comment-meta"><strong>${escapeHtml(c.user)}</strong><span>${escapeHtml(c.time)}</span></div>
                  <p>${escapeHtml(c.text)}</p>
                </div>
              `
                )
                .join("")
            : `<div class="mine-empty" style="padding:20px;">记下你对这句经文的第一念感悟</div>`
        }
      </div>
      <form class="comment-form" id="commentForm">
        <input type="text" id="commentInput" placeholder="记下这一念…" maxlength="140" required />
        <button type="submit">记下</button>
      </form>
    `;

    $("#btnCloseCommentSheet").addEventListener("click", closeCommentSheet);
    $("#commentForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const input = $("#commentInput");
      const text = input.value.trim();
      if (!text) return;
      if (!state.customComments[v.id]) state.customComments[v.id] = [];
      state.customComments[v.id].unshift({
        user: "我",
        time: "刚刚",
        text
      });
      saveState();
      renderCommentSheet();
      const list = getFeedList();
      const idx = Math.max(0, list.findIndex((item) => item.id === state.currentVerseId));
      onActiveVerseChanged(state.currentVerseId, idx, list.length);
      if (state.activeTab === "mine") renderMine();
      showToast("已收录至笔记");
    });
  }

  // ==================== 全经上下文 Modal ====================
  function openContextModal(sutraKey, highlightId) {
    let full = DATA.FULL_SUTRAS[sutraKey];
    if (!full) {
      const cs = (state.customSutras || []).find((c) => c.id === sutraKey);
      if (cs) {
        full = {
          title: cs.title,
          subtitle: cs.author || "个人上传",
          segments: cs.segments.map((text, idx) => ({
            id: `${cs.id}-${idx + 1}`,
            prefix: "",
            text
          }))
        };
      } else {
        full = DATA.FULL_SUTRAS.xinjing;
      }
    }

    $("#contextModalTitle").textContent = full.title;
    const body = $("#contextModalBody");

    body.innerHTML = `
      <div class="context-sub">${escapeHtml(full.subtitle)} · 共 ${full.segments.length} 屏</div>
      ${full.segments
        .map(
          (seg, i) => `
        <div class="context-segment ${seg.id === highlightId ? "highlight" : ""}" data-ctx-id="${seg.id}">
          <span class="context-prefix">
            <span class="context-num">${String(i + 1).padStart(2, "0")}</span>
            ${seg.prefix ? `<span>${escapeHtml(seg.prefix)}</span>` : ""}
          </span>
          <span>${escapeHtml(seg.text)}</span>
        </div>
      `
        )
        .join("")}
    `;

    $("#contextModalBackdrop").classList.remove("hidden");
    const activeEl = body.querySelector(".context-segment.highlight");
    if (activeEl) {
      setTimeout(() => activeEl.scrollIntoView({ block: "center", behavior: "smooth" }), 80);
    }

    body.querySelectorAll("[data-ctx-id]").forEach((el) => {
      el.addEventListener("click", () => {
        const targetId = el.dataset.ctxId;
        $("#contextModalBackdrop").classList.add("hidden");
        scrollToVerseId(targetId, true);
      });
    });
  }

  // ==================== 锁屏组件预览 Modal ====================
  function openWidgetModal(verseId) {
    const v = getVerseById(verseId);
    const now = new Date();
    const weekDays = ["日", "一", "二", "三", "四", "五", "六"];
    const dateStr = `${now.getMonth() + 1}月${now.getDate()}日 星期${weekDays[now.getDay()]}`;

    $("#widgetPreviewBody").innerHTML = `
      <div class="ls-date">${dateStr}</div>
      <div class="ls-clock">${getCurrentTimeStr()}</div>
      <div class="ls-widget-card">
        <div class="ls-widget-head">
          <span>一念 · ${escapeHtml(v.sutraName)}</span>
          <span>${escapeHtml(shortChapter(v))}</span>
        </div>
        <div class="ls-widget-verse">“${escapeHtml(v.text)}”</div>
      </div>
      <p class="ls-caption">抬手点亮屏幕，先见一念清净</p>
    `;
    $("#widgetModalBackdrop").classList.remove("hidden");
  }

  // ==================== 禅意日签海报 Modal ====================
  function openSnapshotModal(verseId) {
    const v = getVerseById(verseId);
    if (!state.proUnlocked && state.posterSkin !== "paper") {
      state.posterSkin = "paper";
    }
    renderSnapshotModal(v);
    $("#snapshotModalBackdrop").classList.remove("hidden");
  }

  function renderSnapshotModal(v) {
    const skins = [
      { id: "paper", label: "宣纸", pro: false },
      { id: "sage", label: "竹青", pro: true },
      { id: "cinnabar", label: "朱砂", pro: true }
    ];

    $("#snapshotModalBody").innerHTML = `
      <div class="poster-card skin-${state.posterSkin}" id="posterCardPreview">
        <div class="poster-enso">
          <svg width="32" height="32" viewBox="0 0 100 100" fill="none">
            <path d="M74 26C62 14 40 13 26 26C12 39 12 62 25 75C38 88 61 88 75 74C86 63 87 43 77 32" stroke="currentColor" stroke-width="5.2" stroke-linecap="round"/>
          </svg>
        </div>
        <div class="poster-quote">${escapeHtml(v.text)}</div>
        <div class="poster-foot">
          <span>${escapeHtml(v.sutraFullName)} · ${escapeHtml(shortChapter(v))}</span>
          <span>一念</span>
        </div>
      </div>

      <div class="skin-picker">
        ${skins
          .map(
            (s) => `
          <button class="skin-btn ${state.posterSkin === s.id ? "active" : ""}" data-skin="${s.id}" type="button">
            <span>${s.label}</span>
            ${s.pro && !state.proUnlocked ? `<span class="skin-btn-tag">Pro</span>` : ""}
          </button>
        `
          )
          .join("")}
      </div>

      <div class="snapshot-actions">
        <button class="black-cta-btn" id="btnSavePosterPng" type="button">保存日签</button>
        <button class="ghost-row-btn" id="btnCopyVerseText" type="button">复制经句</button>
      </div>
    `;

    $("#snapshotModalBody")
      .querySelectorAll("[data-skin]")
      .forEach((btn) => {
        btn.addEventListener("click", () => {
          const skinId = btn.dataset.skin;
          if (skinId !== "paper" && !state.proUnlocked) {
            openPaywallModal("竹青与朱砂日签皮肤为 Pro 专属，开启体验即可自由切换");
            return;
          }
          state.posterSkin = skinId;
          saveState();
          renderSnapshotModal(v);
        });
      });

    $("#btnSavePosterPng").addEventListener("click", () => downloadPosterPng(v));
    $("#btnCopyVerseText").addEventListener("click", () => {
      const copyStr = `“${v.text}”\n——《${v.sutraFullName}》`;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(copyStr).then(() => showToast("已复制"));
      } else {
        showToast("已复制");
      }
    });
  }

  function downloadPosterPng(v) {
    const canvas = document.createElement("canvas");
    canvas.width = 750;
    canvas.height = 1000;
    const ctx = canvas.getContext("2d");

    const palettes = {
      paper: { bg: "#FAF8F2", fg: "#1C1A17", sub: "#6C665C" },
      sage: { bg: "#24332C", fg: "#F4F1EA", sub: "#B5C3BC" },
      cinnabar: { bg: "#2E1715", fg: "#F8EFE6", sub: "#CFAEA7" }
    };
    const p = palettes[state.posterSkin] || palettes.paper;

    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, 750, 1000);

    ctx.strokeStyle = p.sub;
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 2;
    ctx.strokeRect(44, 44, 662, 912);
    ctx.globalAlpha = 1;

    ctx.beginPath();
    ctx.arc(118, 130, 32, 0.4, Math.PI * 2 - 0.15);
    ctx.strokeStyle = p.fg;
    ctx.lineWidth = 4.5;
    ctx.lineCap = "round";
    ctx.stroke();

    ctx.fillStyle = p.fg;
    ctx.font = '38px "Songti SC", "STSong", serif';
    const chars = Array.from(v.text);
    const lines = [];
    let current = "";
    for (const ch of chars) {
      if (ctx.measureText(current + ch).width > 560) {
        lines.push(current);
        current = ch;
      } else {
        current += ch;
      }
    }
    if (current) lines.push(current);

    const startY = 470 - (lines.length * 64) / 2;
    lines.forEach((line, i) => {
      ctx.fillText(line, 92, startY + i * 64);
    });

    ctx.fillStyle = p.sub;
    ctx.font = '23px "PingFang SC", sans-serif';
    ctx.fillText(`${v.sutraFullName} · ${shortChapter(v)}`, 92, 875);
    ctx.fillText("一念", 614, 875);

    const link = document.createElement("a");
    link.download = `一念-${v.sutraName}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
    showToast("已保存");
  }

  // ==================== Paywall Modal ====================
  function openPaywallModal(customReason) {
    renderPaywallModal(customReason);
    $("#paywallModalBackdrop").classList.remove("hidden");
  }

  function renderPaywallModal(customReason) {
    const inner = $("#paywallInner");
    const builtInTotal = BUILTIN_SUTRA_DEFS.length;
    const reasonText = customReason || `${builtInTotal} 部内置经典开示与自建经文竖滑阅读、白话释义与笔记永久免费。`;

    inner.innerHTML = `
      <span class="pw-badge">一念 PRO</span>
      <h2 class="pw-title">让千年智慧，<br/>流淌于当下</h2>
      <p class="pw-sub">${escapeHtml(reasonText)}</p>

      <div class="pw-compare">
        <div class="pw-row"><span>${builtInTotal} 部经典开示及自建经文竖滑阅读</span><strong>免费</strong></div>
        <div class="pw-row"><span>白话释义 · 深解义理 · 笔记珍藏</span><strong>免费</strong></div>
        <div class="pw-row"><span>梵文原典词根拆解（含 3 次试用）</span><strong style="color:var(--bronze);">Pro</strong></div>
        <div class="pw-row"><span>竹青 / 朱砂 禅意日签皮肤</span><strong style="color:var(--bronze);">Pro</strong></div>
      </div>

      <div class="pw-plans">
        <button class="pw-plan-card ${selectedPaywallPlan === "yearly" ? "selected" : ""}" data-pw="yearly" type="button">
          <span style="color:var(--bronze);font-weight:600;">含 7 日免费</span>
          <strong>¥128 / 年</strong>
          <span>约 ¥10.6 / 月</span>
        </button>
        <button class="pw-plan-card ${selectedPaywallPlan === "monthly" ? "selected" : ""}" data-pw="monthly" type="button">
          <span>按月</span>
          <strong>¥18 / 月</strong>
          <span>随时取消</span>
        </button>
      </div>

      <button class="black-cta-btn" id="btnSimulateUnlockPro" type="button">
        ${state.proUnlocked ? "已开启一念 Pro" : "开启 7 日静修体验"}
      </button>
      <button class="text-skip-btn" id="btnDismissPaywall" type="button" style="margin-top:8px;">暂不升级</button>
    `;

    inner.querySelectorAll("[data-pw]").forEach((card) => {
      card.addEventListener("click", () => {
        selectedPaywallPlan = card.dataset.pw;
        renderPaywallModal(customReason);
      });
    });

    $("#btnSimulateUnlockPro").addEventListener("click", () => {
      state.proUnlocked = true;
      saveState();
      $("#paywallModalBackdrop").classList.add("hidden");
      showToast("已开启一念 Pro");
      if (!$("#snapshotModalBackdrop").classList.contains("hidden")) {
        renderSnapshotModal(getVerseById(state.currentVerseId));
      }
      if (state.activeTab === "mine") renderMine();
    });

    $("#btnDismissPaywall").addEventListener("click", () => {
      $("#paywallModalBackdrop").classList.add("hidden");
    });
  }

  // ==================== 自动禅滑 ====================
  function syncAutoScrollUi() {
    const active = Boolean(autoScrollTimer);
    const btn = $("#btnAutoScroll");
    if (btn) {
      btn.classList.toggle("active-auto", active);
      btn.innerHTML = active ? PAUSE_SVG : PLAY_SVG;
    }
    $("#autoscrollPill").classList.toggle("hidden", !active);
    if (!active) $("#autoscrollFill").style.width = "0%";
  }

  function stopAutoScroll(silent = false) {
    if (!autoScrollTimer) return;
    clearInterval(autoScrollTimer);
    autoScrollTimer = null;
    autoScrollProgress = 0;
    syncAutoScrollUi();
    if (!silent) showToast("自动禅滑已关");
  }

  function toggleAutoScroll() {
    if (autoScrollTimer) {
      stopAutoScroll(false);
      return;
    }

    const stepMs = 100;
    const totalMs = 7000;
    autoScrollTimer = setInterval(() => {
      if (state.activeTab !== "feed") return;
      autoScrollProgress += stepMs;
      $("#autoscrollFill").style.width = `${Math.min(100, (autoScrollProgress / totalMs) * 100)}%`;
      if (autoScrollProgress >= totalMs) {
        autoScrollProgress = 0;
        const list = getFeedList();
        const curIdx = list.findIndex((v) => v.id === state.currentVerseId);
        const nextIdx = (curIdx + 1) % list.length;
        scrollToVerseIndex(nextIdx, true);
      }
    }, stepMs);
    syncAutoScrollUi();
    showToast("自动禅滑已开");
  }

  // ==================== TAB 2: 发现（全部统一汇入经流阅读） ====================
  function renderDiscover() {
    $("#moodRail").innerHTML = DATA.MOOD_TOPICS.map(
      (m) => `
      <button class="mood-card" data-mood-id="${m.id}" type="button">
        <strong>${m.title}</strong>
        <span>${m.subtitle}</span>
      </button>
    `
    ).join("");

    $("#storyRail").innerHTML = DATA.DISCOVER_STORIES.map(
      (s) => `
      <button class="story-card" data-story-verse="${s.verseId}" type="button">
        <strong>${s.title}</strong>
        <p>${s.snippet}</p>
      </button>
    `
    ).join("");

    const metas = getAllSutrasMeta();
    $("#discoverSutraList").innerHTML = metas
      .map(
        (m) => `
      <button class="sutra-index-row" data-discover-sutra="${m.id}" type="button">
        <div class="sutra-row-main">
          <strong>${escapeHtml(m.fullTitle)}</strong>
          <span>${escapeHtml(m.subtitle)}</span>
        </div>
        <div class="sutra-row-right">
          <span>${m.count} 屏</span>
          ${CHEVRON_RIGHT}
        </div>
      </button>
    `
      )
      .join("");

    $$("[data-mood-id]").forEach((card) => {
      card.addEventListener("click", () => {
        const moodId = card.dataset.moodId;
        const verses = getTopicVerses(moodId);
        if (verses.length === 0) return;
        state.sutraMode = `topic:${moodId}`;
        state.currentVerseId = verses[0].id;
        saveState();
        switchTab("feed");
        renderFeed();
      });
    });

    $$("[data-story-verse]").forEach((card) => {
      card.addEventListener("click", () => {
        const vid = card.dataset.storyVerse;
        const target = getVerseById(vid);
        state.sutraMode = target.sutra;
        state.currentVerseId = vid;
        saveState();
        switchTab("feed");
        renderFeed();
      });
    });

    $$("[data-discover-sutra]").forEach((row) => {
      row.addEventListener("click", () => {
        const sid = row.dataset.discoverSutra;
        state.sutraMode = sid;
        const list = getFeedList();
        const savedVid = state.lastVerseBySutra && state.lastVerseBySutra[sid];
        state.currentVerseId = list.some((v) => v.id === savedVid) ? savedVid : list[0].id;
        saveState();
        switchTab("feed");
        renderFeed();
      });
    });

    const searchInput = $("#discoverSearch");
    if (searchInput && searchInput.value.trim()) {
      handleDiscoverSearch(searchInput.value);
    }
  }

  function handleDiscoverSearch(query) {
    const q = query.trim().toLowerCase();
    const resWrap = $("#searchResultsWrap");
    const defBody = $("#discoverDefaultBody");

    if (!q) {
      resWrap.classList.add("hidden");
      defBody.classList.remove("hidden");
      return;
    }

    defBody.classList.add("hidden");
    resWrap.classList.remove("hidden");

    const matches = getAllVerses().filter((v) => {
      const hay = `${v.sutraName} ${v.chapter} ${v.text} ${v.plain.literal} ${v.plain.takeaway} ${(v.moodTags || []).join(" ")} ${v.didYouKnow}`.toLowerCase();
      return hay.includes(q);
    });

    $("#searchResultCount").textContent = `${matches.length} 句`;
    const listEl = $("#searchResultsList");
    if (matches.length === 0) {
      listEl.innerHTML = `<div class="mine-empty">未见匹配经句</div>`;
      return;
    }

    listEl.innerHTML = matches
      .map(
        (v) => `
      <button class="sutra-index-row" data-search-vid="${v.id}" type="button">
        <div class="sutra-row-main">
          <div class="search-row-meta">${escapeHtml(v.sutraName)} · ${escapeHtml(shortChapter(v))}</div>
          <div class="search-row-quote">${escapeHtml(v.text)}</div>
        </div>
        ${CHEVRON_RIGHT}
      </button>
    `
      )
      .join("");

    listEl.querySelectorAll("[data-search-vid]").forEach((btn) => {
      btn.addEventListener("click", () => {
        scrollToVerseId(btn.dataset.searchVid, false);
      });
    });
  }

  // ==================== TAB 3: 修行（真实今日与累计进度） ====================
  function getPlanVerses(plan) {
    const all = getAllVerses();
    return plan.sutra === "mixed" ? all : all.filter((v) => v.sutra === plan.sutra);
  }

  function renderPlans() {
    if (state.todayDate !== getTodayKey()) {
      state.todayDate = getTodayKey();
      state.todayReadIds = [];
      saveState();
    }
    const validIds = new Set(getAllVerses().map((v) => v.id));
    const todayCount = (state.todayReadIds || []).filter((id) => validIds.has(id)).length;
    const totalCount = (state.readIds || []).filter((id) => validIds.has(id)).length;

    $("#todayReadCount").textContent = String(todayCount);
    $("#totalReadCount").textContent = String(totalCount);
    $("#savedSummaryCount").textContent = String(state.likedIds.length);

    const activePlan = DATA.READING_PLANS.find((p) => p.id === state.activePlanId) || DATA.READING_PLANS[0];
    const planVerses = getPlanVerses(activePlan);
    const doneCount = planVerses.filter((v) => state.readIds.includes(v.id)).length;
    const pct = planVerses.length ? Math.round((doneCount / planVerses.length) * 100) : 0;
    const nextUnread = planVerses.find((v) => !state.readIds.includes(v.id)) || planVerses[0];

    $("#activePlanCard").innerHTML = `
      <div class="ap-top">
        <div class="ap-thumb">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>
        </div>
        <div class="ap-info">
          <h3>${activePlan.title}</h3>
          <p>已读 ${doneCount} / ${planVerses.length} 屏 · ${pct}%</p>
        </div>
      </div>
      <div class="ap-progress-track">
        <div class="ap-progress-fill" style="width:${Math.max(pct, doneCount > 0 ? 6 : 0)}%"></div>
      </div>
      <button class="ap-cta" id="btnContinuePlan" type="button">${doneCount >= planVerses.length ? "重新静读" : doneCount > 0 ? "继续静读" : "开始静读"}</button>
    `;

    $("#btnContinuePlan").addEventListener("click", () => {
      state.sutraMode = activePlan.sutra;
      state.currentVerseId = nextUnread ? nextUnread.id : planVerses[0].id;
      saveState();
      switchTab("feed");
      renderFeed();
    });

    $("#plansList").innerHTML = DATA.READING_PLANS.map((p) => {
      const pVerses = getPlanVerses(p);
      const pDone = pVerses.filter((v) => state.readIds.includes(v.id)).length;
      return `
      <button class="plan-card ${p.id === state.activePlanId ? "selected" : ""}" data-plan-id="${p.id}" type="button">
        ${p.badge ? `<span class="seal-badge">初入</span>` : ""}
        <div class="plan-card-icon">
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4">
            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>
            <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
          </svg>
        </div>
        <div>
          <strong>${p.title}</strong>
          <span>${pDone > 0 ? `已读 ${pDone}/${pVerses.length} 屏` : p.duration}</span>
        </div>
      </button>
    `;
    }).join("");

    $$("[data-plan-id]").forEach((card) => {
      card.addEventListener("click", () => {
        state.activePlanId = card.dataset.planId;
        saveState();
        renderPlans();
        const chosen = DATA.READING_PLANS.find((p) => p.id === state.activePlanId);
        showToast(chosen.title);
      });
    });
  }

  // ==================== TAB 4: 我的 Mine ====================
  function renderMine() {
    const validIds = new Set(getAllVerses().map((v) => v.id));
    const likedIds = state.likedIds.filter((id) => validIds.has(id));
    const noteIds = getNoteVerseIds();

    $("#mineLikedNum").textContent = String(likedIds.length);
    $("#mineBookmarkedNum").textContent = String(noteIds.length);

    if (state.proUnlocked) {
      $("#mineProBadge").textContent = "一念 PRO · 已开启";
      $("#mineProTitle").textContent = "梵文词源 · 日签皮肤";
      $("#btnOpenPaywallFromMine").textContent = "详情";
    }

    const customWrap = $("#mineCustomList");
    const customs = state.customSutras || [];
    if (customs.length === 0) {
      customWrap.innerHTML = `<div class="mine-empty" style="padding:18px 14px;">尚未上传自建经文</div>`;
    } else {
      customWrap.innerHTML = customs
        .map((cs) => {
          const isConfirm = pendingDeleteCustomId === cs.id;
          return `
          <div class="mine-custom-row">
            <button class="mine-custom-info" data-open-custom="${cs.id}" type="button">
              <strong>${escapeHtml(cs.title)}</strong>
              <span>${cs.author ? escapeHtml(cs.author) + " · " : ""}${cs.segments.length} 屏</span>
            </button>
            <div class="mine-custom-actions">
              <button class="mine-edit-btn" data-edit-custom="${cs.id}" type="button">编辑</button>
              <button class="mine-del-btn ${isConfirm ? "confirm" : ""}" data-del-custom="${cs.id}" type="button">${isConfirm ? "确认删除" : "删除"}</button>
            </div>
          </div>
        `;
        })
        .join("");

      customWrap.querySelectorAll("[data-open-custom]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const cid = btn.dataset.openCustom;
          state.sutraMode = cid;
          const savedVid = state.lastVerseBySutra && state.lastVerseBySutra[cid];
          state.currentVerseId = savedVid || `${cid}-1`;
          saveState();
          switchTab("feed");
          renderFeed();
        });
      });

      customWrap.querySelectorAll("[data-edit-custom]").forEach((btn) => {
        btn.addEventListener("click", () => {
          pendingDeleteCustomId = null;
          openUploadModal(btn.dataset.editCustom);
        });
      });

      customWrap.querySelectorAll("[data-del-custom]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const cid = btn.dataset.delCustom;
          if (pendingDeleteCustomId !== cid) {
            pendingDeleteCustomId = cid;
            clearTimeout(pendingDeleteTimer);
            pendingDeleteTimer = setTimeout(() => {
              pendingDeleteCustomId = null;
              if (state.activeTab === "mine") renderMine();
            }, 3000);
            renderMine();
            return;
          }

          pendingDeleteCustomId = null;
          clearTimeout(pendingDeleteTimer);
          state.customSutras = state.customSutras.filter((c) => c.id !== cid);
          purgeStaleCustomIds(cid, 0);
          if (state.sutraMode === "liked" && state.likedIds.length === 0) {
            state.sutraMode = "xinjing";
          }
          if (state.sutraMode === cid || state.currentVerseId.startsWith(`${cid}-`)) {
            state.sutraMode = "xinjing";
            state.currentVerseId = "xj-1";
          }
          saveState();
          renderMine();
          renderFeed();
          showToast("已删除");
        });
      });
    }

    $$("[data-mine-tab]").forEach((b) => {
      b.classList.toggle("active", b.dataset.mineTab === state.mineSubTab);
    });

    const targetIds = state.mineSubTab === "liked" ? likedIds : noteIds;
    const listEl = $("#mineList");

    if (targetIds.length === 0) {
      listEl.innerHTML =
        state.mineSubTab === "liked"
          ? `<div class="mine-empty">暂无珍藏经句</div>`
          : `<div class="mine-empty">暂无感悟或批注</div>`;
      return;
    }

    listEl.innerHTML = targetIds
      .map((id) => {
        const v = getVerseById(id);
        const myComments = state.customComments[id] || [];
        const myCustomNote = (state.customVerseNotes && state.customVerseNotes[id]) || "";
        const noteText = myComments.length > 0 ? myComments[0].text : myCustomNote;
        const noteHtml = noteText ? `<div class="mv-note">${escapeHtml(noteText)}</div>` : "";
        return `
          <button class="mine-verse-card" data-mine-jump="${v.id}" type="button">
            <div class="mv-meta"><span>${escapeHtml(v.sutraName)} · ${escapeHtml(shortChapter(v))}</span>${CHEVRON_RIGHT}</div>
            <div class="mv-text">${escapeHtml(v.text)}</div>
            ${noteHtml}
          </button>
        `;
      })
      .join("");

    listEl.querySelectorAll("[data-mine-jump]").forEach((card) => {
      card.addEventListener("click", () => {
        scrollToVerseId(card.dataset.mineJump, false);
      });
    });
  }

  // ==================== Tab 切换 ====================
  function switchTab(tabName) {
    if (tabName !== "feed" && autoScrollTimer) {
      stopAutoScroll(true);
    }
    state.activeTab = tabName;
    saveState();

    const map = {
      feed: "#viewFeed",
      discover: "#viewDiscover",
      plans: "#viewPlans",
      mine: "#viewMine"
    };

    $$(".view").forEach((v) => v.classList.remove("active"));
    $(map[tabName]).classList.add("active");

    $$(".tab-item").forEach((t) => {
      t.classList.toggle("active", t.dataset.tab === tabName);
    });

    if (tabName === "discover") renderDiscover();
    if (tabName === "plans") renderPlans();
    if (tabName === "mine") renderMine();
  }

  // ==================== 事件绑定初始化 ====================
  function bindEvents() {
    window.addEventListener("resize", updatePhoneScale);

    $$(".tab-item").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    $("#btnOnboardNext").addEventListener("click", () => {
      $("#onboardStep1").classList.remove("active");
      $("#onboardStep2").classList.add("active");
    });
    $("#btnOnboardBack").addEventListener("click", () => {
      $("#onboardStep2").classList.remove("active");
      $("#onboardStep1").classList.add("active");
    });
    $("#btnOnboardSkip").addEventListener("click", () => finishOnboarding("xj-1"));
    $$(".intention-card").forEach((card) => {
      card.addEventListener("click", () => finishOnboarding(card.dataset.intent));
    });

    // 随缘跳句：默认在当前经流内随机，不劫持所选经卷，支持一键返回上句
    $("#btnRandomVerse").addEventListener("click", () => {
      const prevId = state.currentVerseId;
      const list = getFeedList();
      const pool = list.length > 1 ? list : getAllVerses();
      const candidates = pool.filter((v) => v.id !== prevId);
      if (candidates.length === 0) return;
      const picked = candidates[Math.floor(Math.random() * candidates.length)];
      const pickedIdx = list.findIndex((v) => v.id === picked.id);
      if (pickedIdx >= 0) {
        scrollToVerseIndex(pickedIdx, true);
        showToast(`随缘 · 第 ${pickedIdx + 1} 屏`, "返回", () => scrollToVerseId(prevId, true));
      } else {
        scrollToVerseId(picked.id, true);
        showToast(`随缘 · ${picked.sutraName}`, "返回", () => scrollToVerseId(prevId, true));
      }
    });

    $("#btnAutoScroll").addEventListener("click", toggleAutoScroll);
    $("#btnThemeToggle").addEventListener("click", toggleTheme);
    $("#btnSutraPicker").addEventListener("click", openSutraSheet);
    $("#autoscrollPill").addEventListener("click", toggleAutoScroll);

    $("#actLike").addEventListener("click", () => toggleLike(state.currentVerseId));
    $("#actComment").addEventListener("click", () => openCommentSheet(state.currentVerseId));
    $("#actShare").addEventListener("click", () => openSnapshotModal(state.currentVerseId));

    // Discover 折叠搜索与随缘经流
    const searchWrap = $("#discoverSearchWrap");
    const searchInput = $("#discoverSearch");
    $("#btnToggleDiscoverSearch").addEventListener("click", () => {
      const willOpen = searchWrap.classList.contains("hidden");
      searchWrap.classList.toggle("hidden", !willOpen);
      if (willOpen) {
        searchInput.focus();
      } else if (searchInput.value.trim()) {
        searchInput.value = "";
        handleDiscoverSearch("");
      }
    });
    searchInput.addEventListener("input", () => {
      handleDiscoverSearch(searchInput.value);
    });
    $("#searchCancel").addEventListener("click", () => {
      searchInput.value = "";
      searchWrap.classList.add("hidden");
      handleDiscoverSearch("");
    });
    $("#btnStartDiscoverCards").addEventListener("click", () => {
      shuffleVerseIds = [...getAllVerses().map((v) => v.id)].sort(() => Math.random() - 0.5);
      state.sutraMode = "shuffle";
      state.currentVerseId = shuffleVerseIds[0];
      saveState();
      switchTab("feed");
      renderFeed();
      showToast("随缘一读");
    });

    // 上传 / 编辑经文 Modal
    $("#btnOpenUploadFromMine").addEventListener("click", () => openUploadModal());
    $("#btnCloseUploadModal").addEventListener("click", closeUploadModal);
    $("#btnSaveUpload").addEventListener("click", saveUploadedSutra);
    $("#uploadTextArea").addEventListener("input", updateUploadPreview);

    $("#btnFillSampleUpload").addEventListener("click", () => {
      const sample = DATA.SAMPLE_UPLOAD_TEXT;
      $("#uploadTitleInput").value = sample.title;
      $("#uploadAuthorInput").value = sample.author;
      $("#uploadTextArea").value = sample.text;
      updateUploadPreview();
    });

    $("#uploadFileInput").addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const baseName = file.name.replace(/\.(txt|md|text)$/i, "");
      if (!$("#uploadTitleInput").value.trim()) {
        $("#uploadTitleInput").value = baseName;
      }
      const reader = new FileReader();
      reader.onload = () => {
        $("#uploadTextArea").value = String(reader.result || "");
        updateUploadPreview();
      };
      reader.readAsText(file, "utf-8");
      e.target.value = "";
    });

    $$("[data-split-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        uploadSplitMode = btn.dataset.splitMode;
        $$("[data-split-mode]").forEach((b) => b.classList.toggle("active", b === btn));
        updateUploadPreview();
      });
    });

    // Mine 选项卡 & 操作
    $$("[data-mine-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.mineSubTab = btn.dataset.mineTab;
        saveState();
        renderMine();
      });
    });
    $("#btnOpenPaywallFromMine").addEventListener("click", () => openPaywallModal());
    $("#btnMineReplayOnboarding").addEventListener("click", () => {
      state.onboardDone = false;
      saveState();
      initOnboarding();
    });

    // Sheets / Modals 统一遮罩关闭与键盘守卫
    const overlayBackdrops = [
      { id: "#paywallModalBackdrop", close: () => $("#paywallModalBackdrop").classList.add("hidden") },
      { id: "#snapshotModalBackdrop", close: () => $("#snapshotModalBackdrop").classList.add("hidden") },
      { id: "#widgetModalBackdrop", close: () => $("#widgetModalBackdrop").classList.add("hidden") },
      { id: "#contextModalBackdrop", close: () => $("#contextModalBackdrop").classList.add("hidden") },
      { id: "#uploadModalBackdrop", close: closeUploadModal },
      { id: "#commentSheetBackdrop", close: closeCommentSheet },
      { id: "#sutraSheetBackdrop", close: closeSutraSheet },
      { id: "#studySheetBackdrop", close: closeStudySheet }
    ];

    overlayBackdrops.forEach(({ id, close }) => {
      $(id).addEventListener("click", (e) => {
        if (e.target === $(id)) close();
      });
    });
    $("#btnCloseContextModal").addEventListener("click", () => $("#contextModalBackdrop").classList.add("hidden"));
    $("#btnCloseWidgetModal").addEventListener("click", () => $("#widgetModalBackdrop").classList.add("hidden"));
    $("#btnCloseSnapshotModal").addEventListener("click", () => $("#snapshotModalBackdrop").classList.add("hidden"));
    $("#btnClosePaywall").addEventListener("click", () => $("#paywallModalBackdrop").classList.add("hidden"));

    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        const openItem = overlayBackdrops.find(({ id }) => !$(id).classList.contains("hidden"));
        if (openItem) openItem.close();
        return;
      }

      const anyOverlayOpen =
        !$("#onboardingOverlay").classList.contains("hidden") ||
        overlayBackdrops.some(({ id }) => !$(id).classList.contains("hidden"));
      if (state.activeTab !== "feed" || anyOverlayOpen) return;

      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const list = getFeedList();
        const cur = Math.max(0, list.findIndex((v) => v.id === state.currentVerseId));
        const next = e.key === "ArrowDown" ? Math.min(list.length - 1, cur + 1) : Math.max(0, cur - 1);
        scrollToVerseIndex(next, true);
      }
    });

    $("#deskReplayOnboard").addEventListener("click", () => {
      state.onboardDone = false;
      saveState();
      initOnboarding();
    });
    $("#deskToggleTheme").addEventListener("click", toggleTheme);
    $("#deskSwitchSutra").addEventListener("click", () => {
      const cycle = [...getAllSutrasMeta(), { id: "mixed", label: "全部合流" }];
      const idx = cycle.findIndex((m) => m.id === state.sutraMode);
      const next = cycle[(idx + 1) % cycle.length];
      state.sutraMode = next.id;
      const list = getFeedList();
      const savedVid = state.lastVerseBySutra && state.lastVerseBySutra[next.id];
      state.currentVerseId = list.some((v) => v.id === savedVid) ? savedVid : list[0].id;
      saveState();
      switchTab("feed");
      renderFeed();
      showToast(next.label);
    });
    $("#deskOpenUpload").addEventListener("click", () => openUploadModal());
    $("#deskOpenPaywall").addEventListener("click", () => openPaywallModal());
  }

  syncClock();
  setInterval(syncClock, 30000);
  updatePhoneScale();
  applyTheme();
  initOnboarding();
  renderFeed();
  switchTab(state.activeTab || "feed");
  bindEvents();
})();
