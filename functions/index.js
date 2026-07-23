// functions/index.js
// TÙY CHỌN NÂNG CAO: Cloud Function sinh sitemap.xml động từ dữ liệu Firestore.
// Cần gói Firebase Blaze (pay-as-you-go, có free tier rộng) để deploy Functions.
//
// Cài đặt:
//   cd functions && npm install firebase-admin firebase-functions
//   firebase deploy --only functions
//
// Sau khi deploy, truy cập: https://your-domain.com/sitemap.xml
// (đã có rewrite sẵn bên dưới hoặc tự thêm vào firebase.json hosting.rewrites)

const { onRequest } = require('firebase-functions/v2/https');
const admin = require('firebase-admin');
admin.initializeApp();

const APP_ID = 'audiohub';
const SITE_URL = 'https://your-domain.com'; // ⚠️ thay domain thật

function slugify(str) {
    return (str || '')
        .toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/[^a-z0-9\s-]/g, '')
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-');
}

exports.sitemap = onRequest(async (req, res) => {
    try {
        const db = admin.firestore();
        const snap = await db.collection('artifacts').doc(APP_ID)
            .collection('public').doc('data').collection('audios').get();

        const urls = [`${SITE_URL}/`];
        snap.forEach(doc => {
            const d = doc.data();
            const slug = d.slug || slugify(d.title);
            urls.push(`${SITE_URL}/audio/${slug}-${doc.id.slice(0, 6)}`);
        });

        const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url><loc>${u}</loc></url>`).join('\n')}
</urlset>`;

        res.set('Content-Type', 'application/xml');
        res.status(200).send(xml);
    } catch (err) {
        console.error(err);
        res.status(500).send('Lỗi sinh sitemap');
    }
});

/**
 * (Tùy chọn) Redirect 302 thật cho /go/{partner} qua server, thay vì client-side.
 * Nếu dùng hàm này, thêm rewrite trong firebase.json:
 *   { "source": "/go/:partner", "function": "goRedirect" }
 * và XÓA phần xử lý "/go/" phía client trong js/app.js để tránh chạy 2 lần.
 */
exports.goRedirect = onRequest(async (req, res) => {
    try {
        const partner = req.path.replace('/go/', '').split('/')[0];
        const db = admin.firestore();
        const ref = db.collection('artifacts').doc(APP_ID)
            .collection('public').doc('data').collection('affiliates').doc(partner);
        const doc = await ref.get();
        if (!doc.exists || !doc.data().destinationUrl) {
            res.redirect(302, '/');
            return;
        }
        await ref.update({ clicks: admin.firestore.FieldValue.increment(1) });
        await db.collection('artifacts').doc(APP_ID)
            .collection('public').doc('data').collection('affiliate_clicks').add({
                partner, audioId: req.query.from || null, ts: new Date().toISOString()
            });
        res.redirect(302, doc.data().destinationUrl);
    } catch (err) {
        console.error(err);
        res.redirect(302, '/');
    }
});
