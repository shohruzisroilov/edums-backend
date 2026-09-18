# 1-JARAYON: Super Admin markazni qo'shadi

Super admin yangi o'quv markazini tizimga kiritadi, unga tarif rejasini biriktiradi va
markaz adminiga login/parol beradi. Jarayon oxirida markaz admini o'z hisobi bilan
tizimga kira oladi.

Barcha yo'llar `/api` prefiksi bilan (`main.ts` dagi `setGlobalPrefix('api')`).
Swagger: `GET /api-docs`.

---

## 0. Ma'lumot modeli — "markaz" ikki qatlamdan iborat

Interfeysda "markaz" deb aytiladigan narsa bazada ikkiga bo'lingan:

| Qatlam | Jadval | Nima saqlanadi |
|---|---|---|
| **Tashkilot** (`education`) | `educations` | Nomi, aloqa telefoni, logo, status, **tarif va obuna** |
| **Filial** (`education_center`) | `education_centers` | **Manzil**, filial telefoni, ish vaqti, status |

Sabab: obuna butun tashkilot uchun sotiladi va uning barcha filiallarini qamraydi
(`EducationEntity` izohiga qarang). Manzil va ish vaqti esa har bir filialda boshqacha,
shuning uchun ular filialda turadi.

Rollar (`UserRole`):

| Rol | Qamrovi | Kim yaratadi |
|---|---|---|
| `owner` | Butun tashkilot — barcha filiallar | **Faqat super admin** |
| `administrator` | Biriktirilgan filial(lar) | Super admin yoki owner |
| `teacher` | Biriktirilgan filial(lar) | Super admin, owner yoki administrator |

> "Markaz admini" degani odatda **owner** — u filial ochadi, administrator qo'shadi va
> barcha filiallarni ko'radi. Agar hisob faqat bitta filial uchun bo'lsa, u
> `administrator` bo'ladi.

---

## 1. Super admin tizimga kiradi

```http
POST /api/super_admin/login
```

```json
{
  "phone_number": "+998901234567",
  "password": "SuperAdmin@123"
}
```

Javob: `{ "success": true, "token": "eyJ...", "super_admin": { ... } }`

Keyingi barcha so'rovlarda: `Authorization: Bearer <token>`.
Tokenni tekshirish — `GET /api/super_admin/verify_token`.

---

## 2. Tarif rejasini tanlash (yoki yaratish)

```http
GET /api/tariffs?is_active=true
```

Kerakli tarif bo'lmasa, o'sha yerda yaratiladi:

```http
POST /api/tariffs
```

```json
{
  "name": "Pro",
  "description": "O'rta va katta markazlar uchun",
  "price": 900000,
  "duration_days": 30,
  "max_students": 500,
  "max_teachers": 50,
  "is_active": true
}
```

`max_students` / `max_teachers` — `null` bo'lsa cheksiz.
Obuna muddati **`duration_days`** orqali hisoblanadi (4-bosqichga qarang).

---

## 3. (ixtiyoriy) Logo yuklash

```http
POST /api/uploads      # multipart/form-data, file maydoni
```

Javobdagi `id` keyingi bosqichda `logo_id` sifatida yuboriladi.

---

## 4. Markazni (tashkilotni) yaratish + tarifni biriktirish

```http
POST /api/educations
```

```json
{
  "name": "EDU Group",
  "phone_number": "+998901112233",
  "logo_id": null,
  "status": "active",
  "tariff_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6"
}
```

Nima bo'ladi:

1. Telefon raqami band emasligi tekshiriladi (band bo'lsa — `409`).
2. Tashkilot yoziladi; `status` ko'rsatilmasa **`active`**.
3. `tariff_id` yuborilgan bo'lsa, **darhol obuna davri ochiladi**
   (`EducationsService.openSubscription`):
   - `starts_at = hozir`, `ends_at = hozir + tariff.duration_days`
   - tarif nomi, narxi va limitlari **nusxa qilib** saqlanadi — tarif keyin
     tahrirlansa ham bu davr o'zgarmaydi
   - `status = active`

Javobda `current_subscription` to'ldirilgan holda qaytadi:

```json
{
  "success": true,
  "data": {
    "id": "...",
    "name": "EDU Group",
    "status": "active",
    "current_subscription": {
      "tariff_name": "Pro",
      "price": 900000,
      "duration_days": 30,
      "max_students": 500,
      "starts_at": "2026-09-07T09:12:00.000Z",
      "ends_at": "2026-10-07T09:12:00.000Z",
      "status": "active"
    },
    "centers": []
  }
}
```

Tarifni keyinroq almashtirish yoki bekor qilish:

```http
PATCH /api/educations/:id/tariff     { "tariff_id": "..." }   # null = obunani bekor qilish
GET   /api/educations/:id/subscriptions                       # obunalar tarixi
```

Eski davr o'chirilmaydi — u `replaced` / `cancelled` statusi bilan yopiladi va tarixda
qoladi.

---

## 5. Filialni ochish (manzil shu yerda)

```http
POST /api/education_centers
```

```json
{
  "education_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "name": "Chilonzor filiali",
  "phone_number": "+998901112244",
  "address": "Toshkent, Chilonzor 5",
  "working_hours": "09:00 - 20:00",
  "status": "active"
}
```

- Super admin uchun `education_id` **majburiy** (bo'lmasa `400`).
- Filial telefoni bitta tashkilot ichida takrorlanmaydi (turli tashkilotlarda mumkin).
- Bir nechta filial kerak bo'lsa, shu so'rov takrorlanadi.

---

## 6. Markaz adminiga login/parol berish

### Asosiy variant — owner (butun markaz uchun)

```http
POST /api/users
```

```json
{
  "first_name": "Ali",
  "last_name": "Valiyev",
  "phone_number": "+998901234568",
  "password": "Str0ngP@ssw0rd",
  "education_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "avatar_id": null
}
```

- `role` yuborilmaydi — bu endpoint **faqat owner** yaratadi.
- `education_center_ids` ham yuborilmaydi — owner barcha filiallarni qamraydi.
- Login identifikatori — **telefon raqami**; parol kamida 8 belgi va bcrypt bilan
  hashlanadi (o'qib bo'lmaydi, faqat almashtiriladi).
- Xuddi shu ishni `POST /api/educations/:id/owners` ham bajaradi — u yerda
  `education_id` URL dan olinadi.

### Muqobil variant — bitta filial administratori

```http
POST /api/education_centers/:id/staff
```

```json
{
  "first_name": "Dilshod",
  "last_name": "Karimov",
  "phone_number": "+998901234569",
  "password": "Str0ngP@ssw0rd",
  "role": "administrator"
}
```

`role` bu yerda faqat `administrator` yoki `teacher` bo'ladi; tashkilot va filial URL
dan aniqlanadi.

---

## 7. Tekshirish — markaz admini kiradi

```http
POST /api/auth/login
```

```json
{ "phone_number": "+998901234568", "password": "Str0ngP@ssw0rd" }
```

Javob:

```json
{
  "success": true,
  "token": "eyJ...",
  "user": { "role": "owner", "education_id": "...", "education_center_ids": [] }
}
```

Profil: `GET /api/auth/me` (Bearer token bilan).

> `education_center_ids` owner uchun bo'sh bo'ladi — bu xato emas: owner qamrovi
> filiallar ro'yxati bilan emas, tashkilot bilan belgilanadi.

---

## Jarayonning qisqa ketma-ketligi

| # | Amal | Endpoint |
|---|---|---|
| 1 | Super admin login | `POST /api/super_admin/login` |
| 2 | Tarif tanlash / yaratish | `GET /api/tariffs`, `POST /api/tariffs` |
| 3 | (ixtiyoriy) logo | `POST /api/uploads` |
| 4 | Markaz + obuna | `POST /api/educations` (`tariff_id` bilan) |
| 5 | Filial (manzil, ish vaqti) | `POST /api/education_centers` |
| 6 | Markaz admini (owner) | `POST /api/users` |
| 7 | Tekshirish | `POST /api/auth/login` |

### cURL ketma-ketligi

```bash
BASE=http://localhost:3000/api

TOKEN=$(curl -s -X POST $BASE/super_admin/login -H 'Content-Type: application/json' -d '{"phone_number":"+998901234567","password":"SuperAdmin@123"}' | jq -r .token)

TARIFF=$(curl -s "$BASE/tariffs?is_active=true" -H "Authorization: Bearer $TOKEN" | jq -r .data[0].id)

EDU=$(curl -s -X POST $BASE/educations -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d "{\"name\":\"EDU Group\",\"phone_number\":\"+998901112233\",\"tariff_id\":\"$TARIFF\"}" | jq -r .data.id)

curl -s -X POST $BASE/education_centers -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d "{\"education_id\":\"$EDU\",\"name\":\"Chilonzor filiali\",\"phone_number\":\"+998901112244\",\"address\":\"Toshkent, Chilonzor 5\",\"working_hours\":\"09:00 - 20:00\"}"

curl -s -X POST $BASE/users -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d "{\"first_name\":\"Ali\",\"last_name\":\"Valiyev\",\"phone_number\":\"+998901234568\",\"password\":\"Str0ngP@ssw0rd\",\"education_id\":\"$EDU\"}"

curl -s -X POST $BASE/auth/login -H 'Content-Type: application/json' -d '{"phone_number":"+998901234568","password":"Str0ngP@ssw0rd"}'
```

---

## Qoidalar va tez-tez uchraydigan xatolar

| Kod | Sabab |
|---|---|
| `400` | Validatsiya xatosi; super admin uchun `education_id` yuborilmagan; nofaol tarif biriktirilgan |
| `400` | **Ortiqcha maydon** — global `ValidationPipe` da `forbidNonWhitelisted: true`. Masalan `POST /api/users` ga `role` yoki `education_center_ids` yuborilsa |
| `401` | Token yo'q yoki muddati o'tgan; parol noto'g'ri; hisob `is_active: false` |
| `404` | `education_id`, `tariff_id` yoki `avatar_id` topilmadi |
| `409` | Telefon band — tashkilot uchun global, foydalanuvchi uchun global (soft-delete qilinganlari ham hisobga olinadi), filial uchun bitta tashkilot ichida |

Telefon formati hamma joyda bir xil: `+998XXXXXXXXX` (`PHONE_NUMBER_REGEX`).

---

## Hozircha shunday emas (TT dan farqlar)

Quyidagilar amalga oshirilmagan — jarayonni loyihalashda hisobga olish kerak.

1. **Obuna boshlanish sanasi tanlanmaydi.** `starts_at` har doim `new Date()`, ya'ni
   tarif biriktirilgan payt (`EducationsService.openSubscription`). Sanani tanlash uchun
   `CreateEducationDto` / `AssignTariffDto` ga `starts_at` qo'shilib, u
   `openSubscription` ga uzatilishi kerak.
2. **Tarif limitlari tekshirilmaydi.** `max_students` va `max_teachers` obunaga nusxa
   qilinadi, lekin talaba yoki o'qituvchi qo'shishda hech qayerda taqqoslanmaydi.
3. **Obuna muddati tugashi kirishni to'smaydi.** `ends_at` o'tib ketgan bo'lsa ham
   `POST /api/auth/login` ishlayveradi; `ends_at` faqat statistikada ("tez orada
   tugaydi") ishlatiladi.
4. **Alohida "login" maydoni yo'q** — login sifatida telefon raqami ishlatiladi.
5. **Manzil tashkilotda emas, filialda.** Bitta so'rov bilan "markaz + manzil + admin"
   yaratilmaydi: 4, 5 va 6-bosqichlar alohida so'rovlar. Bitta formadan bitta so'rov
   bilan yaratish kerak bo'lsa, ularni birlashtiruvchi endpoint qo'shish lozim.
