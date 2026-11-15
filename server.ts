import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';
import { MOCK_SIMULADOS } from './src/data/mockSimulados.ts';
import {
  formatProgress,
  evaluateAnswer,
  buildQuestionJSON,
  buildFinalizadoJSON,
  parsePlainTextQuestions,
  parseBancoQuestoesJson,
  formatDisciplinaLabel,
  detectFinalidade
} from './src/utils/simuladoLogic.ts';
import {
  calculateMateriaStatus,
  generateStudyDiagnosis,
  updateUserStatsWithSimulado,
  createDefaultUserProfile,
  updateFileProgressInUser,
  resetFileProgressInUser,
  recordSingleQuestionAnswer
} from './src/utils/authLogic.ts';
import {
  getFirestoreUser,
  saveFirestoreUser,
  StoredUserAccount,
  listFirestoreBancos,
  saveFirestoreBanco,
  deleteFirestoreBanco,
  testFirestoreConnection
} from './src/services/firebase.ts';
import { SimuladoQuestion, SimuladoSession } from './src/types/simulado.ts';
import { UserProfile } from './src/types/auth.ts';

dotenv.config();

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

app.use(express.json({ limit: '50mb' }));

const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

const sessions = new Map<string, SimuladoSession & {
  username?: string;
  fileId?: string;
  originalIndices?: number[];
}>();

const DATA_DIR = path.join(process.cwd(), 'data');
const BANCOS_DIR = path.join(DATA_DIR, 'bancos');
const USERS_FILE = path.join(DATA_DIR, 'users.json');

if (!fs.existsSync(BANCOS_DIR)) {
  fs.mkdirSync(BANCOS_DIR, { recursive: true });
}

// User database helper
interface UserRecord {
  password: string;
  profile: UserProfile;
}

function getUsersMap(): Record<string, UserRecord> {
  if (!fs.existsSync(USERS_FILE)) {
    // Seed default demo user
    const defaultUsers: Record<string, UserRecord> = {
      aluno: {
        password: '123',
        profile: {
          id: 'user_demo',
          username: 'aluno',
          nome: 'Candidato Concurseiro',
          criadoEm: Date.now() - 5 * 24 * 60 * 60 * 1000,
          simuladosConcluidos: 3,
          totalQuestoesRespondidas: 30,
          totalAcertos: 21,
          totalErros: 9,
          aproveitamentoGeral: 70,
          desempenhoPorMateria: {
            'Direito Constitucional': {
              materia: 'Direito Constitucional',
              totalRespondidas: 10,
              acertos: 9,
              erros: 1,
              porcentagem: 90,
              status: 'excelente'
            },
            'Língua Portuguesa': {
              materia: 'Língua Portuguesa',
              totalRespondidas: 10,
              acertos: 7,
              erros: 3,
              porcentagem: 70,
              status: 'atencao'
            },
            'Raciocínio Lógico': {
              materia: 'Raciocínio Lógico',
              totalRespondidas: 10,
              acertos: 5,
              erros: 5,
              porcentagem: 50,
              status: 'critico'
            }
          },
          cadernoErros: [
            {
              id: 'err_1',
              data: Date.now() - 2 * 24 * 60 * 60 * 1000,
              enunciado: 'Se André vai de ônibus, então Marcelo não vai de ônibus. Se Patrick não vai de carro, então Marcelo vai de ônibus. Nem Otávio foi de ônibus, nem Patrick foi de carro.',
              tipo: 'multipla_escolha',
              materia: 'Raciocínio Lógico',
              finalidade: 'PRF ADM',
              sua_resposta: 'A) André não vai de ônibus; Marcelo vai de carro...',
              resposta_correta: 'B) André não vai de ônibus; Marcelo vai de ônibus; Patrick não vai de carro; Otávio não vai de ônibus.',
              explicacao: 'Premissa 3: Otávio não foi de ônibus (V) e Patrick não foi de carro (V). Premissa 2: Se Patrick não vai de carro (V), então Marcelo vai de ônibus (V). Logo, André não vai de ônibus.',
              vezesErrada: 1
            }
          ],
          historicoSimulados: [
            {
              id: 'hist_demo_1',
              data: Date.now() - 2 * 24 * 60 * 60 * 1000,
              titulo: 'Simulado PRF - Raciocínio Lógico',
              finalidade: 'PRF ADM',
              acertos: 5,
              erros: 5,
              total: 10,
              porcentagem: 50,
              pontuacaoCebraspe: 0
            }
          ]
        }
      }
    };
    fs.writeFileSync(USERS_FILE, JSON.stringify(defaultUsers, null, 2), 'utf8');
    return defaultUsers;
  }

  try {
    const raw = fs.readFileSync(USERS_FILE, 'utf8');
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function saveUsersMap(map: Record<string, UserRecord>) {
  fs.writeFileSync(USERS_FILE, JSON.stringify(map, null, 2), 'utf8');
}

// Copy initial assets to data/bancos
const SEED_BANCO_IDS = new Set([
  'banco_questoes_prf_600',
  'trt_direito_e_processo_trabalho'
]);

const prfAssetPath = path.join(process.cwd(), 'public/assets/aistudio/banco_questoes_completo_600_60d5dd71.json');
const prfTarget = path.join(BANCOS_DIR, 'banco_questoes_prf_600.json');
if (!fs.existsSync(prfTarget) && fs.existsSync(prfAssetPath)) {
  try { fs.copyFileSync(prfAssetPath, prfTarget); } catch {}
}

const trtAssetPath = path.join(process.cwd(), 'public/modelo_questoes_por_finalidade.json');
const trtTarget = path.join(BANCOS_DIR, 'trt_direito_e_processo_trabalho.json');
if (!fs.existsSync(trtTarget) && fs.existsSync(trtAssetPath)) {
  try { fs.copyFileSync(trtAssetPath, trtTarget); } catch {}
}

let lastBancosSyncAt = 0;
let bancosSyncInFlight: Promise<void> | null = null;
let hasSyncedBancosOnce = false;
const BANCOS_SYNC_TTL_MS = 10_000;

function buildSafeBancoId(finalidade: string, nameHint: string): string {
  const safeFinalidade = finalidade.toLowerCase().replace(/[^a-z0-9_-]/g, '_').slice(0, 24);
  const safeName = (nameHint || 'questoes')
    .toLowerCase()
    .replace(/\.json$/i, '')
    .replace(/[^a-z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 50);
  const suffix = Date.now().toString(36);
  return `${safeFinalidade}_${safeName}_${suffix}`.slice(0, 110);
}

async function ensureBancosSynced(force = false): Promise<void> {
  const now = Date.now();
  if (!force && hasSyncedBancosOnce && now - lastBancosSyncAt < BANCOS_SYNC_TTL_MS) {
    return;
  }
  if (bancosSyncInFlight) {
    return bancosSyncInFlight;
  }

  bancosSyncInFlight = (async () => {
    try {
      const cloudBancos = await listFirestoreBancos();
      const cloudIds = new Set<string>();

      // If this is the very first boot with empty Firestore, migrate any non-seed local files once
      if (!hasSyncedBancosOnce && cloudBancos.length === 0) {
        const localFiles = fs.readdirSync(BANCOS_DIR).filter(f => f.endsWith('.json'));
        for (const file of localFiles) {
          const id = file.replace(/\.json$/, '');
          if (SEED_BANCO_IDS.has(id)) continue;
          try {
            const rawJson = JSON.parse(fs.readFileSync(path.join(BANCOS_DIR, file), 'utf8'));
            const parsed = parseBancoQuestoesJson(rawJson, { filenameHint: file });
            await saveFirestoreBanco({
              bancoId: id,
              filename: file,
              arquivo_origem: rawJson.arquivo_origem || rawJson.arquivo_nome || file,
              title: rawJson.descricao || id,
              finalidade: parsed.finalidade || 'GERAL',
              totalQuestoes: parsed.questoes.length,
              disciplinas: parsed.disciplinas,
              data: rawJson
            });
            cloudIds.add(id);
          } catch (migErr) {
            console.warn('Could not migrate local banco to Firestore:', file, migErr);
          }
        }
      }

      for (const cb of cloudBancos) {
        if (!cb.bancoId || !cb.data) continue;
        cloudIds.add(cb.bancoId);
        const targetPath = path.join(BANCOS_DIR, `${cb.bancoId}.json`);
        try {
          fs.writeFileSync(targetPath, JSON.stringify(cb.data, null, 2), 'utf8');
        } catch (writeErr) {
          console.warn('Failed to write synced banco to local cache:', cb.bancoId, writeErr);
        }
      }

      // Remove non-seed local files that were deleted in Firestore (e.g. deleted from another device)
      if (hasSyncedBancosOnce || cloudBancos.length > 0) {
        const localFiles = fs.readdirSync(BANCOS_DIR).filter(f => f.endsWith('.json'));
        for (const file of localFiles) {
          const id = file.replace(/\.json$/, '');
          if (!SEED_BANCO_IDS.has(id) && !cloudIds.has(id)) {
            try {
              fs.unlinkSync(path.join(BANCOS_DIR, file));
            } catch {}
          }
        }
      }

      hasSyncedBancosOnce = true;
      lastBancosSyncAt = Date.now();
    } catch (err) {
      console.warn('Could not sync bancos from Firestore (using local disk cache):', err);
    } finally {
      bancosSyncInFlight = null;
    }
  })();

  return bancosSyncInFlight;
}

interface ArquivoSalvo {
  id: string;
  filename: string;
  arquivo_origem: string;
  title: string;
  finalidade: string;
  totalQuestoes: number;
  disciplinas: Array<{ key: string; label: string; count: number }>;
  data: any;
}

interface TopicoAgrupado {
  finalidade: string;
  totalQuestoes: number;
  arquivos: ArquivoSalvo[];
}

function getTopicosAgrupados(): TopicoAgrupado[] {
  const files = fs.readdirSync(BANCOS_DIR).filter(f => f.endsWith('.json'));
  const topicosMap = new Map<string, TopicoAgrupado>();

  for (const file of files) {
    try {
      const fullPath = path.join(BANCOS_DIR, file);
      const content = fs.readFileSync(fullPath, 'utf8');
      const json = JSON.parse(content);
      const parsed = parseBancoQuestoesJson(json, { filenameHint: file });

      let finalidade = parsed.finalidade;
      if (!finalidade || finalidade === 'CONCURSOS GERAIS') {
        if (file.toLowerCase().includes('prf')) {
          finalidade = 'PRF ADM';
        } else if (file.toLowerCase().includes('trt')) {
          finalidade = 'TRT';
        }
      }

      const arquivoOrigem = json.arquivo_origem || json.arquivo_nome || file;
      const cleanName = file.replace(/\.json$/, '').replace(/_/g, ' ');
      const title = json.descricao || (file.includes('prf') ? 'Banco Oficial PRF (600 Questões)' : cleanName.toUpperCase());

      const arquivoItem: ArquivoSalvo = {
        id: file.replace(/\.json$/, ''),
        filename: file,
        arquivo_origem: arquivoOrigem,
        title,
        finalidade,
        totalQuestoes: parsed.questoes.length,
        disciplinas: parsed.disciplinas,
        data: json
      };

      if (!topicosMap.has(finalidade)) {
        topicosMap.set(finalidade, {
          finalidade,
          totalQuestoes: 0,
          arquivos: []
        });
      }

      const topico = topicosMap.get(finalidade)!;
      topico.arquivos.push(arquivoItem);
      topico.totalQuestoes += parsed.questoes.length;
    } catch (e) {
      console.warn('Error reading banco file:', file, e);
    }
  }

  return Array.from(topicosMap.values());
}

// Cleanup old sessions
setInterval(() => {
  const twoHoursAgo = Date.now() - 2 * 60 * 60 * 1000;
  for (const [id, session] of sessions.entries()) {
    if (session.iniciadoEm < twoHoursAgo) {
      sessions.delete(id);
    }
  }
}, 30 * 60 * 1000);

// API Routes

// --- AUTH & STUDY DIAGNOSIS ENDPOINTS (WITH CROSS-DEVICE FIRESTORE PERSISTENCE) ---

async function findOrSyncUser(username: string): Promise<UserRecord | null> {
  const clean = username.trim().toLowerCase();
  const users = getUsersMap();
  
  // Try local first
  let record = users[clean] || null;

  // Always try Firestore if missing or to guarantee cross-device persistence
  try {
    const fireUser = await getFirestoreUser(clean);
    if (fireUser) {
      if (!record) {
        record = {
          password: fireUser.password,
          profile: fireUser.profile
        };
      } else {
        // Merge latest progress and stats from firestore
        if (fireUser.profile) {
          record.profile = {
            ...record.profile,
            ...fireUser.profile,
            progressoArquivos: {
              ...(record.profile.progressoArquivos || {}),
              ...(fireUser.profile.progressoArquivos || {})
            }
          };
        }
      }
      users[clean] = record;
      saveUsersMap(users);
    }
  } catch (e) {
    console.warn('Could not query Firestore for user (falling back to local cache):', e);
  }

  return record;
}

async function saveUserEverywhere(cleanUser: string, record: UserRecord): Promise<void> {
  const users = getUsersMap();
  users[cleanUser] = record;
  saveUsersMap(users);

  try {
    await saveFirestoreUser({
      username: cleanUser,
      password: record.password,
      profile: record.profile,
      progressoArquivos: record.profile.progressoArquivos
    });
  } catch (e) {
    console.warn('Could not save user to Firestore (saved locally):', e);
  }
}

// 1. User Register
app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, password, nome } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'Usuário e senha são obrigatórios' });
    }

    const cleanUser = username.trim().toLowerCase();
    const existing = await findOrSyncUser(cleanUser);

    if (existing) {
      return res.status(400).json({ error: 'Este nome de usuário já está cadastrado' });
    }

    const newProfile = createDefaultUserProfile(cleanUser, nome || cleanUser);
    const newRecord: UserRecord = {
      password: String(password),
      profile: newProfile
    };

    await saveUserEverywhere(cleanUser, newRecord);
    res.json({ success: true, profile: newProfile });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 2. User Login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'Usuário e senha são obrigatórios' });
    }

    const cleanUser = username.trim().toLowerCase();
    let record = await findOrSyncUser(cleanUser);

    if (!record || record.password !== String(password)) {
      // Force direct Firestore query in case account was created on another device
      try {
        const fireUser = await getFirestoreUser(cleanUser);
        if (fireUser && fireUser.password === String(password)) {
          record = { password: fireUser.password, profile: fireUser.profile };
          await saveUserEverywhere(cleanUser, record);
        }
      } catch (err) {
        console.warn('Direct firestore login lookup error:', err);
      }
    }

    if (!record || record.password !== String(password)) {
      return res.status(401).json({ error: 'Usuário ou senha incorretos' });
    }

    res.json({ success: true, profile: record.profile });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Aliases for user auth
app.post('/api/user/login', (req, res, next) => {
  req.url = '/api/auth/login';
  app._router.handle(req, res, next);
});

app.post('/api/user/register', (req, res, next) => {
  req.url = '/api/auth/register';
  app._router.handle(req, res, next);
});

// 3. Get User Profile & Diagnostic Data
app.get('/api/user/profile', async (req, res) => {
  const username = String(req.query.username || '').trim().toLowerCase();
  const record = await findOrSyncUser(username);

  if (!record) {
    return res.status(404).json({ error: 'Usuário não encontrado' });
  }

  const diagnosis = generateStudyDiagnosis(record.profile);

  res.json({
    profile: record.profile,
    diagnosis
  });
});

// 3.1 Reset progress for a specific file
app.post('/api/user/arquivo-progresso/reset', async (req, res) => {
  try {
    const { username, fileId } = req.body;
    if (!username || !fileId) {
      return res.status(400).json({ error: 'Usuário e identificador do arquivo são obrigatórios' });
    }

    const cleanUser = String(username).trim().toLowerCase();
    const record = await findOrSyncUser(cleanUser);
    if (!record) {
      return res.status(404).json({ error: 'Usuário não encontrado' });
    }

    record.profile = resetFileProgressInUser(record.profile, fileId);
    await saveUserEverywhere(cleanUser, record);

    res.json({ success: true, profile: record.profile });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Erro ao resetar progresso' });
  }
});

// 4. Clear/Train Caderno de Erros
app.post('/api/user/caderno-erros/iniciar', (req, res) => {
  try {
    const { username } = req.body;
    const users = getUsersMap();
    const cleanUser = String(username || '').trim().toLowerCase();
    const record = users[cleanUser];

    if (!record || record.profile.cadernoErros.length === 0) {
      return res.status(400).json({ error: 'Não há questões no seu caderno de erros para praticar.' });
    }

    const questoes: SimuladoQuestion[] = record.profile.cadernoErros.map((err, idx) => ({
      id: `err_q_${idx + 1}`,
      numero: idx + 1,
      texto: err.enunciado,
      texto_base: err.texto_base,
      enunciado: err.enunciado,
      tipo: err.tipo,
      opcoes: ['Certo', 'Errado'], // If needed, can restore
      resposta_correta: err.resposta_correta,
      explicacao: err.explicacao,
      assunto: err.materia,
      materia: err.materia,
      finalidade: err.finalidade
    }));

    const sessionId = 'errsim_' + Date.now().toString(36);
    sessions.set(sessionId, {
      id: sessionId,
      titulo: `Treino do Caderno de Erros (${questoes.length} Questões)`,
      currentIndex: 0,
      questoes,
      respostas: [],
      acertos: 0,
      erros: 0,
      iniciadoEm: Date.now(),
      username: cleanUser
    });

    const payload = buildQuestionJSON(
      questoes[0],
      0,
      questoes.length,
      undefined,
      { sessionId, titulo: `Treino do Caderno de Erros (${questoes.length} Questões)`, acertos: 0, erros: 0 }
    );

    res.json(payload);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// --- BANCO & SIMULADOS ENDPOINTS ---

// Download official model JSON file
app.get('/api/modelo-json', (req, res) => {
  const modelPath = path.join(process.cwd(), 'public/modelo_questoes_por_finalidade.json');
  if (fs.existsSync(modelPath)) {
    res.setHeader('Content-Disposition', 'attachment; filename="modelo_questoes_por_finalidade.json"');
    res.setHeader('Content-Type', 'application/json');
    res.sendFile(modelPath);
  } else {
    res.status(404).json({ error: 'Arquivo modelo não encontrado' });
  }
});

// Get all topicos grouped with files and disciplines
app.get('/api/topicos', async (req, res) => {
  await ensureBancosSynced();
  const topicos = getTopicosAgrupados().map(t => ({
    finalidade: t.finalidade,
    totalQuestoes: t.totalQuestoes,
    arquivos: t.arquivos.map(a => ({
      id: a.id,
      filename: a.filename,
      arquivo_origem: a.arquivo_origem,
      title: a.title,
      totalQuestoes: a.totalQuestoes,
      disciplinas: a.disciplinas
    }))
  }));

  res.json({ topicos });
});

// Upload and save a new banco to disk AND Firestore permanently
app.post('/api/bancos/upload', async (req, res) => {
  try {
    const { filename, fileBase64, jsonText, customTitle, finalidadeOverride, username } = req.body;
    let jsonContent: any = null;
    let rawStr = '';

    if (jsonText) {
      rawStr = jsonText;
      try {
        jsonContent = JSON.parse(jsonText);
      } catch {}
    } else if (fileBase64) {
      try {
        rawStr = Buffer.from(fileBase64, 'base64').toString('utf8');
        jsonContent = JSON.parse(rawStr);
      } catch {}
    }

    if (!jsonContent && rawStr) {
      const plainQuestions = parsePlainTextQuestions(rawStr);
      if (plainQuestions.length > 0) {
        const fin = finalidadeOverride?.trim().toUpperCase() || 'GERAL';
        jsonContent = {
          finalidade: fin,
          arquivo_origem: filename || 'questoes.txt',
          descricao: customTitle || filename || `Banco ${fin}`,
          disciplinas: {
            'Conhecimentos_Gerais': plainQuestions.map((q, idx) => ({
              numero: idx + 1,
              enunciado: q.enunciado || q.texto,
              texto_base: q.texto_base,
              alternativas: q.opcoes,
              gabarito: q.resposta_correta,
              justificativa: q.explicacao
            }))
          }
        };
      }
    }

    if (!jsonContent) {
      return res.status(400).json({ error: 'Nenhum arquivo JSON ou formato de questões reconhecido.' });
    }

    const parsed = parseBancoQuestoesJson(jsonContent, { filenameHint: filename });
    if (parsed.questoes.length === 0) {
      return res.status(400).json({ error: 'Nenhuma questão reconhecida no formato esperado.' });
    }

    const finalidade = finalidadeOverride?.trim().toUpperCase() || parsed.finalidade || 'GERAL';
    jsonContent.finalidade = finalidade;
    if (filename && !jsonContent.arquivo_origem) {
      jsonContent.arquivo_origem = filename;
    }

    const bancoId = buildSafeBancoId(finalidade, filename || customTitle || 'questoes');
    const targetFile = path.join(BANCOS_DIR, `${bancoId}.json`);
    const title = customTitle || filename || `Banco ${finalidade}`;
    const arquivoOrigem = filename || `${bancoId}.json`;

    fs.writeFileSync(targetFile, JSON.stringify(jsonContent, null, 2), 'utf8');

    // Persist in Firestore so it survives container restarts and works across all devices
    await saveFirestoreBanco({
      bancoId,
      filename: `${bancoId}.json`,
      arquivo_origem: arquivoOrigem,
      title,
      finalidade,
      totalQuestoes: parsed.questoes.length,
      disciplinas: parsed.disciplinas,
      data: jsonContent,
      uploadedBy: username ? String(username).trim().toLowerCase() : undefined
    });
    lastBancosSyncAt = Date.now();

    res.json({
      success: true,
      bancoId,
      finalidade,
      arquivo_origem: arquivoOrigem,
      filename: `${bancoId}.json`,
      title,
      totalQuestoes: parsed.questoes.length,
      disciplinas: parsed.disciplinas
    });
  } catch (err: any) {
    console.error('Error uploading banco:', err);
    res.status(500).json({ error: 'Erro ao salvar banco de questões: ' + err.message });
  }
});

// Delete an uploaded file/banco from disk AND Firestore
app.delete('/api/bancos/:id', async (req, res) => {
  try {
    const rawId = req.params.id;
    if (!rawId) {
      return res.status(400).json({ error: 'ID do arquivo não especificado' });
    }

    const cleanId = path.basename(rawId).replace(/\.json$/i, '');
    let targetPath = path.join(BANCOS_DIR, `${cleanId}.json`);
    let deletedLocal = false;

    if (!fs.existsSync(targetPath)) {
      const allFiles = fs.readdirSync(BANCOS_DIR);
      const found = allFiles.find(
        f => f === cleanId || f.replace(/\.json$/, '') === cleanId || f.toLowerCase() === `${cleanId}.json`.toLowerCase()
      );
      if (found) {
        targetPath = path.join(BANCOS_DIR, found);
      }
    }

    if (fs.existsSync(targetPath)) {
      fs.unlinkSync(targetPath);
      deletedLocal = true;
    }

    let deletedCloud = false;
    try {
      await deleteFirestoreBanco(cleanId);
      deletedCloud = true;
    } catch (cloudErr) {
      console.warn('Could not delete banco from Firestore:', cloudErr);
    }

    if (!deletedLocal && !deletedCloud) {
      return res.status(404).json({ error: 'Arquivo não encontrado para exclusão' });
    }

    lastBancosSyncAt = Date.now();
    res.json({ success: true, message: 'Arquivo excluído com sucesso' });
  } catch (err: any) {
    console.error('Error deleting banco file:', err);
    res.status(500).json({ error: 'Erro ao excluir o arquivo: ' + err.message });
  }
});

app.post('/api/bancos/delete', async (req, res) => {
  try {
    const rawId = req.body.id || req.body.filename;
    if (!rawId) {
      return res.status(400).json({ error: 'ID ou nome do arquivo não especificado' });
    }

    const cleanId = path.basename(rawId).replace(/\.json$/i, '');
    let targetPath = path.join(BANCOS_DIR, `${cleanId}.json`);
    let deletedLocal = false;

    if (!fs.existsSync(targetPath)) {
      const allFiles = fs.readdirSync(BANCOS_DIR);
      const found = allFiles.find(
        f => f === cleanId || f.replace(/\.json$/, '') === cleanId || f.toLowerCase() === `${cleanId}.json`.toLowerCase()
      );
      if (found) {
        targetPath = path.join(BANCOS_DIR, found);
      }
    }

    if (fs.existsSync(targetPath)) {
      fs.unlinkSync(targetPath);
      deletedLocal = true;
    }

    let deletedCloud = false;
    try {
      await deleteFirestoreBanco(cleanId);
      deletedCloud = true;
    } catch (cloudErr) {
      console.warn('Could not delete banco from Firestore:', cloudErr);
    }

    if (!deletedLocal && !deletedCloud) {
      return res.status(404).json({ error: 'Arquivo não encontrado para exclusão' });
    }

    lastBancosSyncAt = Date.now();
    res.json({ success: true, message: 'Arquivo excluído com sucesso' });
  } catch (err: any) {
    console.error('Error deleting banco file:', err);
    res.status(500).json({ error: 'Erro ao excluir o arquivo: ' + err.message });
  }
});

// Restore default bancos if needed
app.post('/api/bancos/restaurar-padroes', (_req, res) => {
  try {
    if (fs.existsSync(prfAssetPath)) {
      fs.copyFileSync(prfAssetPath, prfTarget);
    }
    if (fs.existsSync(trtAssetPath)) {
      fs.copyFileSync(trtAssetPath, trtTarget);
    }
    res.json({ success: true, message: 'Bancos padrão restaurados com sucesso' });
  } catch (err: any) {
    res.status(500).json({ error: 'Erro ao restaurar bancos padrão: ' + err.message });
  }
});

// Get presets
app.get('/api/presets', async (req, res) => {
  await ensureBancosSynced();
  const presets: any[] = [];
  const topicos = getTopicosAgrupados();

  for (const t of topicos) {
    presets.push({
      id: `topico-${t.finalidade.toLowerCase().replace(/[^a-z0-9_-]/g, '_')}-completo`,
      finalidade: t.finalidade,
      titulo: `${t.finalidade} - Simulado Completo do Tópico (${t.totalQuestoes} Questões)`,
      banca: t.finalidade.includes('TRT') ? 'TRT' : (t.finalidade.includes('PRF') ? 'PRF' : 'Geral'),
      disciplina: 'Todas as Matérias do Tópico',
      totalQuestoes: t.totalQuestoes,
      tipo: 'multipla_escolha',
      descricao: `Simulado abrangente com todas as ${t.totalQuestoes} questões reunidas de todos os arquivos do tópico ${t.finalidade}.`
    });

    for (const a of t.arquivos) {
      presets.push({
        id: `arquivo-${a.id}`,
        finalidade: t.finalidade,
        arquivo_origem: a.arquivo_origem,
        titulo: `${t.finalidade} • Arquivo: ${a.arquivo_origem} (${a.totalQuestoes} Questões)`,
        banca: t.finalidade.includes('TRT') ? 'TRT' : (t.finalidade.includes('PRF') ? 'PRF' : 'Geral'),
        disciplina: a.title,
        totalQuestoes: a.totalQuestoes,
        tipo: 'multipla_escolha',
        descricao: `Questões isoladas do arquivo ${a.arquivo_origem} (${a.disciplinas.map(d => d.label).join(', ')}).`,
        disciplinasDisponiveis: a.disciplinas
      });

      for (const d of a.disciplinas) {
        presets.push({
          id: `disc-${a.id}-${d.key}`,
          finalidade: t.finalidade,
          arquivo_origem: a.arquivo_origem,
          disciplinaKey: d.key,
          titulo: `${t.finalidade} • ${d.label} (${d.count} Questões)`,
          banca: t.finalidade.includes('TRT') ? 'TRT' : (t.finalidade.includes('PRF') ? 'PRF' : 'Geral'),
          disciplina: d.label,
          totalQuestoes: d.count,
          tipo: 'multipla_escolha',
          descricao: `Questões da matéria ${d.label} pertencentes ao arquivo ${a.arquivo_origem}.`
        });
      }
    }
  }

  for (const p of MOCK_SIMULADOS) {
    presets.push({
      id: p.id,
      finalidade: 'CEBRASPE',
      titulo: p.titulo,
      banca: p.banca,
      disciplina: p.disciplina,
      totalQuestoes: p.questoes?.length || p.totalQuestoes || 0,
      tipo: p.tipo,
      descricao: p.descricao
    });
  }

  res.json({ presets });
});

// Start simulation
app.post('/api/simulado/iniciar', async (req, res) => {
  try {
    const {
      presetId,
      disciplinaFilter,
      rawText,
      fileBase64,
      fileMimeType,
      customTitle,
      maxQuestions,
      username,
      fileId: requestedFileId,
      filtroProgresso, // 'todas' | 'apenas_nao_respondidas' | 'apenas_erradas'
      iniciarDoIndice
    } = req.body;

    const cleanUser = username ? String(username).trim().toLowerCase() : undefined;
    let questoes: SimuladoQuestion[] = [];
    let originalIndices: number[] = [];
    let activeFileId: string | undefined = requestedFileId;
    let titulo = customTitle || 'Simulado Personalizado';

    await ensureBancosSynced();
    const topicos = getTopicosAgrupados();

    if (presetId && presetId.startsWith('topico-')) {
      const topicoMatch = topicos.find(t =>
        presetId.startsWith(`topico-${t.finalidade.toLowerCase().replace(/[^a-z0-9_-]/g, '_')}`)
      );
      if (topicoMatch) {
        titulo = `${topicoMatch.finalidade} - Simulado Completo`;
        for (const a of topicoMatch.arquivos) {
          const parsed = parseBancoQuestoesJson(a.data, {
            disciplinaFilter: disciplinaFilter && disciplinaFilter !== 'todas' ? disciplinaFilter : undefined
          });
          questoes.push(...parsed.questoes);
        }
        originalIndices = questoes.map((_, i) => i);
      }
    } else if ((presetId && presetId.startsWith('arquivo-')) || activeFileId) {
      const fileId = activeFileId || (presetId ? presetId.replace('arquivo-', '') : '');
      activeFileId = fileId;

      for (const t of topicos) {
        const foundArq = t.arquivos.find(a => a.id === fileId);
        if (foundArq) {
          const parsed = parseBancoQuestoesJson(foundArq.data, {
            disciplinaFilter: disciplinaFilter && disciplinaFilter !== 'todas' ? disciplinaFilter : undefined
          });
          const allFileQuestoes = parsed.questoes;
          titulo = `${t.finalidade} • ${foundArq.arquivo_origem}`;

          // Retrieve user file progress if logged in
          let userProg = undefined;
          if (cleanUser) {
            const userRec = await findOrSyncUser(cleanUser);
            if (userRec?.profile?.progressoArquivos?.[fileId]) {
              userProg = userRec.profile.progressoArquivos[fileId];
            }
          }

          if (filtroProgresso === 'apenas_erradas' && userProg && userProg.errosIndices?.length > 0) {
            // Filter strictly to questions previously answered incorrectly
            const filtered: SimuladoQuestion[] = [];
            const indices: number[] = [];
            allFileQuestoes.forEach((q, idx) => {
              if (userProg!.errosIndices.includes(idx)) {
                filtered.push(q);
                indices.push(idx);
              }
            });
            questoes = filtered.length > 0 ? filtered : allFileQuestoes;
            originalIndices = filtered.length > 0 ? indices : allFileQuestoes.map((_, i) => i);
            titulo = `${titulo} • Revisão de Questões Erradas (${questoes.length} questões)`;
          } else if (filtroProgresso === 'apenas_nao_respondidas' && userProg && userProg.indicesRespondidos?.length > 0) {
            // Filter out already answered questions
            const filtered: SimuladoQuestion[] = [];
            const indices: number[] = [];
            allFileQuestoes.forEach((q, idx) => {
              if (!userProg!.indicesRespondidos.includes(idx)) {
                filtered.push(q);
                indices.push(idx);
              }
            });
            questoes = filtered.length > 0 ? filtered : allFileQuestoes;
            originalIndices = filtered.length > 0 ? indices : allFileQuestoes.map((_, i) => i);
            titulo = `${titulo} • Continuando de Onde Parou (${questoes.length} restantes)`;
          } else if (typeof iniciarDoIndice === 'number' && iniciarDoIndice > 0 && iniciarDoIndice < allFileQuestoes.length) {
            // Start from specific index
            const filtered = allFileQuestoes.slice(iniciarDoIndice);
            questoes = filtered;
            originalIndices = filtered.map((_, i) => iniciarDoIndice + i);
            titulo = `${titulo} • A partir da Questão ${iniciarDoIndice + 1}`;
          } else {
            questoes = allFileQuestoes;
            originalIndices = allFileQuestoes.map((_, i) => i);
          }
          break;
        }
      }
    } else if (presetId && presetId.startsWith('disc-')) {
      const parts = presetId.replace('disc-', '').split('-');
      const fileId = parts[0];
      const discKey = parts.slice(1).join('-');
      activeFileId = fileId;

      for (const t of topicos) {
        const foundArq = t.arquivos.find(a => a.id === fileId);
        if (foundArq) {
          const parsed = parseBancoQuestoesJson(foundArq.data, {
            disciplinaFilter: discKey
          });
          questoes = parsed.questoes;
          originalIndices = questoes.map((_, i) => i);
          titulo = `${t.finalidade} • ${formatDisciplinaLabel(discKey)}`;
          break;
        }
      }
    } else if (presetId) {
      const found = MOCK_SIMULADOS.find(p => p.id === presetId);
      if (found) {
        questoes = JSON.parse(JSON.stringify(found.questoes));
        originalIndices = questoes.map((_, i) => i);
        titulo = found.titulo;
      }
    }

    if (questoes.length === 0) {
      let candidateJson: any = null;

      if (rawText && (rawText.trim().startsWith('{') || rawText.trim().startsWith('['))) {
        try { candidateJson = JSON.parse(rawText.trim()); } catch {}
      } else if (fileBase64 && (fileMimeType?.includes('json') || fileBase64.length < 5000000)) {
        try {
          const decoded = Buffer.from(fileBase64, 'base64').toString('utf8');
          if (decoded.trim().startsWith('{') || decoded.trim().startsWith('[')) {
            candidateJson = JSON.parse(decoded);
          }
        } catch {}
      }

      if (candidateJson) {
        const parsed = parseBancoQuestoesJson(candidateJson, {
          disciplinaFilter,
          maxQuestions: maxQuestions && parseInt(maxQuestions, 10) > 0 ? parseInt(maxQuestions, 10) : undefined
        });

        if (parsed.questoes.length > 0) {
          questoes = parsed.questoes;
          originalIndices = questoes.map((_, i) => i);
          titulo = customTitle || `${parsed.finalidade} - Simulado Banco de Questões`;

          try {
            const fullParsed = parseBancoQuestoesJson(candidateJson);
            const finalidade = parsed.finalidade || 'GERAL';
            candidateJson.finalidade = finalidade;
            const generatedFileId = buildSafeBancoId(finalidade, customTitle || 'questoes');
            activeFileId = generatedFileId;
            const targetFile = path.join(BANCOS_DIR, `${generatedFileId}.json`);
            fs.writeFileSync(targetFile, JSON.stringify(candidateJson, null, 2), 'utf8');

            await saveFirestoreBanco({
              bancoId: generatedFileId,
              filename: `${generatedFileId}.json`,
              arquivo_origem: candidateJson.arquivo_origem || `${generatedFileId}.json`,
              title: customTitle || `${finalidade} - Simulado Banco de Questões`,
              finalidade,
              totalQuestoes: fullParsed.questoes.length,
              disciplinas: fullParsed.disciplinas,
              data: candidateJson,
              uploadedBy: cleanUser
            });
            lastBancosSyncAt = Date.now();
          } catch (e) {
            console.warn('Could not persist uploaded file:', e);
          }
        }
      }
    }

    if (questoes.length === 0 && rawText) {
      questoes = parsePlainTextQuestions(rawText);
      originalIndices = questoes.map((_, i) => i);
    }

    if (questoes.length === 0) {
      const defaultPreset = MOCK_SIMULADOS[0];
      questoes = JSON.parse(JSON.stringify(defaultPreset.questoes));
      originalIndices = questoes.map((_, i) => i);
      titulo = defaultPreset.titulo;
    }

    // Limit questions per round if specified (0 or undefined means Todas / unlimited)
    if (maxQuestions && !isNaN(parseInt(maxQuestions, 10)) && parseInt(maxQuestions, 10) > 0) {
      const limit = parseInt(maxQuestions, 10);
      questoes = questoes.slice(0, limit);
      originalIndices = originalIndices.slice(0, limit);
    }

    const sessionId = 'sim_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 7);
    const session: SimuladoSession & {
      username?: string;
      fileId?: string;
      originalIndices?: number[];
    } = {
      id: sessionId,
      titulo,
      currentIndex: 0,
      questoes,
      respostas: [],
      acertos: 0,
      erros: 0,
      iniciadoEm: Date.now(),
      username: cleanUser,
      fileId: activeFileId,
      originalIndices
    };
    sessions.set(sessionId, session);

    const primeiraQuestao = questoes[0];
    const payload = buildQuestionJSON(
      primeiraQuestao,
      0,
      questoes.length,
      undefined,
      { sessionId, titulo, acertos: 0, erros: 0 }
    );

    res.json(payload);
  } catch (error: any) {
    console.error('Error starting simulation:', error);
    res.status(500).json({
      status: 'erro',
      mensagem: error.message || 'Erro ao processar o simulado'
    });
  }
});

// Submit answer
app.post('/api/simulado/responder', (req, res) => {
  try {
    const { sessionId, resposta, questionIndex } = req.body;

    if (!sessionId || !sessions.has(sessionId)) {
      return res.status(404).json({
        status: 'erro',
        mensagem: 'Sessão do simulado não encontrada ou expirada.'
      });
    }

    const session = sessions.get(sessionId)!;
    // If client provides questionIndex, evaluate that specific question; otherwise fallback to session.currentIndex
    const targetIndex = (typeof questionIndex === 'number' && questionIndex >= 0 && questionIndex < session.questoes.length)
      ? questionIndex
      : session.currentIndex;

    const currentQuestion = session.questoes[targetIndex];

    if (!currentQuestion) {
      return res.status(400).json({
        status: 'erro',
        mensagem: 'Índice de questão inválido.'
      });
    }

    const acertou = evaluateAnswer(resposta, currentQuestion.resposta_correta);

    // Update response specifically at targetIndex (allows correcting previously answered questions)
    session.respostas[targetIndex] = {
      numero: currentQuestion.numero,
      sua_resposta: resposta,
      acertou
    };

    // Accurately recalculate hits, errors, and skipped across all questions answered so far
    let totalAcertos = 0;
    let totalErros = 0;
    let totalPuladas = 0;
    for (const r of session.respostas) {
      if (r) {
        if (r.pulada || r.sua_resposta === 'PULADA') totalPuladas++;
        else if (r.acertou) totalAcertos++;
        else totalErros++;
      }
    }
    session.acertos = totalAcertos;
    session.erros = totalErros;
    session.puladas = totalPuladas;

    // Real-time student statistics & file progress tracking
    let updatedProfileForClient: UserProfile | undefined = undefined;
    if (session.username) {
      try {
        const users = getUsersMap();
        const userRec = users[session.username];
        if (userRec) {
          // 1. Record single answer into user statistics (subject performance, hits, errors, cadernoErros)
          userRec.profile = recordSingleQuestionAnswer(userRec.profile, {
            enunciado: currentQuestion.enunciado || currentQuestion.texto,
            texto_base: currentQuestion.texto_base,
            tipo: currentQuestion.tipo,
            materia: currentQuestion.materia || currentQuestion.assunto || 'Conhecimentos Gerais',
            finalidade: currentQuestion.finalidade || 'Geral',
            sua_resposta: resposta,
            resposta_correta: currentQuestion.resposta_correta,
            explicacao: currentQuestion.explicacao,
            acertou
          });

          // 2. Track per-file progress if fileId exists
          if (session.fileId) {
            const origIdx = (session.originalIndices && session.originalIndices[targetIndex] !== undefined)
              ? session.originalIndices[targetIndex]
              : targetIndex;

            let totalFileQuestions = session.questoes.length;
            const topicos = getTopicosAgrupados();
            for (const t of topicos) {
              const found = t.arquivos.find(a => a.id === session.fileId);
              if (found) {
                totalFileQuestions = found.totalQuestoes;
                break;
              }
            }

            userRec.profile = updateFileProgressInUser(
              userRec.profile,
              session.fileId,
              session.titulo.split(' • ')[0] || session.fileId,
              session.questoes[0]?.finalidade || 'Geral',
              totalFileQuestions,
              origIdx,
              acertou
            );
          }

          updatedProfileForClient = userRec.profile;
          saveUserEverywhere(session.username, userRec).catch(e => console.warn(e));
        }
      } catch (err) {
        console.warn('Could not update user statistics on answer:', err);
      }
    }

    const feedbackAnterior = {
      acertou,
      resposta_correta: currentQuestion.resposta_correta,
      explicacao: currentQuestion.explicacao
    };

    // Next question to show after targetIndex
    const nextIndex = targetIndex + 1;
    session.currentIndex = Math.max(session.currentIndex, nextIndex);
    const totalQuestoes = session.questoes.length;

    if (nextIndex < totalQuestoes) {
      const proximaQuestao = session.questoes[nextIndex];
      const payload = buildQuestionJSON(
        proximaQuestao,
        nextIndex,
        totalQuestoes,
        feedbackAnterior,
        {
          sessionId: session.id,
          titulo: session.titulo,
          acertos: session.acertos,
          erros: session.erros,
          puladas: session.puladas
        }
      );
      return res.json({
        ...payload,
        updatedProfile: updatedProfileForClient
      });
    }

    // Finished: build history
    const historico = session.questoes.map((q, idx) => {
      const resp = session.respostas[idx];
      const isPulada = !resp || resp.sua_resposta === 'PULADA' || resp.pulada;
      return {
        numero: q.numero,
        texto: q.texto,
        texto_base: q.texto_base,
        tipo: q.tipo,
        materia: q.materia || q.assunto || 'Conhecimentos Gerais',
        finalidade: q.finalidade || 'Geral',
        sua_resposta: isPulada ? 'Pulada (Em branco)' : (resp ? resp.sua_resposta : 'Não respondida'),
        resposta_correta: q.resposta_correta,
        acertou: resp && !isPulada ? resp.acertou : false,
        pulada: isPulada,
        explicacao: q.explicacao
      };
    });

    const finalPayload = buildFinalizadoJSON(
      session.acertos,
      session.erros,
      totalQuestoes,
      session.titulo,
      feedbackAnterior,
      historico,
      session.puladas
    );

    // Save performance stats to logged in user profile if exists
    if (session.username) {
      try {
        const users = getUsersMap();
        const userRec = users[session.username];
        if (userRec) {
          userRec.profile = updateUserStatsWithSimulado(
            userRec.profile,
            session.titulo,
            finalPayload.resultado,
            historico,
            session.questoes[0]?.finalidade
          );
          updatedProfileForClient = userRec.profile;
          saveUserEverywhere(session.username, userRec).catch(e => console.warn(e));
        }
      } catch (err) {
        console.warn('Could not save user performance:', err);
      }
    }

    return res.json({
      ...finalPayload,
      updatedProfile: updatedProfileForClient
    });
  } catch (error: any) {
    console.error('Error answering question:', error);
    res.status(500).json({
      status: 'erro',
      mensagem: error.message || 'Erro ao processar resposta'
    });
  }
});

// Skip question to next
app.post('/api/simulado/pular', (req, res) => {
  try {
    const { sessionId, questionIndex } = req.body;

    if (!sessionId || !sessions.has(sessionId)) {
      return res.status(404).json({
        status: 'erro',
        mensagem: 'Sessão do simulado não encontrada ou expirada.'
      });
    }

    const session = sessions.get(sessionId)!;
    const targetIndex = (typeof questionIndex === 'number' && questionIndex >= 0 && questionIndex < session.questoes.length)
      ? questionIndex
      : session.currentIndex;

    const currentQuestion = session.questoes[targetIndex];
    if (!currentQuestion) {
      return res.status(400).json({
        status: 'erro',
        mensagem: 'Índice de questão inválido.'
      });
    }

    // Mark as skipped if not already answered
    if (!session.respostas[targetIndex] || session.respostas[targetIndex]?.sua_resposta === 'PULADA') {
      session.respostas[targetIndex] = {
        numero: currentQuestion.numero,
        sua_resposta: 'PULADA',
        acertou: false,
        pulada: true
      };
    }

    // Recalculate stats
    let totalAcertos = 0;
    let totalErros = 0;
    let totalPuladas = 0;
    for (const r of session.respostas) {
      if (r) {
        if (r.pulada || r.sua_resposta === 'PULADA') totalPuladas++;
        else if (r.acertou) totalAcertos++;
        else totalErros++;
      }
    }
    session.acertos = totalAcertos;
    session.erros = totalErros;
    session.puladas = totalPuladas;

    const totalQuestoes = session.questoes.length;
    const nextIndex = targetIndex + 1;

    if (nextIndex < totalQuestoes) {
      session.currentIndex = Math.max(session.currentIndex, nextIndex);
      const proximaQuestao = session.questoes[nextIndex];
      const payload = buildQuestionJSON(
        proximaQuestao,
        nextIndex,
        totalQuestoes,
        undefined, // No feedback banner since question was skipped
        {
          sessionId: session.id,
          titulo: session.titulo,
          acertos: session.acertos,
          erros: session.erros,
          puladas: session.puladas
        }
      );
      return res.json({
        ...payload,
        pulouComSucesso: true,
        questaoPuladaIndex: targetIndex,
        proximoIndex: nextIndex
      });
    }

    // Last question reached
    const indicesPendentes: number[] = [];
    for (let i = 0; i < totalQuestoes; i++) {
      const r = session.respostas[i];
      if (!r || r.sua_resposta === 'PULADA' || r.pulada) {
        indicesPendentes.push(i);
      }
    }

    return res.json({
      status: 'fim_com_puladas',
      sessionId: session.id,
      titulo: session.titulo,
      totalQuestoes,
      indicesPendentes,
      acertos: session.acertos,
      erros: session.erros,
      puladas: session.puladas,
      mensagem: 'Você chegou ao final do simulado com questões puladas.'
    });
  } catch (error: any) {
    console.error('Error skipping question:', error);
    res.status(500).json({
      status: 'erro',
      mensagem: error.message || 'Erro ao pular questão'
    });
  }
});

// Manually finalize simulado (e.g. after skipping questions)
app.post('/api/simulado/finalizar', (req, res) => {
  try {
    const { sessionId } = req.body;
    if (!sessionId || !sessions.has(sessionId)) {
      return res.status(404).json({ error: 'Sessão não encontrada' });
    }

    const session = sessions.get(sessionId)!;
    const totalQuestoes = session.questoes.length;

    let totalAcertos = 0;
    let totalErros = 0;
    let totalPuladas = 0;

    const historico = session.questoes.map((q, idx) => {
      const resp = session.respostas[idx];
      const isPulada = !resp || resp.sua_resposta === 'PULADA' || resp.pulada;
      if (resp && !isPulada) {
        if (resp.acertou) totalAcertos++;
        else totalErros++;
      } else {
        totalPuladas++;
      }

      return {
        numero: q.numero,
        texto: q.texto,
        texto_base: q.texto_base,
        tipo: q.tipo,
        sua_resposta: isPulada ? 'Pulada (Em branco)' : (resp ? resp.sua_resposta : 'Não respondida'),
        resposta_correta: q.resposta_correta,
        acertou: resp && !isPulada ? resp.acertou : false,
        pulada: isPulada,
        explicacao: q.explicacao,
        materia: q.materia || q.assunto || 'Conhecimentos Gerais',
        finalidade: q.finalidade || 'Geral'
      };
    });

    session.acertos = totalAcertos;
    session.erros = totalErros;
    session.puladas = totalPuladas;

    const finalPayload = buildFinalizadoJSON(
      session.acertos,
      session.erros,
      totalQuestoes,
      session.titulo,
      undefined,
      historico,
      totalPuladas
    );

    let updatedProfileForClient: any = null;
    if (session.username) {
      try {
        const users = getUsersMap();
        const userRec = users[session.username];
        if (userRec) {
          userRec.profile = updateUserStatsWithSimulado(
            userRec.profile,
            session.titulo,
            finalPayload.resultado,
            historico,
            session.questoes[0]?.finalidade
          );
          updatedProfileForClient = userRec.profile;
          saveUserEverywhere(session.username, userRec).catch(e => console.warn(e));
        }
      } catch (err) {
        console.warn('Could not save user performance:', err);
      }
    }

    return res.json({
      ...finalPayload,
      updatedProfile: updatedProfileForClient
    });
  } catch (error: any) {
    console.error('Error finalizing simulado:', error);
    res.status(500).json({ error: error.message || 'Erro ao finalizar simulado' });
  }
});

// Reset session
app.post('/api/simulado/reset/:id', (req, res) => {
  const session = sessions.get(req.params.id);
  if (!session) {
    return res.status(404).json({ error: 'Sessão não encontrada' });
  }

  session.currentIndex = 0;
  session.respostas = [];
  session.acertos = 0;
  session.erros = 0;
  session.puladas = 0;

  const primeiraQuestao = session.questoes[0];
  const payload = buildQuestionJSON(
    primeiraQuestao,
    0,
    session.questoes.length,
    undefined,
    { sessionId: session.id, titulo: session.titulo, acertos: 0, erros: 0, puladas: 0 }
  );

  res.json(payload);
});

// Get specific question by index (for navigating back/forward)
app.get('/api/simulado/questao/:sessionId/:index', (req, res) => {
  const { sessionId, index } = req.params;
  const session = sessions.get(sessionId);
  if (!session) {
    return res.status(404).json({ error: 'Sessão não encontrada' });
  }

  const idx = parseInt(index, 10);
  if (isNaN(idx) || idx < 0 || idx >= session.questoes.length) {
    return res.status(400).json({ error: 'Índice de questão inválido' });
  }

  const q = session.questoes[idx];
  const prevResp = idx > 0 ? session.respostas[idx - 1] : undefined;
  const prevQ = idx > 0 ? session.questoes[idx - 1] : undefined;
  const feedbackAnterior = prevResp && prevQ && !prevResp.pulada && prevResp.sua_resposta !== 'PULADA' ? {
    acertou: prevResp.acertou,
    resposta_correta: prevQ.resposta_correta,
    explicacao: prevQ.explicacao
  } : undefined;

  const payload = buildQuestionJSON(
    q,
    idx,
    session.questoes.length,
    feedbackAnterior,
    {
      sessionId: session.id,
      titulo: session.titulo,
      acertos: session.acertos,
      erros: session.erros,
      puladas: session.puladas ?? 0
    }
  );

  res.json(payload);
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// Vite middleware
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  // Validate Firestore connection and synchronize cloud question banks on boot
  testFirestoreConnection()
    .then(() => ensureBancosSynced(true))
    .catch((err) => console.warn('Initial Firestore sync warning:', err));

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Simulado Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
