# EDUMS Backend API

NestJS, PostgreSQL va TypeORM asosida qurilgan RESTful API.

---

## 🚀 Ishga tushirish (Setup)

### 1. Talablar
- Node.js >= 18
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

- **Telefon:** `+998901234567`
- **Parol:** `SuperAdmin@123`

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
