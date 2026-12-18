-- Supabase (PostgreSQL) 스키마 참고용
-- 실제 적용은 Supabase MCP migration으로 완료됨

-- profiles: auth.users 를 확장
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  nickname TEXT NOT NULL,
  avatar TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- meetings
CREATE TABLE IF NOT EXISTS public.meetings (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  host_id UUID NOT NULL REFERENCES public.profiles(id),
  total_count INTEGER,
  status TEXT DEFAULT 'open' CHECK (status IN ('open', 'confirmed')),
  confirmed_date TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- candidate_dates
CREATE TABLE IF NOT EXISTS public.candidate_dates (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  meeting_id BIGINT NOT NULL REFERENCES public.meetings(id) ON DELETE CASCADE,
  date TEXT NOT NULL
);

-- votes
CREATE TABLE IF NOT EXISTS public.votes (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  meeting_id BIGINT NOT NULL REFERENCES public.meetings(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id),
  date TEXT NOT NULL,
  UNIQUE(meeting_id, user_id, date)
);
