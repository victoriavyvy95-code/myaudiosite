// js/firebase-config.js
// Nơi DUY NHẤT khởi tạo Firebase. Mọi module khác import db/auth từ đây.
//
// >>> BẠN CẦN THAY firebaseConfig BÊN DƯỚI BẰNG CONFIG THẬT CỦA DỰ ÁN <<<
// Lấy tại: Firebase Console > Project Settings > General > Your apps > SDK setup and configuration

import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

// ID logic namespace cho dữ liệu (giữ để tương thích cấu trúc collection cũ)
export const APP_ID = "audiohub"; // đổi nếu bạn muốn tách nhiều môi trường (vd: "audiohub-dev")

// ⚠️ THAY THẾ bằng config thật lấy từ Firebase Console
const firebaseConfig = {
    apiKey: "REPLACE_ME",
    authDomain: "REPLACE_ME.firebaseapp.com",
    projectId: "REPLACE_ME",
    storageBucket: "REPLACE_ME.appspot.com",
    messagingSenderId: "REPLACE_ME",
    appId: "REPLACE_ME"
};

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);

// UID của tài khoản admin duy nhất được phép đăng bài.
// Sau khi tạo user admin trong Firebase Console (Authentication > Users),
// copy UID và dán vào đây VÀ vào firestore.rules (2 nơi phải khớp nhau).
export const ADMIN_UID = "REPLACE_WITH_YOUR_ADMIN_UID";
