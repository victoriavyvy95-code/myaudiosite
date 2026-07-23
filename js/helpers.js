// js/helpers.js
// Các hàm tiện ích dùng chung toàn app. Không phụ thuộc Firebase.

/** Chuyển tiêu đề tiếng Việt có dấu -> slug không dấu, chuẩn URL */
export function slugify(str) {
    if (!str) return '';
    const from = "àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ";
    const to   = "aaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyyd";
    let s = str.toLowerCase().trim();
    for (let i = 0; i < from.length; i++) {
        s = s.replace(new RegExp(from[i], 'g'), to[i]);
    }
    return s
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '') // dọn dấu còn sót
        .replace(/[^a-z0-9\s-]/g, '')
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '');
}

/** Sinh id ngắn để nối vào slug, tránh trùng URL khi 2 audio cùng tên */
export function shortId(id) {
    return (id || '').slice(0, 6);
}

export function buildAudioPath(item) {
    const slug = item.slug || slugify(item.title);
    return `/audio/${slug}-${shortId(item.id)}`;
}

export function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}

/** Rút gọn text dài để làm meta description (giữ nguyên bản gốc cho hiển thị) */
export function truncate(str, maxLen = 160) {
    if (!str) return '';
    const clean = str.replace(/\s+/g, ' ').trim();
    if (clean.length <= maxLen) return clean;
    return clean.slice(0, maxLen - 1).trim() + '…';
}

export function formatTime(seconds) {
    if (!isFinite(seconds)) return '00:00';
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

export function formatDate(isoStr) {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
}

export function debounce(fn, wait = 250) {
    let t;
    return (...args) => {
        clearTimeout(t);
        t = setTimeout(() => fn(...args), wait);
    };
}

/** Parse textarea Gallery: mỗi dòng 1 URL ảnh -> mảng URL */
export function parseGalleryText(text) {
    if (!text) return [];
    return text.split('\n').map(l => l.trim()).filter(Boolean);
}

/** Parse textarea FAQ theo format:
 *  Q: câu hỏi
 *  A: câu trả lời
 *  (dòng trống ngăn cách các cặp) -> [{q,a}] */
export function parseFaqText(text) {
    if (!text) return [];
    const blocks = text.split(/\n\s*\n/).map(b => b.trim()).filter(Boolean);
    const out = [];
    for (const block of blocks) {
        const qMatch = block.match(/Q:\s*(.+)/i);
        const aMatch = block.match(/A:\s*([\s\S]+)/i);
        if (qMatch && aMatch) {
            out.push({ q: qMatch[1].trim(), a: aMatch[1].trim() });
        }
    }
    return out;
}

/** Chuyển mảng {q,a} ngược lại thành text để hiển thị khi sửa (nếu cần dùng sau) */
export function faqToText(faq) {
    if (!faq || !faq.length) return '';
    return faq.map(f => `Q: ${f.q}\nA: ${f.a}`).join('\n\n');
}

/** Parse ô "Affiliate cho audio này": "agoda, klook, shopee" -> [{partnerId, order}] theo thứ tự nhập */
export function parseAffiliateOrderText(text) {
    if (!text) return [];
    return text.split(',').map(s => s.trim()).filter(Boolean).map((partnerId, idx) => ({ partnerId, order: idx }));
}
export function affiliateRefsToText(refs) {
    if (!refs || !refs.length) return '';
    return [...refs].sort((a, b) => a.order - b.order).map(r => r.partnerId).join(', ');
}

/** localStorage an toàn (không throw nếu bị chặn/disabled) */
export const safeStorage = {
    get(key, fallback = null) {
        try {
            const v = localStorage.getItem(key);
            return v === null ? fallback : JSON.parse(v);
        } catch { return fallback; }
    },
    set(key, value) {
        try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ }
    },
    remove(key) {
        try { localStorage.removeItem(key); } catch { /* ignore */ }
    }
};
