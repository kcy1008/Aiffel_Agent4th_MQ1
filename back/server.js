require('dotenv').config();
const express = require('express');
const cors = require('cors');

const supabase = require('./db/supabase');
const authRouter = require('./routes/auth');
const meetingsRouter = require('./routes/meetings');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors({
  origin: process.env.FRONTEND_ORIGIN || 'http://localhost:5500',
  credentials: true,
}));
app.use(express.json());

app.use('/api/auth', authRouter);
app.use('/api/meetings', meetingsRouter);

app.get('/api/health', async (req, res) => {
  const { error } = await supabase.from('profiles').select('id').limit(1);
  if (error) return res.status(500).json({ status: 'error', message: error.message });
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
