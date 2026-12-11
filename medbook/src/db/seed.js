const { pool, withBootstrapLock } = require("./pool");

async function resetData(client = pool) {
  await client.query(`
    truncate table
      appointments,
      slots,
      doctors,
      specializations,
      users,
      patients
    restart identity cascade;
  `);
}

async function seed(options = {}, client) {
  if (!client) return withBootstrapLock((lockedClient) => seed(options, lockedClient));

  await client.query("begin");
  try {
    if (options.reset) await resetData(client);
    const { rows: [state] } = await client.query(`
      select exists (
        select 1 from patients union all select 1 from users
        union all select 1 from specializations union all select 1 from doctors
        union all select 1 from slots union all select 1 from appointments
      ) as populated
    `);
    if (state.populated) {
      await client.query(`
        update patients p set waitlist_priority = fixture.priority
        from users u
        join (values
          (1, 'an@medbook.local', 1), (2, 'linh@medbook.local', 2),
          (3, 'huy@medbook.local', 3), (4, 'nhi@medbook.local', 1),
          (5, 'nam@medbook.local', 2)
        ) as fixture(patient_id, email, priority)
          on u.patient_id = fixture.patient_id and u.email = fixture.email
        where p.id = u.patient_id and u.role = 'patient' and p.waitlist_priority is null
      `);
    } else {
      await insertFixtures(client);
    }
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  }
}

async function insertFixtures(client) {
  await client.query(`
    insert into patients (id, name, phone, waitlist_priority) values
      (1, 'Nguyễn Minh An', '0901 000 001', 1),
      (2, 'Trần Hà Linh', '0901 000 002', 2),
      (3, 'Lê Quang Huy', '0901 000 003', 3),
      (4, 'Phạm Thảo Nhi', '0901 000 004', 1),
      (5, 'Đỗ Hoàng Nam', '0901 000 005', 2);

    insert into users (id, name, email, demo_password, role, patient_id) values
      (1, 'Nguyễn Minh An', 'an@medbook.local', 'demo123', 'patient', 1),
      (2, 'Điều phối viên Mai', 'mai.staff@medbook.local', 'demo123', 'staff', null),
      (3, 'Trần Hà Linh', 'linh@medbook.local', 'demo123', 'patient', 2),
      (4, 'Lê Quang Huy', 'huy@medbook.local', 'demo123', 'patient', 3),
      (5, 'Phạm Thảo Nhi', 'nhi@medbook.local', 'demo123', 'patient', 4),
      (6, 'Đỗ Hoàng Nam', 'nam@medbook.local', 'demo123', 'patient', 5),
      (7, 'Trưởng ca Khánh', 'khanh.staff@medbook.local', 'demo123', 'staff', null),
      (8, 'Lễ tân Lan', 'lan.staff@medbook.local', 'demo123', 'staff', null);

    insert into specializations (id, name) values
      (1, 'Tim mạch'),
      (2, 'Da liễu'),
      (3, 'Nhi khoa'),
      (4, 'Tai mũi họng'),
      (5, 'Cơ xương khớp');

    insert into doctors (id, name, title, room, specialization_id) values
      (1, 'BS. Phạm Mạnh Hùng', 'Chuyên khoa Tim mạch', 'A-201', 1),
      (2, 'BS. Nguyễn Thu Mai', 'Chuyên khoa Da liễu', 'B-105', 2),
      (3, 'BS. Lê Minh Quân', 'Chuyên khoa Nhi khoa', 'C-302', 3),
      (4, 'BS. Hoàng Anh Tuấn', 'Tư vấn Tim mạch', 'A-204', 1),
      (5, 'BS. Vũ Ngọc Hà', 'Tai mũi họng', 'B-210', 4),
      (6, 'BS. Đặng Quốc Bảo', 'Cơ xương khớp', 'C-118', 5);
  `);

  await client.query(`
    insert into slots (id, doctor_id, date, start_time, end_time, status) values
      (1, 1, (now() at time zone 'Asia/Ho_Chi_Minh')::date, '08:00', '08:30', 'available'),
      (2, 1, (now() at time zone 'Asia/Ho_Chi_Minh')::date, '08:30', '09:00', 'booked'),
      (3, 1, (now() at time zone 'Asia/Ho_Chi_Minh')::date + interval '1 day', '09:00', '09:30', 'available'),
      (4, 2, (now() at time zone 'Asia/Ho_Chi_Minh')::date, '10:00', '10:30', 'available'),
      (5, 2, (now() at time zone 'Asia/Ho_Chi_Minh')::date + interval '1 day', '10:30', '11:00', 'available'),
      (6, 3, (now() at time zone 'Asia/Ho_Chi_Minh')::date, '14:00', '14:30', 'available'),
      (7, 4, (now() at time zone 'Asia/Ho_Chi_Minh')::date, '15:00', '15:30', 'booked'),
      (8, 4, (now() at time zone 'Asia/Ho_Chi_Minh')::date + interval '1 day', '15:30', '16:00', 'available'),
      (9, 5, (now() at time zone 'Asia/Ho_Chi_Minh')::date, '09:30', '10:00', 'available'),
      (10, 5, (now() at time zone 'Asia/Ho_Chi_Minh')::date + interval '1 day', '13:30', '14:00', 'available'),
      (11, 6, (now() at time zone 'Asia/Ho_Chi_Minh')::date, '16:00', '16:30', 'available'),
      (12, 6, (now() at time zone 'Asia/Ho_Chi_Minh')::date + interval '2 days', '08:00', '08:30', 'available');
  `);

  await client.query(`
    insert into appointments (id, patient_id, slot_id, status, type) values
      (1, 1, 2, 'booked', 'in_person'),
      (2, 2, 7, 'confirmed', 'online');

    select setval('patients_id_seq', coalesce((select max(id) from patients), 1));
    select setval('users_id_seq', coalesce((select max(id) from users), 1));
    select setval('specializations_id_seq', coalesce((select max(id) from specializations), 1));
    select setval('doctors_id_seq', coalesce((select max(id) from doctors), 1));
    select setval('slots_id_seq', coalesce((select max(id) from slots), 1));
    select setval('appointments_id_seq', coalesce((select max(id) from appointments), 1));
  `);
}

if (require.main === module) {
  seed({ reset: process.argv.includes("--reset") })
    .then(() => pool.end())
    .catch((error) => {
      console.error(error);
      pool.end().finally(() => process.exit(1));
    });
}

module.exports = { seed, resetData };
