// js/affiliate.js
// Quản lý các đối tác affiliate (Agoda, Klook, Shopee, TikTok Shop...),
// hiển thị block "Dịch vụ liên quan", ghi lượt click, và xử lý route /go/{partner}.
//
// Dữ liệu đối tác nằm ở Firestore collection "affiliates" (KHÔNG hardcode link trong code),
// admin quản lý qua Dashboard (xem js/ui.js -> renderDashboard).

import { db, APP_ID } from './firebase-config.js';
import { collection, doc, getDoc, getDocs, addDoc, updateDoc, increment, setDoc } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";
import { escapeHtml } from './helpers.js';

const affiliatesCol = () => collection(db, 'artifacts', APP_ID, 'public', 'data', 'affiliates');
const clicksCol = () => collection(db, 'artifacts', APP_ID, 'public', 'data', 'affiliate_clicks');

let affiliatesCache = [];

/** Gọi 1 lần khi app khởi động để cache danh sách đối tác (đọc là public, không cần đăng nhập) */
export async function loadAffiliates() {
    try {
        const snap = await getDocs(affiliatesCol());
        affiliatesCache = [];
        snap.forEach(d => affiliatesCache.push({ id: d.id, ...d.data() }));
    } catch (err) {
        console.error('Không tải được danh sách affiliate:', err);
    }
    return affiliatesCache;
}

export function getAffiliatesCache() {
    return affiliatesCache;
}

/**
 * Render block "Dịch vụ liên quan" bên dưới 1 audio.
 * affiliateRefs: field MỚI, optional -> [{partnerId, order}] do admin chọn riêng cho audio này.
 * Nếu audio KHÔNG có affiliateRefs (dữ liệu cũ, hoặc admin không chọn) -> giữ nguyên hành vi cũ:
 * hiển thị toàn bộ affiliate đang active, theo thứ tự mặc định.
 */
export function renderAffiliateBlock(audioId, affiliateRefs = null) {
    let active;
    if (affiliateRefs && affiliateRefs.length) {
        const order = new Map(affiliateRefs.map(r => [r.partnerId, r.order]));
        active = affiliatesCache
            .filter(a => a.active !== false && order.has(a.id))
            .sort((a, b) => order.get(a.id) - order.get(b.id));
    } else {
        active = affiliatesCache.filter(a => a.active !== false);
    }
    if (active.length === 0) return '';

    return `
    <div class="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 mt-6">
        <h3 class="text-sm font-bold text-slate-900 dark:text-white mb-3 flex items-center gap-2">
            <i class="ph ph-suitcase text-indigo-400"></i> Dịch vụ liên quan
        </h3>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
            ${active.map(a => `
                <a href="/go/${escapeHtml(a.id)}${audioId ? `?from=${escapeHtml(audioId)}` : ''}"
                   data-affiliate-link="${escapeHtml(a.id)}"
                   data-audio-id="${escapeHtml(audioId || '')}"
                   class="affiliate-link flex flex-col items-center gap-2 bg-slate-50 dark:bg-slate-950 hover:bg-indigo-600/20 border border-slate-200 dark:border-slate-800 hover:border-indigo-500/50 rounded-xl p-3 text-center transition-colors group">
                    <i class="ph ${escapeHtml(a.icon || 'ph-storefront')} text-2xl text-indigo-400 group-hover:text-indigo-300"></i>
                    <span class="text-xs font-medium text-slate-600 dark:text-slate-300 group-hover:text-slate-900 dark:group-hover:text-white">${escapeHtml(a.name)}</span>
                </a>
            `).join('')}
        </div>
        <p class="text-[11px] text-slate-400 dark:text-slate-500 mt-3">* Một số liên kết trên là liên kết tiếp thị liên kết (affiliate). Chúng tôi có thể nhận hoa hồng khi bạn đặt dịch vụ qua các liên kết này, không phát sinh thêm chi phí cho bạn.</p>
    </div>`;
}

/**
 * Gắn sự kiện click cho toàn bộ .affiliate-link trong document (event delegation),
 * chặn hành vi mặc định, ghi log Firestore rồi mới điều hướng.
 * Gọi hàm này 1 lần lúc khởi tạo app (không cần gọi lại sau mỗi render nhờ delegation).
 */
export function bindAffiliateClicks() {
    document.addEventListener('click', async (e) => {
        const link = e.target.closest('.affiliate-link');
        if (!link) return;
        e.preventDefault();
        const partner = link.dataset.affiliateLink;
        const audioId = link.dataset.audioId || null;
        await goToAffiliate(partner, audioId);
    });
}

/** Ghi log + điều hướng sang link đối tác. Dùng chung cho click trực tiếp và route /go/{partner}. */
export async function goToAffiliate(partnerId, audioId = null) {
    let target = affiliatesCache.find(a => a.id === partnerId);

    // Nếu cache trống (vd người dùng vào thẳng URL /go/xxx trước khi cache load xong)
    if (!target) {
        try {
            const snap = await getDoc(doc(affiliatesCol(), partnerId));
            if (snap.exists()) target = { id: snap.id, ...snap.data() };
        } catch (err) { console.error(err); }
    }

    if (!target || !target.destinationUrl) {
        alert('Đối tác này hiện chưa cấu hình liên kết. Vui lòng thử lại sau.');
        history.pushState({}, '', '/');
        window.dispatchEvent(new Event('popstate'));
        return;
    }

    // Ghi nhận lượt click (không chặn redirect nếu lỗi mạng)
    try {
        await addDoc(clicksCol(), {
            partner: partnerId,
            audioId: audioId || null,
            ts: new Date().toISOString(),
            referrer: document.referrer || null
        });
        await updateDoc(doc(affiliatesCol(), partnerId), { clicks: increment(1) }).catch(async () => {
            // Nếu field clicks chưa tồn tại, tạo mới
            await setDoc(doc(affiliatesCol(), partnerId), { clicks: 1 }, { merge: true });
        });
    } catch (err) {
        console.error('Không ghi được lượt click affiliate:', err);
    }

    // Redirect (client-side). Xem sitemap-function/README nếu muốn nâng cấp thành 302 server thật.
    window.location.href = target.destinationUrl;
}
