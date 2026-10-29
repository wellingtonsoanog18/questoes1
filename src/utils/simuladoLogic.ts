import {
  SimuladoQuestion,
  RespostaQuestaoJSON,
  FinalizadoJSON,
  FeedbackAnterior,
  QuestionType
} from '../types/simulado';

/**
 * Format progress string as "X/Total"
 */
export function formatProgress(current: number, total: number): string {
  const safeCurrent = Math.max(1, Math.min(current, total));
  return `${safeCurrent}/${total}`;
}

/**
 * Normalizes user answer and compares with correct answer.
 */
export function evaluateAnswer(userAnswer: string, correctAnswer: string): boolean {
  if (!userAnswer || !correctAnswer) return false;

  const cleanUser = userAnswer.trim().toLowerCase();
  const cleanCorrect = correctAnswer.trim().toLowerCase();

  // Exact match
  if (cleanUser === cleanCorrect) return true;

  // Certo / Errado CEBRASPE variations
  const isUserCerto = cleanUser === 'certo' || cleanUser === 'c' || cleanUser === 'correto' || cleanUser === 'verdadeiro' || cleanUser === 'v';
  const isUserErrado = cleanUser === 'errado' || cleanUser === 'e' || cleanUser === 'incorreto' || cleanUser === 'falso' || cleanUser === 'f';

  const isCorrectCerto = cleanCorrect.startsWith('certo') || cleanCorrect === 'c' || cleanCorrect === 'correto' || cleanCorrect === 'v';
  const isCorrectErrado = cleanCorrect.startsWith('errado') || cleanCorrect === 'e' || cleanCorrect === 'incorreto' || cleanCorrect === 'f';

  if (isUserCerto && isCorrectCerto) return true;
  if (isUserErrado && isCorrectErrado) return true;

  // Multiple Choice variations: "Letra B", "Opção B", "b", "b)", etc.
  const extractLetter = (text: string): string | null => {
    const match = text.match(/\b([a-e])\b/i) || text.match(/^([a-e])\)/i) || text.match(/^([a-e])\s*[-.]/i);
    return match ? match[1].toLowerCase() : null;
  };

  const userLetter = extractLetter(userAnswer);
  const correctLetter = extractLetter(correctAnswer);

  if (userLetter && correctLetter && userLetter === correctLetter) {
    return true;
  }

  // Check if option starts with user answer or vice-versa
  if (cleanCorrect.startsWith(cleanUser) || cleanUser.startsWith(cleanCorrect)) {
    return true;
  }

  return false;
}

/**
 * Calculates CEBRASPE net score (1 wrong question cancels 1 right question)
 * and percentage.
 */
export function calculateCebraspeScore(acertos: number, erros: number, total: number) {
  const safeTotal = Math.max(1, total);
  const pontuacaoLiquida = Math.max(0, acertos - erros);
  const porcentagemBruta = Math.round((acertos / safeTotal) * 100);
  const porcentagemLiquida = Math.round((pontuacaoLiquida / safeTotal) * 100);

  return {
    acertos,
    erros,
    total: safeTotal,
    pontuacaoLiquida,
    porcentagemBruta,
    porcentagemLiquida
  };
}

/**
 * Generates the pedagogical conclusion message based on score and question topic
 */
export function generateResultMessage(acertos: number, total: number, erros: number, assunto?: string): string {
  const perc = Math.round((acertos / Math.max(1, total)) * 100);
  const topic = assunto || 'nesta disciplina';

  if (perc === 100) {
    return `Desempenho perfeito! Você acertou todas as ${total} questões de ${topic}. Domínio total dos conceitos cobrados pela banca!`;
  }
  if (perc >= 80) {
    return `Simulado concluído com excelente desempenho! Você acertou ${acertos} de ${total} (${perc}%). Mantenha o ritmo de revisões e foco nos detalhes.`;
  }
  if (perc >= 60) {
    return `Simulado concluído! Seu desempenho foi bom (${perc}%), mas revise com atenção as ${erros} questões que errou para consolidar a fixação.`;
  }
  return `Simulado finalizado (${perc}% de aproveitamento). Recomendamos reforçar a teoria e refazer as questões incorretas para dominar o padrão da banca.`;
}

/**
 * Format discipline key into friendly label (e.g. "Lingua_Portuguesa" -> "Língua Portuguesa")
 */
export function formatDisciplinaLabel(key: string): string {
  const mapping: Record<string, string> = {
    'Lingua_Portuguesa': 'Língua Portuguesa',
    'Etica_e_Conduta_Publica': 'Ética e Conduta Pública',
    'Raciocinio_Logico': 'Raciocínio Lógico',
    'Direito_Constitucional': 'Direito Constitucional',
    'Direito_Administrativo': 'Direito Administrativo',
    'Administracao': 'Administração Pública',
    'Arquivologia': 'Arquivologia',
    'Informatica': 'Informática',
    'Legislacao_PRF': 'Legislação da PRF',
    'Direito_do_Trabalho': 'Direito do Trabalho',
    'Direito_Processual_do_Trabalho': 'Direito Processual do Trabalho',
    'Processo_do_Trabalho': 'Processo do Trabalho',
    'Regimento_Interno': 'Regimento Interno'
  };
  return mapping[key] || key.replace(/_/g, ' ');
}

/**
 * Normalize and identify finalidade (e.g. "TRT", "PRF ADM", "CEBRASPE")
 */
export function detectFinalidade(rawObj: any, defaultHint?: string): string {
  if (rawObj?.finalidade && typeof rawObj.finalidade === 'string' && rawObj.finalidade.trim()) {
    return rawObj.finalidade.trim().toUpperCase();
  }
  if (rawObj?.foco && typeof rawObj.foco === 'string' && rawObj.foco.trim()) {
    return rawObj.foco.trim().toUpperCase();
  }
  if (rawObj?.topico && typeof rawObj.topico === 'string' && rawObj.topico.trim()) {
    return rawObj.topico.trim().toUpperCase();
  }
  if (rawObj?.concurso && typeof rawObj.concurso === 'string' && rawObj.concurso.trim()) {
    return rawObj.concurso.trim().toUpperCase();
  }

  const hint = (defaultHint || '').toLowerCase();
  if (hint.includes('trt') || hint.includes('trabalho')) return 'TRT';
  if (hint.includes('prf') || hint.includes('rodoviaria')) return 'PRF ADM';
  if (hint.includes('pf') || hint.includes('policia_federal')) return 'POLÍCIA FEDERAL';
  if (hint.includes('inss')) return 'INSS';
  if (hint.includes('cebraspe')) return 'CEBRASPE GERAL';

  return 'CONCURSOS GERAIS';
}

/**
 * Parser for structured Banco de Questões JSON with Finalidade and Arquivo separation:
 * {
 *   "finalidade": "TRT",
 *   "arquivo_origem": "trt_direito_do_trabalho.json",
 *   "disciplinas": {
 *     "Direito_do_Trabalho": [ ... ]
 *   }
 * }
 */
export function parseBancoQuestoesJson(
  data: any,
  options?: {
    disciplinaFilter?: string;
    maxQuestions?: number;
    filenameHint?: string;
  }
): {
  finalidade: string;
  arquivo_origem: string;
  questoes: SimuladoQuestion[];
  disciplinas: Array<{ key: string; label: string; count: number }>;
} {
  let rawObj = data;
  if (typeof data === 'string') {
    try {
      rawObj = JSON.parse(data);
    } catch {
      return { finalidade: 'GERAL', arquivo_origem: '', questoes: [], disciplinas: [] };
    }
  }

  if (!rawObj || typeof rawObj !== 'object') {
    return { finalidade: 'GERAL', arquivo_origem: '', questoes: [], disciplinas: [] };
  }

  const finalidade = detectFinalidade(rawObj, options?.filenameHint);
  const arquivoOrigem = rawObj.arquivo_origem || rawObj.arquivo_nome || options?.filenameHint || 'questoes.json';

  const questoes: SimuladoQuestion[] = [];
  const disciplinas: Array<{ key: string; label: string; count: number }> = [];

  // Helper to process a single item in the banco format
  const processQuestionItem = (
    item: any,
    idx: number,
    materiaKey?: string
  ): SimuladoQuestion | null => {
    if (!item) return null;

    const textoBase = typeof item.texto_base === 'string' ? item.texto_base.trim() : undefined;
    const enunciado = typeof item.enunciado === 'string' ? item.enunciado.trim() : (item.texto || '');

    if (!enunciado && !textoBase) return null;

    // Build options
    const opcoes: string[] = [];
    let tipo: QuestionType = 'multipla_escolha';
    let respostaCorreta = '';

    if (item.alternativas && typeof item.alternativas === 'object' && !Array.isArray(item.alternativas)) {
      const entries = Object.entries(item.alternativas);
      for (const [letter, text] of entries) {
        opcoes.push(`${letter}) ${text}`);
      }
      const gab = String(item.gabarito || '').trim().toUpperCase();
      const matching = opcoes.find(o => o.toUpperCase().startsWith(`${gab})`));
      respostaCorreta = matching || gab || (opcoes[0] || 'A');
      tipo = 'multipla_escolha';
    } else if (Array.isArray(item.alternativas)) {
      item.alternativas.forEach((opt: string) => opcoes.push(String(opt)));
      respostaCorreta = String(item.gabarito || opcoes[0] || '');
      tipo = opcoes.length === 2 && opcoes[0].toLowerCase().includes('certo') ? 'certo_errado' : 'multipla_escolha';
    } else if (item.opcoes && Array.isArray(item.opcoes)) {
      item.opcoes.forEach((opt: string) => opcoes.push(String(opt)));
      respostaCorreta = String(item.resposta_correta || item.gabarito || opcoes[0] || '');
      tipo = opcoes.length === 2 && opcoes[0].toLowerCase().includes('certo') ? 'certo_errado' : 'multipla_escolha';
    } else {
      opcoes.push('Certo', 'Errado');
      tipo = 'certo_errado';
      respostaCorreta = String(item.gabarito || 'Certo');
    }

    const justificativa = item.justificativa || item.explicacao || 'Gabarito oficial fundamentado.';
    const materiaLabel = materiaKey ? formatDisciplinaLabel(materiaKey) : (item.materia || item.assunto || 'Conhecimentos Gerais');

    let dica = item.dica;
    if (!dica) {
      if (tipo === 'certo_errado') {
        dica = 'Atente-se aos termos restritivos (sempre, nunca, apenas) e compare com a literalidade da lei.';
      } else {
        dica = 'Identifique a ideia central do comando e descarte alternativas que extrapolam o texto.';
      }
    }

    const fullTexto = enunciado || textoBase || '';

    return {
      id: `q-banco-${idx + 1}`,
      numero: idx + 1,
      texto: fullTexto,
      texto_base: textoBase,
      enunciado: enunciado,
      tipo,
      opcoes,
      resposta_correta: respostaCorreta,
      explicacao: justificativa,
      dica,
      assunto: materiaLabel,
      materia: materiaLabel,
      finalidade,
      arquivo_origem: arquivoOrigem
    };
  };

  // Determine container of questions:
  // Can be rawObj.disciplinas (object with arrays)
  // Or rawObj.questoes (array)
  // Or rawObj itself (object with discipline arrays)
  let disciplinesContainer: any = rawObj.disciplinas || rawObj;

  if (Array.isArray(rawObj.questoes)) {
    // Flat array of questions
    rawObj.questoes.forEach((item: any, index: number) => {
      const q = processQuestionItem(item, index, item.materia || item.disciplina);
      if (q) {
        questoes.push(q);
      }
    });

    // Group disciplines from questions
    const counts: Record<string, number> = {};
    questoes.forEach(q => {
      const m = q.materia || 'Geral';
      counts[m] = (counts[m] || 0) + 1;
    });
    for (const [key, count] of Object.entries(counts)) {
      disciplinas.push({ key, label: formatDisciplinaLabel(key), count });
    }
  } else if (typeof disciplinesContainer === 'object' && !Array.isArray(disciplinesContainer)) {
    const ignoredKeys = new Set(['finalidade', 'foco', 'concurso', 'topico', 'descricao', 'arquivo_origem', 'arquivo_nome']);
    const keys = Object.keys(disciplinesContainer).filter(k => !ignoredKeys.has(k) && Array.isArray(disciplinesContainer[k]));

    for (const key of keys) {
      const list = disciplinesContainer[key];
      disciplinas.push({
        key,
        label: formatDisciplinaLabel(key),
        count: list.length
      });
    }

    let globalIndex = 0;
    for (const key of keys) {
      if (options?.disciplinaFilter && options.disciplinaFilter !== 'todas' && options.disciplinaFilter !== key) {
        continue;
      }
      const list = disciplinesContainer[key];
      if (Array.isArray(list)) {
        for (const item of list) {
          const q = processQuestionItem(item, globalIndex, key);
          if (q) {
            questoes.push(q);
            globalIndex++;
            if (options?.maxQuestions && questoes.length >= options.maxQuestions) {
              break;
            }
          }
        }
      }
      if (options?.maxQuestions && questoes.length >= options.maxQuestions) {
        break;
      }
    }
  }

  // Re-number sequentially
  questoes.forEach((q, i) => {
    q.numero = i + 1;
    q.id = `q-${i + 1}`;
  });

  return { finalidade, arquivo_origem: arquivoOrigem, questoes, disciplinas };
}

/**
 * Builds the exact step 1 / step 2 JSON response structure matching user requirement
 */
export function buildQuestionJSON(
  question: SimuladoQuestion,
  currentIndex: number,
  totalQuestoes: number,
  feedbackAnterior?: FeedbackAnterior,
  extra?: { sessionId?: string; titulo?: string; acertos?: number; erros?: number; puladas?: number }
): RespostaQuestaoJSON {
  const payload: RespostaQuestaoJSON = {
    status: 'em_andamento',
    progresso: formatProgress(currentIndex + 1, totalQuestoes),
    pergunta: {
      texto: question.texto,
      texto_base: question.texto_base,
      enunciado: question.enunciado,
      tipo: question.tipo,
      opcoes: question.opcoes,
      dica: question.dica,
      numero: question.numero || currentIndex + 1,
      assunto: question.assunto,
      materia: question.materia,
      finalidade: question.finalidade,
      arquivo_origem: question.arquivo_origem
    }
  };

  if (feedbackAnterior) {
    payload.feedback_anterior = feedbackAnterior;
  }

  if (extra?.sessionId) {
    payload.sessionId = extra.sessionId;
  }
  if (extra?.titulo) {
    payload.titulo = extra.titulo;
  }
  if (extra?.acertos !== undefined && extra?.erros !== undefined) {
    payload.stats = {
      acertos: extra.acertos,
      erros: extra.erros,
      puladas: extra.puladas ?? 0,
      respondidas: currentIndex,
      total: totalQuestoes
    };
  }

  return payload;
}

/**
 * Builds the finalization JSON response matching user requirement
 */
export function buildFinalizadoJSON(
  acertos: number,
  erros: number,
  total: number,
  assunto?: string,
  feedbackAnterior?: FeedbackAnterior,
  historico?: Array<{
    numero: number;
    texto: string;
    texto_base?: string;
    tipo: QuestionType;
    sua_resposta: string;
    resposta_correta: string;
    acertou: boolean;
    pulada?: boolean;
    explicacao: string;
  }>,
  puladas?: number
): FinalizadoJSON {
  const score = calculateCebraspeScore(acertos, erros, total);
  const mensagem = generateResultMessage(acertos, total, erros, assunto);

  const payload: FinalizadoJSON = {
    status: 'finalizado',
    resultado: {
      acertos,
      total_questoes: total,
      erros,
      puladas: puladas ?? 0,
      pontuacao_cebraspe: score.pontuacaoLiquida,
      porcentagem: score.porcentagemBruta,
      mensagem
    }
  };

  if (feedbackAnterior) {
    payload.feedback_anterior = feedbackAnterior;
  }

  if (historico) {
    payload.historico = historico;
  }

  return payload;
}

/**
 * Smart heuristic plain text question parser for custom pasted documents
 */
export function parsePlainTextQuestions(text: string): SimuladoQuestion[] {
  if (!text || text.trim().length === 0) return [];

  const trimmed = text.trim();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      const res = parseBancoQuestoesJson(parsed);
      if (res.questoes.length > 0) {
        return res.questoes;
      }
    } catch {}
  }

  const questions: SimuladoQuestion[] = [];
  const lines = text.split('\n');
  
  const questionBlocks: string[] = [];
  let currentBlock: string[] = [];

  for (const line of lines) {
    const isNewQuestion = /^(Quest[ãa]o|Pergunta|\d+[\.\-\)])\s*\d*/i.test(line.trim());
    if (isNewQuestion && currentBlock.length > 0) {
      questionBlocks.push(currentBlock.join('\n').trim());
      currentBlock = [line];
    } else {
      currentBlock.push(line);
    }
  }
  if (currentBlock.length > 0) {
    questionBlocks.push(currentBlock.join('\n').trim());
  }

  const blocksToProcess = questionBlocks.length > 1 
    ? questionBlocks 
    : text.split(/\n\s*\n/).filter(b => b.trim().length > 20);

  blocksToProcess.forEach((block, index) => {
    const bLines = block.split('\n').map(l => l.trim()).filter(Boolean);
    if (bLines.length === 0) return;

    const options: string[] = [];
    const questionTextLines: string[] = [];
    let dica = '';
    let resposta = 'Certo';
    let explicacao = 'Gabarito oficial analisado com base nas regras do edital.';

    for (const line of bLines) {
      if (/^[A-E]\s*[\)\.\-]/i.test(line)) {
        options.push(line);
      } else if (/^Dica:\s*/i.test(line)) {
        dica = line.replace(/^Dica:\s*/i, '').trim();
      } else if (/^Gabarito:\s*/i.test(line)) {
        resposta = line.replace(/^Gabarito:\s*/i, '').trim();
      } else if (/^Explica[çc][ãa]o:\s*/i.test(line)) {
        explicacao = line.replace(/^Explica[çc][ãa]o:\s*/i, '').trim();
      } else {
        const cleanLine = line.replace(/^(Quest[ãa]o|Pergunta)\s*\d+[\:\.\-]?\s*/i, '');
        questionTextLines.push(cleanLine);
      }
    }

    const questionText = questionTextLines.join(' ').trim();
    if (questionText.length < 5) return;

    const tipo: QuestionType = options.length >= 2 ? 'multipla_escolha' : 'certo_errado';
    const finalOptions = options.length >= 2 ? options : ['Certo', 'Errado'];

    questions.push({
      id: `q-${index + 1}`,
      numero: index + 1,
      texto: questionText,
      tipo,
      opcoes: finalOptions,
      resposta_correta: resposta,
      explicacao,
      dica: dica || (tipo === 'certo_errado' ? 'Analise com atenção cada termo e verifique se há generalizações ou pegadinhas.' : 'Elimine as alternativas absurdas primeiro.')
    });
  });

  return questions;
}
