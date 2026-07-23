// js/ui.js
// Toàn bộ hàm render DOM. Giữ nguyên class Tailwind/theme gốc, chỉ thêm phần tử mới cùng style.

import { escapeHtml, formatDate, buildAudioPath, truncate, safeStorage } from './helpers.js';
import { renderAffiliateBlock } from './affiliate.js';
import { getRecentlyPlayed, getSavedProgress, getSavedForLater, isSavedForLater } from './player.js';

const LIKED_KEY = 'audiohub_liked';

/* ---------------- Skeleton / Empty states ---------------- */

export function skeletonList(count = 4) {
    return Array.from({ length: count }).map(() => `
        <div class="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex items-center gap-4 animate-pulse">
            <div class="w-12 h-12 rounded-xl bg-slate-200 dark:bg-slate-800 flex-shrink-0"></div>
            <div class="flex-1 space-y-2">
                <div class="h-3.5 bg-slate-200 dark:bg-slate-800 rounded w-2/3"></div>
                <div class="h-2.5 bg-slate-200 dark:bg-slate-800 rounded w-1/3"></div>
                <div class="h-2 bg-slate-200 dark:bg-slate-800 rounded w-1/2"></div>
            </div>
        </div>
    `).join('');
}

export function emptyState({ icon = 'ph-folder-open', title = 'Chưa có dữ liệu', desc = '' } = {}) {
    return `
        <div class="text-center py-14 text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-slate-900/20 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
            <i class="ph ${icon} text-4xl mb-3 text-slate-300 dark:text-slate-700"></i>
            <p class="text-sm font-medium text-slate-500 dark:text-slate-400">${escapeHtml(title)}</p>
            ${desc ? `<p class="text-xs text-slate-400 dark:text-slate-600 mt-1">${escapeHtml(desc)}</p>` : ''}
        </div>`;
}

/* ---------------- Category chips ---------------- */

export function renderCategoryChips(categories, activeCategory) {
    const all = [{ id: 'all', label: 'Tất cả' }, ...categories.map(c => ({ id: c, label: c }))];
    return all.map(c => `
        <button data-category="${escapeHtml(c.id)}"
            class="category-chip px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${activeCategory === c.id ? 'bg-indigo-600 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700'}"
            aria-pressed="${activeCategory === c.id}">
            ${escapeHtml(c.label)}
        </button>
    `).join('');
}

/* ---------------- Danh sách audio (trang chủ) ---------------- */

export function renderAudioList(items, { currentPlayingId, isPaused, isAdmin = false } = {}) {
    if (items.length === 0) {
        return emptyState({ title: 'Chưa có bản audio nào được tìm thấy', desc: 'Thử từ khóa khác hoặc chọn danh mục khác.' });
    }
    return items.map(item => `
        <div class="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-700 transition-all rounded-xl p-4 flex items-center justify-between gap-4 group">
            <a href="${buildAudioPath(item)}" data-route-link class="flex items-center gap-4 min-w-0 flex-1">
                ${item.coverImage
                    ? `<img src="${escapeHtml(item.coverImage)}" alt="${escapeHtml(item.title)}" loading="lazy" width="48" height="48" class="w-12 h-12 rounded-xl object-cover flex-shrink-0 border border-slate-200 dark:border-slate-800">`
                    : `<button data-play-id="${item.id}" aria-label="Phát ${escapeHtml(item.title)}"
                    class="play-btn w-12 h-12 rounded-xl bg-indigo-600/20 border border-indigo-500/30 group-hover:bg-indigo-600 group-hover:text-white transition-all text-indigo-400 flex items-center justify-center flex-shrink-0">
                    <i class="ph ${currentPlayingId === item.id && !isPaused ? 'ph-pause' : 'ph-play'} text-lg ml-0.5"></i>
                </button>`}
                <div class="min-w-0">
                    <h3 class="text-sm font-semibold text-slate-900 dark:text-white truncate group-hover:text-indigo-400 transition-colors flex items-center gap-2">
                        ${escapeHtml(item.title)}
                        ${isAdmin && item.status === 'draft' ? `<span class="text-[10px] bg-amber-500/20 text-amber-400 border border-amber-500/30 px-1.5 py-0.5 rounded flex-shrink-0">Nháp</span>` : ''}
                    </h3>
                    <p class="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">${escapeHtml(item.author)}</p>
                    <div class="flex items-center gap-3 mt-1.5 text-[11px] text-slate-400 dark:text-slate-500 flex-wrap">
                        <span class="flex items-center gap-1"><i class="ph ph-headphones"></i> ${item.plays || 0} lượt nghe</span>
                        <span>•</span>
                        <span>${formatDate(item.createdAt)}</span>
                        ${item.category ? `<span class="bg-slate-200 dark:bg-slate-800 px-1.5 py-0.5 rounded text-indigo-300">${escapeHtml(item.category)}</span>` : ''}
                    </div>
                </div>
            </a>
            <div class="flex items-center gap-2 flex-shrink-0">
                ${item.coverImage ? `<button data-play-id="${item.id}" aria-label="Phát ${escapeHtml(item.title)}" class="play-btn w-9 h-9 rounded-lg bg-indigo-600/20 border border-indigo-500/30 hover:bg-indigo-600 hover:text-white text-indigo-400 flex items-center justify-center transition-colors sm:hidden"><i class="ph ${currentPlayingId === item.id && !isPaused ? 'ph-pause' : 'ph-play'} ml-0.5"></i></button>` : ''}
                <a href="${buildAudioPath(item)}" data-route-link class="px-3 py-1.5 bg-slate-200 dark:bg-slate-800 hover:bg-indigo-600 hover:text-white text-slate-600 dark:text-slate-300 rounded-lg text-xs font-medium transition-colors hidden sm:block">
                    Nghe ngay
                </a>
            </div>
        </div>
    `).join('');
}

export function renderTopList(items) {
    if (items.length === 0) return `<p class="text-xs text-slate-400 dark:text-slate-500 text-center py-4">Chưa có dữ liệu xếp hạng</p>`;
    return items.map((item, idx) => `
        <a href="${buildAudioPath(item)}" data-route-link data-play-id="${item.id}"
           class="top-item flex items-center gap-3 p-2.5 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-800/60 cursor-pointer transition-colors group">
            <span class="w-6 text-center font-bold text-xs ${idx === 0 ? 'text-amber-400 text-sm' : idx === 1 ? 'text-slate-600 dark:text-slate-300' : idx === 2 ? 'text-amber-600' : 'text-slate-400 dark:text-slate-500'}">#${idx + 1}</span>
            <div class="min-w-0 flex-1">
                <h4 class="text-xs font-semibold text-slate-900 dark:text-white truncate group-hover:text-indigo-400 transition-colors">${escapeHtml(item.title)}</h4>
                <p class="text-[11px] text-slate-500 dark:text-slate-400 truncate">${escapeHtml(item.author)}</p>
            </div>
            <span class="text-[11px] text-indigo-400 font-medium bg-indigo-50 dark:bg-indigo-950/50 px-2 py-0.5 rounded border border-indigo-200 dark:border-indigo-900/50 flex-shrink-0">
                ${item.plays || 0} lượt
            </span>
        </a>
    `).join('');
}

/* ---------------- Recently played (sidebar) ---------------- */

export function renderRecentlyPlayed() {
    const items = getRecentlyPlayed();
    if (items.length === 0) return '';
    return `
    <div class="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
        <h2 class="text-base font-bold text-slate-900 dark:text-white mb-3 flex items-center gap-2">
            <i class="ph ph-clock-counter-clockwise text-indigo-400"></i> Vừa nghe
        </h2>
        <div class="space-y-2">
            ${items.slice(0, 5).map(it => `
                <a href="/audio/${escapeHtml(it.slug || '')}-${escapeHtml(it.id.slice(0,6))}" data-route-link
                   class="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 hover:text-indigo-400 truncate py-1">
                   <i class="ph ph-play-circle text-slate-400 dark:text-slate-500"></i>
                   <span class="truncate">${escapeHtml(it.title)}</span>
                </a>
            `).join('')}
        </div>
    </div>`;
}

/* ---------------- Playlist "Nghe sau" (sidebar) ---------------- */

export function renderSavedForLater() {
    const items = getSavedForLater();
    if (items.length === 0) return '';
    return `
    <div class="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
        <h2 class="text-base font-bold text-slate-900 dark:text-white mb-3 flex items-center gap-2">
            <i class="ph ph-bookmark-simple text-indigo-400"></i> Nghe sau
        </h2>
        <div class="space-y-2">
            ${items.slice(0, 5).map(it => `
                <a href="/audio/${escapeHtml(it.slug || '')}-${escapeHtml(it.id.slice(0,6))}" data-route-link
                   class="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 hover:text-indigo-400 truncate py-1">
                   <i class="ph ph-bookmark-simple text-slate-400 dark:text-slate-500"></i>
                   <span class="truncate">${escapeHtml(it.title)}</span>
                </a>
            `).join('')}
        </div>
    </div>`;
}

/** Nút bookmark "Lưu nghe sau" dùng trên trang chi tiết audio */
export function renderSaveForLaterButton(item) {
    const saved = isSavedForLater(item.id);
    return `
        <button data-save-later-id="${item.id}"
            class="save-later-btn flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border transition-colors
            ${saved ? 'bg-indigo-600/20 border-indigo-500/40 text-indigo-400' : 'bg-slate-200 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-indigo-600/20 hover:text-indigo-400 hover:border-indigo-500/40'}">
            <i class="ph ${saved ? 'ph-fill ph-bookmark-simple' : 'ph-bookmark-simple'} text-lg"></i>
            <span>${saved ? 'Đã lưu' : 'Nghe sau'}</span>
        </button>`;
}

/* ---------------- Breadcrumb ---------------- */

export function renderBreadcrumb(item) {
    return `
    <nav aria-label="Breadcrumb" class="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap mb-4">
        <a href="/" data-route-link class="hover:text-indigo-400">Trang chủ</a>
        <i class="ph ph-caret-right text-[10px]"></i>
        <a href="/?category=${encodeURIComponent(item.category || '')}" data-route-link class="hover:text-indigo-400">${escapeHtml(item.category || 'Audio')}</a>
        <i class="ph ph-caret-right text-[10px]"></i>
        <span class="text-slate-400 dark:text-slate-500 truncate">${escapeHtml(item.title)}</span>
    </nav>`;
}

/* ---------------- Like button ---------------- */

function getLiked() { return safeStorage.get(LIKED_KEY, []); }
export function hasLiked(id) { return getLiked().includes(id); }
export function markLiked(id) {
    const list = getLiked();
    if (!list.includes(id)) { list.push(id); safeStorage.set(LIKED_KEY, list); }
}

export function renderLikeButton(item) {
    const liked = hasLiked(item.id);
    return `
        <button data-like-id="${item.id}" ${liked ? 'disabled' : ''}
            class="like-btn flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border transition-colors
            ${liked ? 'bg-rose-600/20 border-rose-500/40 text-rose-400 cursor-default' : 'bg-slate-200 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-rose-600/20 hover:text-rose-400 hover:border-rose-500/40'}">
            <i class="ph ${liked ? 'ph-fill ph-heart' : 'ph-heart'} text-lg"></i>
            <span>${item.likes || 0}</span>
        </button>`;
}

/* ---------------- Share buttons ---------------- */

export function renderShareButtons(item, url) {
    const encodedUrl = encodeURIComponent(url);
    const encodedTitle = encodeURIComponent(item.title);
    return `
    <div class="flex items-center gap-2">
        <a href="https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}" target="_blank" rel="noopener" aria-label="Chia sẻ Facebook"
           class="w-9 h-9 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-[#1877F2] text-slate-600 dark:text-slate-300 hover:text-white flex items-center justify-center transition-colors"><i class="ph ph-facebook-logo"></i></a>
        <a href="https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedTitle}" target="_blank" rel="noopener" aria-label="Chia sẻ Twitter/X"
           class="w-9 h-9 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-black text-slate-600 dark:text-slate-300 hover:text-white flex items-center justify-center transition-colors"><i class="ph ph-x-logo"></i></a>
        <a href="https://t.me/share/url?url=${encodedUrl}&text=${encodedTitle}" target="_blank" rel="noopener" aria-label="Chia sẻ Telegram"
           class="w-9 h-9 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-[#26A5E4] text-slate-600 dark:text-slate-300 hover:text-white flex items-center justify-center transition-colors"><i class="ph ph-telegram-logo"></i></a>
        <button data-copy-link="${escapeHtml(url)}" aria-label="Sao chép liên kết"
           class="w-9 h-9 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-indigo-600 text-slate-600 dark:text-slate-300 hover:text-white flex items-center justify-center transition-colors"><i class="ph ph-link"></i></button>
    </div>`;
}

/* ---------------- Related audios ---------------- */

export function renderRelated(items) {
    if (items.length === 0) return '';
    return `
    <div class="mt-8">
        <h2 class="text-base font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2"><i class="ph ph-list-magnifying-glass text-indigo-400"></i> Audio liên quan</h2>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            ${items.map(item => `
                <a href="${buildAudioPath(item)}" data-route-link
                   class="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 hover:border-indigo-500/40 rounded-xl p-3 flex items-center gap-3 transition-colors group">
                    <div class="w-10 h-10 rounded-lg bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center flex-shrink-0 text-indigo-400">
                        <i class="ph ph-waveform"></i>
                    </div>
                    <div class="min-w-0">
                        <h4 class="text-xs font-semibold text-slate-900 dark:text-white truncate group-hover:text-indigo-400">${escapeHtml(item.title)}</h4>
                        <p class="text-[11px] text-slate-400 dark:text-slate-500 truncate">${escapeHtml(item.author)}</p>
                    </div>
                </a>
            `).join('')}
        </div>
    </div>`;
}

/* ---------------- Gallery (field mới, optional) ---------------- */

export function renderGallery(gallery) {
    if (!gallery || gallery.length === 0) return '';
    return `
    <div class="mt-6">
        <h3 class="text-sm font-bold text-slate-900 dark:text-white mb-3 flex items-center gap-2"><i class="ph ph-images text-indigo-400"></i> Hình ảnh</h3>
        <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
            ${gallery.map(url => `
                <img src="${escapeHtml(url)}" loading="lazy" alt="" class="w-full h-28 object-cover rounded-lg border border-slate-200 dark:border-slate-800">
            `).join('')}
        </div>
    </div>`;
}

/* ---------------- FAQ (field mới, optional) ---------------- */

export function renderFaqBlock(faq) {
    if (!faq || faq.length === 0) return '';
    return `
    <div class="mt-6">
        <h3 class="text-sm font-bold text-slate-900 dark:text-white mb-3 flex items-center gap-2"><i class="ph ph-question text-indigo-400"></i> Câu hỏi thường gặp</h3>
        <div class="space-y-2">
            ${faq.map(f => `
                <details class="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-3 group">
                    <summary class="cursor-pointer text-sm font-medium text-slate-900 dark:text-white select-none">${escapeHtml(f.q)}</summary>
                    <p class="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed whitespace-pre-line">${escapeHtml(f.a)}</p>
                </details>
            `).join('')}
        </div>
    </div>`;
}

/* ---------------- SEO Article (field mới, optional) ---------------- */

export function renderSeoArticle(text) {
    if (!text) return '';
    return `
    <div class="mt-6">
        <h3 class="text-sm font-bold text-slate-900 dark:text-white mb-3 flex items-center gap-2"><i class="ph ph-article text-indigo-400"></i> Bài viết chi tiết</h3>
        <div class="prose prose-invert prose-sm max-w-none text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">${escapeHtml(text)}</div>
    </div>`;
}

/* ---------------- Series (field mới, optional) ---------------- */

export function renderSeriesBox(series, episodes, currentId) {
    if (!series) return '';
    return `
    <div class="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 mt-6">
        <h3 class="text-sm font-bold text-slate-900 dark:text-white mb-1 flex items-center gap-2"><i class="ph ph-stack text-indigo-400"></i> Series: ${escapeHtml(series.title)}</h3>
        ${series.description ? `<p class="text-xs text-slate-500 dark:text-slate-400 mb-3">${escapeHtml(series.description)}</p>` : '<div class="mb-3"></div>'}
        <div class="space-y-1.5">
            ${episodes.map(ep => `
                <a href="${buildAudioPath(ep)}" data-route-link
                   class="flex items-center gap-2 text-xs py-1.5 px-2 rounded-lg transition-colors ${ep.id === currentId ? 'bg-indigo-600/20 text-indigo-300 font-medium' : 'text-slate-500 dark:text-slate-400 hover:bg-slate-300 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'}">
                    <span class="w-5 text-center flex-shrink-0">${ep.seriesOrder ?? '•'}</span>
                    <span class="truncate">${escapeHtml(ep.title)}</span>
                </a>
            `).join('')}
        </div>
    </div>`;
}

/* ---------------- Comments (collection mới: comments) ---------------- */

/** Chỉ render phần list (không có form) — dùng lại khi realtime cập nhật để tránh mất focus form */
export function renderCommentItems(comments, { isAdmin = false } = {}) {
    if (comments.length === 0) return `<p class="text-xs text-slate-400 dark:text-slate-500 text-center py-4">Chưa có bình luận nào. Hãy là người đầu tiên!</p>`;
    return comments.map(c => `
        <div class="bg-slate-100 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 rounded-lg p-3 flex items-start justify-between gap-2">
            <div class="min-w-0">
                <div class="flex items-center gap-2">
                    <span class="text-xs font-semibold text-slate-900 dark:text-white">${escapeHtml(c.name)}</span>
                    <span class="text-[10px] text-slate-400 dark:text-slate-500">${new Date(c.createdAt).toLocaleDateString('vi-VN')}</span>
                </div>
                <p class="text-xs text-slate-600 dark:text-slate-300 mt-1 whitespace-pre-line">${escapeHtml(c.content)}</p>
            </div>
            ${isAdmin ? `<button data-delete-comment="${c.id}" aria-label="Xoá bình luận" class="text-slate-400 dark:text-slate-500 hover:text-red-400 flex-shrink-0"><i class="ph ph-trash"></i></button>` : ''}
        </div>
    `).join('');
}

export function renderComments(comments, { isAdmin = false } = {}) {
    return `
    <div class="mt-8" id="comments-section">
        <h2 class="text-base font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
            <i class="ph ph-chat-circle-text text-indigo-400"></i> Bình luận
            <span id="comments-count" class="text-xs font-normal text-slate-500 dark:text-slate-400 bg-slate-200 dark:bg-slate-800 px-2 py-0.5 rounded-full">${comments.length}</span>
        </h2>

        <form id="comment-form" class="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3 mb-4">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                    <label for="comment-name" class="sr-only">Tên của bạn</label>
                    <input id="comment-name" required maxlength="60" placeholder="Tên của bạn"
                        class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500">
                </div>
                <!-- honeypot chống bot: field ẩn, bot thường tự điền, người thật sẽ để trống -->
                <input type="text" id="comment-website" name="website" class="hidden" tabindex="-1" autocomplete="off">
            </div>
            <div>
                <label for="comment-content" class="sr-only">Nội dung bình luận</label>
                <textarea id="comment-content" required maxlength="1000" rows="3" placeholder="Viết bình luận của bạn..."
                    class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"></textarea>
            </div>
            <div class="flex items-center justify-between">
                <p id="comment-msg" class="text-[11px] text-red-400 hidden"></p>
                <button type="submit" class="ml-auto bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-1.5 rounded-lg text-xs font-medium">Gửi bình luận</button>
            </div>
        </form>

        <div id="comments-list" class="space-y-3">${renderCommentItems(comments, { isAdmin })}</div>
    </div>`;
}

/* ---------------- Trang chi tiết 1 audio (đầy đủ) ---------------- */

export function renderAudioDetail(item, { relatedHtml, affiliateHtml, shareUrl, seriesHtml = '', commentsHtml = '' }) {
    const resume = getSavedProgress(item.id);
    return `
    <div class="space-y-6">
        ${renderBreadcrumb(item)}

        <div class="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
            ${item.coverImage ? `<img src="${escapeHtml(item.coverImage)}" alt="${escapeHtml(item.title)}" class="w-full h-48 sm:h-64 object-cover rounded-xl mb-5 border border-slate-200 dark:border-slate-800">` : ''}

            <div class="flex items-start justify-between gap-4 flex-wrap">
                <div>
                    <span class="inline-block text-[11px] font-medium text-indigo-300 bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-900/50 px-2 py-0.5 rounded mb-2">${escapeHtml(item.category || 'Audio')}</span>
                    ${item.status === 'draft' ? `<span class="inline-block text-[11px] font-medium text-amber-400 bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 rounded mb-2 ml-1">Bản nháp</span>` : ''}
                    <h1 class="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">${escapeHtml(item.title)}</h1>
                    <p class="text-sm text-slate-500 dark:text-slate-400 mt-1">${escapeHtml(item.author)} • ${formatDate(item.createdAt)} • ${item.plays || 0} lượt nghe</p>
                </div>
            </div>

            <div class="flex items-center gap-3 mt-4 flex-wrap">
                <button data-play-id="${item.id}" data-resume="${resume ? resume.time : ''}"
                    class="play-btn-detail bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-2.5 rounded-lg text-sm font-medium flex items-center gap-2 transition-colors">
                    <i class="ph ph-play text-lg"></i> ${resume ? `Tiếp tục từ đâu đã dừng` : 'Nghe ngay'}
                </button>
                ${renderLikeButton(item)}
                ${renderSaveForLaterButton(item)}
                ${renderShareButtons(item, shareUrl)}
            </div>

            ${item.tags && item.tags.length ? `
            <div class="flex flex-wrap gap-2 mt-4">
                ${item.tags.map(t => `<span class="text-[11px] bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-1 rounded-md"># ${escapeHtml(t)}</span>`).join('')}
            </div>` : ''}

            <div class="prose prose-invert prose-sm max-w-none mt-6 text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                ${escapeHtml(item.description || '')}
            </div>

            ${item.transcript ? `
            <details class="mt-6 group">
                <summary class="cursor-pointer text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2 select-none">
                    <i class="ph ph-file-text text-indigo-400"></i> Xem Transcript (bản ghi lời)
                </summary>
                <div class="mt-3 text-xs text-slate-500 dark:text-slate-400 leading-relaxed whitespace-pre-line bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-4 max-h-96 overflow-y-auto">${escapeHtml(item.transcript)}</div>
            </details>` : ''}

            ${renderGallery(item.gallery)}
            ${renderSeoArticle(item.seoArticle)}
            ${renderFaqBlock(item.faq)}
        </div>

        ${seriesHtml}
        ${affiliateHtml}
        ${relatedHtml}
        ${commentsHtml}
    </div>`;
}

/* ---------------- Modal xác nhận "Tiếp tục nghe?" ---------------- */

export function renderResumePrompt(minutes) {
    return `
    <div id="resume-toast" class="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 bg-white dark:bg-slate-900 border border-indigo-500/40 shadow-2xl rounded-xl px-4 py-3 flex items-center gap-3 text-sm text-slate-900 dark:text-white">
        <i class="ph ph-clock-clockwise text-indigo-400 text-lg"></i>
        <span>Tiếp tục từ phút ${minutes}?</span>
        <button data-resume-yes class="bg-indigo-600 hover:bg-indigo-500 px-3 py-1 rounded-lg text-xs font-medium">Tiếp tục</button>
        <button data-resume-no class="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white text-xs">Nghe lại từ đầu</button>
    </div>`;
}

/* ---------------- Subscribe box ---------------- */

export function renderSubscribeBox() {
    return `
    <div class="bg-gradient-to-br from-indigo-50 dark:from-indigo-950/40 to-slate-100 dark:to-slate-900/60 border border-indigo-200 dark:border-indigo-900/40 rounded-2xl p-5">
        <div class="flex items-center gap-2 font-semibold text-slate-900 dark:text-white mb-2">
            <i class="ph ph-envelope-simple-open text-indigo-400 text-lg"></i>
            <span>Nhận audio mới qua Email</span>
        </div>
        <p class="text-xs text-slate-500 dark:text-slate-400 mb-3">Đăng ký để không bỏ lỡ audio mới về văn hóa, ẩm thực.</p>
        <form id="subscribe-form" class="flex gap-2">
            <label for="subscribe-email" class="sr-only">Email của bạn</label>
            <input id="subscribe-email" type="email" required placeholder="email@cua-ban.com"
                class="flex-1 min-w-0 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500">
            <button type="submit" class="bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-2 rounded-lg text-xs font-medium flex-shrink-0">Đăng ký</button>
        </form>
        <p id="subscribe-msg" class="text-[11px] mt-2 hidden"></p>
    </div>`;
}

/* ---------------- SEO Preview (dùng trong modal đăng bài) ---------------- */

export function renderSeoPreview({ title, desc, url, image }) {
    const t = title || 'Tiêu đề audio sẽ hiện ở đây';
    const d = truncate(desc || 'Mô tả sẽ hiện ở đây khi bạn nhập nội dung...', 160);
    const u = url || 'your-domain.com/audio/...';
    return `
    <div class="space-y-3">
        <div>
            <p class="text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase mb-1">Google Search</p>
            <div class="bg-white rounded-lg p-3">
                <p class="text-[13px] text-[#1a0dab] leading-tight truncate">${escapeHtml(t)}</p>
                <p class="text-[11px] text-[#006621] mt-0.5">${escapeHtml(u)}</p>
                <p class="text-[12px] text-[#545454] mt-1 leading-snug">${escapeHtml(d)}</p>
            </div>
        </div>
        <div>
            <p class="text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase mb-1">Facebook / Twitter</p>
            <div class="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                ${image ? `<img src="${escapeHtml(image)}" alt="" class="w-full h-32 object-cover">` : `<div class="w-full h-32 bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-slate-400 dark:text-slate-600 text-xs">Chưa có ảnh cover</div>`}
                <div class="p-2.5">
                    <p class="text-[10px] text-slate-400 dark:text-slate-500 uppercase">${escapeHtml(u.split('/')[0])}</p>
                    <p class="text-xs font-semibold text-slate-900 dark:text-white truncate mt-0.5">${escapeHtml(t)}</p>
                    <p class="text-[11px] text-slate-500 dark:text-slate-400 truncate">${escapeHtml(d)}</p>
                </div>
            </div>
        </div>
    </div>`;
}

/* ---------------- Dashboard admin ---------------- */

export function renderDashboard({ totalAudios, totalPlays, totalClicks, topAudio, topAffiliate, draftCount = 0 }) {
    return `
    <div class="grid grid-cols-2 lg:grid-cols-5 gap-4">
        ${[
            { label: 'Tổng số audio', value: totalAudios, icon: 'ph-waveform' },
            { label: 'Đang nháp', value: draftCount, icon: 'ph-eye-slash' },
            { label: 'Tổng lượt nghe', value: totalPlays, icon: 'ph-headphones' },
            { label: 'Tổng click affiliate', value: totalClicks, icon: 'ph-cursor-click' },
            { label: 'Audio hot nhất', value: topAudio ? topAudio.title : '—', icon: 'ph-fire', small: true },
        ].map(c => `
            <div class="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                <i class="ph ${c.icon} text-indigo-400 text-xl"></i>
                <p class="${c.small ? 'text-xs' : 'text-2xl'} font-bold text-slate-900 dark:text-white mt-2 truncate">${escapeHtml(String(c.value ?? '—'))}</p>
                <p class="text-[11px] text-slate-400 dark:text-slate-500 mt-1">${c.label}</p>
            </div>
        `).join('')}
    </div>
    <div class="mt-4 bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
        <h3 class="text-sm font-bold text-slate-900 dark:text-white mb-2">Đối tác affiliate được click nhiều nhất</h3>
        <p class="text-xs text-slate-500 dark:text-slate-400">${topAffiliate ? `${escapeHtml(topAffiliate.name)} — ${topAffiliate.clicks || 0} lượt click` : 'Chưa có dữ liệu'}</p>
    </div>`;
}
