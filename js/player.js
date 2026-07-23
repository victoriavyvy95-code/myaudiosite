// js/player.js
// Toàn bộ logic phát audio, giữ nguyên hành vi gốc (sticky player chạy xuyên trang)
// + thêm: lưu currentTime vào localStorage (Continue Listening) và Recently Played.

import { db, APP_ID } from './firebase-config.js';
import { doc, updateDoc, increment } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";
import { formatTime, safeStorage } from './helpers.js';

const RECENT_KEY = 'audiohub_recent';
const PROGRESS_PREFIX = 'audiohub_progress_';
const MAX_RECENT = 10;

export const audioEl = new Audio();
export let currentPlayingId = null;
export let currentItem = null;

let onStateChange = () => {}; // callback UI đăng ký để re-render khi play/pause đổi

export function onPlayerStateChange(cb) { onStateChange = cb; }

function audiosCol() {
    return doc(db, 'artifacts', APP_ID, 'public', 'data', 'audios', 'placeholder').parent;
}

/** Lưu tiến trình nghe của 1 audio */
function saveProgress(id, time) {
    if (!id || !time) return;
    safeStorage.set(PROGRESS_PREFIX + id, { time, savedAt: Date.now() });
}

export function getSavedProgress(id) {
    return safeStorage.get(PROGRESS_PREFIX + id, null);
}

function pushRecent(item) {
    const list = safeStorage.get(RECENT_KEY, []);
    const filtered = list.filter(x => x.id !== item.id);
    filtered.unshift({ id: item.id, title: item.title, author: item.author, slug: item.slug, playedAt: Date.now() });
    safeStorage.set(RECENT_KEY, filtered.slice(0, MAX_RECENT));
}

export function getRecentlyPlayed() {
    return safeStorage.get(RECENT_KEY, []);
}

/* ---------- Playlist "Lưu nghe sau" (mới, độc lập với Recently Played) ---------- */
const SAVED_KEY = 'audiohub_saved_for_later';

export function getSavedForLater() {
    return safeStorage.get(SAVED_KEY, []);
}

export function isSavedForLater(id) {
    return getSavedForLater().some(x => x.id === id);
}

/** Thêm/bỏ 1 audio khỏi playlist "nghe sau". Trả về true nếu vừa được thêm (false nếu vừa bị bỏ). */
export function toggleSavedForLater(item) {
    const list = getSavedForLater();
    const idx = list.findIndex(x => x.id === item.id);
    if (idx >= 0) {
        list.splice(idx, 1);
        safeStorage.set(SAVED_KEY, list);
        return false;
    }
    list.unshift({ id: item.id, title: item.title, author: item.author, slug: item.slug, savedAt: Date.now() });
    safeStorage.set(SAVED_KEY, list);
    return true;
}

/**
 * Phát 1 audio. resumeFrom (giây) optional để tua tới vị trí đã lưu.
 */
export async function playAudio(item, { resumeFrom = null } = {}) {
    if (currentPlayingId === item.id) {
        togglePlay();
        return;
    }

    // Lưu tiến trình bài cũ trước khi chuyển bài
    if (currentPlayingId && audioEl.currentTime > 5) {
        saveProgress(currentPlayingId, audioEl.currentTime);
    }

    currentPlayingId = item.id;
    currentItem = item;
    audioEl.src = item.url;

    audioEl.addEventListener('loadedmetadata', function onMeta() {
        if (resumeFrom && resumeFrom > 0 && resumeFrom < audioEl.duration - 5) {
            audioEl.currentTime = resumeFrom;
        }
        audioEl.removeEventListener('loadedmetadata', onMeta);
    });

    try {
        await audioEl.play();
    } catch (e) {
        console.error('Không thể phát audio:', e);
        alert('Không thể phát file audio này. Vui lòng kiểm tra lại đường dẫn URL.');
        return;
    }

    pushRecent(item);

    // Tăng lượt nghe trên Firestore
    try {
        const ref = doc(db, 'artifacts', APP_ID, 'public', 'data', 'audios', item.id);
        await updateDoc(ref, { plays: increment(1) });
    } catch (err) {
        console.error('Không thể cập nhật lượt nghe:', err);
    }

    onStateChange();
}

export function togglePlay() {
    if (audioEl.paused) audioEl.play(); else audioEl.pause();
}

export function skipTime(sec) {
    if (audioEl) audioEl.currentTime += sec;
}

export function setVolume(v) { audioEl.volume = v; }
export function setPlaybackRate(r) { audioEl.playbackRate = r; }

// Lưu tiến trình định kỳ (mỗi 10s) để không mất khi tab bị đóng đột ngột
setInterval(() => {
    if (currentPlayingId && !audioEl.paused) {
        saveProgress(currentPlayingId, audioEl.currentTime);
    }
}, 10000);

window.addEventListener('beforeunload', () => {
    if (currentPlayingId && audioEl.currentTime > 5) {
        saveProgress(currentPlayingId, audioEl.currentTime);
    }
});

audioEl.addEventListener('play', () => onStateChange());
audioEl.addEventListener('pause', () => onStateChange());
audioEl.addEventListener('ended', () => {
    if (currentPlayingId) saveProgress(currentPlayingId, 0);
    onStateChange();
});

export { formatTime };
