import dotenv from 'dotenv';
import cors from 'cors';
import express from 'express';
import { authRouter } from './routes/auth.js';
import { chatsRouter } from './routes/chats.js';
import { documentsRouter } from './routes/documents.js';
import { settingsRouter } from './routes/settings.js';

dotenv.config({ path: '.env.local' });
dotenv.config();

const app = express();
const port = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

app.use('/api/auth', authRouter);
app.use('/api/documents', documentsRouter);
app.use('/api/chats', chatsRouter);
app.use('/api/settings', settingsRouter);

app.listen(port, () => {
  console.log(`API server listening on port ${port}`);
});
