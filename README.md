# EDUMS Backend API

NestJS, PostgreSQL va TypeORM asosida qurilgan RESTful API.

---

## 🚀 Ishga tushirish (Setup)

### 1. Talablar
- Node.js >= 20
- Docker (PostgreSQL uchun) yoki lokal PostgreSQL

### 2. `.env` faylini sozlash
`.env.example` dan nusxa oling:
```bash
cp .env.example .env
```

### 3. Ma'lumotlar bazasini ishga tushirish
Docker orqali PostgreSQL bazasini ko'tarish:
```bash
docker compose up -d
```

### 4. Bog'liqliklarni o'rnatish
```bash
npm install
```

### 5. Bazani tayyorlash va dastlabki ma'lumotlarni yuklash (Seed)
Baza yaratish, migratsiyalarni yurgizish va SuperAdmin yaratish:
```bash
npm run setup
```

### 6. Loyihani ishga tushirish
```bash
npm run dev
```

- **API manzili:** `http://localhost:4000/api`
- **Swagger hujjatlari:** `http://localhost:4000/api-docs`

---

## 🔑 Standart login ma'lumotlari

Faqat lokal ishlab chiqish uchun (`.env` da `SUPERADMIN_*` berilmagan bo'lsa):

- **Telefon:** `+998901234567`
- **Parol:** `SuperAdmin@123`

**Seed mavjud super admin'ga tegmaydi** — telefoni, paroli va ochiq
sessiyalari har deploy'dan keyin ham o'zgarmaydi, `.env` da nima yozilgan
bo'lishidan qat'i nazar. Seed faqat super admin umuman yo'q bo'lsa uni
`SUPERADMIN_PHONE_NUMBER` va `SUPERADMIN_PASSWORD` bilan yaratadi
(production'da ikkalasi shart — standart qiymatlar ishlatilmaydi).

Telefon yoki parolni ataylab almashtirish uchun bir marta
`SUPERADMIN_RESET=true` bilan `npm run seed:prod` ishga tushiriladi: baza
`.env` dagi qiymatlarga moslanadi, yangi parol eski sessiyalarni yopadi.
Keyin bayroqni olib tashlang, aks holda har deploy buni takrorlaydi.

Parol almashtirilganda (o'zi, admin yoki SMS orqali tiklash,
`SUPERADMIN_RESET` bilan seed) shu paytgacha berilgan tokenlar rad etiladi — boshqa
qurilmalardagi sessiyalar tugaydi. O'chirilgan yoki faolsizlantirilgan hisob
tokeni ham darhol ishlamay qoladi.

SMS sozlamalari boshlanishida `console` rejimida bo'ladi. Production'da bu
rejimda kod yuborilmaydi (503) — ishga tushirgach, super admin panelida
(`/sms-settings`) Eskiz yoki DevSMS ulanishi kerak.

---

## 📜 Asosiy buyruqlar

| Buyruq | Tavsifi |
| :--- | :--- |
| `npm run dev` | Development rejimida ishga tushirish (hot-reload) |
| `npm run build` | Production uchun yig'ish (`dist/`) |
| `npm run start:prod` | Production rejimida ishga tushirish |
| `npm run setup` | Baza yaratish, migratsiya va seed qilish |
| `npm run typecheck` | TypeScript turlarini tekshirish |
| `npm run lint` | ESLint tekshiruvi va xatolarni to'g'rilash |
