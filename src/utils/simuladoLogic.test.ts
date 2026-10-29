import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatProgress,
  evaluateAnswer,
  calculateCebraspeScore,
  buildQuestionJSON,
  buildFinalizadoJSON,
  parsePlainTextQuestions,
  parseBancoQuestoesJson,
  formatDisciplinaLabel
} from './simuladoLogic.ts';
import { SimuladoQuestion } from '../types/simulado.ts';

test('formatProgress formats correctly', () => {
  assert.equal(formatProgress(1, 8), '1/8');
  assert.equal(formatProgress(6, 8), '6/8');
  assert.equal(formatProgress(8, 8), '8/8');
});

test('evaluateAnswer handles Certo and Errado variations', () => {
  assert.equal(evaluateAnswer('Certo', 'Certo'), true);
  assert.equal(evaluateAnswer('certo', 'Certo'), true);
  assert.equal(evaluateAnswer('c', 'Certo'), true);
  assert.equal(evaluateAnswer('Errado', 'Errado'), true);
  assert.equal(evaluateAnswer('errado', 'Errado'), true);
  assert.equal(evaluateAnswer('e', 'Errado'), true);
  assert.equal(evaluateAnswer('Certo', 'Errado'), false);
  assert.equal(evaluateAnswer('Errado', 'Certo'), false);
});

test('evaluateAnswer handles Multiple Choice options and letters', () => {
  assert.equal(evaluateAnswer('A', 'A) esse novo artefato'), true);
  assert.equal(evaluateAnswer('a', 'A) esse novo artefato'), true);
  assert.equal(evaluateAnswer('Letra A', 'A) esse novo artefato'), true);
  assert.equal(evaluateAnswer('Letra B', 'B) Texto da alternativa'), true);
  assert.equal(evaluateAnswer('b', 'B) 40 litros'), true);
  assert.equal(evaluateAnswer('B', 'b'), true);
  assert.equal(evaluateAnswer('Letra C', 'B) 40 litros'), false);
});

test('calculateCebraspeScore computes gross and liquid score', () => {
  const res1 = calculateCebraspeScore(8, 0, 10);
  assert.equal(res1.pontuacaoLiquida, 8);
  assert.equal(res1.porcentagemBruta, 80);

  const res2 = calculateCebraspeScore(6, 2, 8);
  assert.equal(res2.pontuacaoLiquida, 4);
  assert.equal(res2.porcentagemBruta, 75);
});

test('formatDisciplinaLabel translates technical keys', () => {
  assert.equal(formatDisciplinaLabel('Lingua_Portuguesa'), 'Língua Portuguesa');
  assert.equal(formatDisciplinaLabel('Direito_Constitucional'), 'Direito Constitucional');
  assert.equal(formatDisciplinaLabel('Legislacao_PRF'), 'Legislação da PRF');
});

test('parseBancoQuestoesJson parses the user custom format accurately', () => {
  const sampleData = {
    "Lingua_Portuguesa": [
      {
        "texto_base": "A era do automóvel. E, subitamente, é a era do Automóvel...",
        "enunciado": "Com relação ao fragmento da crônica de João do Rio, é correto afirmar que:",
        "alternativas": {
          "A": "esse novo artefato, mais do que injunções de natureza econômica, impõe uma reestruturação da forma de viver.",
          "B": "há valorização do espaço público como locus privilegiado...",
          "C": "nos centros urbanos, cresce o desejo...",
          "D": "o carro é um poderoso libelo...",
          "E": "a chegada do automóvel ilustra..."
        },
        "gabarito": "A",
        "justificativa": "O texto enfatiza como o automóvel 'tudo transformou com aparências novas e novas aspirações'..."
      }
    ],
    "Direito_Constitucional": [
      {
        "texto_base": "A Constituição da República Federativa do Brasil de 1988...",
        "enunciado": "Assinale a alternativa que contém a correta classificação.",
        "alternativas": {
          "A": "Nominalista, pactuada, semântica.",
          "B": "Sintética, democrática, cesarista.",
          "C": "Substancial, nominalista, popular.",
          "D": "Dogmática, promulgada, analítica.",
          "E": "Instrumental, dualista, histórica."
        },
        "gabarito": "D",
        "justificativa": "A CF/88 é Dogmática, Promulgada e Analítica."
      }
    ]
  };

  const { questoes, disciplinas } = parseBancoQuestoesJson(sampleData);

  assert.equal(disciplinas.length, 2);
  assert.equal(disciplinas[0].key, 'Lingua_Portuguesa');
  assert.equal(disciplinas[0].count, 1);
  assert.equal(disciplinas[1].key, 'Direito_Constitucional');
  assert.equal(disciplinas[1].count, 1);

  assert.equal(questoes.length, 2);
  assert.equal(questoes[0].tipo, 'multipla_escolha');
  assert.equal(questoes[0].texto_base, 'A era do automóvel. E, subitamente, é a era do Automóvel...');
  assert.equal(questoes[0].enunciado, 'Com relação ao fragmento da crônica de João do Rio, é correto afirmar que:');
  assert.equal(questoes[0].opcoes.length, 5);
  assert.ok(questoes[0].opcoes[0].startsWith('A) esse novo artefato'));
  assert.ok(questoes[0].resposta_correta.startsWith('A)'));
  assert.ok(questoes[0].explicacao.includes('O texto enfatiza'));

  // Test discipline filtering
  const filtered = parseBancoQuestoesJson(sampleData, { disciplinaFilter: 'Direito_Constitucional' });
  assert.equal(filtered.questoes.length, 1);
  assert.equal(filtered.questoes[0].enunciado, 'Assinale a alternativa que contém a correta classificação.');
});

test('parseBancoQuestoesJson detects finalidade TRT and nested disciplinas', () => {
  const trtModel = {
    "finalidade": "TRT",
    "arquivo_origem": "trt_trabalho.json",
    "disciplinas": {
      "Direito_do_Trabalho": [
        {
          "texto_base": "Texto sobre teletrabalho",
          "enunciado": "Sobre o teletrabalho, assinale a correta:",
          "alternativas": {
            "A": "Opção A",
            "B": "Opção B",
            "C": "Opção C"
          },
          "gabarito": "C",
          "justificativa": "Artigo 75 da CLT."
        }
      ]
    }
  };

  const res = parseBancoQuestoesJson(trtModel);
  assert.equal(res.finalidade, 'TRT');
  assert.equal(res.arquivo_origem, 'trt_trabalho.json');
  assert.equal(res.questoes.length, 1);
  assert.equal(res.questoes[0].finalidade, 'TRT');
  assert.equal(res.questoes[0].resposta_correta, 'C) Opção C');
});

