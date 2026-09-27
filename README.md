# EDUMS Backend API

EDUMS (Education Management System) — o'quv markazlarini boshqarish tizimi uchun NestJS, PostgreSQL va TypeORM asosida qurilgan yuqori unumdorlikka ega RESTful API.

---

## 🛠 Texnologik stek

- **Framework:** NestJS (Node.js v20+)
- **Til:** TypeScript
- **Ma'lumotlar bazasi:** PostgreSQL
- **ORM:** TypeORM
- **Hujjatlashtirish:** Swagger UI (`/api-docs`)
- **CI/CD:** GitHub Actions
- **Process Manager:** PM2
- **Server / Proxy:** Nginx (Contabo VPS)

---

## 🚀 Lokal muhitda ishga tushirish (Local Setup)

### 1. Talablar
- Node.js >= 18.0.0
- PostgreSQL servisi (lokal kompyuterda yoki Docker'da)

### 2. Kutubxonalarni o'rnatish
```bash
npm ci
```

### 3. `.env` faylini sozlash
Loyiha ildizida `.env` faylini yarating (`.env.example` dan nusxa oling):
```bash
cp .env.example .env
```

`.env` faylidagi baza parollari va JWT kalitlarini moslang:
```env
NODE_ENV=development
PORT=4000

DB_HOST=localhost
DB_PORT=5432
DB_NAME=edums_dev
DB_USER=postgres
DB_PASSWORD=postgres

JWT_SECRET=super_secret_jwt_key_here
CORS_ORIGIN=http://localhost:3000

SUPERADMIN_PHONE_NUMBER=+998901234567
SUPERADMIN_PASSWORD=SuperAdmin@123
```

### 4. Baza va dastlabki ma'lumotlarni yaratish (Setup)
Bazani yaratish, migratsiyalarni run qilish va dastlabki super adminni yaratish uchun:
```bash
npm run setup
```

### 5. Loyihani development rejimida ishga tushirish
```bash
npm run dev
```

Lokal Swagger UI manzili: [http://localhost:4000/api-docs](http://localhost:4000/api-docs)

---

## 📜 Skriptlar (Scripts)

| Buyruq | Vazifasi |
| :--- | :--- |
| `npm run dev` | Development rejimida ishga tushirish (watch mode) |
| `npm run build` | Production uchun loyihani yig'ish (`dist/`) |
| `npm run start:prod` | Yig'ilgan loyihani ishga tushirish (`node dist/main.js`) |
| `npm run typecheck` | TypeScript turlarini tekshirish |
| `npm run lint:check` | ESLint xatoliklarini tekshirish |
| `npm run migration:run` | Migratsiyalarni lokal bazada yurgizish |
| `npm run migration:run:prod` | Production bazada migratsiyalarni yurgizish |
| `npm run seed` | Lokal bazada dastlabki ma'lumotlarni (SuperAdmin) yaratish |
| `npm run seed:prod` | Production bazada dastlabki ma'lumotlarni yaratish |

---

## 🌍 Production Deploy (Contabo VPS & PM2)

Production server manzili: `/var/www/sites/edums-backend`
Domen: `https://api.edums.uz`

### 1. Serverdagi `.env` sozlamasi
Serverdagi `.env` faylida barcha ruxsat berilgan domenlar `CORS_ORIGIN` da ko'rsatilgan bo'lishi kerak:
```env
NODE_ENV=production
PORT=4000

DB_HOST=localhost
DB_PORT=5432
DB_NAME=edums_db
DB_USER=postgres
DB_PASSWORD=your_production_password

JWT_SECRET=your_production_jwt_secret

# CORS ruxsatlari (vergul bilan):
CORS_ORIGIN=http://localhost:3000,https://edums.uz,https://www.edums.uz,https://edums-frontend.vercel.app
```

### 2. PM2 bilan ishga tushirish va qayta yuklash
```bash
cd /var/www/sites/edums-backend
npm run migration:run:prod
npm run seed:prod
pm2 restart edums-backend --update-env || pm2 start dist/main.js --name edums-backend
pm2 save
```

---

## ⚡ CI/CD Avtomatizatsiya (GitHub Actions)

Loyiha `.github/workflows/deploy.yml` orqali GitHub'dagi `main` branchga push qilinganda avtomatik ravishda Contabo serverga deploy bo'ladi.

### GitHub Repository Secrets:
GitHub reponing `Settings -> Secrets and variables -> Actions` bo'limida quyidagi maxfiy kalitlar sozlangan bo'lishi kerak:
- `SERVER_HOST`: Contabo VPS IP manzili
- `SERVER_USER`: `root`
- `SERVER_SSH_KEY`: Server SSH Private Key
- `SERVER_PORT`: `22`
- `DEPLOY_PATH`: `/var/www/sites/edums-backend`

---

## 📖 API Hujjatlari (Swagger)

Production Swagger UI manzili:
🔗 [https://api.edums.uz/api-docs](https://api.edums.uz/api-docs)
