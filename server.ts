import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import {
  verifyFirebaseToken,
  registerAdminUid,
  unregisterAdminUid,
  registerAdminEmail,
  unregisterAdminEmail,
} from './server/authVerify.ts';
import {
  getPublicQuestions,
  upsertQuestionInVault,
  removeQuestionFromVault,
  QuestionCategory,
} from './server/questionVault.ts';
import {
  handleRoomJoin,
  handleStartMatch,
  handleSubmitAnswer,
  handleDisconnect,
  handleResetRoom,
  getFinishedHistory,
  getActiveRoomsSummary,
} from './server/liveEngine.ts';

dotenv.config();

const PORT = 3000;
const VALID_CATEGORIES = new Set<string>([
  'general',
  'football',
  'sports',
  'movies',
  'history',
  'science',
  'puzzles',
  'religion',
]);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  const server = http.createServer(app);

  // API: الصحة
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // API: جلب الأسئلة العامة (بدون الإجابة الصحيحة)
  app.get('/api/questions', (req, res) => {
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    res.json({ questions: getPublicQuestions(category) });
  });

  // API: جلب سجل النتائج المباشرة الموثوق من الخادم
  app.get('/api/live/history', (_req, res) => {
    res.json({ history: getFinishedHistory(), activeRooms: getActiveRoomsSummary() });
  });

  // API: مزامنة الأسئلة السرية من لوحة الإدارة للخادم (يتطلب تحقق توكن المشرف)
  app.post('/api/admin/questions', async (req, res) => {
    try {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
      const user = await verifyFirebaseToken(token);
      if (!user || !user.isAdmin) {
        res.status(403).json({ error: 'هذه العملية متاحة لمشرفي المنصة فقط' });
        return;
      }

      const body = req.body as {
        id?: string;
        category?: string;
        text?: string;
        options?: string[];
        correctIndex?: number;
        explanation?: string;
        imageUrl?: string;
        timeLimit?: number;
        points?: number;
      };

      if (
        !body.id ||
        !body.category ||
        !VALID_CATEGORIES.has(body.category) ||
        !body.text ||
        !Array.isArray(body.options) ||
        body.options.length !== 4 ||
        typeof body.correctIndex !== 'number' ||
        body.correctIndex < 0 ||
        body.correctIndex > 3
      ) {
        res.status(400).json({ error: 'بيانات السؤال غير مكتملة أو غير صالحة' });
        return;
      }

      upsertQuestionInVault({
        id: body.id,
        category: body.category as QuestionCategory,
        text: body.text.slice(0, 500),
        options: [
          String(body.options[0]).slice(0, 150),
          String(body.options[1]).slice(0, 150),
          String(body.options[2]).slice(0, 150),
          String(body.options[3]).slice(0, 150),
        ],
        correctIndex: body.correctIndex,
        explanation: String(body.explanation || '').slice(0, 500),
        imageUrl: String(body.imageUrl || '').slice(0, 500),
        timeLimit: Math.min(120, Math.max(5, Number(body.timeLimit) || 20)),
        points: Math.min(1000, Math.max(10, Number(body.points) || 100)),
      });

      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'حدث خطأ أثناء مزامنة السؤال على الخادم' });
    }
  });

  app.delete('/api/admin/questions/:id', async (req, res) => {
    try {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
      const user = await verifyFirebaseToken(token);
      if (!user || !user.isAdmin) {
        res.status(403).json({ error: 'هذه العملية متاحة لمشرفي المنصة فقط' });
        return;
      }
      removeQuestionFromVault(req.params.id);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'تعذر حذف السؤال من الخادم' });
    }
  });

  app.post('/api/admin/register-uid', async (req, res) => {
    try {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
      const user = await verifyFirebaseToken(token);
      if (!user || !user.isAdmin) {
        res.status(403).json({ error: 'صلاحيات المشرف مطلوبة' });
        return;
      }
      const { targetUid } = req.body as { targetUid?: string };
      if (targetUid) registerAdminUid(targetUid);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'تعذر تحديث صلاحيات المشرف' });
    }
  });

  app.post('/api/admin/unregister-uid', async (req, res) => {
    try {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
      const user = await verifyFirebaseToken(token);
      if (!user || !user.isAdmin) {
        res.status(403).json({ error: 'صلاحيات المشرف مطلوبة' });
        return;
      }
      const { targetUid } = req.body as { targetUid?: string };
      if (targetUid) unregisterAdminUid(targetUid);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'تعذر تحديث صلاحيات المشرف' });
    }
  });

  app.post('/api/admin/invite-email', async (req, res) => {
    try {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
      const user = await verifyFirebaseToken(token);
      if (!user || !user.isAdmin) {
        res.status(403).json({ error: 'صلاحيات المشرف مطلوبة' });
        return;
      }
      const { email } = req.body as { email?: string };
      if (email) registerAdminEmail(email);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'تعذر إضافة المشرف' });
    }
  });

  app.post('/api/admin/revoke-email', async (req, res) => {
    try {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
      const user = await verifyFirebaseToken(token);
      if (!user || !user.isAdmin) {
        res.status(403).json({ error: 'صلاحيات المشرف مطلوبة' });
        return;
      }
      const { email } = req.body as { email?: string };
      if (email) unregisterAdminEmail(email);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'تعذر سحب صلاحية المشرف' });
    }
  });

  // WebSocket Server for Live Arena
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const url = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
    if (url.pathname === '/ws') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } else {
      socket.destroy();
    }
  });

  wss.on('connection', (ws: WebSocket) => {
    let authedUid = '';
    let authedIsAdmin = false;
    let activeCompetitionId = '';

    ws.on('message', async (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as {
          type: string;
          token?: string;
          competitionId?: string;
          title?: string;
          category?: string;
          questionIds?: string[];
          timePerQuestion?: number;
          basePoints?: number;
          speedBonusMax?: number;
          displayName?: string;
          teamId?: string;
          teamName?: string;
          avatarUrl?: string;
          isSpectator?: boolean;
          selectedIndex?: number;
        };

        if (msg.type === 'join') {
          const verified = await verifyFirebaseToken(msg.token || '');
          if (!verified) {
            ws.send(JSON.stringify({ type: 'error', message: 'انتهت صلاحية الجلسة، يرجى إعادة تسجيل الدخول' }));
            return;
          }

          authedUid = verified.uid;
          authedIsAdmin = verified.isAdmin;
          activeCompetitionId = String(msg.competitionId || 'arena_quick_1').slice(0, 128);

          handleRoomJoin(ws, {
            competitionId: activeCompetitionId,
            title: String(msg.title || 'تحدي ساحة التحدي المباشر').slice(0, 100),
            category: String(msg.category || 'mixed'),
            questionIds: Array.isArray(msg.questionIds) ? msg.questionIds.slice(0, 50) : [],
            timePerQuestion: Number(msg.timePerQuestion) || 20,
            basePoints: Number(msg.basePoints) || 100,
            speedBonusMax: Number(msg.speedBonusMax) ?? 50,
            uid: authedUid,
            displayName: String(msg.displayName || verified.name || 'متسابق').slice(0, 60),
            teamId: String(msg.teamId || ''),
            teamName: String(msg.teamName || 'فريق متنافس').slice(0, 50),
            avatarUrl: String(msg.avatarUrl || ''),
            isSpectator: Boolean(msg.isSpectator),
          });
          return;
        }

        if (!authedUid) {
          ws.send(JSON.stringify({ type: 'error', message: 'يجب توثيق الدخول قبل المشاركة في البث المباشر' }));
          return;
        }

        if (msg.type === 'start') {
          const compId = String(msg.competitionId || activeCompetitionId);
          const result = handleStartMatch(compId, authedUid, authedIsAdmin);
          if (!result.ok) {
            ws.send(JSON.stringify({ type: 'error', message: result.error || 'تعذر بدء المسابقة' }));
          }
          return;
        }

        if (msg.type === 'reset') {
          const compId = String(msg.competitionId || activeCompetitionId);
          handleResetRoom(compId, authedUid, authedIsAdmin);
          return;
        }

        if (msg.type === 'answer') {
          const compId = String(msg.competitionId || activeCompetitionId);
          const result = handleSubmitAnswer({
            competitionId: compId,
            uid: authedUid,
            selectedIndex: Number(msg.selectedIndex),
          });
          if (!result.ok) {
            ws.send(JSON.stringify({ type: 'error', message: result.error || 'تعذر تسجيل الإجابة' }));
          } else {
            ws.send(
              JSON.stringify({
                type: 'answer:ack',
                pointsAwarded: result.pointsAwarded,
                isCorrect: result.isCorrect,
              })
            );
          }
          return;
        }
      } catch {
        ws.send(JSON.stringify({ type: 'error', message: 'حدث خطأ في معالجة البيانات المباشرة' }));
      }
    });

    ws.on('close', () => {
      if (authedUid) {
        handleDisconnect(authedUid, activeCompetitionId);
      }
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
