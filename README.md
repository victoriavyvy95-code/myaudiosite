# AudioHub — Hướng dẫn triển khai

> **Cập nhật gần nhất (đợt 2):** bổ sung Affiliate theo từng audio, Series, Draft/Publish,
> Cover Image, Gallery, FAQ, SEO Article, Slug sửa tay, Meta/OG/Canonical override, SEO Preview,
> Playlist "Nghe sau", Bình luận, Dark/Light mode. Toàn bộ đều là **bổ sung**, không sửa/xoá
> hành vi hay dữ liệu cũ. Xem chi tiết ở mục "ĐỢT CẬP NHẬT 2" bên dưới, phần hướng dẫn deploy
> gốc giữ nguyên ở các mục còn lại của file này.

---

## 🆕 ĐỢT CẬP NHẬT 2 — Chi tiết thay đổi

### File đã sửa (đợt 2)
- `index.html` — thêm field mới vào form đăng bài (slug, status, cover, gallery, series, affiliate riêng, FAQ, SEO article, meta override, SEO preview container), thêm nút toggle Dark/Light, **chuyển toàn bộ class Tailwind màu sang cặp `light dark:...`** (mặc định vẫn hiển thị y hệt giao diện dark cũ).
- `js/helpers.js` — thêm `parseGalleryText`, `parseFaqText`, `faqToText`, `parseAffiliateOrderText`, `affiliateRefsToText`.
- `js/seo.js` — `applyAudioSeo` hỗ trợ override (`metaTitle`, `metaDescription`, `ogImage`, `canonicalUrl`), thêm `thumbnailUrl` vào AudioObject, thêm FAQPage JSON-LD.
- `js/affiliate.js` — `renderAffiliateBlock` nhận thêm `affiliateRefs` để hiển thị affiliate riêng theo từng audio (fallback về danh sách chung nếu không có — audio cũ không bị ảnh hưởng); chuyển class sang dark/light.
- `js/player.js` — thêm `getSavedForLater`, `isSavedForLater`, `toggleSavedForLater` (Playlist "Nghe sau", độc lập với Recently Played).
- `js/ui.js` — thêm rất nhiều hàm render mới (xem bên dưới); chuyển toàn bộ class sang dark/light.
- `js/app.js` — thêm routing/logic cho series, comments, draft, theme toggle, SEO preview live, affiliate riêng theo audio; chuyển vài class động (filter button) sang dark/light.
- `firestore.rules` — thêm rule cho 2 collection mới `series`, `comments` (không sửa rule cũ).

### Chức năng mới (đợt 2)
| Chức năng | Ghi chú |
|---|---|
| Affiliate riêng theo từng audio | Field `audio.affiliateRefs`. Admin nhập ID đối tác cách nhau bởi dấu phẩy theo đúng thứ tự hiển thị. Để trống = hiện toàn bộ affiliate đang bật (hành vi cũ). |
| Series | Collection mới `series`. Admin gõ tên series trong form — tự tạo nếu chưa có, tự dùng lại nếu đã tồn tại (so khớp theo slug). Trang chi tiết hiện box "Series" liệt kê các tập theo `seriesOrder`. |
| Draft / Publish | Field `audio.status` (`published`/`draft`, mặc định `published`). Audio cũ không có field này vẫn hiển thị bình thường (coi như published). Admin thấy cả bài nháp kèm badge "Nháp"; người dùng thường không thấy. |
| Cover Image | Field `audio.coverImage`. Dùng cho danh sách, chi tiết, OG, Twitter, JSON-LD `thumbnailUrl`. |
| Gallery | Field `audio.gallery` (mảng URL). Admin nhập mỗi dòng 1 URL. |
| FAQ + FAQPage Schema | Field `audio.faq` (mảng `{q,a}`). Admin nhập theo format `Q: ... / A: ...`, mỗi cặp cách nhau 1 dòng trống. |
| SEO Article | Field `audio.seoArticle` — nội dung dài bổ sung cuối trang chi tiết, tăng khả năng lên Google Discover. |
| Slug sửa tay | Vẫn tự sinh từ tiêu đề, nhưng admin có thể sửa trước khi đăng (input không tự ghi đè nếu đã sửa tay). |
| Meta Title/Description/OG Image/Canonical override | Field `audio.metaTitle`, `metaDescription`, `ogImage`, `canonicalUrl` — đều optional, để trống thì tự sinh như cũ. |
| SEO Preview | Xem trước Google/Facebook/Twitter ngay trong modal đăng bài, cập nhật trực tiếp khi gõ. |
| Playlist "Nghe sau" | localStorage, nút bookmark trên trang chi tiết + danh sách trong sidebar trang chủ. |
| Bình luận | Collection mới `comments`. Chống spam cơ bản: honeypot field ẩn + rate-limit 30 giây/audio (localStorage). Admin xoá được bình luận. |
| Dark/Light mode | Nút trên header, mặc định **dark**, lưu lựa chọn vào `localStorage`. |
| Dashboard | Thêm thẻ "Đang nháp" (đếm audio có `status = draft`). |

### Field Database mới (trên collection `audios` đã có sẵn — tất cả optional)
`coverImage`, `gallery[]`, `faq[]` (`{q,a}`), `seoArticle`, `metaTitle`, `metaDescription`, `ogImage`, `canonicalUrl`, `seriesId`, `seriesOrder`, `status`, `affiliateRefs[]` (`{partnerId, order}`)

### Collection mới
- `series` — `{ title, slug, description?, coverImage?, createdAt }`
- `comments` — `{ audioId, name, content, createdAt }`

### Cần cấu hình thủ công
- Deploy lại `firestore.rules` sau khi cập nhật: `firebase deploy --only firestore:rules`
- Không cần tạo gì thêm thủ công trong Firestore Console — `series` sẽ tự tạo khi admin đăng audio đầu tiên có tên series mới.

### Giới hạn đã biết (đã cân nhắc, chưa xử lý — để phiên bản sau)
- **Draft hiện chỉ ẩn ở giao diện (lọc phía client)**, chưa ẩn ở tầng Firestore Rules — vì bạn yêu cầu không sửa Rules cũ nếu đang đúng, và việc ẩn tuyệt đối cần đổi cách query (`where('status','==','published')`) kèm rủi ro với audio cũ chưa có field `status`. Ai cố tình đọc thẳng Firestore vẫn thấy được bài nháp. Nếu muốn ẩn tuyệt đối, tôi cần thêm 1 bước "gán `status: published` cho toàn bộ audio cũ" (migration) rồi mới đổi query — cho tôi biết nếu bạn muốn làm.
- Bulk actions, Auto Save, Duplicate Audio trong Admin — như đã thống nhất, để phiên bản sau.
- Affiliate Analytics nâng cao (CTR, click theo ngày/tuần/tháng) và Content Analytics (thời gian nghe, tỷ lệ nghe hết) — để phiên bản sau.
- PWA (Manifest, Service Worker) — để phiên bản sau.
- Thanh cuộn (scrollbar) trong `<style>` vẫn dùng màu cố định (không đổi theo theme) — chi tiết cosmetic rất nhỏ, không ảnh hưởng chức năng.

---

## Hướng dẫn triển khai gốc (đợt 1)


## 1. Danh sách file

### File đã sửa
- `index.html` — thêm SEO meta mặc định, category chips, sidebar-extra, main-view (trang chi tiết/dashboard), form đăng bài mở rộng (category/tags/transcript), admin login đổi sang email+password thật, gỡ toàn bộ script inline cũ.

### File mới
- `js/firebase-config.js` — khởi tạo Firebase 1 lần duy nhất, chứa `ADMIN_UID`.
- `js/helpers.js` — slugify, escapeHtml, format, debounce, localStorage an toàn.
- `js/seo.js` — set meta/OG/Twitter/JSON-LD (WebSite, AudioObject, BreadcrumbList) động theo trang.
- `js/affiliate.js` — render block "Dịch vụ liên quan", ghi log click, xử lý `/go/{partner}`.
- `js/player.js` — điều khiển audio, lưu tiến trình (Continue Listening), Recently Played.
- `js/ui.js` — toàn bộ hàm render DOM (list, chi tiết, breadcrumb, related, like, share, dashboard, skeleton, empty state).
- `js/app.js` — orchestrator: Firebase init, routing (`/`, `/audio/slug-id`, `/go/partner`, `/dashboard`), nối sự kiện.
- `firestore.rules` — chặn ghi dữ liệu, chỉ `ADMIN_UID` được đăng/sửa/xoá audio & affiliate.
- `firebase.json` — rewrite mọi route về `index.html` để URL sạch hoạt động (bắt buộc nếu deploy Firebase Hosting).
- `robots.txt`
- `functions/index.js`, `functions/package.json` — Cloud Function tùy chọn: sinh `sitemap.xml` động + redirect 302 server thật cho `/go/`.

## 2. Chức năng mới theo yêu cầu

| # | Yêu cầu | Trạng thái |
|---|---|---|
| 1 | SEO meta động | ✅ `js/seo.js` |
| 2 | Schema.org JSON-LD | ✅ WebSite, AudioObject, BreadcrumbList |
| 3 | URL riêng /audio/slug | ✅ client-side routing + `firebase.json` rewrite |
| 4 | Slug tự sinh | ✅ `slugify()` trong `helpers.js` |
| 5 | Breadcrumb | ✅ |
| 6 | Category + lọc | ✅ chips trên trang chủ |
| 7 | Tag | ✅ nhập khi đăng bài, hiển thị ở trang chi tiết |
| 8 | Related audio | ✅ cùng category/tag, tối đa 5 |
| 9 | Description dài | ✅ textarea không giới hạn |
| 10 | Transcript | ✅ hiển thị dạng `<details>` xổ xuống |
| 11 | Continue Listening | ✅ lưu localStorage, hỏi lại khi mở trang chi tiết |
| 12 | Recently Played | ✅ sidebar trang chủ |
| 13 | Like | ✅ lưu Firestore, chống like nhiều lần bằng localStorage (chỉ chống spam cơ bản, không tuyệt đối) |
| 14 | Share FB/Twitter/Telegram/Copy | ✅ |
| 15 | Email Subscribe | ✅ lưu collection `subscribers` |
| 16 | GA4 / GSC / Clarity | ✅ đã chừa chỗ comment sẵn trong `<head>` của `index.html` |
| 17 | Sitemap.xml | ⚠️ cần deploy Cloud Function `functions/index.js` (xem mục 5) |
| 18 | robots.txt | ✅ |
| 19 | Affiliate Block | ✅ đọc từ Firestore collection `affiliates`, KHÔNG hardcode |
| 20 | `/go/{partner}` redirect + tracking | ✅ bản client-side; có sẵn bản Cloud Function 302 thật để nâng cấp |
| 21 | Dashboard thống kê | ✅ `/dashboard`, chỉ admin xem được |
| 22 | Firestore Rules + bỏ password hardcode | ✅ Firebase Authentication thật |
| 23 | Pagination/lazy load | ⚠️ CHƯA làm — xem mục 6 "Giới hạn còn lại" |
| 24 | Skeleton loading | ✅ |
| 25 | Empty state | ✅ |
| 26 | Responsive | ✅ giữ nguyên hệ lưới Tailwind gốc, đã responsive sẵn |
| 27 | Accessibility | ✅ thêm aria-label, sr-only label, focus-visible outline |
| 28 | Tách module | ✅ 7 file JS riêng biệt |

## 3. Cấu hình BẮT BUỘC trước khi chạy

### a) `js/firebase-config.js`
Thay `firebaseConfig` bằng config thật (Firebase Console > Project Settings > SDK setup).

### b) Tạo tài khoản admin
1. Firebase Console > Authentication > bật **Email/Password** sign-in method.
2. Tạo 1 user (email + mật khẩu của riêng bạn).
3. Copy **UID** của user đó.
4. Dán UID vào **2 nơi**:
   - `js/firebase-config.js` → `ADMIN_UID`
   - `firestore.rules` → chuỗi `"REPLACE_WITH_YOUR_ADMIN_UID"` (2 chỗ có comment isAdmin)

### c) Deploy Firestore Rules
```
firebase deploy --only firestore:rules
```

### d) Tạo dữ liệu affiliate ban đầu
Vì mục 19 yêu cầu "không hardcode link", bạn cần tự tạo document trong Firestore Console:
`artifacts/audiohub/public/data/affiliates/{id}` với các field:
```
name: "Agoda"
icon: "ph-bed"        // tên icon Phosphor, xem https://phosphoricons.com
destinationUrl: "https://www.agoda.com/partners/partnersearch?cid=YOUR_AFFILIATE_ID"
active: true
clicks: 0
```
Tạo tương tự cho `klook`, `shopee`, `tiktokshop`, ... Gợi ý icon: Klook → `ph-airplane-tilt`, Shopee → `ph-shopping-cart`, TikTok Shop → `ph-shopping-bag`, eSIM (Airalo) → `ph-sim-card`, Bảo hiểm → `ph-shield-check`.

> ID document (vd: `agoda`, `klook`) chính là phần `{partner}` trong URL `/go/agoda`.

### e) Domain thật
Thay `https://your-domain.com` bằng domain thật của bạn tại:
- `js/seo.js` (`SITE_URL`)
- `robots.txt`
- `index.html` (canonical mặc định)
- `functions/index.js` nếu dùng sitemap/redirect server

### f) GA4 / Search Console / Clarity
Mở `index.html`, tìm khối comment trong `<head>`, bỏ comment và dán ID thật (`G-XXXXXXX`, mã Clarity, thẻ verify GSC).

## 4. Deploy

```bash
npm install -g firebase-tools
firebase login
firebase init          # chọn Hosting + Firestore (dùng lại firebase.json có sẵn)
firebase deploy --only hosting,firestore:rules
```

## 5. Nâng cấp Sitemap động + Redirect 302 thật (tùy chọn, cần gói Blaze)

```bash
cd functions
npm install
firebase deploy --only functions
```
Sau đó thêm vào `firebase.json` (mục `hosting.rewrites`, đặt TRƯỚC rule `"**"`):
```json
{ "source": "/sitemap.xml", "function": "sitemap" },
{ "source": "/go/:partner", "function": "goRedirect" }
```
Nếu bật `goRedirect` server-side, xoá đoạn xử lý `path.startsWith('/go/')` trong `js/app.js` để tránh redirect 2 lần.

## 6. Giới hạn còn lại (cần bạn quyết định hướng đi)

- **Pagination/lazy load (#23):** hiện tại vẫn tải toàn bộ collection `audios` bằng `onSnapshot` (giống bản gốc) để không phá vỡ tính năng realtime + tìm kiếm tức thời. Nếu số lượng audio lên tới hàng trăm/nghìn bài, nên chuyển sang `query(audiosCol(), orderBy('createdAt','desc'), limit(20))` + nút "Tải thêm". Tôi để nguyên vì thay đổi này ảnh hưởng tới cách search hoạt động (search hiện quét toàn bộ cache local) — cho tôi biết nếu bạn muốn tôi làm tiếp phần này.
- **SEO cho Googlebot:** đây vẫn là SPA client-side render. Googlebot hiện tại render JS được nên vẫn index được, nhưng để tối ưu nhất (đặc biệt cho Facebook/Zalo preview khi share link — các bot đó KHÔNG chạy JS) bạn nên cân nhắc thêm SSR/prerender (vd: Cloud Function trả sẵn HTML có meta tag cho user-agent là bot). Đây là nâng cấp lớn, có thể làm ở bước sau.
- **Chống spam like/click:** dùng localStorage nên người dùng xoá cache là like/click lại được. Đủ dùng cho giai đoạn đầu, chưa chống được abuse có chủ đích.
