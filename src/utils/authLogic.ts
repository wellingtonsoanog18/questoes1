import { UserProfile, DesempenhoMateria, QuestaoErradaSalva, HistoricoSimuladoItem } from '../types/auth';
import { FinalizadoJSON } from '../types/simulado';

export function calculateMateriaStatus(acertos: number, total: number): 'excelente' | 'bom' | 'atencao' | 'critico' {
  if (total === 0) return 'atencao';
  const perc = Math.round((acertos / total) * 100);
  if (perc >= 90) return 'excelente';
  if (perc >= 75) return 'bom';
  if (perc >= 60) return 'atencao';
  return 'critico';
}

export function generateStudyDiagnosis(user: UserProfile): {
  materiasCriticas: DesempenhoMateria[];
  materiasBoas: DesempenhoMateria[];
  mensagemDiagnostico: string;
} {
  const materias = Object.values(user.desempenhoPorMateria);
  const materiasCriticas = materias.filter(m => m.status === 'critico' || m.status === 'atencao')
    .sort((a, b) => a.porcentagem - b.porcentagem);
  const materiasBoas = materias.filter(m => m.status === 'excelente' || m.status === 'bom')
    .sort((a, b) => b.porcentagem - a.porcentagem);

  let mensagemDiagnostico = '';
  if (materiasCriticas.length > 0) {
    const piores = materiasCriticas.slice(0, 2).map(m => `${m.materia} (${m.porcentagem}%)`).join(' e ');
    mensagemDiagnostico = `Atenção prioritária necessária em: ${piores}. Recomendamos revisar a teoria dessas disciplinas e praticar mais questões do seu caderno de erros.`;
  } else if (user.totalQuestoesRespondidas > 0) {
    mensagemDiagnostico = `Excelente consistência! Seu aproveitamento geral é de ${user.aproveitamentoGeral}%. Mantenha o ritmo de revisões espaçadas.`;
  } else {
    mensagemDiagnostico = 'Realize seus primeiros simulados para gerar um diagnóstico completo dos pontos a melhorar.';
  }

  return {
    materiasCriticas,
    materiasBoas,
    mensagemDiagnostico
  };
}

export function updateUserStatsWithSimulado(
  user: UserProfile,
  simuladoTitulo: string,
  resultado: FinalizadoJSON['resultado'],
  historico?: FinalizadoJSON['historico'],
  finalidade?: string
): UserProfile {
  const updatedUser: UserProfile = JSON.parse(JSON.stringify(user));

  updatedUser.simuladosConcluidos += 1;
  updatedUser.totalQuestoesRespondidas += resultado.total_questoes;
  updatedUser.totalAcertos += resultado.acertos;
  const erros = resultado.erros ?? (resultado.total_questoes - resultado.acertos);
  updatedUser.totalErros += erros;
  updatedUser.aproveitamentoGeral = Math.round(
    (updatedUser.totalAcertos / Math.max(1, updatedUser.totalQuestoesRespondidas)) * 100
  );

  // Add to historico
  const historicoItem: HistoricoSimuladoItem = {
    id: `hist_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    data: Date.now(),
    titulo: simuladoTitulo,
    finalidade: finalidade || 'Geral',
    acertos: resultado.acertos,
    erros,
    total: resultado.total_questoes,
    porcentagem: resultado.porcentagem,
    pontuacaoCebraspe: resultado.pontuacao_cebraspe ?? (resultado.acertos - erros)
  };
  updatedUser.historicoSimulados.unshift(historicoItem);

  // Update per-subject breakdown & Caderno de Erros
  if (historico && Array.isArray(historico)) {
    for (const h of historico) {
      // Do not count skipped questions as errors or record them in Caderno de Erros
      if (h.pulada || h.sua_resposta === 'Pulada (Em branco)' || h.sua_resposta === 'Não respondida' || h.sua_resposta === 'PULADA') {
        continue;
      }

      const materia = 'Geral'; // Will be mapped or extracted
      if (!updatedUser.desempenhoPorMateria[materia]) {
        updatedUser.desempenhoPorMateria[materia] = {
          materia,
          totalRespondidas: 0,
          acertos: 0,
          erros: 0,
          porcentagem: 0,
          status: 'atencao'
        };
      }
      const stat = updatedUser.desempenhoPorMateria[materia];
      stat.totalRespondidas += 1;
      if (h.acertou) {
        stat.acertos += 1;
      } else {
        stat.erros += 1;

        // Record in Caderno de Erros
        const existingError = updatedUser.cadernoErros.find(e => e.enunciado === h.texto);
        if (existingError) {
          existingError.vezesErrada += 1;
          existingError.sua_resposta = h.sua_resposta;
          existingError.data = Date.now();
        } else {
          updatedUser.cadernoErros.unshift({
            id: `err_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
            data: Date.now(),
            enunciado: h.texto,
            texto_base: h.texto_base,
            tipo: h.tipo,
            materia,
            finalidade,
            sua_resposta: h.sua_resposta,
            resposta_correta: h.resposta_correta,
            explicacao: h.explicacao,
            vezesErrada: 1
          });
        }
      }
      stat.porcentagem = Math.round((stat.acertos / Math.max(1, stat.totalRespondidas)) * 100);
      stat.status = calculateMateriaStatus(stat.acertos, stat.totalRespondidas);
    }
  }

  return updatedUser;
}

export function createDefaultUserProfile(username: string, nome?: string): UserProfile {
  return {
    id: `user_${Date.now().toString(36)}`,
    username,
    nome: nome || username,
    criadoEm: Date.now(),
    simuladosConcluidos: 0,
    totalQuestoesRespondidas: 0,
    totalAcertos: 0,
    totalErros: 0,
    aproveitamentoGeral: 0,
    desempenhoPorMateria: {},
    cadernoErros: [],
    historicoSimulados: [],
    progressoArquivos: {}
  };
}

export function updateFileProgressInUser(
  user: UserProfile,
  fileId: string,
  nomeArquivo: string,
  finalidade: string,
  totalQuestoes: number,
  questionIndex: number,
  acertou: boolean | 'pulada'
): UserProfile {
  const updatedUser: UserProfile = JSON.parse(JSON.stringify(user));
  if (!updatedUser.progressoArquivos) {
    updatedUser.progressoArquivos = {};
  }

  const existing = updatedUser.progressoArquivos[fileId] || {
    fileId,
    nomeArquivo: nomeArquivo || fileId,
    finalidade: finalidade || 'Geral',
    totalQuestoes,
    questoesRespondidas: 0,
    indicesRespondidos: [],
    acertosIndices: [],
    errosIndices: [],
    ultimoIndice: 0,
    concluido: false,
    atualizadoEm: Date.now()
  };

  if (!existing.indicesRespondidos.includes(questionIndex)) {
    existing.indicesRespondidos.push(questionIndex);
    existing.questoesRespondidas = existing.indicesRespondidos.length;
  }

  if (acertou === true) {
    if (!existing.acertosIndices.includes(questionIndex)) {
      existing.acertosIndices.push(questionIndex);
    }
    existing.errosIndices = existing.errosIndices.filter(idx => idx !== questionIndex);
  } else if (acertou === false) {
    if (!existing.errosIndices.includes(questionIndex)) {
      existing.errosIndices.push(questionIndex);
    }
    existing.acertosIndices = existing.acertosIndices.filter(idx => idx !== questionIndex);
  }

  existing.ultimoIndice = Math.max(existing.ultimoIndice, questionIndex + 1);
  existing.concluido = existing.indicesRespondidos.length >= totalQuestoes;
  existing.atualizadoEm = Date.now();

  updatedUser.progressoArquivos[fileId] = existing;
  return updatedUser;
}

export function resetFileProgressInUser(user: UserProfile, fileId: string): UserProfile {
  const updatedUser: UserProfile = JSON.parse(JSON.stringify(user));
  if (updatedUser.progressoArquivos && updatedUser.progressoArquivos[fileId]) {
    delete updatedUser.progressoArquivos[fileId];
  }
  return updatedUser;
}
