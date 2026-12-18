const express = require('express');
const router = express.Router();
const supabase = require('../db/supabase'); // DB 쿼리 전용 (service role)
const { createClient } = require('@supabase/supabase-js');

// auth 작업 전용 클라이언트 — signUp/signIn이 공유 DB 클라이언트 세션을 오염시키지 않게 함
const authClient = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_ANON_KEY,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

const ALLOWED_AVATARS = [
  '🐱','🐶','🐭','🐹','🐰','🦊','🐻','🐼','🐨','🐯',
  '🦁','🐮','🐸','🐵','🐔','🐧','🐦','🦆','🦉','🦋',
];

const toEmail = (username) => `${username}@meetup.local`;

// POST /api/auth/register
router.post('/register', async (req, res) => {
  const { username, password, nickname, avatar } = req.body;

  if (!username || !password || !nickname || !avatar)
    return res.status(400).json({ error: '모든 항목을 입력해주세요.' });
  if (!/^[a-zA-Z0-9_]{2,20}$/.test(username))
    return res.status(400).json({ error: '아이디는 2~20자의 영문·숫자·밑줄만 사용 가능합니다.' });
  if (nickname.length < 2 || nickname.length > 20)
    return res.status(400).json({ error: '닉네임은 2~20자여야 합니다.' });
  if (!ALLOWED_AVATARS.includes(avatar))
    return res.status(400).json({ error: '유효하지 않은 아바타입니다.' });
  if (password.length < 6)
    return res.status(400).json({ error: '비밀번호는 6자 이상이어야 합니다.' });

  // 아이디 중복 체크
  const { data: existing } = await supabase
    .from('profiles')
    .select('id')
    .eq('username', username)
    .maybeSingle();
  if (existing) return res.status(400).json({ error: '이미 사용 중인 아이디입니다.' });

  const { data, error } = await authClient.auth.signUp({
    email: toEmail(username),
    password,
    options: { data: { username, nickname, avatar } },
  });

  if (error) return res.status(400).json({ error: error.message });
  res.status(201).json({ message: '회원가입 성공', userId: data.user?.id });
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password)
    return res.status(400).json({ error: '아이디와 비밀번호를 입력해주세요.' });

  const { data, error } = await authClient.auth.signInWithPassword({
    email: toEmail(username),
    password,
  });

  if (error) return res.status(401).json({ error: '아이디 또는 비밀번호가 올바르지 않습니다.' });

  const { data: profile } = await supabase
    .from('profiles')
    .select('nickname, avatar, username')
    .eq('id', data.user.id)
    .single();

  res.json({
    token: data.session.access_token,
    user: {
      id: data.user.id,
      username: profile?.username,
      nickname: profile?.nickname,
      avatar: profile?.avatar,
    },
  });
});

module.exports = router;
