const express = require('express');
const router = express.Router();
const supabase = require('../db/supabase');
const auth = require('../middleware/auth');

const CODE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

async function generateUniqueCode() {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = Array.from({ length: 8 }, () =>
      CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]
    ).join('');
    const { data } = await supabase.from('meetings').select('id').eq('code', code).maybeSingle();
    if (!data) return code;
  }
  throw new Error('코드 생성 실패');
}

// POST /api/meetings — 모임 생성
router.post('/', auth, async (req, res) => {
  const { title, total_count, dates } = req.body;

  if (!title || !title.trim())
    return res.status(400).json({ error: '모임 제목을 입력해주세요.' });
  if (title.length > 50)
    return res.status(400).json({ error: '제목은 50자 이하여야 합니다.' });
  if (!Array.isArray(dates) || dates.length === 0)
    return res.status(400).json({ error: '후보 날짜를 1개 이상 선택해주세요.' });
  if (dates.length > 90)
    return res.status(400).json({ error: '후보 날짜는 최대 90개까지 가능합니다.' });

  // 날짜 형식 검증 (YYYY-MM-DD)
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (!dates.every(d => dateRegex.test(d)))
    return res.status(400).json({ error: '날짜 형식이 올바르지 않습니다.' });

  // 과거 날짜 포함 여부 검증
  const today = new Date().toISOString().slice(0, 10);
  if (dates.some(d => d < today))
    return res.status(400).json({ error: '오늘 이전 날짜는 선택할 수 없습니다.' });

  const code = await generateUniqueCode();

  // 프로필에서 host_id 확인
  const { data: profile } = await supabase
    .from('profiles')
    .select('id')
    .eq('id', req.user.id)
    .single();
  if (!profile) return res.status(403).json({ error: '프로필을 찾을 수 없습니다.' });

  const { data: meeting, error: meetingError } = await supabase
    .from('meetings')
    .insert({ code, title: title.trim(), host_id: req.user.id, total_count: total_count || null })
    .select('id, code')
    .single();

  if (meetingError) return res.status(500).json({ error: meetingError.message });

  const candidateRows = dates.map(date => ({ meeting_id: meeting.id, date }));
  const { error: datesError } = await supabase.from('candidate_dates').insert(candidateRows);
  if (datesError) return res.status(500).json({ error: datesError.message });

  res.status(201).json({ code: meeting.code });
});

module.exports = router;
