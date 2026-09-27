import * as bcrypt from 'bcrypt';
import { DataSource } from 'typeorm';
import { AttendanceEntity, AttendanceStatus } from '../../attendance/entities/attendance.entity';
import { BranchEntity } from '../../branches/entities/branch.entity';
import { CourseEntity } from '../../courses/entities/course.entity';
import { EducationEntity } from '../../educations/entities/education.entity';
import { ExpenseCategory, ExpenseEntity } from '../../expenses/entities/expense.entity';
import { GroupEntity, GroupStatus } from '../../groups/entities/group.entity';
import { LeadEntity, LeadSource, LeadStatus } from '../../leads/entities/lead.entity';
import { PaymentMethod, StudentPaymentEntity } from '../../payments/entities/student_payment.entity';
import { RoleEntity } from '../../roles/entities/role.entity';
import { RoomEntity } from '../../rooms/entities/room.entity';
import { EnrollmentEntity } from '../../students/entities/enrollment.entity';
import { StudentEntity, StudentStatus } from '../../students/entities/student.entity';
import { UserEntity } from '../../users/entities/user.entity';

const SALT_ROUNDS = 10;

const FIRST_NAMES = [
  'Shohrux', 'Azizbek', 'Dilnoza', 'Sardor', 'Madina', 'Jahongir', 'Zilola', 'Otabek',
  'Malika', 'Jasur', 'Sevinch', 'Bekzod', 'Gulnoza', 'Bobur', 'Kamola', 'Doston',
  'Nigora', 'Umidbek', 'Shahnoza', 'Rustam', 'Feruza', 'Sherzod', 'Rayhona', 'Farrux',
  'Lola', 'Jamshid', 'Mohira', 'Ulugbek', 'Zahro', 'Abbos', 'Nilufar', 'Islom',
  'Asal', 'Javohir', 'Gulsanam', 'Suhrob', 'Durona', 'Sanjar', 'Robiya', 'Mirzoid',
  'Laylo', 'Khurshid', 'Dildora', 'Shohjahon', 'Zebo', 'Akmal', 'Diyora', 'Humoyun',
  'Sabina', 'Doniyor', 'Guli', 'Elbek', 'Aziza', 'Shaxzod', 'Nodira', 'Anvar',
];

const LAST_NAMES = [
  'Karimov', 'Tursunov', 'Saidov', 'Olimov', 'Rahimov', 'Alimov', 'Zokirov', 'Qodirov',
  'Mahmudov', 'Yusupov', 'Ismoilov', 'Hasanov', 'Abdullayev', 'Nazarov', 'Sobirov',
  'Xolmatov', 'Tohirov', 'Ergashev', 'Rustamov', 'Botirov', 'Sultonov', 'Nurmatov',
];

export async function seed_demo_center(data_source: DataSource): Promise<void> {
  const query_runner = data_source.createQueryRunner();
  await query_runner.connect();
  await query_runner.startTransaction();

  try {
    const manager = query_runner.manager;
    const phone_number = '+998901234500';
    const password_str = 'DemoPass2026!';

    // Check if demo education already exists
    let education = await manager.findOne(EducationEntity, { where: { phone_number } });

    if (education) {
      console.log(`Demo education already exists (ID: ${education.id}). Overwriting demo data...`);
      // Delete existing demo education (CASCADE will delete related records)
      await manager.remove(education);
    }

    // 1. Create Demo Education
    education = manager.create(EducationEntity, {
      name: "EduMS Demo O'quv Markazi",
      phone_number,
    });
    education = await manager.save(education);

    // 2. Start Trial Subscription & Owner Role
    const owner_role = manager.create(RoleEntity, {
      education_id: education.id,
      name: 'Owner',
      description: 'Markazning toliq huquqli egasi',
      is_system: true,
    });
    const saved_owner_role = await manager.save(owner_role);

    const now = new Date();
    const ends_at = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
    const subscription = manager.create('SubscriptionEntity', {
      education_id: education.id,
      tariff_id: null,
      active: true,
      starts_at: now.toISOString().slice(0, 10),
      ends_at: ends_at.toISOString().slice(0, 10),
      is_trial: true,
    });
    await manager.save(subscription);

    // 3. Create Owner User & Teacher Users
    const password = await bcrypt.hash(password_str, SALT_ROUNDS);
    const owner_user = await manager.save(
      manager.create(UserEntity, {
        education_id: education.id,
        first_name: 'Demo',
        last_name: 'Admin',
        phone_number,
        password,
        roles: [saved_owner_role],
      }),
    );

    const teacher_role = await manager.save(
      manager.create(RoleEntity, {
        education_id: education.id,
        name: "O'qituvchi",
        description: "Dars beruvchi o'qituvchilar",
        is_system: false,
      }),
    );

    const teacher1 = await manager.save(
      manager.create(UserEntity, {
        education_id: education.id,
        first_name: 'Jasur',
        last_name: 'Alimov',
        phone_number: '+998901000001',
        password,
        roles: [teacher_role],
      }),
    );

    const teacher2 = await manager.save(
      manager.create(UserEntity, {
        education_id: education.id,
        first_name: 'Malika',
        last_name: 'Zokirova',
        phone_number: '+998901000002',
        password,
        roles: [teacher_role],
      }),
    );

    const teacher3 = await manager.save(
      manager.create(UserEntity, {
        education_id: education.id,
        first_name: 'Bekzod',
        last_name: 'Qodirov',
        phone_number: '+998901000003',
        password,
        roles: [teacher_role],
      }),
    );

    // 4. Create Branches & Rooms
    const branch1 = await manager.save(
      manager.create(BranchEntity, {
        education_id: education.id,
        name: 'Asosiy Filial (Bosh ofis)',
        address: "Toshkent sh., Yunusobod t., Amir Temur ko'chasi 105",
      }),
    );

    const branch2 = await manager.save(
      manager.create(BranchEntity, {
        education_id: education.id,
        name: 'Chilonzor Filiali',
        address: 'Toshkent sh., Chilonzor t., Qatortol 28',
      }),
    );

    const room1 = await manager.save(
      manager.create(RoomEntity, {
        branch_id: branch1.id,
        name: '101-Xona (IT Lab)',
        capacity: 20,
      }),
    );

    const room2 = await manager.save(
      manager.create(RoomEntity, {
        branch_id: branch1.id,
        name: '102-Xona (Lektoriy)',
        capacity: 30,
      }),
    );

    const room3 = await manager.save(
      manager.create(RoomEntity, {
        branch_id: branch2.id,
        name: '201-Xona (IELTS Hall)',
        capacity: 15,
      }),
    );

    const room4 = await manager.save(
      manager.create(RoomEntity, {
        branch_id: branch2.id,
        name: '202-Xona (Design Lab)',
        capacity: 18,
      }),
    );

    // 5. Create Courses
    const course1 = await manager.save(
      manager.create(CourseEntity, {
        education_id: education.id,
        name: 'Frontend Web Dasturlash (React & Next.js)',
        description: 'Zamonaviy veb dasturlash kursi HTML, CSS, React, TypeScript',
        monthly_price: 850000,
        duration_months: 6,
      }),
    );

    const course2 = await manager.save(
      manager.create(CourseEntity, {
        education_id: education.id,
        name: 'Python & Data Science / AI',
        description: 'Python asoslari, Django backend va Sun-iy intellekt',
        monthly_price: 900000,
        duration_months: 6,
      }),
    );

    const course3 = await manager.save(
      manager.create(CourseEntity, {
        education_id: education.id,
        name: 'IELTS Intensive (Target 7.5+)',
        description: 'Ingliz tili darajasini oshirish va IELTS imtihoniga tayyorlov',
        monthly_price: 750000,
        duration_months: 3,
      }),
    );

    const course4 = await manager.save(
      manager.create(CourseEntity, {
        education_id: education.id,
        name: 'Grafik Dizayn & UI/UX',
        description: 'Photoshop, Illustrator va Figma bilan noldan dizayn',
        monthly_price: 700000,
        duration_months: 4,
      }),
    );

    // 6. Create Groups
    const group1 = await manager.save(
      manager.create(GroupEntity, {
        education_id: education.id,
        branch_id: branch1.id,
        course_id: course1.id,
        teacher_id: teacher1.id,
        room_id: room1.id,
        name: 'FE-2026-01 (Frontend)',
        price: 850000,
        start_date: '2026-07-01',
        lesson_days: [1, 3, 5], // Mon, Wed, Fri
        lesson_start: '14:00',
        lesson_end: '16:00',
        status: GroupStatus.ACTIVE,
      }),
    );

    const group2 = await manager.save(
      manager.create(GroupEntity, {
        education_id: education.id,
        branch_id: branch1.id,
        course_id: course2.id,
        teacher_id: teacher1.id,
        room_id: room2.id,
        name: 'PY-2026-02 (Python)',
        price: 900000,
        start_date: '2026-08-01',
        lesson_days: [2, 4, 6], // Tue, Thu, Sat
        lesson_start: '09:00',
        lesson_end: '11:00',
        status: GroupStatus.ACTIVE,
      }),
    );

    const group3 = await manager.save(
      manager.create(GroupEntity, {
        education_id: education.id,
        branch_id: branch2.id,
        course_id: course3.id,
        teacher_id: teacher2.id,
        room_id: room3.id,
        name: 'IELTS-INT-05',
        price: 750000,
        start_date: '2026-07-15',
        lesson_days: [1, 3, 5],
        lesson_start: '10:00',
        lesson_end: '12:00',
        status: GroupStatus.ACTIVE,
      }),
    );

    const group4 = await manager.save(
      manager.create(GroupEntity, {
        education_id: education.id,
        branch_id: branch2.id,
        course_id: course4.id,
        teacher_id: teacher3.id,
        room_id: room4.id,
        name: 'DES-2026-03 (Grafik Dizayn)',
        price: 700000,
        start_date: '2026-08-10',
        lesson_days: [2, 4, 6],
        lesson_start: '15:00',
        lesson_end: '17:00',
        status: GroupStatus.ACTIVE,
      }),
    );

    const group5 = await manager.save(
      manager.create(GroupEntity, {
        education_id: education.id,
        branch_id: branch1.id,
        course_id: course1.id,
        teacher_id: teacher1.id,
        room_id: room1.id,
        name: 'FE-2026-02 (Kechki)',
        price: 850000,
        start_date: '2026-09-01',
        lesson_days: [1, 3, 5],
        lesson_start: '18:30',
        lesson_end: '20:30',
        status: GroupStatus.ACTIVE,
      }),
    );

    const groups = [group1, group2, group3, group4, group5];

    // 7. Generate 110 Students
    console.log('Generating 110 realistic students...');
    const created_students: StudentEntity[] = [];

    for (let i = 1; i <= 110; i++) {
      const fn = FIRST_NAMES[i % FIRST_NAMES.length];
      const ln = LAST_NAMES[i % LAST_NAMES.length];
      const p1 = `+998${90 + (i % 9)}${String(1000000 + i * 57).slice(-7)}`;
      const p2 = `+998${90 + ((i + 3) % 9)}${String(2000000 + i * 43).slice(-7)}`;
      const branch = i % 2 === 0 ? branch1 : branch2;

      const student = manager.create(StudentEntity, {
        education_id: education.id,
        branch_id: branch.id,
        first_name: fn,
        last_name: `${ln} #${i}`,
        phone_number: p1,
        parent_name: `${ln} ${FIRST_NAMES[(i + 5) % FIRST_NAMES.length]} (Ota-onasi)`,
        parent_phone: p2,
        birth_date: `200${(i % 8) + 1}-0${(i % 9) + 1}-15`,
        note: i % 5 === 0 ? "Chegirma so'ragan" : null,
        status: StudentStatus.ACTIVE,
      });

      created_students.push(await manager.save(student));
    }

    // 8. Enroll Students in Groups & Create Payments
    console.log('Enrolling students into groups and generating 150+ payments...');
    const payments_data: StudentPaymentEntity[] = [];
    const methods = [PaymentMethod.CASH, PaymentMethod.CARD, PaymentMethod.TRANSFER];

    for (let i = 0; i < created_students.length; i++) {
      const student = created_students[i];
      const group = groups[i % groups.length];

      // Enrollment
      const enrollment = manager.create(EnrollmentEntity, {
        education_id: education.id,
        group_id: group.id,
        student_id: student.id,
        joined_at: group.start_date,
        monthly_price: group.price,
      });
      await manager.save(enrollment);

      // Create 1 to 2 payments for each student
      const pay_count = (i % 3 === 0) ? 1 : 2;
      for (let p = 1; p <= pay_count; p++) {
        const month = p === 1 ? '07' : '08';
        const day = String(5 + (i % 20)).padStart(2, '0');
        const paid_at = `2026-${month}-${day}`;
        const amount = p === 1 ? group.price : group.price / (i % 4 === 0 ? 2 : 1);

        const payment = manager.create(StudentPaymentEntity, {
          education_id: education.id,
          student_id: student.id,
          group_id: group.id,
          amount,
          method: methods[(i + p) % methods.length],
          paid_at,
          note: `${p}-oy tolovi`,
          received_by_id: owner_user.id,
        });

        payments_data.push(await manager.save(payment));
      }
    }

    // 9. Generate 40 Leads
    console.log('Generating 40 Leads...');
    const lead_sources = [LeadSource.INSTAGRAM, LeadSource.TELEGRAM, LeadSource.REFERRAL, LeadSource.WEBSITE, LeadSource.WALK_IN];
    const lead_statuses = [LeadStatus.NEW, LeadStatus.CONTACTED, LeadStatus.TRIAL, LeadStatus.WON, LeadStatus.LOST];

    for (let l = 1; l <= 40; l++) {
      const fn = FIRST_NAMES[(l + 10) % FIRST_NAMES.length];
      const ln = LAST_NAMES[(l + 5) % LAST_NAMES.length];
      const status = lead_statuses[l % lead_statuses.length];
      const lead_course = (l % 2 === 0) ? course1 : course2;

      const lead = manager.create(LeadEntity, {
        education_id: education.id,
        branch_id: branch1.id,
        course_id: lead_course.id,
        first_name: fn,
        last_name: `${ln} (Lid)`,
        phone_number: `+99893${String(3000000 + l * 1234).slice(-7)}`,
        source: lead_sources[l % lead_sources.length],
        status,
        note: status === LeadStatus.TRIAL ? "Sinov darsiga taklif qilindi" : "Instagram reklamadan yozgan",
        next_call_date: status === LeadStatus.NEW ? '2026-09-29' : null,
      });

      await manager.save(lead);
    }

    // 10. Generate Expenses
    console.log('Generating Expenses...');
    const expense_items = [
      { name: 'Ofis ijarasi (Bosh filial)', amount: 4500000, category: ExpenseCategory.RENT },
      { name: 'Chilonzor filial ijarasi', amount: 3500000, category: ExpenseCategory.RENT },
      { name: 'TPS Internet va IP-telefon', amount: 450000, category: ExpenseCategory.UTILITIES },
      { name: 'Elektr energiyasi va gaz', amount: 620000, category: ExpenseCategory.UTILITIES },
      { name: 'Target reklama (Instagram/FB)', amount: 2800000, category: ExpenseCategory.MARKETING },
      { name: 'Telegram kanallarga reklama', amount: 1200000, category: ExpenseCategory.MARKETING },
      { name: 'Kantselyariya va qogozlar', amount: 350000, category: ExpenseCategory.SUPPLIES },
      { name: 'Kofe, choy va suv', amount: 280000, category: ExpenseCategory.SUPPLIES },
    ];

    for (const exp of expense_items) {
      const expense = manager.create(ExpenseEntity, {
        education_id: education.id,
        branch_id: branch1.id,
        amount: exp.amount,
        category: exp.category,
        spent_at: '2026-09-10',
        note: exp.name,
        created_by_id: owner_user.id,
      });
      await manager.save(expense);
    }

    // 11. Generate Attendance Records for Current Month
    console.log('Generating Attendance records...');
    const dates = ['2026-09-02', '2026-09-04', '2026-09-07', '2026-09-09', '2026-09-11', '2026-09-14', '2026-09-16', '2026-09-18', '2026-09-21', '2026-09-23', '2026-09-25'];

    for (const date of dates) {
      // Group 1 students
      const g1_students = created_students.filter((_, idx) => idx % groups.length === 0);
      for (let sidx = 0; sidx < g1_students.length; sidx++) {
        const student = g1_students[sidx];
        const status = sidx % 8 === 0 ? AttendanceStatus.ABSENT : (sidx % 12 === 0 ? AttendanceStatus.LATE : AttendanceStatus.PRESENT);

        const attendance = manager.create(AttendanceEntity, {
          education_id: education.id,
          group_id: group1.id,
          student_id: student.id,
          date,
          status,
          marked_by_id: teacher1.id,
        });
        await manager.save(attendance);
      }
    }

    await query_runner.commitTransaction();

    console.log('\n==================================================');
    console.log('🎉 DEMO MARKAZ MUVAFFAQIYATLI YARATILDI!');
    console.log('==================================================');
    console.log(`📌 Markaz Nomi : ${education.name}`);
    console.log(`📱 Login Telefon: ${phone_number}`);
    console.log(`🔑 Login Parol  : ${password_str}`);
    console.log('--------------------------------------------------');
    console.log(`🏢 Filiallar    : 2 ta (Bosh & Chilonzor)`);
    console.log(`📚 Kurslar      : 4 ta (Frontend, Python, IELTS, Dizayn)`);
    console.log(`👥 Guruhlar     : 5 ta Faol guruh`);
    console.log(`👨‍🎓 O'quvchilar  : 110 nafar barcha ma'lumotlari bilan`);
    console.log(`💰 To'lovlar    : 150+ ta kassa to'lovi`);
    console.log(`📥 Lidlar       : 40 ta CRM lidi`);
    console.log(`📊 Davomat      : 11 ta dars davomati to'liq to'ldirilgan`);
    console.log('==================================================\n');

  } catch (err) {
    await query_runner.rollbackTransaction();
    console.error('Demo seed failed:', err);
    throw err;
  } finally {
    await query_runner.release();
  }
}
