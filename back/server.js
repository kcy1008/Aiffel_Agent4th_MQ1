require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const supabase = require('./db/supabase');
const authRouter = require('./routes/auth');
const meetingsRouter = require('./routes/meetings');

const app = express();
const PORT = process.env.PORT || 3000;

// 로컬 개발 시 Live Server origin 허용
// Render는 RENDER_EXTERNAL_URL을 자동 주입 → 같은 서버 same-origin POST 허용
const DEV_ORIGINS = ['http://localhost:5500', 'http://127.0.0.1:5500'];
const EXTRA_ORIGINS = [
  process.env.FRONTEND_ORIGIN,    // 수동 지정 (선택)
  process.env.RENDER_EXTERNAL_URL, // Render 자동 주입
].filter(Boolean).flatMap(o => o.split(',').map(s => s.trim()));
const ALLOWED_ORIGINS = [...new Set([...DEV_ORIGINS, ...EXTRA_ORIGINS])];

app.use(cors({
  origin: (origin, cb) => {
    // origin 없음 = 같은 서버(프로덕션) 또는 curl 요청 → 허용
    if (!origin || ALLOWED_ORIGINS.includes(origin)) return cb(null, true);
    cb(new Error('Not allowed by CORS'));
  },
  credentials: true,
}));
app.use(express.json());

// API 라우트
app.use('/api/auth', authRouter);
app.use('/api/meetings', meetingsRouter);

app.get('/api/health', async (req, res) => {
  const { error } = await supabase.from('profiles').select('id').limit(1);
  if (error) return res.status(500).json({ status: 'error', message: error.message });
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 프론트엔드 정적 파일 서빙 (back 폴더 기준으로 ../front)
const frontDir = path.join(__dirname, '..', 'front');
app.use(express.static(frontDir));

// SPA fallback: API 외 모든 경로 → index.html
// (Express 5 / path-to-regexp v6+에서 '*' 와일드카드 미지원 → app.use 사용)
app.use((req, res) => {
  res.sendFile(path.join(frontDir, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
