-- ACADÉ.MA PostgreSQL Reference Migration 002: Expanded Ecosystem & Row-Level Security

CREATE TABLE parent_guardian_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  school_id UUID NOT NULL REFERENCES schools(id),
  verification_status verification_status NOT NULL DEFAULT 'PENDING',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(parent_user_id, student_id)
);

CREATE TABLE school_staff_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  staff_role user_role NOT NULL CHECK (staff_role IN ('TEACHER', 'SCHOOL_ADMIN')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, school_id)
);

CREATE TABLE academic_years (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  label TEXT UNIQUE NOT NULL,
  starts_on DATE NOT NULL,
  ends_on DATE NOT NULL
);

CREATE TABLE school_classes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  academic_year_id UUID NOT NULL REFERENCES academic_years(id),
  educational_level TEXT NOT NULL,
  name TEXT NOT NULL
);

CREATE TABLE school_announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES profiles(id),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE transport_routes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  provider_name TEXT NOT NULL,
  route_code TEXT NOT NULL,
  stops JSONB NOT NULL DEFAULT '[]'::jsonb,
  schedule_summary TEXT,
  gps_feed_available BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE consent_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  consent_type TEXT NOT NULL,
  granted BOOLEAN NOT NULL,
  law_reference TEXT DEFAULT 'Morocco Law 09-08 / CNDP',
  recorded_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE account_deletion_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  reason TEXT,
  status TEXT NOT NULL DEFAULT 'REQUESTED',
  requested_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable Row-Level Security on all private tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE verification_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE grades ENABLE ROW LEVEL SECURITY;
ALTER TABLE timetables ENABLE ROW LEVEL SECURITY;
ALTER TABLE exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE homework ENABLE ROW LEVEL SECURITY;
ALTER TABLE skai_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE skai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE skai_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE skai_memories ENABLE ROW LEVEL SECURITY;
ALTER TABLE career_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE career_recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE study_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE focus_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE generated_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE virtual_classrooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE parent_guardian_links ENABLE ROW LEVEL SECURITY;

-- Example RLS Policies enforcing mandatory student verification and school isolation
CREATE POLICY students_select_own ON students
  FOR SELECT USING (user_id = current_setting('app.current_user_id', true)::uuid);

CREATE POLICY grades_select_verified_own ON grades
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM students s
      WHERE s.id = grades.student_id
        AND s.user_id = current_setting('app.current_user_id', true)::uuid
        AND s.verification = 'VERIFIED'
    )
  );

CREATE POLICY grades_insert_teacher_same_school ON grades
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM students s
      JOIN school_staff_assignments ssa ON ssa.school_id = s.school_id
      WHERE s.id = grades.student_id
        AND ssa.user_id = current_setting('app.current_user_id', true)::uuid
        AND ssa.staff_role IN ('TEACHER', 'SCHOOL_ADMIN')
    )
  );
