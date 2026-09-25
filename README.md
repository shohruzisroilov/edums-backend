# EduMS — Backend

O'quv markazlari uchun CRM. Ko'p markazli SaaS: bitta tizimda ko'plab o'quv
markazlari ishlaydi, har birining ma'lumotlari boshqalaridan ajratilgan.

NestJS 10 · TypeScript · TypeORM · PostgreSQL · Swagger

Frontend: `../edums-frontend` (Next.js).

---

## Ishga tushirish

Kerak: Node.js 18+ va o'rnatilgan PostgreSQL.

```bash
cp .env.example .env          # sozlamalar: DB_*, JWT_SECRET, PORT=4000
npm install
npm run setup                 # baza yaratish + migratsiya + super admin
npm run dev                   # http://localhost:4000/api
```

Swagger: `http://localhost:4000/api-docs`. Super admin: `.env` dagi
`SUPERADMIN_PHONE_NUMBER` / `SUPERADMIN_PASSWORD` (standart `+998901234567` /
`SuperAdmin@123`).

| Buyruq | Nima qiladi |
| --- | --- |
| `npm run dev` | Kuzatuv rejimida ishga tushiradi |
| `npm run setup` | `db:create` + `migration:run` + `seed` — birinchi marta |
| `npm run db:create` | `DB_NAME` bazasini yaratadi (bor bo'lsa tegmaydi) |
| `npm run build` | `dist/` ga kompilyatsiya (xatolarni tekshirish uchun ham) |
| `npm run typecheck` · `lint` · `format` | Kod sifati |
| `npm run migration:generate -- src/database/migrations/<Nom>` | Entity o'zgarganda migratsiya yaratish |
| `npm run migration:run` · `migration:revert` | Migratsiyani qo'llash / bekor qilish |
| `npm run seed` | Super adminni yaratish (qayta ishga tushirsa ham xavfsiz) |
| `npm run test:e2e` | E2E testlar (`test/*.e2e-spec.ts`) — `.env.test` dagi `edums_test` bazasida |
| `npm run migration:check` | Migratsiyalar entity'lardan orqada qolmaganini tekshiradi (CI uchun) |
| `npm run lint:check` | Lint tuzatishsiz, bitta ogohlantirish ham xato (CI uchun) |
| `npm run start:prod` · `migration:run:prod` · `seed:prod` | Kompilyatsiya qilingan `dist/` dan — ishga tushirish, migratsiya, super admin (Docker shularni ishlatadi) |

**Testlar** Node'ning o'z test runner'ida (`node:test`) yozilgan — qo'shimcha
paket yo'q. Har bir test fayli `edums_test` bazasini o'chirib, **migratsiyalar
bilan** qayta quradi (synchronize bilan emas), migratsiya entity'lardan orqada
qolgan bo'lsa yiqiladi, super adminni yaratadi va ilovani tasodifiy portda
ko'taradi. Nomida `test` bo'lmagan bazani o'chirishdan bosh tortadi. Yangi
modul qo'shilganda uning qoidalari uchun `test/<modul>.e2e-spec.ts` yoziladi;
tayyor yordamchilar — `test/utils/fixtures.ts`.

Dev rejimda (`NODE_ENV` ≠ `production`) TypeORM sxemani o'zi sinxronlaydi;
production'da faqat migratsiyalar.

**`.env`** — `.env.example` da faqat majburiy kalitlar:

| O'zgaruvchi | Ma'nosi |
| --- | --- |
| `NODE_ENV` | `development` yoki `production` |
| `PORT` | Backend porti — frontend `4000` ni kutadi |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | PostgreSQL |
| `JWT_SECRET` | Token imzolash kaliti. Production'da majburiy va standartdan farqli bo'lishi shart |
| `CORS_ORIGIN` | Frontend manzili (vergul bilan bir nechta). Berilmasa `*` |
| `SUPERADMIN_PHONE_NUMBER`, `SUPERADMIN_PASSWORD` | `npm run seed` yaratadigan super admin |

Ixtiyoriy — kerak bo'lganda `.env` ga qo'shiladi, berilmasa standart qiymat
ishlatiladi:

| O'zgaruvchi | Standart | Ma'nosi |
| --- | --- | --- |
| `HOST` | `localhost` | Server tinglaydigan manzil |
| `LOG_LEVEL` | — | `debug` — SQL so'rovlari ham logga chiqadi |
| `DB_POOL_MIN`, `DB_POOL_MAX` | `2`, `10` | Baza ulanishlari soni |
| `DB_SSL`, `DB_SSL_REJECT_UNAUTHORIZED` | `false`, `true` | Boshqariladigan bazalar (Neon, Supabase, RDS) uchun `DB_SSL=true`, kerak bo'lsa `DB_SSL_REJECT_UNAUTHORIZED=false` |
| `JWT_EXPIRE` | `7d` | Token amal qilish muddati |
| `UPLOAD_DIR`, `MAX_UPLOAD_SIZE_MB` | `uploads`, `10` | Yuklangan fayllar papkasi va hajm chegarasi |
| `TRUST_PROXY` | — | Proksi (nginx) ortida `1`: mijoz IP'si `X-Forwarded-For` dan olinadi — saytdagi formaning limiti shunga tayanadi |
| `SETTINGS_SECRET` | `JWT_SECRET` | Bazadagi Eskiz parolini shifrlash kaliti. Bu kalit (yoki berilmagan bo'lsa `JWT_SECRET`) o'zgartirilsa, Eskiz parolini panelda qayta kiritish kerak |

SMS (Eskiz) sozlamalari, sinov muddati va to'lov ko'rsatmasi `.env` da yo'q —
ular super admin panelida boshqariladi (pastda).

---

## Docker

Butun tizim (PostgreSQL + backend + frontend) bitta buyruq bilan. Frontend
repo shu papka yonida turishi kerak (`../edums-frontend`):

```bash
docker compose up -d --build   # frontend: http://localhost:3000, API: http://localhost:4000/api
docker compose logs -f backend
docker compose down            # to'xtatish (ma'lumotlar volume'da qoladi)
```

Podman'da ham ishlaydi: `podman-compose up -d --build`.

Backend konteyneri har ishga tushganda migratsiyalarni qo'llaydi, super
adminni yaratadi (bor bo'lsa o'tkazib yuboradi), keyin API'ni ko'taradi.
`NODE_ENV=production`, ya'ni sxema faqat migratsiyalar bilan quriladi va SMS
`console` rejimida ishlamaydi — Eskiz'ni super admin panelida ulash kerak.
Baza (`pgdata`) va yuklangan fayllar (`uploads`) volume'larda saqlanadi.

O'zgaruvchilar shu papkadagi `.env` dan olinadi (lokal ishlash uchungisi ham
yaraydi). Baza konteyner ichida, uning ulanish sozlamalarini compose o'zi
beradi — `.env` dagi `DB_*` ishlatilmaydi.

| O'zgaruvchi | Standart | Ma'nosi |
| --- | --- | --- |
| `JWT_SECRET` | — | **Majburiy**, standart dev kalitidan farqli |
| `SUPERADMIN_PASSWORD` | — | **Majburiy** — birinchi ishga tushishda yaratiladigan super admin paroli |
| `SUPERADMIN_PHONE_NUMBER` | `+998901234567` | Super admin telefoni |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | `edums`, `postgres`, `postgres` | Konteynerdagi baza |
| `BACKEND_PORT`, `FRONTEND_PORT` | `4000`, `3000` | Tashqi portlar |
| `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_FILES_URL` | `http://localhost:4000/api`, `http://localhost:4000` | Brauzer backendga murojaat qiladigan manzil. Frontend build vaqtida kodga yoziladi — o'zgarsa `--build` bilan qayta yig'iladi |
| `CORS_ORIGIN` | `http://localhost:3000` | Frontend manzili |
| `TRUST_PROXY` | — | Oldiga nginx/Caddy qo'yilsa `1` |

Portlar yoki domen o'zgarsa, juftlari birga o'zgaradi: `BACKEND_PORT` ↔
`NEXT_PUBLIC_API_URL`, `FRONTEND_PORT` ↔ `CORS_ORIGIN`. Bazaning porti
tashqariga ochilmagan — kerak bo'lsa `docker compose exec postgres psql -U postgres edums`.

Faqat backend image'i: `docker build -t edums-backend .` — tashqi bazaga
`DB_*`, `JWT_SECRET` va boshqa o'zgaruvchilar bilan ulanadi.

## CI

GitHub Actions (`.github/workflows/ci.yml`) — `main` va `dev` ga push hamda
har bir pull request'da:

1. `lint:check`, `format:check`, `typecheck`, `build`;
2. toza bazada `migration:run` + `migration:check` — migratsiya
   yozilmagan entity o'zgarishi o'tmaydi;
3. `test:e2e` — PostgreSQL service konteynerida;
4. alohida job'da Docker image yig'iladi (push qilinmaydi).

Frontend repo'da ham shunday workflow bor: lint, format, typecheck, build va
Docker image.

---

## Papka tuzilishi

Har bir modul bir xil shaklda: `<modul>.module.ts`, `controllers/`,
`services/`, `entities/`, `dtos/<nom>.dto.ts`.

```
src/
  main.ts                 # bootstrap: Swagger va portni tinglash
  app.setup.ts            # /api prefiksi, validatsiya, CORS, /uploads — main.ts va testlar uchun
  app.module.ts           # barcha modullar ro'yxati
  load-env.ts             # .env ni hammadan oldin yuklaydi

  access/                 # ruxsat tekshiruvi: PermissionsGuard, @RequirePermissions,
                          #   @CurrentAccess, AccessService (token → ruxsatlar)
  permissions/            # ruxsatlar katalogi (permissions.catalog.ts) va GET /permissions
  roles/                  # markaz rollari — dinamik CRUD
  users/                  # markaz foydalanuvchilari — CRUD, rollar biriktirish
  auth/                   # ro'yxatdan o'tish va parolni tiklash (SMS kod), login, /auth/me
  login_attempts/         # login'ga urinishlar limiti (parol tanlashdan himoya)
  super_admin/            # super admin logini va uning guard'i
  educations/             # o'quv markazlar (tenant) va ularning ownerlari — super admin uchun
  tariffs/                # pulli tariflar — super admin boshqaradi, ochiq ro'yxat landing uchun
  subscriptions/          # obuna davrlari (sinov va pulli), "hozir kira oladimi" hisobi
  billing/                # to'lov so'rovlari: markaz tarif tanlaydi, super admin tasdiqlaydi
  sms/                    # SMS yuborish (Eskiz yoki console) va uning sozlamalari
  platform_settings/      # sinov muddati, to'lov ko'rsatmasi — super admin sozlaydi
  branches/               # markaz filiallari
  rooms/                  # filial xonalari
  courses/                # kurslar (guruh uchun standart narx)
  groups/                 # guruhlar, band vaqt tekshiruvi va dars jadvali
  students/               # o'quvchilar va ularning guruhlardagi davrlari (group_students)
  leads/                  # lidlar — potensial o'quvchilar voronkasi, o'quvchiga aylantirish
  lead_forms/             # markaz saytidagi forma: kalit, ochiq API, vidjet (widget/lead-form.js)
  payments/               # o'quvchi to'lovlari (kassa), balans va qarzdorlar
  attendance/             # davomat — oy jurnali va kunni belgilash
  audit/                  # harakatlar tarixi (global: har bir modul yozadi)
  education_settings/     # markazning o'z sozlamalari (ota-onalarga SMS)
  notifications/          # avtomatik SMS: obuna/qarz eslatmasi, kelmaganlik
  scheduler/              # fon vazifalari: eslatmalar va tozalash (har 15 daqiqa)
  reports/                # markaz dashboardi va super admin ko'rsatkichlari
  expenses/               # xarajatlar
  salaries/               # oylik stavkalari, oylik varaqasi va to'lovlari
  uploads/                # rasm yuklash (avatar, logo)
  health/                 # GET /health — servis va baza holati

  common/                 # hamma modullar ishlatadigan: JwtAuthGuard, xato filtri,
                          #   javob konverti dekoratorlari, pagination, tiplar
  config/                 # env va baza sozlamalari
  database/               # data-source (CLI uchun), create-database, migrations/, seeds/

test/                     # e2e testlar (node:test) va ularning yordamchilari (utils/)
```

**So'rov qanday tekshiriladi:** `JwtAuthGuard` tokenni o'qiydi →
`PermissionsGuard` foydalanuvchining rollari, ruxsatlari va markaz obunasini
bazadan oladi (`AccessService`) → obuna tugagan bo'lsa `402` (faqat
`@AllowWithoutSubscription()` belgilangan endpointlar ochiq) → endpointdagi
`@RequirePermissions('users.create')` bilan solishtiradi → natija handlerga
`@CurrentAccess()` orqali beriladi.

**Platforma sozlamalari** super admin panelida — `/platform-settings`
sahifasida boshqariladi va `platform_settings` jadvalida (bitta qator)
saqlanadi:

| Maydon | Standart | Ma'nosi |
| --- | --- | --- |
| `trial_days` | `7` | Yangi markazning bepul sinov muddati (1–365 kun). Faqat bundan keyin ochiladigan markazlarga ta'sir qiladi. Landing va ro'yxatdan o'tish sahifalari shu sonni `GET /platform-settings/public` dan oladi |
| `payment_instructions` | bo'sh | Tarif tanlash sahifasida kutilayotgan so'rov yonida ko'rsatiladigan to'lov ko'rsatmasi (karta raqami va h.k.) |

**SMS (Eskiz) sozlamalari** super admin panelida — `/sms-settings` sahifasida
boshqariladi va `sms_settings` jadvalida (bitta qator) saqlanadi. Birinchi
ishga tushishda qator `console` rejimida yaratiladi; Eskiz akkaunti faqat
panelda kiritiladi:

| Maydon | Ma'nosi |
| --- | --- |
| Rejim | `console` — kod server logiga chiqadi (lokal ishlash uchun); `eskiz` — haqiqiy SMS. Production'da `console` taqiqlangan |
| Email, parol, "from" | Eskiz.uz kabineti ma'lumotlari. Parol bazada AES-256-GCM bilan shifrlangan, API uni hech qachon qaytarmaydi |
| Shablon | SMS matni, `{code}` — kod. Eskiz kabinetida tasdiqlangan shablon bilan **aynan bir xil** bo'lishi shart, aks holda Eskiz yubormaydi |

"Sinov SMS" tugmasi saqlangan sozlamalar bilan `123456` kodini yuboradi va
Eskiz xatosini to'g'ridan-to'g'ri ko'rsatadi.

Lokal ishlashda (`console` rejimi) ro'yxatdan o'tish kodi backend
terminalida chiqadi: `[SMS console] +998901234567: EduMS: tasdiqlash kodi 123456`.

**Test raqami (Eskiz ulanguncha):** `console` rejimida `+998 00 000 00 00`
raqami SMS'siz, doimiy `000000` kodi bilan ro'yxatdan o'tadi (kutish limiti
ham yo'q). Rejim `eskiz`ga o'tkazilsa yoki `NODE_ENV=production` bo'lsa,
bu imkoniyat o'chadi. Raqam login bo'lgani uchun u bilan faqat bir marta
ro'yxatdan o'tish mumkin — qayta sinash uchun o'sha foydalanuvchi va markazni
bazadan butunlay o'chirish kerak.

---

# Texnik topshiriq (TZ)

## 1. Bosqichlar

Tizim qadamma-qadam quriladi. Har bir bosqich oldingisining ustiga qo'shiladi.

| # | Bosqich | Holat |
| --- | --- | --- |
| 1 | Super admin, o'quv markazlar (tenant), foydalanuvchilar, dinamik rollar va ruxsatlar | **Tayyor** |
| 1.5 | Landing page, o'zi ro'yxatdan o'tish (SMS), 7 kunlik sinov, dinamik tariflar, qo'lda to'lov | **Tayyor** |
| 2 | Filiallar | **Tayyor** |
| 3 | Kurslar, guruhlar, xonalar va dars jadvali | **Tayyor** |
| 4 | O'quvchilar va lidlar | **Tayyor** |
| 5 | O'quvchi to'lovlari, qarzdorlar va davomat | **Tayyor** |
| 6 | Click / Payme orqali avtomatik to'lov | Rejada |
| 7 | Login limiti, parolni SMS bilan tiklash, platforma sozlamalari, e2e testlar | **Tayyor** |
| 8 | Harakatlar tarixi (audit log), avtomatik SMS eslatmalar va rejalashtiruvchi | **Tayyor** |
| 9 | Dashboard va hisobotlar, xarajatlar, o'qituvchi oyligi | **Tayyor** |
| 10 | Docker Compose va CI (GitHub Actions) | **Tayyor** |
| 11 | Saytdan lid qabul qilish: vidjet, ochiq API, Tilda webhook | **Tayyor** |

Har bir yangi bosqich o'z ruxsatlarini katalogga qo'shadi (5-bo'lim) — rollar
tizimining o'zi o'zgarmaydi.

## 2. Aktorlar

| Aktor | Qayerda saqlanadi | Kirish | Nima qiladi |
| --- | --- | --- | --- |
| **Super admin** | `super_admins` jadvali | `POST /api/super_admin/login` | O'quv markazlarni yaratadi, tariflarni boshqaradi, to'lovlarni tasdiqlaydi |
| **Foydalanuvchi** | `users` jadvali | `POST /api/auth/login` | O'z markazi ichida ishlaydi; nima qila olishi rollariga bog'liq |

Super admin hech qaysi markazga tegishli emas va markaz ichidagi ma'lumotlarga
(foydalanuvchilar, rollar) kirmaydi — u faqat markazlarni boshqaradi.

Login identifikatori — telefon raqami (`+998XXXXXXXXX`). Yangi markaz landing
page'dan o'zi ro'yxatdan o'tadi (3.6-bo'lim) yoki uni super admin yaratadi;
markaz ichidagi qolgan hisoblarni `users.create` ruxsati bor odam yaratadi.

## 3. Asosiy tushunchalar

### 3.1. O'quv markaz (tenant)

`educations` jadvali. Har bir foydalanuvchi va har bir rol aniq bitta markazga
tegishli. Bir markaz foydalanuvchisi boshqa markazning hech narsasini ko'rmaydi
— boshqa markazning yozuvi so'ralsa `404` qaytadi (mavjudligi ham oshkor
qilinmaydi).

Markaz holati: `active` · `suspended` · `inactive`. Markaz `active` bo'lmasa,
uning foydalanuvchilari tizimga kira olmaydi va har qanday so'rovga `403` oladi.

### 3.2. Ruxsat (permission)

Tizimda bajariladigan bitta amal: `users.create`, `roles.view` va h.k.

Ruxsatlar **kodda e'lon qilinadi**, foydalanuvchi ularni yaratmaydi. Sabab:
har bir ruxsatning ortida backenddagi aniq tekshiruv turadi — kodda
tekshirilmaydigan ruxsatni yaratishdan ma'no yo'q. Ilova ishga tushganda
katalog `permissions` jadvaliga sinxronlanadi.

### 3.3. Rol (role)

Ruxsatlar to'plami. **To'liq dinamik**: markaz o'zi xohlagan rollarni yaratadi
("Administrator", "O'qituvchi", "Kassir", "Menejer"...), ularga istalgan
ruxsatlarni belgilaydi, tahrirlaydi va o'chiradi.

Rollar markaz ichida yashaydi — bir markazning "Administrator" roli boshqa
markaznikidan butunlay alohida.

### 3.4. Owner (tizim roli)

Har bir markaz yaratilganda unga avtomatik **Owner** roli ochiladi
(`is_system = true`):

- barcha ruxsatlarga ega — hozirgilariga ham, keyin qo'shiladiganlariga ham;
- uni tahrirlab ham, o'chirib ham bo'lmaydi;
- markazning birinchi foydalanuvchisini super admin shu rol bilan yaratadi.

### 3.5. Foydalanuvchiga rollar biriktirish

Bitta foydalanuvchida **bir nechta rol** bo'lishi mumkin. Uning ruxsatlari —
barcha rollaridagi ruxsatlarning birlashmasi.

Misol: Ali "O'qituvchi" (`users.view`) va "Menejer" (`users.view`,
`users.create`) rollariga ega → Ali `users.view` va `users.create` qila oladi.

Ruxsatlar har bir so'rovda bazadan o'qiladi, tokendan emas. Rol o'zgarsa,
o'zgarish **darhol** kuchga kiradi — qayta login shart emas.

### 3.6. Ro'yxatdan o'tish va sinov muddati

1. Odam landing page'da markaz nomi, ismi, telefoni va parolini kiritadi.
2. Telefonga 6 xonali SMS kod yuboriladi (5 daqiqa amal qiladi; qayta
   yuborish — 60 soniyadan keyin, soatiga 5 martagacha; kodga 5 ta urinish).
3. Kod to'g'ri bo'lsa, bitta tranzaksiyada: markaz, uning Owner roli, owner
   foydalanuvchi va **bepul sinov** (standart 7 kun, platforma sozlamalarida)
   ochiladi, odam darhol tizimga kiradi.
4. Bitta telefon raqamga bitta sinov: raqam login bo'ladi, loginlar esa butun
   tizim bo'yicha unikal (o'chirilganlar bilan birga).

Super admin yaratgan markaz ham xuddi shu sinov bilan boshlanadi.

**Parolni unutdim.** Markaz foydalanuvchisi login telefoniga SMS kod oladi
(`POST /auth/password/send-code`), kod va yangi parolni yuboradi
(`POST /auth/password/reset`) — parol almashadi, login urinishlari limiti
tozalanadi va u darhol tizimga kiradi. Kodlar ro'yxatdan o'tish kodlari bilan
bir jadvalda, lekin `purpose` bilan ajratilgan: biri ikkinchisining o'rniga
ishlamaydi. Yuborish limiti (daqiqasiga 1, soatiga 5) ikkalasiga umumiy.
Nofaol hisob uchun kod yuborilmaydi. Super admin uchun bu yo'l yo'q.

### 3.7. Tariflar va obuna

- **Tarif** — super admin yaratadigan pulli reja: nom, narx, muddat (kun),
  foydalanuvchilar limiti (bo'sh — cheksiz), sotuvda/yo'q, tartib raqami.
- **Obuna** — markaz tizimdan foydalana oladigan davr (`subscriptions`):
  sinov yoki pulli. Davrlar o'zgartirilmaydi, faqat qo'shiladi — shuning uchun
  jadval to'lovlar tarixi ham.
- Oldindan to'langan davr joriy davr tugagan kundan boshlanadi: sinov
  davomida to'lasa ham, qolgan kunlar yo'qolmaydi.
- Obuna va to'lov so'rovi tarifning narxi va limitini **nusxalab** oladi:
  tarif keyin o'zgartirilsa yoki o'chirilsa, sotib olingan davr o'zgarmaydi.
- Tarif limiti: faol foydalanuvchilar soni `max_users` dan oshsa, yangi
  foydalanuvchi qo'shish yoki o'chirilganini qayta faollashtirish rad etiladi.

### 3.8. Muddat tugaganda

Markazning amaldagi obunasi bo'lmasa, API hamma joyda `402 Payment Required`
qaytaradi. Faqat quyidagilar ochiq qoladi:

- login va `/auth/me` (profil, parol);
- `/billing` — tarif tanlash va to'lov so'rovi.

Ma'lumotlar o'chirilmaydi: to'lov tasdiqlangach hammasi joyida.

### 3.9. To'lov (hozircha qo'lda)

1. Owner (yoki `billing.manage` ruxsati bor odam) tarifni tanlaydi — **to'lov
   so'rovi** yaratiladi. Markazda bir vaqtda bitta kutilayotgan so'rov bo'ladi:
   yangisi eskisini bekor qiladi.
2. Sahifada to'lov ko'rsatmasi chiqadi (platforma sozlamalari), odam pulni
   o'tkazadi.
3. Super admin "To'lovlar" sahifasida so'rovni **tasdiqlaydi** — pulli davr
   ochiladi — yoki sabab bilan **rad etadi**.

Click/Payme ulanganda 3-qadamni to'lov tizimining callback'i bajaradi —
qolgan hamma narsa o'zgarmaydi.

### 3.10. Filiallar

Markazning manzillari (`branches`). Guruhlar, xonalar va o'quvchilar filialga
biriktiriladi. Har bir markaz **"Asosiy filial"** bilan ochiladi — bitta
filialli markaz bu haqda o'ylamasa ham bo'ladi.

- Filial nomi markaz ichida unikal (katta-kichik harf farqlanmaydi).
- Nofaol filial yangi guruh va o'quvchilar uchun tanlanmaydi; mavjudlari
  joyida qoladi.
- Oxirgi filialni o'chirib bo'lmaydi. Guruh, xona yoki o'quvchisi bor filialni
  ham — ularning FK'lari `ON DELETE RESTRICT`, baza o'zi rad etadi (`409`);
  bunday filialni nofaol qilish mumkin.
- Filiallar ro'yxatini (`GET /branches`) har bir login qilgan foydalanuvchi
  oladi: filial tanlash boshqa formalarda kerak. Boshqarish — ruxsat bilan.

### 3.11. Kurslar, xonalar va guruhlar

- **Kurs** — markaz o'qitadigan narsa ("IELTS", "Ingliz tili — Beginner"):
  nom, oylik narx, davomiyligi (oy). Nofaol kurs uchun yangi guruh ochilmaydi.
- **Xona** — filialning xonasi: nom (filial ichida unikal), sig'imi. Filial
  ruxsatlari (`branches.update`) bilan boshqariladi. Filialini o'zgartirib
  bo'lmaydi.
- **Guruh** — bitta kurs, bitta filial, (ixtiyoriy) o'qituvchi va xona; dars
  kunlari (ISO: 1 — dushanba … 7 — yakshanba), boshlanish/tugash vaqti,
  boshlanish va (ixtiyoriy) tugash sanasi, **oylik narxi**. Narx berilmasa
  kurs narxi olinadi; keyin kurs narxi o'zgarsa guruh narxi o'zgarmaydi.
- O'qituvchi — markazning istalgan **faol** foydalanuvchisi (alohida "o'qituvchi"
  jadvali yo'q: kim o'qituvchi ekanini markaz rollar bilan belgilaydi).
  `GET /users/options` — faqat id va ism, login yetarli.
- **Band vaqt:** faol guruhlar orasida bitta xona yoki bitta o'qituvchi bir
  vaqtda ikki darsda bo'la olmaydi — hafta kunlari, soatlar va sana
  oraliqlari kesishsa `409` va to'qnashgan guruh nomi qaytadi. Darslar ketma-ket
  (14:00–15:30 va 15:30–17:00) bo'lishi mumkin. Tugagan (`finished`) guruh
  jadvaldan chiqadi va hech narsani band qilmaydi.
- Guruh tahrirlanganda faqat **o'zgargan** kurs/filial/xona/o'qituvchi faol
  bo'lishi tekshiriladi — keyin nofaol bo'lib qolgani guruhda qolaveradi.
- Guruhi bor kurs, xona yoki filialni o'chirib bo'lmaydi (FK `RESTRICT`,
  `409`) — ularni nofaol qilish mumkin. O'qituvchi hisobi o'chirilsa guruh
  o'qituvchisiz qoladi (`SET NULL`).

### 3.12. O'quvchilar va guruhdagi davrlar

- **O'quvchi** hisob emas — tizimga kirmaydi. Filialga tegishli; o'zining yoki
  ota-onasining telefonidan **kamida bittasi** shart. Holati: `active` yoki
  `archived` (arxivdagi o'quvchi yangi guruhga qo'shilmaydi).
- O'quvchining guruhdagi **davri** (`group_students`): `joined_at` →
  `left_at`. Guruhdan chiqish — `left_at` qo'yish; davr o'chirilmaydi, chunki
  qarzdorlik shu davr bo'yicha hisoblanadi. Qaytsa — yangi davr ochiladi.
  Bir guruhda bir o'quvchining faqat **bitta ochiq davri** bo'ladi (qisman
  unikal indeks).
- Davrning **o'z oylik narxi** bor: qo'shilganda guruh narxidan olinadi,
  kamroq qo'yilsa — chegirma.
- Faqat faol guruhga qo'shiladi. Guruhdagi o'zgarishlar (qo'shish, chiqarish,
  narx) — `students.update` ruxsati: ular o'quvchi to'laydigan summani
  o'zgartiradi.
- Tarixi (davr, to'lov, davomat) bor o'quvchi o'chirilmaydi (`409`) — arxivlanadi.

### 3.13. Lidlar

Potensial o'quvchi: qo'ng'iroq qilgan, Instagram'da yozgan, sinov darsiga
kelgan. Telefon, manba (`instagram`, `telegram`, `facebook`, `website`,
`referral`, `walk_in`, `call`, `other`), qiziqqan kursi va holati:

```
new → contacted → trial → won
                        ↘ lost
```

`won` qo'lda qo'yilmaydi — faqat **o'quvchiga aylantirish** orqali
(`POST /leads/:id/convert`): o'quvchi ochiladi, so'ralsa darhol guruhga
qo'shiladi va lid `won` bo'lib o'quvchiga bog'lanadi — hammasi bitta
tranzaksiyada (guruhga qo'shish yiqilsa, o'quvchi ham yaratilmaydi).
Aylantirish uchun `leads.update` va `students.create`, guruhga qo'shish uchun
yana `students.update` kerak. Lid o'chirilsa, o'quvchi qoladi.

### 3.14. O'quvchi to'lovlari va balans

To'lov (`student_payments`) — o'quvchi va guruhga bog'langan summa, usul
(`cash`, `card`, `transfer`, `other`), sana, izoh va kim qabul qilgani. Oyga
bog'lanmaydi: u o'quvchining shu guruhdagi **balansiga** tushadi.

```
hisoblangan = Σ davrlar: oylik_narx × (davr tegadigan kalendar oylar soni)
balans      = to'langan − hisoblangan          (manfiy — qarz)
```

- Davr qo'shilgan oydan chiqqan oygacha — ochiq bo'lsa **joriy oygacha** —
  har bir oy uchun to'liq hisoblanadi (oy o'rtasida qo'shilsa ham). Kelajakda
  boshlanadigan davr hali hech narsa hisoblamaydi.
- "Bugun" va "joriy oy" **Toshkent vaqti** bo'yicha (`Asia/Tashkent`),
  server qaysi zonada ishlashidan qat'i nazar.
- To'lov faqat o'quvchi o'qigan yoki o'qiyotgan guruh uchun qabul qilinadi.
- **Qarzdorlar** — hisoblangan > to'langan bo'lgan (o'quvchi, guruh)
  juftliklari, ko'p qarz birinchi. Hammasi bitta SQL so'rovda hisoblanadi,
  shuning uchun sahifalanadi va jami qarz barcha mos yozuvlar bo'yicha.
- Markazning platformaga to'lovi (`payment_requests`, `billing`) bilan
  adashtirmang.

### 3.15. Davomat

Bir o'quvchining bir guruh darsidagi bir kuni: `present`, `absent`, `late`,
`excused` (sababli). Qayta belgilash ustidan yozadi.

- Oy jurnali (`GET /groups/:id/attendance?month=YYYY-MM`): dars kunlari
  guruhning hafta kunlari va boshlanish/tugash sanalaridan hisoblanadi;
  qatorlar — o'sha oyda guruhda bo'lgan o'quvchilar.
- Kelajakdagi sanaga, guruh muddatidan tashqari sanaga yoki o'sha kuni
  guruhda bo'lmagan o'quvchiga belgi qo'yib bo'lmaydi (`400`).

### 3.16. Harakatlar tarixi (audit log)

Markazdagi har bir muhim amal `audit_logs` ga yoziladi: kim (foydalanuvchi
yoki super admin), qachon, qaysi amal (`<obyekt>.<amal>`, masalan
`payment.delete`), qaysi yozuv (`entity_id` va o'sha paytdagi nomi) va
tafsilotlar (so'rov maydonlari, summa, soni). Qamrov: foydalanuvchilar,
rollar, filiallar, xonalar, kurslar, guruhlar, o'quvchilar, guruhdagi
davrlar, lidlar, to'lovlar, davomat, tarif so'rovlari va super admin
qarorlari (tasdiqlash/rad etish — markazning o'z tarixiga).

- Amal muvaffaqiyatli bo'lgandan **keyin** yoziladi. Yozuv yiqilsa, xato
  logga chiqadi, amalning o'zi buzilmaydi.
- **Parollar hech qachon yozilmaydi** — nomida `password` bo'lgan har qanday
  maydon tashlab yuboriladi.
- FK yo'q: yozuv o'zi tasvirlagan narsadan uzoq yashashi kerak (o'chirilgan
  to'lov aynan so'raladigan narsa). Bajaruvchining ismi o'qishda
  `users` dan olinadi (o'chirilganlari ham).
- 1 yil saqlanadi, eskilari rejalashtiruvchi tomonidan o'chiriladi.

### 3.17. Avtomatik xabarlar va rejalashtiruvchi

Rejalashtiruvchi (`SchedulerService`) oddiy taymer bilan har **15 daqiqada**
ishlaydi (kutubxonasiz) va har bir vazifa o'z vaqti kelganini o'zi tekshiradi:

| Vazifa | Qachon | Kimga |
| --- | --- | --- |
| Obuna eslatmasi | Tugashiga 3 kun va 1 kun qolganda, 10:00 dan keyin | Markaz telefoni |
| Qarz eslatmasi | Har oyning 5-kuni, 10:00 dan keyin | Qarzdor o'quvchining ota-onasi (bo'lmasa o'zi) — markaz yoqqan bo'lsa |
| Kelmaganlik | Davomatda bugungi dars uchun «Kelmadi» belgilanganda (darhol) | Ota-ona (bo'lmasa o'quvchi) — markaz yoqqan bo'lsa |
| Tozalash | Har safar | Eski SMS kodlar, eskirgan login urinishlari, 1 yildan eski audit va xabarlar |

- **Takrorlanmaydi:** har bir xabar yuborishdan **oldin** `notifications`
  jadvaliga voqeani nomlovchi unikal kalit bilan yoziladi
  (`debt:<o'quvchi>:<guruh>:2026-10`). Kalit band bo'lsa, xabar ketmaydi —
  bir nechta server nusxasi yoki qayta ishga tushish takror SMS bermaydi.
  Yiqilgan yuborish `failed` bo'lib qoladi, qayta urinilmaydi.
- **Kim boshqaradi:** super admin SMS sozlamalarida umumiy kalit
  (`notifications_enabled`) va uchta shablon (`{education}`, `{student}`,
  `{group}`, `{amount}`, `{days}`, `{date}`) — ular Eskiz kabinetida
  tasdiqlangan bo'lishi shart. Markaz o'z sozlamalarida (`settings.manage`)
  ota-onalarga qaysi xabarlar ketishini tanlaydi — standart holatda ikkalasi
  ham o'chiq. Ro'yxatdan o'tish va parol kodlariga bu sozlamalar ta'sir
  qilmaydi.
- `NODE_ENV=test` da taymer ishga tushmaydi; testlar `tick(now)` ni
  kerakli "hozir" bilan chaqiradi.

### 3.18. Dashboard va hisobotlar

- **Markaz** (`GET /dashboard`, `reports.view`): faol o'quvchilar va shu oy
  qo'shilgan/chiqqanlar, faol guruhlar, lidlar voronkasi va shu oy yangi
  lidlar, tushum (shu oy, o'tgan oy, oxirgi 6 oy), jami qarz (faqat qarzdorlar
  yig'indisi — birovning ortiqcha to'lovi boshqasining qarzini yopmaydi),
  30 kunlik davomat foizi (`(keldi + kechikdi) / belgilar`) va bugungi darslar.
- **Super admin** (`GET /platform-stats`): holati bo'yicha markazlar,
  sinovdagi/pulli/tugagan obunalar, MRR bahosi (hozir ishlayotgan pulli
  davrlar: narx / kunlar × 30), tasdiqlangan to'lovlar va yangi markazlar
  (6 oy), kutilayotgan so'rovlar.
- Hammasi so'rov paytida SQL bilan sanaladi — alohida jadval yo'q.

### 3.19. Xarajatlar va oyliklar

- **Xarajat** — toifa (`rent`, `salary`, `utilities`, `marketing`,
  `supplies`, `tax`, `other`), summa, sana, ixtiyoriy filial va izoh.
  `salary` toifasini qo'lda kiritib bo'lmaydi — u oylik to'lovi bilan yoziladi.
- **Oylik stavkasi** — xodim (markaz foydalanuvchisi) uchun bittadan:
  `fixed` (oyiga summa), `percent` (o'z guruhlaridan o'sha oyda tushgan
  to'lovlarning 0–100 %), `per_student` (o'sha oy guruhlarida o'qigan har bir
  o'quvchi uchun summa).
- **Oylik varaqasi** (`GET /salaries?month=`) — stavkasi bor, faol guruhda
  o'qituvchi yoki o'sha oy uchun oylik olgan xodimlar: guruhlar, o'quvchilar,
  tushum, hisoblangan, to'langan, qoldiq. Ko'rsatkichlar guruhning **hozirgi**
  o'qituvchisi bo'yicha.
- **Oylik to'lovi** o'sha oy uchun yoziladi va bitta tranzaksiyada `salary`
  toifasidagi xarajat ham yaratadi. To'lov bekor qilinsa, xarajati ham
  o'chadi; bu xarajatni alohida o'chirib bo'lmaydi (`400`).
- Dashboard: shu oy xarajati va sof foyda (tushum − xarajat).

### 3.20. Saytdan lid qabul qilish

Markaz o'z saytidagi formani tizimga ulaydi — saytdan kelgan ariza lid bo'lib
tushadi (`source=website`, `status=new`). Yo'riqnoma va kod namunalari
interfeysda: `/settings` → "Saytdan lid qabul qilish".

- **Kalit.** Markazda bitta forma bo'ladi; `settings.manage` uni yoqadi,
  kalitini yangilaydi yoki o'chiradi. Kalit sir emas (sayt kodida ko'rinadi)
  va faqat lid qo'sha oladi. Yangilanganda eski kalit darhol ishlamay qoladi —
  begona saytda ishlatilsa yoki spam kelsa shunday qilinadi.
- **Ulash usullari:**
  1. **Vidjet** — `<script src=".../api/public/lead-form.js" data-key="...">`.
     Forma skript turgan joyga chiziladi (Shadow DOM — sayt stillari bilan
     aralashmaydi), 4 tilda, kurs tanlovi bilan. Atributlar: `data-lang`,
     `data-color`, `data-title`, `data-course`, `data-source`, `data-target`.
     Yuborilgach `document` da `edums:lead` hodisasi chiqadi (reklama pikseli
     uchun), sahifa manzilidagi `utm_*` lid izohiga yoziladi.
  2. **O'z formasi** — `POST /api/public/lead-forms/:key/leads`, JSON yoki
     form-urlencoded.
  3. **Tilda va boshqa webhook'lar** — o'sha manzil. Tilda'ning `test=test`
     tekshiruvi hech narsa yaratmaydi; javob doim `200` (Tilda faqat shuni
     qabul qiladi).
- **Maydonlar** katta-kichik harfsiz va bir nechta nom bilan o'qiladi:
  ism — `first_name`/`name`/`Name`/`fio`, telefon — `phone_number`/`phone`/`Phone`,
  izoh — `note`/`comment`/`message`. Familiya berilmasa, ismdagi birinchi
  so'zdan keyingisi familiyaga ajratiladi. Telefon `+998` ga keltiriladi
  (`90 123 45 67`, `+998 (90) 123-45-67`); O'zbekiston raqami bo'lmasa `400`.
  `email` va `utm_source`/`utm_medium`/`utm_campaign` izohga yoziladi.
  Noma'lum maydonlar e'tiborga olinmaydi.
- **Kurs** (`course_id`) — markazning faol kursi bo'lmasa, lid kurssiz
  saqlanadi: ariza kursdan muhimroq.
- **Takroriy ariza.** Shu telefondan ochiq lid (`new`, `contacted`, `trial`)
  bo'lsa, yangisi yaratilmaydi — ariza o'sha lidning izohiga sana bilan
  yoziladi. `won`/`lost` bo'lsa — yangi lid.
- **Spamdan himoya:** yashirin `website` maydoni to'ldirilgan ariza jimgina
  tashlab yuboriladi (javob baribir `200`); bir manzildan 10 daqiqada 10 ta,
  bitta formaga soatiga 200 ta so'rov (`429`). Hisob jarayon xotirasida —
  bitta instansiya uchun. Proksi (nginx) ortida `TRUST_PROXY=1` kerak, aks
  holda hamma tashrif buyuruvchi bitta manzil bo'lib ko'rinadi.
- Faol bo'lmagan (`suspended`, `inactive`, o'chirilgan) markazning formasi
  `404` qaytaradi. Obunasi tugagan markaz lidlarni qabul qilaveradi — ularni
  to'lovdan keyin ko'radi.
- `/api/public/*` ga istalgan domendan CORS ochiq; qolgan API faqat
  `CORS_ORIGIN` ga.

## 4. Ma'lumot modeli

```
super_admins                     educations
────────────                     ──────────
id            uuid PK            id            uuid PK
phone_number  varchar(20) UQ     name          varchar(150)
password      varchar(255)       phone_number  varchar(20) UQ
is_active     bool               logo_id       uuid → uploads (SET NULL)
created_at / updated_at          status        enum(active|suspended|inactive)
                                 created_at / updated_at / deleted_at

roles                                    permissions
─────                                    ───────────
id            uuid PK                    key     varchar(100) PK   -- "users.create"
education_id  uuid → educations (CASCADE)  module  varchar(50)     -- "users"
name          varchar(100)
description   varchar(255) NULL          role_permissions
is_system     bool  -- Owner             ────────────────
created_at / updated_at                  role_id        uuid → roles (CASCADE)
UQ (education_id, name)                  permission_key → permissions (CASCADE)

users                                    user_roles
─────                                    ──────────
id            uuid PK                    user_id  uuid → users (CASCADE)
education_id  uuid → educations (CASCADE)  role_id  uuid → roles (CASCADE)
first_name    varchar(100)
last_name     varchar(100)               uploads
phone_number  varchar(20) UQ             ───────
password      varchar(255)  -- bcrypt    id, path UQ, hash UQ (sha256),
avatar_id     uuid → uploads (SET NULL)  original_name, mime_type, size,
is_active     bool                       uploaded_by_id, uploaded_by_type,
created_at / updated_at / deleted_at     created_at
```

Qoidalar:

- `users.phone_number` butun tizim bo'yicha unikal (o'chirilganlar bilan
  birga) — login shu bo'yicha qidiradi.
- Rol nomi markaz ichida unikal (katta-kichik harf farqlanmaydi).
- Foydalanuvchi va markaz — soft delete. Rol — hard delete (9-qoidaga qarang).
- Yuklangan fayl mazmuni bo'yicha dedup qilinadi: bir xil rasm ikki marta
  saqlanmaydi.

Billing jadvallari:

```
tariffs            id, name UQ, description, price, duration_days,
                   max_users NULL, is_active, sort_order
subscriptions      id, education_id → educations (CASCADE), kind (trial|paid),
                   tariff_id → tariffs (SET NULL), tariff_name, price, max_users,
                   starts_at, ends_at
payment_requests   id, education_id → educations (CASCADE), tariff_id (SET NULL),
                   tariff_name, price, duration_days, max_users,
                   status (pending|approved|rejected|cancelled), requested_by_id,
                   note, reviewed_at
sms_codes          id, phone_number, purpose (register|password_reset),
                   code_hash (sha256), attempts, expires_at,
                   consumed_at
sms_settings       id (=1), driver (eskiz|console), eskiz_email,
                   eskiz_password_encrypted, eskiz_from, template,
                   notifications_enabled, subscription_template NULL,
                   debt_template NULL, absence_template NULL  -- NULL: kodda standart
education_settings education_id PK → educations (CASCADE), notify_absence, notify_debtors
notifications      id, education_id NULL, kind (subscription|debt|absence),
                   key UQ, phone_number, message, status, error, sent_at
platform_settings  id (=1), trial_days, payment_instructions
branches           id, education_id → educations (CASCADE), name, address NULL,
                   phone_number NULL, is_active   UQ (education_id, name)
rooms              id, education_id, branch_id → branches (RESTRICT), name,
                   capacity NULL, is_active       UQ (branch_id, name)
courses            id, education_id → educations (CASCADE), name, description,
                   price, duration_months NULL, is_active   UQ (education_id, name)
groups             id, education_id → educations (CASCADE),
                   branch_id → branches (RESTRICT), course_id → courses (RESTRICT),
                   teacher_id → users (SET NULL), room_id → rooms (RESTRICT),
                   name, price, start_date, end_date NULL, lesson_days smallint[],
                   lesson_start time, lesson_end time, status (active|finished)
students           id, education_id → educations (CASCADE), branch_id → branches
                   (RESTRICT), first_name, last_name, phone_number NULL,
                   parent_name NULL, parent_phone NULL, birth_date NULL, note,
                   status (active|archived)
group_students     id, education_id, group_id → groups (RESTRICT),
                   student_id → students (RESTRICT), joined_at, left_at NULL,
                   monthly_price     UQ (group_id, student_id) WHERE left_at IS NULL
student_payments   id, education_id, student_id → students (RESTRICT),
                   group_id → groups (RESTRICT), amount, method, paid_at, note,
                   received_by_id → users (SET NULL)
attendance         id, education_id, group_id → groups (RESTRICT),
                   student_id → students (RESTRICT), date, status,
                   marked_by_id → users (SET NULL)   UQ (group_id, student_id, date)
expenses           id, education_id → educations (CASCADE), branch_id → branches
                   (SET NULL), category, amount, spent_at, note,
                   salary_payout_id NULL, created_by_id → users (SET NULL)
salary_rates       user_id PK → users (CASCADE), education_id, type, value
salary_payouts     id, education_id, user_id → users (CASCADE), month (YYYY-MM),
                   amount, paid_at, note, created_by_id → users (SET NULL)
audit_logs         id, education_id NULL, actor_type, actor_id, action, entity_type,
                   entity_id NULL, summary, details jsonb, created_at   (FK yo'q)
leads              id, education_id → educations (CASCADE), branch_id, course_id,
                   student_id (hammasi SET NULL), first_name, last_name NULL,
                   phone_number, source, status, note
lead_forms         id, education_id → educations (CASCADE) UQ, key varchar(32) UQ
login_attempts     id, scope (user|super_admin), phone_number, created_at
                   -- faqat muvaffaqiyatsiz urinishlar
```

## 5. Ruxsatlar katalogi

| Modul | Kalit | Ma'nosi |
| --- | --- | --- |
| Foydalanuvchilar | `users.view` | Ro'yxat va ma'lumotlarni ko'rish |
| | `users.create` | Yangi foydalanuvchi qo'shish |
| | `users.update` | Tahrirlash, rollarini o'zgartirish, faolsizlantirish, parolini tiklash |
| | `users.delete` | O'chirish |
| Rollar | `roles.view` | Rollar ro'yxati va ularning ruxsatlarini ko'rish |
| | `roles.create` | Yangi rol yaratish |
| | `roles.update` | Rol nomi va ruxsatlarini o'zgartirish |
| | `roles.delete` | Rolni o'chirish |
| Tarif va to'lov | `billing.manage` | Obuna holatini ko'rish, tarif tanlash, to'lov so'rovi |
| Filiallar | `branches.view` | Filiallar sahifasi (ro'yxatning o'zi hammaga ochiq) |
| | `branches.create` | Filial qo'shish |
| | `branches.update` | Tahrirlash, faolsizlantirish |
| | `branches.delete` | O'chirish (oxirgisi va band filial emas) |
| Kurslar | `courses.view` | Kurslar sahifasi (ro'yxatning o'zi hammaga ochiq) |
| | `courses.create` | Kurs qo'shish |
| | `courses.update` | Tahrirlash, faolsizlantirish |
| | `courses.delete` | O'chirish (guruhlari yo'q bo'lsa) |
| Guruhlar | `groups.view` | Guruhlar ro'yxati va dars jadvali |
| | `groups.create` | Guruh ochish |
| | `groups.update` | Tahrirlash, tugatish |
| | `groups.delete` | O'chirish (o'quvchilari yo'q bo'lsa) |
| O'quvchilar | `students.view` | Ro'yxat, o'quvchi sahifasi, guruhlar tarixi |
| | `students.create` | O'quvchi qo'shish |
| | `students.update` | Tahrirlash, arxivlash, guruhga qo'shish/chiqarish, oylik narx |
| | `students.delete` | O'chirish (tarixi yo'q bo'lsa) |
| Lidlar | `leads.view` | Ro'yxat va voronka |
| | `leads.create` | Lid qo'shish |
| | `leads.update` | Tahrirlash, holat; `students.create` bilan — o'quvchiga aylantirish |
| | `leads.delete` | O'chirish |
| O'quvchi to'lovlari | `payments.view` | Kassa, o'quvchi balansi, qarzdorlar |
| | `payments.create` | To'lov qabul qilish |
| | `payments.delete` | To'lovni o'chirish |
| Davomat | `attendance.view` | Guruh jurnali, o'quvchi davomati |
| | `attendance.mark` | Kunni belgilash |
| Harakatlar tarixi | `audit.view` | Markaz audit logini ko'rish |
| Markaz sozlamalari | `settings.manage` | Ota-onalarga SMS: kelmaganlik va qarz eslatmasi; saytdagi forma kaliti |
| Hisobotlar | `reports.view` | Bosh sahifa (dashboard): tushum, qarz, davomat, voronka |
| Xarajatlar | `expenses.view` | Xarajatlar ro'yxati va yig'indisi |
| | `expenses.manage` | Xarajat qo'shish va o'chirish |
| Oyliklar | `salaries.view` | Oylik varaqasi va to'lovlari |
| | `salaries.manage` | Stavka qo'yish, oylik to'lash va bekor qilish |

Keyingi bosqichlar shu jadvalga qator qo'shadi (`courses.view`,
`students.create`, ...). Yangi ruxsat qo'shish tartibi:

1. `src/permissions/permissions.catalog.ts` ga kalit qo'shish;
2. endpointga `@RequirePermissions('...')` qo'yish;
3. frontendda `PERMISSION_KEYS` va lug'atlarga ruxsat nomini yozish.

Owner yangi ruxsatni avtomatik oladi; qolgan rollarga uni markaz o'zi beradi.

## 6. Biznes qoidalar

Ular backendda tekshiriladi; frontend faqat tugmalarni yashiradi.

**Huquqni oshirishdan himoya (privilege escalation):**

1. Foydalanuvchi rolga **faqat o'zida bor ruxsatlarni** bera oladi. `users.view`
   va `roles.update` ruxsati bo'lgan odam o'z roliga `users.delete`ni qo'sha
   olmaydi.
2. Foydalanuvchi boshqa odamga **faqat ruxsatlari o'zinikidan oshmaydigan
   rollarni** biriktira oladi.
3. Foydalanuvchi **ruxsatlari o'zinikidan keng** bo'lgan odamni tahrirlay,
   o'chira yoki parolini tiklay olmaydi (quyi xodim yuqorisini boshqarmaydi).
   O'zinikidan keng ruxsatli rolni ham tahrirlay yoki o'chira olmaydi.
4. Owner uchun bu cheklovlar yo'q — u hamma ruxsatga ega.

**Owner:**

5. Owner rolini faqat owner biriktiradi va olib tashlaydi.
6. Markazda kamida bitta faol owner qolishi shart: oxirgi ownerni o'chirish,
   faolsizlantirish yoki undan Owner rolini olish mumkin emas.
7. Owner rolini tahrirlab va o'chirib bo'lmaydi.

**O'zi bilan ishlash:**

8. Foydalanuvchi `/users` orqali o'zini o'chira olmaydi, o'z rollarini
   o'zgartira olmaydi va o'zini faolsizlantira olmaydi. O'z ismi, rasmi va
   parolini `/auth/me` orqali o'zgartiradi.

**Rollar:**

9. Hech bo'lmasa bitta foydalanuvchiga biriktirilgan rolni o'chirib bo'lmaydi
   (`409`). Avval foydalanuvchilardan olib tashlash kerak — shunda hech kim
   bilmagan holda ruxsatlarini yo'qotmaydi.
10. Foydalanuvchida kamida bitta rol bo'lishi shart.

## 7. API

Barcha yo'llar `/api` prefiksi bilan. Swagger: `/api-docs`.

Javob konvertlari:

```jsonc
{ "success": true, "data": { ... } }                                  // bitta yozuv
{ "success": true, "data": [ ... ], "count": 42, "limit": 20, "offset": 0 } // ro'yxat
{ "success": true, "message": "..." }                                 // o'chirish
{ "success": false, "statusCode": 403, "message": "...", "path": "...", "timestamp": "..." }
```

### 7.1. Super admin

| Metod | Yo'l | Tavsif |
| --- | --- | --- |
| POST | `/super_admin/login` | Login |
| GET | `/super_admin/verify_token` | Tokenni tekshirish |
| GET | `/educations` | Markazlar ro'yxati (`search`, `status`) |
| GET | `/educations/:id` | Bitta markaz |
| POST | `/educations` | Markaz yaratish — Owner roli avtomatik ochiladi |
| PATCH | `/educations/:id` | Tahrirlash |
| DELETE | `/educations/:id` | O'chirish (soft) |
| GET | `/educations/:id/subscriptions` | Markaz obunalari tarixi |
| GET | `/educations/:id/owners` | Markaz ownerlari |
| POST | `/educations/:id/owners` | Owner yaratish |
| PATCH | `/educations/:id/owners/:user_id/password` | Owner parolini tiklash |

| GET | `/tariffs` | Barcha tariflar |
| POST | `/tariffs` | Tarif yaratish |
| PATCH | `/tariffs/:id` | Tarifni tahrirlash |
| DELETE | `/tariffs/:id` | Tarifni o'chirish |
| GET | `/payment-requests` | To'lov so'rovlari (`status`, `limit`, `offset`) |
| PATCH | `/payment-requests/:id/approve` | Tasdiqlash — pulli davr ochiladi |
| PATCH | `/payment-requests/:id/reject` | Rad etish (`note` — sabab) |
| GET | `/sms-settings` | SMS (Eskiz) sozlamalari — parolsiz, `has_eskiz_password` bilan |
| PATCH | `/sms-settings` | Saqlash; bo'sh `eskiz_password` — eski parol qoladi |
| POST | `/sms-settings/test` | Sinov SMS (`phone_number`) |
| GET | `/platform-settings` | Sinov muddati va to'lov ko'rsatmasi |
| PATCH | `/platform-settings` | Saqlash (`trial_days`, `payment_instructions`) |

### 7.2. Autentifikatsiya (foydalanuvchi)

| Metod | Yo'l | Tavsif |
| --- | --- | --- |
| POST | `/auth/register/send-code` | Ro'yxatdan o'tish: telefonga SMS kod |
| POST | `/auth/register` | Markaz + owner + bepul sinov; javob login bilan bir xil |
| POST | `/auth/password/send-code` | Parolni unutdim: login telefoniga SMS kod |
| POST | `/auth/password/reset` | Kod + yangi parol; javob login bilan bir xil |
| POST | `/auth/login` | Login → `token` + profil |
| GET | `/auth/me` | Profil + rollar + **samarali ruxsatlar ro'yxati** |
| PATCH | `/auth/me` | O'z ismi, familiyasi, rasmi |
| PATCH | `/auth/me/password` | O'z parolini almashtirish (`current_password` talab qilinadi) |

`/auth/me` javobi frontend uchun asosiy manba — menyu va tugmalar shu
`permissions` ro'yxatiga qarab ko'rsatiladi:

```json
{
  "id": "…", "first_name": "Ali", "last_name": "Valiyev",
  "phone_number": "+998901234568",
  "education": { "id": "…", "name": "EDU Group", "logo_url": null },
  "roles": [{ "id": "…", "name": "Menejer", "is_system": false }],
  "is_owner": false,
  "permissions": ["users.view", "users.create"],
  "avatar_id": null,
  "avatar_url": null
}
```

### 7.3. Ruxsatlar

| Metod | Yo'l | Ruxsat | Tavsif |
| --- | --- | --- | --- |
| GET | `/permissions` | (login yetarli) | Katalog, modullar bo'yicha guruhlangan |

### 7.4. Rollar

| Metod | Yo'l | Ruxsat | Tavsif |
| --- | --- | --- | --- |
| GET | `/roles` | `roles.view`, `users.create` yoki `users.update` (biri yetarli) | Ro'yxat (`search`), har birida `users_count`. Foydalanuvchi formasida rol tanlash uchun ham kerak |
| GET | `/roles/:id` | `roles.view` | Bitta rol |
| POST | `/roles` | `roles.create` | `{ name, description?, permissions: string[] }` |
| PATCH | `/roles/:id` | `roles.update` | Xuddi shu maydonlar, qisman |
| DELETE | `/roles/:id` | `roles.delete` | Faqat hech kimga biriktirilmagan rol |

### 7.5. Foydalanuvchilar

| Metod | Yo'l | Ruxsat | Tavsif |
| --- | --- | --- | --- |
| GET | `/branches` | `branches.view` | Filiallar: nom, manzil, telefon, holat. Har bir filialning xonalari (oyna) |
| `/courses` | `courses.view` | Kurslar: nom, narx, davomiyligi, holat |
| `/groups` | `groups.view` | Guruhlar: filtrlar (filial, kurs, o'qituvchi, holat), forma — kurs narxi taklif qilinadi, hafta kunlari tugmalari |
| `/groups/:id` | `groups.view` | Guruh: ma'lumotlar, o'quvchilar (chiqqanlar ham), o'quvchini qidirib qo'shish, davrni tahrirlash/chiqarish; oy davomat jurnali (sana bosilsa — belgilash) |
| `/students` | `students.view` | O'quvchilar: qidiruv, filial/holat filtri, guruhlari |
| `/students/:id` | `students.view` | O'quvchi: aloqa, ota-ona, guruhlar tarixi, guruhga qo'shish; balans va to'lovlar (`payments.view`), oy davomati (`attendance.view`) |
| `/cashbox` | `payments.view` | Kassa: to'lovlar, filtrlar (usul, sana oralig'i), yig'indi, to'lov qabul qilish |
| `/debtors` | `payments.view` | Qarzdorlar: hisoblangan/to'langan/qarz, jami qarz, bir bosishda to'lov |
| `/audit` | `audit.view` | Harakatlar tarixi: tur, xodim va sana filtri, tafsilotlar |
| `/expenses` | `expenses.view` | Xarajatlar: toifa va sana filtri, yig'indi, qo'shish |
| `/salaries` | `salaries.view` | Oylik varaqasi (oy tanlash), stavka va to'lash oynalari, shu oy to'lovlari |
| `/leads` | `leads.view` | Voronka kartalari, filtrlar, jadvalda holatni o'zgartirish, o'quvchiga aylantirish |
| `/schedule` | `groups.view` | Haftalik dars jadvali: har bir kun ustuni, filial/o'qituvchi/xona filtri |
| `/users` | `users.view` | Ro'yxat (`search`, `role_id`, `is_active`, `limit`, `offset`) |
| GET | `/users/:id` | `users.view` | Bitta foydalanuvchi |
| POST | `/users` | `users.create` | `{ first_name, last_name, phone_number, password, role_ids, avatar_id? }` |
| PATCH | `/users/:id` | `users.update` | Profil, `role_ids`, `is_active` |
| PATCH | `/users/:id/password` | `users.update` | Parolni tiklash |
| DELETE | `/users/:id` | `users.delete` | O'chirish (soft) |

### 7.6. Tariflar (ochiq) va billing

| Metod | Yo'l | Ruxsat | Tavsif |
| --- | --- | --- | --- |
| GET | `/tariffs/public` | (login shart emas) | Sotuvdagi tariflar — landing page uchun |
| GET | `/platform-settings/public` | (login shart emas) | `{ trial_days }` — landing va ro'yxatdan o'tish matnlari uchun |
| GET | `/billing` | `billing.manage` | Obuna holati, tariflar, so'rovlar, tarix, to'lov ko'rsatmasi |
| POST | `/billing/requests` | `billing.manage` | Tarif tanlash (`tariff_id`) |
| DELETE | `/billing/requests/:id` | `billing.manage` | Kutilayotgan so'rovni bekor qilish |

`/billing` va `/auth/me` obuna tugaganda ham ishlaydi.

### 7.7. Fayllar

| Metod | Yo'l | Kim | Tavsif |
| --- | --- | --- | --- |
| POST | `/uploads` | Har qanday login qilgan | Rasm yuklash (JPEG/PNG/WEBP/GIF, `file` maydoni). Javobdagi `id` → `avatar_id` / `logo_id` |

Fayllar `/uploads/...` manzilida statik beriladi. Ro'yxat va o'chirish
endpointlari ataylab yo'q: fayllar markazga bog'lanmagan, shuning uchun ular
bir markaz fayllarini boshqasiga ochib qo'yardi.

### 7.8. Filiallar

| Metod | Yo'l | Ruxsat | Tavsif |
| --- | --- | --- | --- |
| GET | `/branches` | (login yetarli) | Ro'yxat, faollari birinchi |
| GET | `/branches/:id` | `branches.view` | Bitta filial |
| POST | `/branches` | `branches.create` | `{ name, address?, phone_number?, is_active? }` |
| PATCH | `/branches/:id` | `branches.update` | Xuddi shu maydonlar, qisman |
| DELETE | `/branches/:id` | `branches.delete` | Oxirgi va band filial — `409` |

### 7.9. Kurslar va xonalar

| Metod | Yo'l | Ruxsat | Tavsif |
| --- | --- | --- | --- |
| GET | `/courses` | (login yetarli) | Kurslar, faollari birinchi |
| GET | `/courses/:id` | `courses.view` | Bitta kurs |
| POST | `/courses` | `courses.create` | `{ name, description?, price, duration_months?, is_active? }` |
| PATCH | `/courses/:id` | `courses.update` | Qisman |
| DELETE | `/courses/:id` | `courses.delete` | Guruhlari bor — `409` |
| GET | `/rooms` | (login yetarli) | `branch_id` bo'yicha filter |
| POST | `/rooms` | `branches.update` | `{ branch_id, name, capacity?, is_active? }` |
| PATCH | `/rooms/:id` | `branches.update` | Filialdan tashqari maydonlar |
| DELETE | `/rooms/:id` | `branches.update` | Guruhlari bor — `409` |
| GET | `/users/options` | (login yetarli) | Faol foydalanuvchilar: `id`, ism — o'qituvchi tanlash uchun |

### 7.10. Guruhlar

| Metod | Yo'l | Ruxsat | Tavsif |
| --- | --- | --- | --- |
| GET | `/groups` | `groups.view` | `search`, `branch_id`, `course_id`, `teacher_id`, `status`, `limit`, `offset`. Javobda `students_count` va `room: { id, name, capacity }` — guruh to'lganini ko'rsatish uchun |
| GET | `/groups/schedule` | `groups.view` | Faol guruhlar (sahifalanmaydi), dars vaqti bo'yicha; `branch_id`, `teacher_id`, `room_id` |
| GET | `/groups/:id` | `groups.view` | Bitta guruh |
| POST | `/groups` | `groups.create` | `{ name, course_id, branch_id, teacher_id?, room_id?, price?, start_date, end_date?, lesson_days, lesson_start, lesson_end }`; band vaqt — `409` |
| PATCH | `/groups/:id` | `groups.update` | Qisman, `status` ham |
| DELETE | `/groups/:id` | `groups.delete` | O'quvchilari bor — `409` |

Guruh javobida kurs, filial, xona (`{ id, name }`) va o'qituvchi
(`{ id, first_name, last_name }`) ichma-ich keladi. Sana — `YYYY-MM-DD`,
vaqt — `HH:MM`.

### 7.11. O'quvchilar va guruhdagi davrlar

| Metod | Yo'l | Ruxsat | Tavsif |
| --- | --- | --- | --- |
| GET | `/students` | `students.view` | `search` (ism, telefon, ota-ona telefoni), `branch_id`, `group_id`, `status`, `limit`, `offset`; har birida hozirgi guruhlari |
| GET | `/students/:id` | `students.view` | Bitta o'quvchi |
| GET | `/students/:id/enrollments` | `students.view` | Guruhlar tarixi, yangisi birinchi |
| POST | `/students` | `students.create` | `{ branch_id, first_name, last_name, phone_number?, parent_name?, parent_phone?, birth_date?, note?, status? }` |
| PATCH | `/students/:id` | `students.update` | Qisman |
| DELETE | `/students/:id` | `students.delete` | Tarixi bor — `409` |
| GET | `/groups/:id/students` | `groups.view` yoki `students.view` | Guruhdagilar; `include_left=true` — chiqqanlar ham |
| POST | `/groups/:id/students` | `students.update` | `{ student_id, joined_at?, monthly_price? }`; ochiq davr bor — `409` |
| PATCH | `/enrollments/:id` | `students.update` | `{ joined_at?, left_at?, monthly_price? }` |

### 7.12. Lidlar

| Metod | Yo'l | Ruxsat | Tavsif |
| --- | --- | --- | --- |
| GET | `/leads` | `leads.view` | `search`, `status`, `source`, `branch_id`, `course_id`, `limit`, `offset` |
| GET | `/leads/stats` | `leads.view` | `{ new, contacted, trial, won, lost }` — voronka |
| GET | `/leads/:id` | `leads.view` | Bitta lid |
| POST | `/leads` | `leads.create` | `{ first_name, last_name?, phone_number, source?, status?, branch_id?, course_id?, note? }` (`won` emas) |
| PATCH | `/leads/:id` | `leads.update` | Qisman; `won` lidning holati o'zgarmaydi |
| POST | `/leads/:id/convert` | `leads.update` + `students.create` | `{ branch_id, last_name, first_name?, phone_number?, parent_name?, parent_phone?, group_id?, monthly_price? }` |
| DELETE | `/leads/:id` | `leads.delete` | O'quvchi qoladi |

### 7.13. O'quvchi to'lovlari, balans, qarzdorlar

| Metod | Yo'l | Ruxsat | Tavsif |
| --- | --- | --- | --- |
| GET | `/payments` | `payments.view` | `search`, `student_id`, `group_id`, `branch_id`, `method`, `from`, `to`, `limit`, `offset`; javobda qo'shimcha `sum` |
| POST | `/payments` | `payments.create` | `{ student_id, group_id, amount, method?, paid_at?, note? }` |
| DELETE | `/payments/:id` | `payments.delete` | Xato kiritilgan to'lov |
| GET | `/debtors` | `payments.view` | `search`, `branch_id`, `group_id`, `limit`, `offset`; javobda qo'shimcha `total_debt` |
| GET | `/students/:id/balance` | `payments.view` | Guruhlar bo'yicha: `charged`, `paid`, `balance`, ochiq davr narxi |

### 7.14. Davomat

| Metod | Yo'l | Ruxsat | Tavsif |
| --- | --- | --- | --- |
| GET | `/groups/:id/attendance` | `attendance.view` | `month=YYYY-MM` (standart — joriy): `lesson_dates`, `students[].records` |
| PUT | `/groups/:id/attendance` | `attendance.mark` | `{ date, records: [{ student_id, status }] }` |
| GET | `/students/:id/attendance` | `attendance.view` | `month`: belgilar va `summary` |

### 7.15. Harakatlar tarixi

| Metod | Yo'l | Ruxsat | Tavsif |
| --- | --- | --- | --- |
| GET | `/audit-logs` | `audit.view` | `entity_type`, `action`, `entity_id`, `actor_id`, `from`, `to`, `limit`, `offset`; yangisi birinchi |

### 7.16. Markaz sozlamalari

| Metod | Yo'l | Ruxsat | Tavsif |
| --- | --- | --- | --- |
| GET | `/education-settings` | `settings.manage` | `notify_absence`, `notify_debtors`, `notifications_available` (super admin kaliti) |
| PATCH | `/education-settings` | `settings.manage` | `{ notify_absence?, notify_debtors? }` |

SMS sozlamalari (`/sms-settings`, super admin) endi `notifications_enabled`,
`subscription_template`, `debt_template`, `absence_template` ni ham qaytaradi
va qabul qiladi.

### 7.17. Hisobotlar

| Metod | Yo'l | Ruxsat | Tavsif |
| --- | --- | --- | --- |
| GET | `/dashboard` | `reports.view` | Markaz ko'rsatkichlari — 3.18 |
| GET | `/platform-stats` | Super admin | Platforma ko'rsatkichlari — 3.18 |

### 7.18. Xarajatlar va oyliklar

| Metod | Yo'l | Ruxsat | Tavsif |
| --- | --- | --- | --- |
| GET | `/expenses` | `expenses.view` | `category`, `branch_id`, `from`, `to`, `limit`, `offset`; qo'shimcha `sum` |
| POST | `/expenses` | `expenses.manage` | `{ category, amount, spent_at?, branch_id?, note? }` (`salary` emas) |
| DELETE | `/expenses/:id` | `expenses.manage` | Oylik xarajati — `400` |
| GET | `/salaries` | `salaries.view` | `month`: varaqa va jami |
| PUT | `/salaries/rates/:user_id` | `salaries.manage` | `{ type, value }` |
| DELETE | `/salaries/rates/:user_id` | `salaries.manage` | Stavkani olib tashlash |
| GET | `/salaries/payouts` | `salaries.view` | `month`, `user_id` |
| POST | `/salaries/payouts` | `salaries.manage` | `{ user_id, month, amount, paid_at?, note? }` — xarajat bilan birga |
| DELETE | `/salaries/payouts/:id` | `salaries.manage` | Xarajati bilan birga bekor qilish |

### 7.19. Saytdagi forma

| Metod | Yo'l | Ruxsat | Tavsif |
| --- | --- | --- | --- |
| GET | `/lead-form` | `settings.manage` | `{ key, created_at, updated_at }` yoki `null` — o'chirilgan |
| POST | `/lead-form` | `settings.manage` | Yoqish yoki kalitni yangilash (`201`) |
| DELETE | `/lead-form` | `settings.manage` | O'chirish; yoqilmagan bo'lsa `404` |
| GET | `/public/lead-form.js` | Ochiq | Vidjet skripti |
| GET | `/public/lead-forms/:key` | Ochiq | `{ education_name, courses: [{ id, name }] }` — faol kurslar |
| POST | `/public/lead-forms/:key/leads` | Ochiq | Ariza — 3.20. Javob `200` `{ success, message }`; `400`, `404`, `429` |

### 7.20. Xato kodlari

| Kod | Qachon |
| --- | --- |
| 400 | Validatsiya xatosi, noma'lum ruxsat kaliti, boshqa markazning roli |
| 401 | Token yo'q/yaroqsiz, login yoki parol noto'g'ri, hisob faol emas |
| 402 | Obuna muddati tugagan — tarif tanlash kerak |
| 403 | Ruxsat yetmaydi, 6-bo'limdagi qoidalar buzilgan, markaz faol emas |
| 404 | Yozuv yo'q yoki boshqa markazga tegishli |
| 409 | Telefon, rol/tarif/filial/kurs/xona nomi band; rol foydalanuvchilarga biriktirilgan; filial/kurs/xona/guruh ishlatilmoqda; xona yoki o'qituvchi shu vaqtda band |
| 429 | SMS kod juda tez-tez so'ralgan; login'da 15 daqiqada 5 marta noto'g'ri parol; saytdagi formaga juda ko'p so'rov |

## 8. Frontend

| Sahifa | Kim ko'radi | Tarkibi |
| --- | --- | --- |
| `/dashboard` | `reports.view` | Bosh sahifa: ko'rsatkichlar, oylik tushum grafigi, bugungi darslar, lidlar voronkasi |
| `/overview` | Super admin | Umumiy ko'rinish: markazlar, obunalar, MRR, to'lovlar va yangi markazlar grafiklari |
| `/` | Hamma | Landing page: imkoniyatlar, qanday boshlanadi, tariflar (bazadan), "Bepul boshlash" |
| `/register` | Hamma | Ro'yxatdan o'tish: ma'lumotlar → SMS kod → darhol kabinetga |
| `/login` | Hamma | Bitta forma: avval foydalanuvchi, keyin super admin sifatida kirishga urinadi |
| `/forgot-password` | Hamma | Parolni unutdim: telefon → SMS kod + yangi parol → darhol kabinetga |
| `/billing` | `billing.manage` | Obuna holati, tarif tanlash, to'lov ko'rsatmasi, so'rovlar va tarix |
| `/tariffs` | Super admin | Tariflarni boshqarish |
| `/payments` | Super admin | To'lov so'rovlarini tasdiqlash / rad etish |
| `/sms-settings` | Super admin | Eskiz ulanishi: rejim, email/parol, "from", shablon, sinov SMS; avtomatik xabarlar kaliti va shablonlari |
| `/settings` | `settings.manage` | Markaz sozlamalari: ota-onalarga kelmaganlik va qarz haqida SMS; saytdan lid qabul qilish — kalit, vidjet kodi va ko'rinishi, API va Tilda yo'riqnomasi |
| `/platform-settings` | Super admin | Bepul sinov muddati va to'lov ko'rsatmasi |
| `/educations` | Super admin | Markazlar ro'yxati, yaratish/tahrirlash |
| `/educations/:id` | Super admin | Markaz ma'lumoti, ownerlar, owner qo'shish, parol tiklash |
| `/users` | `users.view` | Jadval: ism, telefon, rollar, holat. Filtr: rol, holat. Qo'shish/tahrirlash formasi — rollarni ko'p tanlash |
| `/roles` | `roles.view` | Rollar ro'yxati (`users_count` bilan). Forma: nom, tavsif, modullar bo'yicha guruhlangan ruxsat checkboxlari |
| `/profile` | Foydalanuvchi | O'z ma'lumotlari, rollari, ismi/rasmini va parolini o'zgartirish |

- Menyu bandlari va tugmalar ruxsatga qarab ko'rsatiladi
  (`can(session, 'users.create')`). Bu faqat qulaylik uchun — haqiqiy tekshiruv
  backendda.
- Sessiya ochilganda `/auth/me` qayta so'raladi, shuning uchun rol
  o'zgarishlari sahifa yangilanganda interfeysga ham ko'chadi.
- Rol formasida foydalanuvchida bo'lmagan ruxsatlar belgilab bo'lmaydigan
  holatda ko'rsatiladi (6-bo'lim, 1-qoida).
- Obuna tugagan foydalanuvchi faqat `/billing` va `/profile` da qoladi;
  sahifa tepasida sinov muddati yoki tugash haqida eslatma turadi.
- Interfeys 4 tilda: o'zbek (lotin/kirill), rus, ingliz.

## 9. Xavfsizlik

- Parollar bcrypt (10 raund) bilan saqlanadi, API hech qachon qaytarmaydi.
- JWT (`JWT_SECRET`, `JWT_EXPIRE`). Token ichida faqat `id`, `type`,
  `education_id` — rol va ruxsatlar tokenga yozilmaydi.
- Login xatosi "telefon yoki parol noto'g'ri" — qaysi biri noto'g'riligi
  aytilmaydi.
- Har bir so'rovda tekshiriladi: foydalanuvchi mavjud, faol, o'chirilmagan,
  markazi faol, obunasi amalda.
- SMS kodlar bazada faqat sha256 hash ko'rinishida saqlanadi.
- **Parol tanlashdan himoya:** bitta telefon raqamiga 15 daqiqa ichida 5 marta
  noto'g'ri parol kiritilsa, shu raqam bilan kirish `429` qaytaradi — to'g'ri
  parol bilan ham — eng eski urinish 15 daqiqalik oynadan chiqquncha.
  Foydalanuvchi va super admin logini alohida hisoblanadi; muvaffaqiyatli
  kirish raqamning hisoblagichlarini tozalaydi. IP bo'yicha emas, raqam
  bo'yicha: reverse proxy ortida barcha mijozlar bitta IP bilan keladi.
