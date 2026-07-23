// js/seo.js
// Cập nhật <head> động theo từng trang (danh sách / chi tiết audio).
// Vì đây là SPA client-side, Google (Googlebot mới) vẫn render JS được,
// nhưng để tối ưu hơn nữa bạn nên cân nhắc prerender/SSR sau này (ghi trong README).

import { truncate, escapeHtml } from './helpers.js';

const SITE_NAME = "AudioHub";
const SITE_URL = "https://your-domain.com"; // ⚠️ THAY bằng domain thật khi deploy

function setMeta(nameOrProp, content, isProperty = false) {
    const attr = isProperty ? 'property' : 'name';
    let el = document.head.querySelector(`meta[${attr}="${nameOrProp}"]`);
    if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, nameOrProp);
        document.head.appendChild(el);
    }
    el.setAttribute('content', content);
}

function setCanonical(url) {
    let el = document.head.querySelector('link[rel="canonical"]');
    if (!el) {
        el = document.createElement('link');
        el.setAttribute('rel', 'canonical');
        document.head.appendChild(el);
    }
    el.setAttribute('href', url);
}

function setJsonLd(id, dataObj) {
    let el = document.getElementById(id);
    if (!el) {
        el = document.createElement('script');
        el.type = 'application/ld+json';
        el.id = id;
        document.head.appendChild(el);
    }
    el.textContent = JSON.stringify(dataObj);
}

/** Trang danh sách (trang chủ) */
export function applyHomeSeo() {
    const title = `${SITE_NAME} - Nghe Podcast & Audio dài về văn hóa, ẩm thực`;
    const desc = "Kho audio dài chất lượng: văn hóa, ẩm thực, du lịch, lịch sử. Nghe miễn phí, không giới hạn.";
    document.title = title;
    setMeta('description', desc);
    setMeta('keywords', 'audio, podcast, văn hóa, ẩm thực, du lịch, nghe audio dài');
    setMeta('robots', 'index, follow');
    setCanonical(SITE_URL + '/');
    setMeta('og:title', title, true);
    setMeta('og:description', desc, true);
    setMeta('og:type', 'website', true);
    setMeta('og:url', SITE_URL + '/', true);
    setMeta('og:site_name', SITE_NAME, true);
    setMeta('twitter:card', 'summary_large_image');
    setMeta('twitter:title', title);
    setMeta('twitter:description', desc);

    setJsonLd('ld-website', {
        "@context": "https://schema.org",
        "@type": "WebSite",
        "name": SITE_NAME,
        "url": SITE_URL,
        "potentialAction": {
            "@type": "SearchAction",
            "target": `${SITE_URL}/?q={search_term_string}`,
            "query-input": "required name=search_term_string"
        }
    });
}

/** Trang chi tiết 1 audio */
export function applyAudioSeo(item, path) {
    // metaTitle/metaDescription/ogImage/canonicalUrl là field MỚI, optional (admin có thể override).
    // Nếu không nhập, giữ nguyên hành vi tự sinh như cũ.
    const title = item.metaTitle ? `${item.metaTitle} | ${SITE_NAME}` : `${item.title} - ${item.author} | ${SITE_NAME}`;
    const desc = truncate(item.metaDescription || item.description || item.title, 160);
    const url = item.canonicalUrl || (SITE_URL + path);
    const image = item.ogImage || item.coverImage || (SITE_URL + '/og-default.jpg');

    document.title = title;
    setMeta('description', desc);
    setMeta('keywords', (item.tags || []).join(', '));
    setMeta('robots', 'index, follow');
    setCanonical(url);

    setMeta('og:title', item.title, true);
    setMeta('og:description', desc, true);
    setMeta('og:type', 'music.song', true);
    setMeta('og:url', url, true);
    setMeta('og:site_name', SITE_NAME, true);
    setMeta('og:image', image, true);

    setMeta('twitter:card', 'summary_large_image');
    setMeta('twitter:title', item.title);
    setMeta('twitter:description', desc);
    setMeta('twitter:image', image);

    setJsonLd('ld-audio', {
        "@context": "https://schema.org",
        "@type": "AudioObject",
        "name": item.title,
        "description": desc,
        "contentUrl": item.url,
        "uploadDate": item.createdAt,
        "author": { "@type": "Person", "name": item.author },
        "genre": item.category,
        "keywords": (item.tags || []).join(', '),
        ...(item.coverImage ? { "thumbnailUrl": item.coverImage } : {})
    });

    // FAQPage schema: chỉ thêm nếu audio có khai báo FAQ (field mới, optional)
    const faqSchemaEl = document.getElementById('ld-faq');
    if (item.faq && item.faq.length) {
        setJsonLd('ld-faq', {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            "mainEntity": item.faq.map(f => ({
                "@type": "Question",
                "name": f.q,
                "acceptedAnswer": { "@type": "Answer", "text": f.a }
            }))
        });
    } else if (faqSchemaEl) {
        faqSchemaEl.remove(); // dọn schema FAQ cũ khi chuyển sang audio không có FAQ
    }

    setJsonLd('ld-breadcrumb', {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
            { "@type": "ListItem", "position": 1, "name": "Trang chủ", "item": SITE_URL + '/' },
            { "@type": "ListItem", "position": 2, "name": item.category || 'Audio', "item": `${SITE_URL}/?category=${encodeURIComponent(item.category || '')}` },
            { "@type": "ListItem", "position": 3, "name": item.title, "item": url }
        ]
    });
}

export { SITE_URL, SITE_NAME };
