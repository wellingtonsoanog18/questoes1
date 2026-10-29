import { QuestionType } from './simulado';

export interface DesempenhoMateria {
  materia: string;
  totalRespondidas: number;
  acertos: number;
  erros: number;
  porcentagem: number;
  status: 'excelente' | 'bom' | 'atencao' | 'critico';
}

export interface QuestaoErradaSalva {
  id: string;
  data: number;
  enunciado: string;
  texto_base?: string;
  tipo: QuestionType;
  materia: string;
  finalidade?: string;
  sua_resposta: string;
  resposta_correta: string;
  explicacao: string;
  vezesErrada: number;
}

export interface HistoricoSimuladoItem {
  id: string;
  data: number;
  titulo: string;
  finalidade?: string;
  acertos: number;
  erros: number;
  total: number;
  porcentagem: number;
  pontuacaoCebraspe: number;
}

export interface ProgressoArquivoItem {
  fileId: string;
  nomeArquivo: string;
  finalidade?: string;
  totalQuestoes: number;
  questoesRespondidas: number;
  indicesRespondidos: number[]; // 0-based indices already completed
  acertosIndices: number[];
  errosIndices: number[]; // 0-based indices of wrong questions
  ultimoIndice: number;
  concluido: boolean;
  atualizadoEm: number;
}

export interface UserProfile {
  id: string;
  username: string;
  nome: string;
  criadoEm: number;
  simuladosConcluidos: number;
  totalQuestoesRespondidas: number;
  totalAcertos: number;
  totalErros: number;
  aproveitamentoGeral: number; // 0 - 100
  desempenhoPorMateria: Record<string, DesempenhoMateria>;
  cadernoErros: QuestaoErradaSalva[];
  historicoSimulados: HistoricoSimuladoItem[];
  progressoArquivos?: Record<string, ProgressoArquivoItem>;
}

