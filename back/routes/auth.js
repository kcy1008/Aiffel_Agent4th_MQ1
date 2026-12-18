const express = require('express');
const router = express.Router();
const supabase = require('../db/supabase');

const ALLOWED_AVATARS = [
  '🐱','🐶','🐭','🐹','🐰','🦊','🐻','🐼','🐨','🐯',
  '🦁','🐮','🐸','🐵','🐔','🐧','🐦','🦆','🦉','🦋',
];

// POST /api/auth/register
router.post('/register', async (req, res) => {
  const { email, password, nickname, avatar } = req.body;

  if (!email || !password || !nickname || !avatar)
    return res.status(400).json({ error: '모든 항목을 입력해주세요.' });
  if (nickname.length < 2 || nickname.length > 20)
    return res.status(400).json({ error: '닉네임은 2~20자여야 합니다.' });
  if (!ALLOWED_AVATARS.includes(avatar))
    return res.status(400).json({ error: '유효하지 않은 아바타입니다.' });
  if (password.length < 6)
    return res.status(400).json({ error: '비밀번호는 6자 이상이어야 합니다.' });

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { nickname, avatar } },
  });

  if (error) return res.status(400).json({ error: error.message });

  // 이메일 인증 없이 바로 사용 가능하도록 서버에서 confirm 처리
  if (data.user) {
    await supabase.auth.admin.updateUserById(data.user.id, { email_confirm: true });
  }

  res.status(201).json({ message: '회원가입 성공', userId: data.user?.id });
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password)
    return res.status(400).json({ error: '이메일과 비밀번호를 입력해주세요.' });

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) return res.status(401).json({ error: '이메일 또는 비밀번호가 올바르지 않습니다.' });

  const { data: profile } = await supabase
    .from('profiles')
    .select('nickname, avatar')
    .eq('id', data.user.id)
    .single();

  res.json({
    token: data.session.access_token,
    user: {
      id: data.user.id,
      email: data.user.email,
      nickname: profile?.nickname,
      avatar: profile?.avatar,
    },
  });
});

module.exports = router;
