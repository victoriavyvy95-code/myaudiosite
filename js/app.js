// js/app.js
// File orchestrator DUY NHẤT: khởi tạo Firebase, xử lý routing (pathname),
// lắng nghe Firestore realtime, và nối toàn bộ sự kiện UI lại với nhau.
//
// Routing dựa trên history.pushState + rewrites (xem firebase.json).
// Route hỗ trợ: "/", "/audio/{slug}-{id6}", "/go/{partnerId}", "/dashboard"

import { db, auth, APP_ID, ADMIN_UID } from './firebase-config.js';
import {
    collection, addDoc, updateDoc, deleteDoc, doc, increment, onSnapshot, getDocs, query, where, orderBy
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";
import {
    onAuthStateChanged, signInWithEmailAndPassword, signOut
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";

import {
    slugify, buildAudioPath, shortId, debounce, safeStorage,
    parseFaqText, parseGalleryText, parseAffiliateOrderText, affiliateRefsToText, truncate
} from './helpers.js';
import { applyHomeSeo, applyAudioSeo } from './seo.js';
import { loadAffiliates, renderAffiliateBlock, bindAffiliateClicks, goToAffiliate, getAffiliatesCache } from './affiliate.js';
import {
    playAudio, togglePlay, skipTime, setVolume, setPlaybackRate,
    audioEl, onPlayerStateChange, formatTime, currentPlayingId as _cp, getSavedProgress,
    toggleSavedForLater
} from './player.js';
import * as UI from './ui.js';

/* ============ STATE ============ */
let audioListCache = [];
let isAdminLoggedIn = false;
let currentFilter = 'all';      // 'all' | 'recent' | category name
let currentSearch = '';
let currentPathname = location.pathname;
let seriesCache = [];           // collection "series" (mới)
let unsubscribeComments = null; // huỷ listener bình luận cũ khi chuyển trang
let lastAutoSlug = '';          // theo dõi slug tự sinh để không ghi đè khi admin đã sửa tay

/* ============ DOM refs ============ */
const els = {
    statusDot: document.getElementById('status-dot'),
    statusText: document.getElementById('status-text'),
    uploadBtn: document.getElementById('upload-btn'),
    adminLoginBtn: document.getElementById('admin-login-btn'),
    uploadModal: document.getElementById('upload-modal'),
    adminModal: document.getElementById('admin-modal'),
    uploadForm: document.getElementById('upload-form'),
    adminForm: document.getElementById('admin-form'),
    adminError: document.getElementById('admin-error'),
    homeView: document.getElementById('home-view'),
    mainView: document.getElementById('main-view'),
    audioList: document.getElementById('audio-list'),
    topList: document.getElementById('top-list'),
    audioCount: document.getElementById('audio-count'),
    searchInput: document.getElementById('search-input'),
    sidebarExtra: document.getElementById('sidebar-extra'),
    categoryChips: document.getElementById('category-chips'),
};

/* ============ Firebase init ============ */
async function initApp() {
    try {
        onAuthStateChanged(auth, (user) => {
            isAdminLoggedIn = !!(user && user.uid === ADMIN_UID);
            updateAdminUI();
        });

        els.statusDot.classList.remove('bg-amber-500');
        els.statusDot.classList.add('bg-emerald-500');
        els.statusText.innerText = 'Đã kết nối Cloud';

        await Promise.all([loadAffiliates(), loadSeries()]);
        setupRealtimeListener();
        bindAffiliateClicks();
        bindGlobalEvents();
        handleRoute(); // render lần đầu theo URL hiện tại
    } catch (err) {
        console.error('Lỗi kết nối Firebase:', err);
        els.statusDot.classList.remove('bg-amber-500');
        els.statusDot.classList.add('bg-red-500');
        els.statusText.innerText = 'Lỗi kết nối Cloud';
    }
}

function audiosCol() {
    return collection(db, 'artifacts', APP_ID, 'public', 'data', 'audios');
}
function seriesCol() {
    return collection(db, 'artifacts', APP_ID, 'public', 'data', 'series');
}
function commentsCol() {
    return collection(db, 'artifacts', APP_ID, 'public', 'data', 'comments');
}

async function loadSeries() {
    try {
        const snap = await getDocs(seriesCol());
        seriesCache = [];
        snap.forEach(d => seriesCache.push({ id: d.id, ...d.data() }));
    } catch (err) {
        console.error('Không tải được danh sách series:', err);
    }
}

/** Tìm series theo tên (slug hoá), tạo mới nếu chưa tồn tại. Trả về seriesId hoặc null nếu để trống. */
async function resolveSeriesId(seriesTitleRaw) {
    const title = (seriesTitleRaw || '').trim();
    if (!title) return null;
    const slug = slugify(title);
    const existing = seriesCache.find(s => s.slug === slug);
    if (existing) return existing.id;
    const ref = await addDoc(seriesCol(), { title, slug, createdAt: new Date().toISOString() });
    seriesCache.push({ id: ref.id, title, slug });
    return ref.id;
}

function setupRealtimeListener() {
    onSnapshot(audiosCol(), (snapshot) => {
        audioListCache = [];
        snapshot.forEach(d => audioListCache.push({ id: d.id, ...d.data() }));
        handleRoute(); // re-render giữ nguyên route/filter/search hiện tại
    }, (error) => console.error('Lỗi đọc dữ liệu:', error));
}

/* ============ Routing ============ */

function navigate(path) {
    if (path === currentPathname) return;
    history.pushState({}, '', path);
    currentPathname = path;
    handleRoute();
}

window.addEventListener('popstate', () => {
    currentPathname = location.pathname;
    handleRoute();
});

async function handleRoute() {
    const path = currentPathname;

    if (path.startsWith('/go/')) {
        const partner = path.replace('/go/', '').split('/')[0];
        const params = new URLSearchParams(location.search);
        await goToAffiliate(partner, params.get('from'));
        return;
    }

    if (path === '/dashboard') {
        renderDashboardPage();
        return;
    }

    if (path.startsWith('/audio/')) {
        const found = findAudioByPath(path);
        if (found) {
            renderDetailPage(found);
            return;
        }
        // Chưa tìm thấy (có thể do cache chưa load) -> hiển thị loading, chờ snapshot tiếp theo
        showMainView();
        els.mainView.innerHTML = UI.skeletonList(2);
        return;
    }

    renderHomePage();
}

function findAudioByPath(path) {
    // path dạng /audio/slug-abc123
    const raw = decodeURIComponent(path.replace('/audio/', ''));
    const id6 = raw.split('-').pop();
    return audioListCache.find(a => shortId(a.id) === id6) || null;
}

/* ============ Render: Trang chủ ============ */

function getFilteredList() {
    let list = [...audioListCache];
    if (!isAdminLoggedIn) list = list.filter(i => i.status !== 'draft'); // field mới, optional -> cũ mặc định coi như published
    if (currentSearch.trim()) {
        const q = currentSearch.toLowerCase();
        list = list.filter(i => (i.title || '').toLowerCase().includes(q) || (i.author || '').toLowerCase().includes(q));
    }
    if (currentFilter === 'recent') {
        list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    } else if (currentFilter !== 'all') {
        list = list.filter(i => i.category === currentFilter);
    }
    return list;
}

function showHomeView() {
    els.homeView.classList.remove('hidden');
    els.mainView.classList.add('hidden');
}
function showMainView() {
    els.homeView.classList.add('hidden');
    els.mainView.classList.remove('hidden');
}

function renderHomePage() {
    showHomeView();
    applyHomeSeo();
    const filtered = getFilteredList();
    const categories = [...new Set(audioListCache.map(i => i.category).filter(Boolean))];

    if (els.categoryChips) els.categoryChips.innerHTML = UI.renderCategoryChips(categories, currentFilter === 'recent' ? 'all' : currentFilter);
    els.audioCount.innerText = `${filtered.length} bài`;
    els.audioList.innerHTML = audioListCache.length === 0
        ? UI.skeletonList()
        : UI.renderAudioList(filtered, { currentPlayingId: _cp, isPaused: audioEl.paused, isAdmin: isAdminLoggedIn });

    const topPool = isAdminLoggedIn ? audioListCache : audioListCache.filter(a => a.status !== 'draft');
    const topFive = [...topPool].sort((a, b) => (b.plays || 0) - (a.plays || 0)).slice(0, 5);
    els.topList.innerHTML = UI.renderTopList(topFive);

    if (els.sidebarExtra) {
        els.sidebarExtra.innerHTML = UI.renderRecentlyPlayed() + UI.renderSavedForLater() + UI.renderSubscribeBox();
        bindSubscribeForm();
    }
}

/* ============ Render: Trang chi tiết audio ============ */

function renderDetailPage(item) {
    showMainView();

    // Draft chỉ admin xem được (lọc phía client; xem giới hạn ở README)
    if (item.status === 'draft' && !isAdminLoggedIn) {
        els.mainView.innerHTML = UI.emptyState({ icon: 'ph-eye-slash', title: 'Audio này chưa được xuất bản', desc: 'Vui lòng quay lại trang chủ.' });
        if (unsubscribeComments) { unsubscribeComments(); unsubscribeComments = null; }
        return;
    }

    const path = buildAudioPath(item);
    applyAudioSeo(item, path);

    const visiblePool = isAdminLoggedIn ? audioListCache : audioListCache.filter(a => a.status !== 'draft');
    const related = visiblePool
        .filter(a => a.id !== item.id && (a.category === item.category || (a.tags || []).some(t => (item.tags || []).includes(t))))
        .slice(0, 5);

    // Series box (field mới, optional)
    let seriesHtml = '';
    if (item.seriesId) {
        const series = seriesCache.find(s => s.id === item.seriesId);
        const episodes = visiblePool
            .filter(a => a.seriesId === item.seriesId)
            .sort((a, b) => (a.seriesOrder || 0) - (b.seriesOrder || 0));
        seriesHtml = UI.renderSeriesBox(series, episodes, item.id);
    }

    const shareUrl = location.origin + path;
    els.mainView.innerHTML = UI.renderAudioDetail(item, {
        relatedHtml: UI.renderRelated(related),
        affiliateHtml: renderAffiliateBlock(item.id, item.affiliateRefs),
        shareUrl,
        seriesHtml,
        commentsHtml: UI.renderComments([], { isAdmin: isAdminLoggedIn }) // danh sách sẽ được realtime cập nhật ngay sau
    });

    bindCommentsRealtime(item.id);

    // Nếu có tiến trình đã lưu -> hỏi tiếp tục
    const resume = getSavedProgress(item.id);
    if (resume && resume.time > 5) {
        const mins = Math.floor(resume.time / 60);
        const container = document.createElement('div');
        container.innerHTML = UI.renderResumePrompt(mins);
        document.body.appendChild(container.firstElementChild);
        document.querySelector('[data-resume-yes]').onclick = () => {
            playAudio(item, { resumeFrom: resume.time });
            document.getElementById('resume-toast')?.remove();
        };
        document.querySelector('[data-resume-no]').onclick = () => {
            playAudio(item);
            document.getElementById('resume-toast')?.remove();
        };
    }
}

/* ============ Bình luận (collection mới: comments) ============ */

const COMMENT_COOLDOWN_MS = 30000;

function bindCommentsRealtime(audioId) {
    if (unsubscribeComments) { unsubscribeComments(); unsubscribeComments = null; }

    const q = query(commentsCol(), where('audioId', '==', audioId));
    unsubscribeComments = onSnapshot(q, (snap) => {
        const comments = [];
        snap.forEach(d => comments.push({ id: d.id, ...d.data() }));
        comments.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
        const list = document.getElementById('comments-list');
        const countEl = document.getElementById('comments-count');
        if (list) list.innerHTML = UI.renderCommentItems(comments, { isAdmin: isAdminLoggedIn });
        if (countEl) countEl.innerText = String(comments.length);
    }, (err) => console.error('Lỗi tải bình luận:', err));

    bindCommentForm(audioId);
}

function bindCommentForm(audioId) {
    const form = document.getElementById('comment-form');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const nameInput = document.getElementById('comment-name');
        const contentInput = document.getElementById('comment-content');
        const honeypot = document.getElementById('comment-website');
        const msg = document.getElementById('comment-msg');

        if (honeypot && honeypot.value) return; // bot dính honeypot -> âm thầm bỏ qua

        const lastTs = safeStorage.get('audiohub_last_comment_' + audioId, 0);
        if (Date.now() - lastTs < COMMENT_COOLDOWN_MS) {
            msg.textContent = 'Bạn vừa bình luận, vui lòng đợi ít phút rồi thử lại.';
            msg.classList.remove('hidden');
            return;
        }

        const name = nameInput.value.trim();
        const content = contentInput.value.trim();
        if (!name || !content) return;

        try {
            await addDoc(commentsCol(), {
                audioId, name, content,
                createdAt: new Date().toISOString()
            });
            safeStorage.set('audiohub_last_comment_' + audioId, Date.now());
            form.reset();
            msg.classList.add('hidden');
        } catch (err) {
            console.error('Lỗi gửi bình luận:', err);
            msg.textContent = 'Gửi bình luận thất bại, vui lòng thử lại.';
            msg.classList.remove('hidden');
        }
    });
}

/* ============ Render: Dashboard admin ============ */

async function renderDashboardPage() {
    showMainView();
    if (!isAdminLoggedIn) {
        els.mainView.innerHTML = UI.emptyState({ icon: 'ph-lock-key', title: 'Chỉ admin mới xem được trang này', desc: 'Vui lòng đăng nhập.' });
        return;
    }
    const totalAudios = audioListCache.length;
    const draftCount = audioListCache.filter(a => a.status === 'draft').length;
    const totalPlays = audioListCache.reduce((s, a) => s + (a.plays || 0), 0);
    const affiliates = getAffiliatesCache();
    const totalClicks = affiliates.reduce((s, a) => s + (a.clicks || 0), 0);
    const topAudio = [...audioListCache].sort((a, b) => (b.plays || 0) - (a.plays || 0))[0];
    const topAffiliate = [...affiliates].sort((a, b) => (b.clicks || 0) - (a.clicks || 0))[0];

    els.mainView.innerHTML = `
        <h1 class="text-lg font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2"><i class="ph ph-gauge text-indigo-400"></i> Dashboard</h1>
        ${UI.renderDashboard({ totalAudios, totalPlays, totalClicks, topAudio, topAffiliate, draftCount })}
    `;
}

/* ============ Admin auth (Firebase Authentication thật) ============ */

function updateAdminUI() {
    if (isAdminLoggedIn) {
        els.uploadBtn.classList.remove('hidden');
        els.uploadBtn.classList.add('flex');
        els.adminLoginBtn.innerHTML = '<i class="ph ph-lock-open text-lg text-emerald-400"></i>';
        els.adminLoginBtn.title = 'Đã đăng nhập Quản trị (Bấm để đăng xuất)';
    } else {
        els.uploadBtn.classList.add('hidden');
        els.adminLoginBtn.innerHTML = '<i class="ph ph-lock-key text-lg"></i>';
        els.adminLoginBtn.title = 'Đăng nhập quản trị viên';
    }
}

window.toggleAdminModal = function () {
    if (isAdminLoggedIn) {
        signOut(auth);
        return;
    }
    els.adminModal.classList.toggle('hidden');
    els.adminModal.classList.toggle('flex');
    if (!els.adminModal.classList.contains('hidden')) {
        els.adminForm.reset();
        els.adminError.classList.add('hidden');
        document.getElementById('admin-email')?.focus();
    }
};

window.toggleUploadModal = function () {
    if (!isAdminLoggedIn) { window.toggleAdminModal(); return; }
    els.uploadModal.classList.toggle('hidden');
    els.uploadModal.classList.toggle('flex');
    if (!els.uploadModal.classList.contains('hidden')) {
        els.uploadForm.reset();
        document.getElementById('audio-title').focus();
        lastAutoSlug = '';

        // Populate gợi ý Series + Affiliate (field mới)
        const seriesList = document.getElementById('series-suggestions');
        if (seriesList) seriesList.innerHTML = seriesCache.map(s => `<option value="${s.title}">`).join('');
        const affList = document.getElementById('affiliate-suggestions');
        if (affList) affList.innerHTML = getAffiliatesCache().map(a => `<option value="${a.id}">${a.name}</option>`).join('');

        bindSlugAutoFill();
        bindSeoPreviewLive();
        updateSeoPreview();
    }
};

/** Slug tự sinh từ tiêu đề, nhưng KHÔNG ghi đè nếu admin đã tự sửa tay */
function bindSlugAutoFill() {
    const titleInput = document.getElementById('audio-title');
    const slugInput = document.getElementById('audio-slug');
    if (!titleInput || !slugInput) return;
    titleInput.oninput = () => {
        const auto = slugify(titleInput.value);
        if (slugInput.value === '' || slugInput.value === lastAutoSlug) {
            slugInput.value = auto;
            lastAutoSlug = auto;
        }
        updateSeoPreview();
    };
}

function updateSeoPreview() {
    const container = document.getElementById('seo-preview-container');
    if (!container) return;
    const title = document.getElementById('audio-title')?.value || '';
    const author = document.getElementById('audio-author')?.value || '';
    const metaTitle = document.getElementById('audio-meta-title')?.value || '';
    const desc = document.getElementById('audio-desc')?.value || '';
    const metaDesc = document.getElementById('audio-meta-desc')?.value || '';
    const cover = document.getElementById('audio-cover')?.value || '';
    const ogImage = document.getElementById('audio-og-image')?.value || '';
    const slug = document.getElementById('audio-slug')?.value || slugify(title);

    container.innerHTML = UI.renderSeoPreview({
        title: metaTitle ? metaTitle : (title ? `${title} - ${author}` : ''),
        desc: metaDesc || desc,
        url: `your-domain.com/audio/${slug || '...'}`,
        image: ogImage || cover
    });
}

function bindSeoPreviewLive() {
    ['audio-author', 'audio-desc', 'audio-cover', 'audio-meta-title', 'audio-meta-desc', 'audio-og-image', 'audio-slug']
        .forEach(id => { const el = document.getElementById(id); if (el) el.oninput = updateSeoPreview; });
}

els.adminForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('admin-email').value.trim();
    const pass = document.getElementById('admin-password').value;
    try {
        await signInWithEmailAndPassword(auth, email, pass);
        els.adminError.classList.add('hidden');
        window.toggleAdminModal();
    } catch (err) {
        console.error(err);
        els.adminError.innerText = 'Sai email hoặc mật khẩu quản trị!';
        els.adminError.classList.remove('hidden');
    }
});

/* ============ Upload audio (đã gắn category/tag/slug/transcript) ============ */

els.uploadForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!isAdminLoggedIn) return;

    const title = document.getElementById('audio-title').value.trim();
    const author = document.getElementById('audio-author').value.trim();
    const url = document.getElementById('audio-url').value.trim();
    const desc = document.getElementById('audio-desc').value.trim();
    const category = document.getElementById('audio-category').value.trim();
    const tagsRaw = document.getElementById('audio-tags').value.trim();
    const transcript = document.getElementById('audio-transcript').value.trim();
    const tags = tagsRaw ? tagsRaw.split(',').map(t => t.trim()).filter(Boolean) : [];

    // Field mới (đều optional, có fallback an toàn)
    const slugInput = document.getElementById('audio-slug').value.trim();
    const slug = slugInput || slugify(title);
    const status = document.getElementById('audio-status').value || 'published';
    const coverImage = document.getElementById('audio-cover').value.trim();
    const gallery = parseGalleryText(document.getElementById('audio-gallery').value);
    const seriesTitle = document.getElementById('audio-series').value.trim();
    const seriesOrderRaw = document.getElementById('audio-series-order').value;
    const seriesOrder = seriesOrderRaw ? parseInt(seriesOrderRaw, 10) : null;
    const affiliateRefs = parseAffiliateOrderText(document.getElementById('audio-affiliates').value);
    const faq = parseFaqText(document.getElementById('audio-faq').value);
    const seoArticle = document.getElementById('audio-seo-article').value.trim();
    const metaTitle = document.getElementById('audio-meta-title').value.trim();
    const metaDescription = document.getElementById('audio-meta-desc').value.trim();
    const ogImage = document.getElementById('audio-og-image').value.trim();
    const canonicalUrl = document.getElementById('audio-canonical').value.trim();

    const submitBtn = document.getElementById('submit-btn');
    submitBtn.disabled = true;
    submitBtn.innerHTML = `<i class="ph ph-spinner animate-spin text-lg"></i> Đang tải lên...`;

    try {
        const seriesId = await resolveSeriesId(seriesTitle);

        const payload = {
            title, author, url, description: desc, transcript,
            category, tags, slug, status,
            plays: 0, likes: 0,
            createdAt: new Date().toISOString()
        };
        // Chỉ ghi field mới khi có giá trị, tránh rác dữ liệu rỗng
        if (coverImage) payload.coverImage = coverImage;
        if (gallery.length) payload.gallery = gallery;
        if (seriesId) { payload.seriesId = seriesId; payload.seriesOrder = seriesOrder; }
        if (affiliateRefs.length) payload.affiliateRefs = affiliateRefs;
        if (faq.length) payload.faq = faq;
        if (seoArticle) payload.seoArticle = seoArticle;
        if (metaTitle) payload.metaTitle = metaTitle;
        if (metaDescription) payload.metaDescription = metaDescription;
        if (ogImage) payload.ogImage = ogImage;
        if (canonicalUrl) payload.canonicalUrl = canonicalUrl;

        await addDoc(audiosCol(), payload);
        window.toggleUploadModal();
    } catch (err) {
        console.error('Lỗi đăng audio:', err);
        alert('Đăng audio thất bại. Kiểm tra Firestore Rules / đăng nhập admin.');
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = `<span>Đăng lên Cloud</span>`;
    }
});

/* ============ Sự kiện toàn cục (event delegation) ============ */

function bindGlobalEvents() {
    // Điều hướng SPA cho mọi thẻ có data-route-link
    document.addEventListener('click', (e) => {
        const link = e.target.closest('[data-route-link]');
        if (link) {
            e.preventDefault();
            navigate(link.getAttribute('href'));
            window.scrollTo({ top: 0, behavior: 'smooth' });
            return;
        }

        const playBtn = e.target.closest('[data-play-id]');
        if (playBtn) {
            e.preventDefault();
            const id = playBtn.dataset.playId;
            const item = audioListCache.find(a => a.id === id);
            if (item) {
                const resumeAttr = playBtn.dataset.resume;
                playAudio(item, resumeAttr ? { resumeFrom: parseFloat(resumeAttr) } : {});
            }
            return;
        }

        const categoryChip = e.target.closest('[data-category]');
        if (categoryChip) {
            currentFilter = categoryChip.dataset.category;
            renderHomePage();
            return;
        }

        const likeBtn = e.target.closest('[data-like-id]');
        if (likeBtn && !UI.hasLiked(likeBtn.dataset.likeId)) {
            const id = likeBtn.dataset.likeId;
            UI.markLiked(id);
            updateDoc(doc(audiosCol(), id), { likes: increment(1) }).catch(console.error);
            likeBtn.disabled = true;
            const found = audioListCache.find(a => a.id === id);
            if (found) found.likes = (found.likes || 0) + 1;
            likeBtn.outerHTML = UI.renderLikeButton(found || { id, likes: 1 });
            return;
        }

        const copyBtn = e.target.closest('[data-copy-link]');
        if (copyBtn) {
            navigator.clipboard.writeText(copyBtn.dataset.copyLink).then(() => {
                const original = copyBtn.innerHTML;
                copyBtn.innerHTML = '<i class="ph ph-check"></i>';
                setTimeout(() => copyBtn.innerHTML = original, 1500);
            });
            return;
        }

        const saveLaterBtn = e.target.closest('[data-save-later-id]');
        if (saveLaterBtn) {
            const id = saveLaterBtn.dataset.saveLaterId;
            const item = audioListCache.find(a => a.id === id);
            if (item) {
                toggleSavedForLater(item);
                saveLaterBtn.outerHTML = UI.renderSaveForLaterButton(item);
                if (currentPathname === '/') renderHomePage(); // cập nhật sidebar "Nghe sau"
            }
            return;
        }

        const deleteCommentBtn = e.target.closest('[data-delete-comment]');
        if (deleteCommentBtn && isAdminLoggedIn) {
            const id = deleteCommentBtn.dataset.deleteComment;
            deleteDoc(doc(commentsCol(), id)).catch(err => console.error('Không xoá được bình luận:', err));
            return;
        }
    });

    // Search + filter "Mới nhất/Tất cả" (giữ id nút gốc)
    els.searchInput?.addEventListener('input', debounce((e) => {
        currentSearch = e.target.value;
        renderHomePage();
    }, 200));

    document.getElementById('filter-all')?.addEventListener('click', () => {
        currentFilter = 'all'; setActiveFilterBtn('filter-all'); renderHomePage();
    });
    document.getElementById('filter-recent')?.addEventListener('click', () => {
        currentFilter = 'recent'; setActiveFilterBtn('filter-recent'); renderHomePage();
    });

    // Player controls (giữ nguyên hành vi gốc)
    document.getElementById('play-pause-btn')?.addEventListener('click', () => togglePlay());
    document.querySelector('[title="Lùi 10 giây"]')?.addEventListener('click', () => skipTime(-10));
    document.querySelector('[title="Tới 10 giây"]')?.addEventListener('click', () => skipTime(10));
    document.getElementById('volume-bar')?.addEventListener('input', (e) => setVolume(e.target.value / 100));
    document.getElementById('playback-speed')?.addEventListener('change', (e) => setPlaybackRate(parseFloat(e.target.value)));

    const progressBar = document.getElementById('progress-bar');
    const currentTimeEl = document.getElementById('current-time');
    const durationEl = document.getElementById('duration');
    audioEl.addEventListener('timeupdate', () => {
        if (audioEl.duration) {
            progressBar.value = (audioEl.currentTime / audioEl.duration) * 100;
            currentTimeEl.innerText = formatTime(audioEl.currentTime);
            durationEl.innerText = formatTime(audioEl.duration);
        }
    });
    progressBar?.addEventListener('input', (e) => {
        if (audioEl.duration) audioEl.currentTime = (e.target.value / 100) * audioEl.duration;
    });

    onPlayerStateChange(() => {
        const playIcon = document.getElementById('play-icon');
        if (playIcon) playIcon.className = audioEl.paused ? 'ph ph-play text-xl ml-0.5' : 'ph ph-pause text-xl';
        const item = audioListCache.find(a => a.id === _cp);
        if (item) {
            document.getElementById('player-title').innerText = item.title;
            document.getElementById('player-author').innerText = item.author;
        }
        // Re-render list nếu đang ở trang chủ để icon play/pause đồng bộ
        if (currentPathname === '/') renderHomePage();
    });
}

function setActiveFilterBtn(activeId) {
    ['filter-all', 'filter-recent'].forEach(id => {
        const btn = document.getElementById(id);
        if (!btn) return;
        if (id === activeId) {
            btn.className = 'px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 text-white transition-colors';
        } else {
            btn.className = 'px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors';
        }
    });
}

function bindSubscribeForm() {
    const form = document.getElementById('subscribe-form');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const emailInput = document.getElementById('subscribe-email');
        const msg = document.getElementById('subscribe-msg');
        const email = emailInput.value.trim();
        try {
            await addDoc(collection(db, 'artifacts', APP_ID, 'public', 'data', 'subscribers'), {
                email, ts: new Date().toISOString()
            });
            msg.textContent = 'Đăng ký thành công! Cảm ơn bạn.';
            msg.className = 'text-[11px] mt-2 text-emerald-400';
            form.reset();
        } catch (err) {
            console.error(err);
            msg.textContent = 'Có lỗi xảy ra, vui lòng thử lại.';
            msg.className = 'text-[11px] mt-2 text-red-400';
        }
        msg.classList.remove('hidden');
    });
}

/* ============ Dark / Light mode (mặc định dark) ============ */

const THEME_KEY = 'audiohub_theme';

function applyTheme(theme) {
    const html = document.documentElement;
    const icon = document.getElementById('theme-toggle-icon');
    if (theme === 'light') {
        html.classList.remove('dark');
        if (icon) icon.className = 'ph ph-moon text-lg';
    } else {
        html.classList.add('dark');
        if (icon) icon.className = 'ph ph-sun text-lg';
    }
}

window.toggleTheme = function () {
    const isDark = document.documentElement.classList.contains('dark');
    const next = isDark ? 'light' : 'dark';
    safeStorage.set(THEME_KEY, next);
    applyTheme(next);
};

// Khởi tạo theme ngay khi app chạy: ưu tiên lựa chọn đã lưu, mặc định là 'dark'
applyTheme(safeStorage.get(THEME_KEY, 'dark'));

initApp();
