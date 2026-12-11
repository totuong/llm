const { pool, withBootstrapLock } = require("./pool");

async function migrate(client) {
  if (!client) return withBootstrapLock(migrate);
  await client.query(`
    create table if not exists patients (
      id serial primary key,
      name varchar(150) not null,
      phone varchar(30) not null
    );

    create table if not exists users (
      id serial primary key,
      name varchar(150) not null,
      email varchar(150) unique not null,
      demo_password varchar(80) not null default 'demo123',
      role varchar(20) not null check (role in ('patient', 'staff')),
      patient_id integer references patients(id)
    );

    alter table users add column if not exists demo_password varchar(80) not null default 'demo123';

    create table if not exists specializations (
      id serial primary key,
      name varchar(120) unique not null
    );

    create table if not exists doctors (
      id serial primary key,
      name varchar(150) not null,
      title varchar(150) not null,
      room varchar(50) not null,
      specialization_id integer not null references specializations(id)
    );

    create table if not exists slots (
      id serial primary key,
      doctor_id integer not null references doctors(id),
      date date not null,
      start_time time not null,
      end_time time not null,
      status varchar(20) not null default 'available' check (status in ('available', 'booked'))
    );

    create index if not exists slots_doctor_date_start_idx
      on slots (doctor_id, date, start_time) include (end_time);

    create table if not exists appointments (
      id serial primary key,
      patient_id integer not null references patients(id),
      slot_id integer not null references slots(id),
      status varchar(20) not null default 'booked' check (status in ('booked', 'confirmed', 'cancelled')),
      type varchar(20) not null default 'in_person' check (type in ('in_person', 'online')),
      created_at timestamptz not null default now()
    );

    create unique index if not exists one_active_appointment_per_slot
      on appointments(slot_id)
      where status in ('booked', 'confirmed');

    ALTER TABLE patients
      ADD COLUMN IF NOT EXISTS waitlist_priority smallint
      CONSTRAINT patients_waitlist_priority_check CHECK (waitlist_priority BETWEEN 1 AND 3);

    CREATE UNIQUE INDEX IF NOT EXISTS doctors_id_specialization_key
      ON doctors (id, specialization_id);
    CREATE UNIQUE INDEX IF NOT EXISTS appointments_id_slot_patient_key
      ON appointments (id, slot_id, patient_id);
    CREATE INDEX IF NOT EXISTS appointments_active_patient_slot_idx
      ON appointments (patient_id, slot_id) WHERE status IN ('booked', 'confirmed');

    CREATE TABLE IF NOT EXISTS waiting_list_entries (
      id serial PRIMARY KEY,
      patient_id integer NOT NULL REFERENCES patients(id),
      specialization_id integer NOT NULL REFERENCES specializations(id),
      doctor_id integer,
      status varchar(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'fulfilled', 'cancelled')),
      created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
      CONSTRAINT waiting_list_entry_id_patient_key UNIQUE (id, patient_id),
      CONSTRAINT waiting_list_doctor_specialization_fk FOREIGN KEY (doctor_id, specialization_id)
        REFERENCES doctors(id, specialization_id)
    );

    CREATE UNIQUE INDEX IF NOT EXISTS waiting_list_active_criteria_uidx
      ON waiting_list_entries (patient_id, specialization_id, doctor_id)
      NULLS NOT DISTINCT WHERE status = 'active';
    CREATE INDEX IF NOT EXISTS waiting_list_active_matching_idx
      ON waiting_list_entries (specialization_id, doctor_id, created_at, id)
      INCLUDE (patient_id) WHERE status = 'active';

    CREATE TABLE IF NOT EXISTS slot_availability_events (
      id serial PRIMARY KEY,
      slot_id integer NOT NULL REFERENCES slots(id),
      source_type varchar(24) NOT NULL CHECK (source_type IN ('appointment_cancelled', 'staff_reopened')),
      source_appointment_id integer REFERENCES appointments(id),
      occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
      processed_at timestamptz,
      CONSTRAINT slot_availability_event_id_slot_key UNIQUE (id, slot_id),
      CONSTRAINT slot_availability_event_source_check CHECK (
        (source_type = 'appointment_cancelled' AND source_appointment_id IS NOT NULL)
        OR (source_type = 'staff_reopened' AND source_appointment_id IS NULL)
      )
    );

    CREATE UNIQUE INDEX IF NOT EXISTS slot_availability_open_event_uidx
      ON slot_availability_events (slot_id) WHERE processed_at IS NULL;
    CREATE UNIQUE INDEX IF NOT EXISTS slot_availability_cancel_source_uidx
      ON slot_availability_events (source_appointment_id) WHERE source_appointment_id IS NOT NULL;

    CREATE TABLE IF NOT EXISTS slot_dispatch_holds (
      id serial PRIMARY KEY,
      slot_id integer NOT NULL REFERENCES slots(id),
      availability_event_id integer NOT NULL UNIQUE,
      created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
      ended_at timestamptz,
      CONSTRAINT slot_dispatch_hold_id_slot_key UNIQUE (id, slot_id),
      CONSTRAINT slot_dispatch_hold_event_fk FOREIGN KEY (availability_event_id, slot_id)
        REFERENCES slot_availability_events(id, slot_id),
      CHECK (ended_at IS NULL OR ended_at >= created_at)
    );

    CREATE UNIQUE INDEX IF NOT EXISTS slot_dispatch_active_hold_uidx
      ON slot_dispatch_holds (slot_id) WHERE ended_at IS NULL;

    CREATE TABLE IF NOT EXISTS slot_offers (
      id serial PRIMARY KEY,
      hold_id integer NOT NULL,
      slot_id integer NOT NULL REFERENCES slots(id),
      waiting_list_entry_id integer NOT NULL,
      patient_id integer NOT NULL REFERENCES patients(id),
      appointment_id integer UNIQUE,
      status varchar(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'Accepted', 'Declined', 'Expired', 'Revoked', 'Conflicted')),
      created_at timestamptz NOT NULL,
      expires_at timestamptz NOT NULL,
      responded_at timestamptz,
      resolved_at timestamptz,
      CONSTRAINT slot_offer_id_slot_key UNIQUE (id, slot_id),
      CONSTRAINT slot_offer_one_patient_per_hold_key UNIQUE (hold_id, patient_id),
      CONSTRAINT slot_offer_hold_fk FOREIGN KEY (hold_id, slot_id)
        REFERENCES slot_dispatch_holds(id, slot_id),
      CONSTRAINT slot_offer_entry_patient_fk FOREIGN KEY (waiting_list_entry_id, patient_id)
        REFERENCES waiting_list_entries(id, patient_id),
      CONSTRAINT slot_offer_appointment_fk FOREIGN KEY (appointment_id, slot_id, patient_id)
        REFERENCES appointments(id, slot_id, patient_id),
      CONSTRAINT slot_offer_deadline_check CHECK (expires_at = created_at + interval '15 minutes'),
      CONSTRAINT slot_offer_resolved_check CHECK (
        (status = 'pending' AND resolved_at IS NULL)
        OR (status <> 'pending' AND resolved_at IS NOT NULL AND resolved_at >= created_at)
      ),
      CONSTRAINT slot_offer_responded_check CHECK (
        (status IN ('Accepted', 'Declined') AND responded_at IS NOT NULL
          AND responded_at = resolved_at AND responded_at < expires_at)
        OR (status NOT IN ('Accepted', 'Declined') AND responded_at IS NULL)
      ),
      CONSTRAINT slot_offer_expiry_check CHECK (status <> 'Expired' OR resolved_at >= expires_at),
      CONSTRAINT slot_offer_accepted_check CHECK ((status = 'Accepted') = (appointment_id IS NOT NULL))
    );

    CREATE UNIQUE INDEX IF NOT EXISTS slot_offers_pending_slot_uidx
      ON slot_offers (slot_id) WHERE status = 'pending';
    CREATE UNIQUE INDEX IF NOT EXISTS slot_offers_pending_patient_uidx
      ON slot_offers (patient_id) WHERE status = 'pending';
    CREATE INDEX IF NOT EXISTS slot_offers_due_idx
      ON slot_offers (expires_at, id) INCLUDE (slot_id, hold_id) WHERE status = 'pending';

    CREATE TABLE IF NOT EXISTS waitlist_staff_interventions (
      id serial PRIMARY KEY,
      staff_user_id integer NOT NULL REFERENCES users(id),
      slot_id integer NOT NULL REFERENCES slots(id),
      offer_id integer UNIQUE,
      patient_id integer NOT NULL REFERENCES patients(id),
      appointment_id integer UNIQUE,
      action varchar(16) NOT NULL CHECK (action IN ('revoke', 'assign')),
      reason varchar(500) NOT NULL CHECK (reason ~ '[^[:space:]]'),
      created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
      CONSTRAINT waitlist_intervention_offer_fk FOREIGN KEY (offer_id, slot_id)
        REFERENCES slot_offers(id, slot_id),
      CONSTRAINT waitlist_intervention_appointment_fk FOREIGN KEY (appointment_id, slot_id, patient_id)
        REFERENCES appointments(id, slot_id, patient_id),
      CONSTRAINT waitlist_intervention_action_check CHECK (
        (action = 'revoke' AND offer_id IS NOT NULL AND appointment_id IS NULL)
        OR (action = 'assign' AND appointment_id IS NOT NULL)
      )
    );

    DO $$
    BEGIN
      IF EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'waiting_list_entries'::regclass
          AND conname = 'waiting_list_entries_status_check'
          AND pg_get_constraintdef(oid) NOT LIKE '%cancelled%'
      ) THEN
        ALTER TABLE waiting_list_entries
          DROP CONSTRAINT waiting_list_entries_status_check,
          ADD CONSTRAINT waiting_list_entries_status_check
            CHECK (status IN ('active', 'fulfilled', 'cancelled'));
      END IF;
    END $$;

  `);
}

if (require.main === module) {
  migrate()
    .then(() => pool.end())
    .catch((error) => {
      console.error(error);
      pool.end().finally(() => process.exit(1));
    });
}

module.exports = { migrate };
