import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateMateriaStatus,
  generateStudyDiagnosis,
  updateUserStatsWithSimulado,
  createDefaultUserProfile
} from './authLogic.ts';
import { UserProfile } from '../types/auth.ts';

test('calculateMateriaStatus assigns correct performance thresholds', () => {
  assert.equal(calculateMateriaStatus(9, 10), 'excelente');
  assert.equal(calculateMateriaStatus(8, 10), 'bom');
  assert.equal(calculateMateriaStatus(6, 10), 'atencao');
  assert.equal(calculateMateriaStatus(4, 10), 'critico');
});

test('generateStudyDiagnosis identifies critical subjects needing review', () => {
  const dummyUser: UserProfile = {
    ...createDefaultUserProfile('aluno_teste'),
    totalQuestoesRespondidas: 40,
    aproveitamentoGeral: 65,
    desempenhoPorMateria: {
      'Raciocínio Lógico': {
        materia: 'Raciocínio Lógico',
        totalRespondidas: 10,
        acertos: 4,
        erros: 6,
        porcentagem: 40,
        status: 'critico'
      },
      'Direito Constitucional': {
        materia: 'Direito Constitucional',
        totalRespondidas: 10,
        acertos: 9,
        erros: 1,
        porcentagem: 90,
        status: 'excelente'
      }
    }
  };

  const diagnosis = generateStudyDiagnosis(dummyUser);
  assert.equal(diagnosis.materiasCriticas.length, 1);
  assert.equal(diagnosis.materiasCriticas[0].materia, 'Raciocínio Lógico');
  assert.ok(diagnosis.mensagemDiagnostico.includes('Raciocínio Lógico'));
});

test('updateUserStatsWithSimulado updates global stats and adds missed questions', () => {
  const user = createDefaultUserProfile('candidato_prf');

  const resultado = {
    acertos: 1,
    total_questoes: 2,
    erros: 1,
    pontuacao_cebraspe: 0,
    porcentagem: 50,
    mensagem: 'Concluído'
  };

  const historico = [
    {
      numero: 1,
      texto: 'Questão 1 sobre atos administrativos',
      tipo: 'certo_errado' as const,
      sua_resposta: 'Certo',
      resposta_correta: 'Certo',
      acertou: true,
      explicacao: 'Previsto em lei.'
    },
    {
      numero: 2,
      texto: 'Questão 2 sobre processo administrativo',
      tipo: 'certo_errado' as const,
      sua_resposta: 'Certo',
      resposta_correta: 'Errado',
      acertou: false,
      explicacao: 'Na verdade é vedado.'
    }
  ];

  const updated = updateUserStatsWithSimulado(user, 'Simulado PRF', resultado, historico, 'PRF ADM');

  assert.equal(updated.simuladosConcluidos, 1);
  assert.equal(updated.totalQuestoesRespondidas, 2);
  assert.equal(updated.totalAcertos, 1);
  assert.equal(updated.totalErros, 1);
  assert.equal(updated.aproveitamentoGeral, 50);
  assert.equal(updated.cadernoErros.length, 1);
  assert.equal(updated.cadernoErros[0].enunciado, 'Questão 2 sobre processo administrativo');
});
