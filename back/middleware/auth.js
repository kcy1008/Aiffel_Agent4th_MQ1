const supabase = require('../db/supabase');

module.exports = async function authMiddleware(req, res, next) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer '))
    return res.status(401).json({ error: '로그인이 필요합니다.' });

  const token = header.slice(7);
  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user)
    return res.status(401).json({ error: '유효하지 않은 토큰입니다.' });

  req.user = user;
  next();
};
