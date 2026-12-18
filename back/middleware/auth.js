const { createClient } = require('@supabase/supabase-js');

// auth 검증 전용 클라이언트 (anon key) — DB 쿼리 클라이언트와 분리해
// service_role 클라이언트의 내부 세션이 오염되지 않게 함
const authClient = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_ANON_KEY,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

module.exports = async function authMiddleware(req, res, next) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer '))
    return res.status(401).json({ error: '로그인이 필요합니다.' });

  const token = header.slice(7);
  const { data: { user }, error } = await authClient.auth.getUser(token);
  if (error || !user)
    return res.status(401).json({ error: '유효하지 않은 토큰입니다.' });

  req.user = user;
  next();
};
