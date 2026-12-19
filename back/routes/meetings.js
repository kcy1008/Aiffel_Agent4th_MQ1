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

  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (!dates.every(d => dateRegex.test(d)))
    return res.status(400).json({ error: '날짜 형식이 올바르지 않습니다.' });

  const today = new Date().toISOString().slice(0, 10);
  if (dates.some(d => d < today))
    return res.status(400).json({ error: '오늘 이전 날짜는 선택할 수 없습니다.' });

  const code = await generateUniqueCode();

  const { data: profile } = await supabase
    .from('profiles').select('id').eq('id', req.user.id).single();
  if (!profile) return res.status(403).json({ error: '프로필을 찾을 수 없습니다.' });

  const { data: meeting, error: meetingError } = await supabase
    .from('meetings')
    .insert({ code, title: title.trim(), host_id: req.user.id, total_count: total_count || null })
    .select('id, code').single();

  if (meetingError) return res.status(500).json({ error: meetingError.message });

  const candidateRows = dates.map(date => ({ meeting_id: meeting.id, date }));
  const { error: datesError } = await supabase.from('candidate_dates').insert(candidateRows);
  if (datesError) return res.status(500).json({ error: datesError.message });

  res.status(201).json({ code: meeting.code });
});

// GET /api/meetings — 내 모임 목록 (호스트 + 투표 참여)
router.get('/', auth, async (req, res) => {
  const uid = req.user.id;

  // 호스트인 모임
  const { data: hosted } = await supabase
    .from('meetings')
    .select('id, code, title, status, confirmed_date, created_at')
    .eq('host_id', uid)
    .order('created_at', { ascending: false });

  // 투표한 모임 ID 목록
  const { data: votedRows } = await supabase
    .from('votes')
    .select('meeting_id')
    .eq('user_id', uid);

  const votedIds = [...new Set((votedRows || []).map(v => v.meeting_id))];

  let voted = [];
  if (votedIds.length > 0) {
    const { data } = await supabase
      .from('meetings')
      .select('id, code, title, status, confirmed_date, created_at')
      .in('id', votedIds)
      .order('created_at', { ascending: false });
    voted = data || [];
  }

  // 확정일이 오늘보다 과거인 모임 제외
  const today = new Date().toISOString().slice(0, 10);
  const isActive = m => !(m.status === 'confirmed' && m.confirmed_date < today);

  // 중복 제거 후 최신순 정렬
  const hostedIds = new Set((hosted || []).map(m => m.id));
  const merged = [
    ...(hosted || []).filter(isActive).map(m => ({ ...m, role: 'host' })),
    ...voted.filter(m => !hostedIds.has(m.id) && isActive(m)).map(m => ({ ...m, role: 'participant' })),
  ].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

  res.json(merged);
});

// GET /api/meetings/:code — 모임 정보 + 투표 집계
router.get('/:code', auth, async (req, res) => {
  const code = req.params.code.toUpperCase();

  const { data: meeting, error: mErr } = await supabase
    .from('meetings')
    .select('id, code, title, host_id, total_count, status, confirmed_date')
    .eq('code', code)
    .single();

  if (mErr || !meeting) return res.status(404).json({ error: '모임을 찾을 수 없습니다.' });

  const { data: candidateDates } = await supabase
    .from('candidate_dates').select('date').eq('meeting_id', meeting.id).order('date');

  const { data: votes } = await supabase
    .from('votes').select('date, memo, user_id').eq('meeting_id', meeting.id);

  // 투표자 프로필 일괄 조회
  const userIds = [...new Set((votes || []).map(v => v.user_id))];
  let profileMap = {};
  if (userIds.length > 0) {
    const { data: profiles } = await supabase
      .from('profiles').select('id, nickname, avatar').in('id', userIds);
    (profiles || []).forEach(p => { profileMap[p.id] = p; });
  }

  // 날짜별 집계 (투표 수 많은 순 → 날짜 순)
  const dateMap = {};
  (candidateDates || []).forEach(cd => {
    dateMap[cd.date] = { date: cd.date, vote_count: 0, voters: [] };
  });
  (votes || []).forEach(v => {
    if (!dateMap[v.date]) return;
    const p = profileMap[v.user_id] || {};
    dateMap[v.date].vote_count++;
    dateMap[v.date].voters.push({
      nickname: p.nickname || '알 수 없음',
      avatar: p.avatar || '❓',
      memo: v.memo || '',
    });
  });

  const aggregated = Object.values(dateMap)
    .sort((a, b) => b.vote_count - a.vote_count || a.date.localeCompare(b.date));

  const myVotes = (votes || [])
    .filter(v => v.user_id === req.user.id)
    .map(v => ({ date: v.date, memo: v.memo || '' }));

  res.json({
    id: meeting.id,
    code: meeting.code,
    title: meeting.title,
    host_id: meeting.host_id,
    total_count: meeting.total_count,
    status: meeting.status,
    confirmed_date: meeting.confirmed_date,
    candidate_dates: aggregated,
    my_votes: myVotes,
    is_host: meeting.host_id === req.user.id,
  });
});

// POST /api/meetings/:code/votes — 내 투표 저장 (기존 대체)
router.post('/:code/votes', auth, async (req, res) => {
  const code = req.params.code.toUpperCase();
  const { votes } = req.body;

  if (!Array.isArray(votes))
    return res.status(400).json({ error: '투표 데이터 형식이 올바르지 않습니다.' });

  const { data: meeting } = await supabase
    .from('meetings').select('id, status').eq('code', code).single();

  if (!meeting) return res.status(404).json({ error: '모임을 찾을 수 없습니다.' });
  if (meeting.status !== 'open') return res.status(400).json({ error: '이미 확정된 모임입니다.' });

  if (votes.length > 0) {
    const { data: candidateDates } = await supabase
      .from('candidate_dates').select('date').eq('meeting_id', meeting.id);
    const validDates = new Set((candidateDates || []).map(cd => cd.date));
    for (const v of votes) {
      if (!validDates.has(v.date)) return res.status(400).json({ error: '유효하지 않은 날짜입니다.' });
      if (v.memo && v.memo.length > 50) return res.status(400).json({ error: '메모는 50자 이하여야 합니다.' });
    }
  }

  // 기존 투표 삭제 후 새로 삽입
  await supabase.from('votes').delete().eq('meeting_id', meeting.id).eq('user_id', req.user.id);

  if (votes.length > 0) {
    const rows = votes.map(v => ({
      meeting_id: meeting.id,
      user_id: req.user.id,
      date: v.date,
      memo: v.memo || null,
    }));
    const { error } = await supabase.from('votes').upsert(rows, {
      onConflict: 'meeting_id,user_id,date',
    });
    if (error) return res.status(500).json({ error: error.message });
  }

  res.json({ message: '투표가 저장되었습니다.' });
});

// POST /api/meetings/:code/confirm — 날짜 확정 (모임장 전용)
router.post('/:code/confirm', auth, async (req, res) => {
  const code = req.params.code.toUpperCase();
  const { date } = req.body;

  if (!date) return res.status(400).json({ error: '날짜를 선택해주세요.' });

  const { data: meeting } = await supabase
    .from('meetings').select('id, host_id, status').eq('code', code).single();

  if (!meeting) return res.status(404).json({ error: '모임을 찾을 수 없습니다.' });
  if (meeting.host_id !== req.user.id)
    return res.status(403).json({ error: '모임장만 날짜를 확정할 수 있습니다.' });
  if (meeting.status !== 'open')
    return res.status(400).json({ error: '이미 확정된 모임입니다.' });

  const { error } = await supabase
    .from('meetings')
    .update({ status: 'confirmed', confirmed_date: date })
    .eq('id', meeting.id);

  if (error) return res.status(500).json({ error: error.message });

  res.json({ message: '날짜가 확정되었습니다.', confirmed_date: date });
});

// DELETE /api/meetings/:code — 모임 삭제 (모임장 전용, 연관 데이터 cascade)
router.delete('/:code', auth, async (req, res) => {
  const code = req.params.code.toUpperCase();

  const { data: meeting } = await supabase
    .from('meetings').select('id, host_id').eq('code', code).single();

  if (!meeting) return res.status(404).json({ error: '모임을 찾을 수 없습니다.' });
  if (meeting.host_id !== req.user.id)
    return res.status(403).json({ error: '모임장만 삭제할 수 있습니다.' });

  // 연관 데이터 순서대로 삭제 (votes → candidate_dates → meetings)
  await supabase.from('votes').delete().eq('meeting_id', meeting.id);
  await supabase.from('candidate_dates').delete().eq('meeting_id', meeting.id);

  const { error } = await supabase.from('meetings').delete().eq('id', meeting.id);
  if (error) return res.status(500).json({ error: error.message });

  res.json({ message: '모임이 삭제되었습니다.' });
});

module.exports = router;
