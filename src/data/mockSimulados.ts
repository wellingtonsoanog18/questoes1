import { SimuladoPreset } from '../types/simulado';

export const MOCK_SIMULADOS: SimuladoPreset[] = [
  {
    id: 'cebraspe-fracoes',
    titulo: 'Simulado CEBRASPE - Frações e Proporções',
    banca: 'CEBRASPE',
    disciplina: 'Matemática e Raciocínio Lógico',
    totalQuestoes: 8,
    tipo: 'certo_errado',
    descricao: 'Questões práticas de frações, regra de três e proporcionalidade no estilo CEBRASPE (Certo/Errado).',
    questoes: [
      {
        id: 'frac-1',
        numero: 1,
        texto: 'Se 2/5 dos servidores de uma delegacia são do sexo feminino e há 18 servidores do sexo masculino, então o quadro total dessa delegacia é composto por 30 servidores.',
        tipo: 'certo_errado',
        opcoes: ['Certo', 'Errado'],
        resposta_correta: 'Certo',
        dica: 'Se 2/5 são femininos, a fração dos masculinos é 3/5. Iguale 3/5 do total a 18.',
        explicacao: 'Os homens representam 1 - 2/5 = 3/5 do efetivo. Se 3/5 correspondem a 18 servidores, 1/5 corresponde a 6. Logo, o total (5/5) é 5 × 6 = 30 servidores. Item CORRETO.',
        assunto: 'Frações e Efetivo'
      },
      {
        id: 'frac-2',
        numero: 2,
        texto: 'Em uma operação policial, foram apreendidos pacotes de entorpecentes. Sabe-se que 3/8 do total foi destinado à perícia técnica e os 25 pacotes restantes foram lacrados para custódia judicial. Nesse caso, o total de pacotes apreendidos é inferior a 35.',
        tipo: 'certo_errado',
        opcoes: ['Certo', 'Errado'],
        resposta_correta: 'Errado',
        dica: 'Subtraia 3/8 da unidade para descobrir a fração restante que equivale a 25 pacotes.',
        explicacao: 'A fração restante é 1 - 3/8 = 5/8. Se 5/8 = 25, então 1/8 = 5. O total (8/8) é 8 × 5 = 40 pacotes. Como 40 NÃO é inferior a 35, o item está ERRADO.',
        assunto: 'Frações de Quantidade'
      },
      {
        id: 'frac-3',
        numero: 3,
        texto: 'Considere que um perito digital analisou 1/4 dos arquivos de um disco no primeiro dia e 2/3 dos arquivos restantes no segundo dia. Se ainda restam 50 arquivos para análise, o número total de arquivos no disco é igual a 200.',
        tipo: 'certo_errado',
        opcoes: ['Certo', 'Errado'],
        resposta_correta: 'Certo',
        dica: 'Atenção à expressão "dos arquivos restantes": após o 1º dia sobram 3/4. Calcule 2/3 de 3/4.',
        explicacao: 'No 1º dia analisou 1/4; restaram 3/4. No 2º dia analisou 2/3 de 3/4 = 2/4 = 1/2 do total. Total analisado: 1/4 + 1/2 = 3/4. Restou 1/4. Se 1/4 = 50 arquivos, o total é 50 × 4 = 200 arquivos. Item CORRETO.',
        assunto: 'Fração de Fração Restante'
      },
      {
        id: 'frac-4',
        numero: 4,
        texto: 'Uma verba orçamentária foi dividida entre três departamentos A, B e C de forma diretamente proporcional a 2, 3 e 5. Se o departamento C recebeu R$ 25.000,00, então o valor total da verba era superior a R$ 60.000,00.',
        tipo: 'certo_errado',
        opcoes: ['Certo', 'Errado'],
        resposta_correta: 'Errado',
        dica: 'Encontre a constante de proporcionalidade k dividindo 25.000 por 5 partes.',
        explicacao: 'As partes somam 2k + 3k + 5k = 10k. Como C = 5k = 25.000, temos k = 5.000. O total é 10k = 10 × 5.000 = R$ 50.000,00. Como 50.000 não é superior a 60.000, o item está ERRADO.',
        assunto: 'Divisão Proporcional'
      },
      {
        id: 'frac-5',
        numero: 5,
        texto: 'Trabalhando em ritmo constante, 6 agentes analisam 180 processos em 4 dias. Nessas condições, 4 agentes necessitarão de exatamente 6 dias para analisar a mesma quantidade de processos.',
        tipo: 'certo_errado',
        opcoes: ['Certo', 'Errado'],
        resposta_correta: 'Certo',
        dica: 'A quantidade de agentes e o número de dias são grandezas inversamente proporcionais para a mesma carga de processos.',
        explicacao: 'A quantidade de processos é constante (180). Temos agentes e dias inversamente proporcionais: 6 × 4 = 4 × D. Logo 24 = 4D => D = 6 dias. Item CORRETO.',
        assunto: 'Regra de Três Composta'
      },
      {
        id: 'frac-6',
        numero: 6,
        texto: 'Um tanque de combustível de uma viatura está com 1/3 de sua capacidade total. Após serem adicionados 40 litros, o volume passa a ocupar 3/4 da capacidade máxima. Nessa situação, a capacidade total do tanque da viatura é superior a 90 litros.',
        tipo: 'certo_errado',
        opcoes: ['Certo', 'Errado'],
        resposta_correta: 'Certo',
        dica: 'Monte uma equação de primeiro grau igualando as frações e o valor adicionado à capacidade total do tanque.',
        explicacao: 'Seja C a capacidade total: (1/3)C + 40 = (3/4)C. Subtraindo: 40 = (3/4 - 1/3)C = (9/12 - 4/12)C = (5/12)C. Logo C = (40 × 12) / 5 = 8 × 12 = 96 litros. Como 96 é superior a 90 litros, o item está CORRETO.',
        assunto: 'Equações Fracionárias'
      },
      {
        id: 'frac-7',
        numero: 7,
        texto: 'Se a velocidade média de uma viatura for aumentada em 25%, o tempo gasto para percorrer uma mesma distância rodoviária diminuirá em exatamente 25%.',
        tipo: 'certo_errado',
        opcoes: ['Certo', 'Errado'],
        resposta_correta: 'Errado',
        dica: 'Lembre-se que velocidade e tempo são grandezas inversamente proporcionais (T = D/V). Um aumento de 25% significa nova velocidade 1,25V.',
        explicacao: 'O novo tempo será T\' = D / (1,25V) = T / (5/4) = 4/5 T = 0,80 T. Portanto, o tempo diminui em 20%, e não em 25%. Item clássico de pegadinha da banca CEBRASPE. Item ERRADO.',
        assunto: 'Proporcionalidade Inversa'
      },
      {
        id: 'frac-8',
        numero: 8,
        texto: 'Uma substância química líquida perde 10% de seu volume a cada hora por evaporação. Após 2 horas consecutivas, o volume restante corresponderá a mais de 80% do volume inicial.',
        tipo: 'certo_errado',
        opcoes: ['Certo', 'Errado'],
        resposta_correta: 'Certo',
        dica: 'Calcule a redução sucessiva: (1 - 0,10) × (1 - 0,10).',
        explicacao: 'Ao final da 1ª hora resta 90% (0,9). Ao final da 2ª hora resta 0,9 × 0,9 = 0,81 = 81% do volume inicial. Como 81% é superior a 80%, a assertiva está CORRETA.',
        assunto: 'Variações Percentuais Sucessivas'
      }
    ]
  },
  {
    id: 'cebraspe-direito-const',
    titulo: 'Simulado CEBRASPE - Direito Constitucional (Art. 5º e Direitos Fundamentais)',
    banca: 'CEBRASPE',
    disciplina: 'Direito Constitucional',
    totalQuestoes: 8,
    tipo: 'certo_errado',
    descricao: 'Artigo 5º da CF/88, inviolabilidade de domicílio, direitos e garantias individuais.',
    questoes: [
      {
        id: 'dc-1',
        numero: 1,
        texto: 'A casa é asilo inviolável do indivíduo, ninguém nela podendo penetrar sem consentimento do morador, salvo em caso de flagrante delito ou desastre, ou para prestar socorro, ou, durante o dia, por determinação judicial.',
        tipo: 'certo_errado',
        opcoes: ['Certo', 'Errado'],
        resposta_correta: 'Certo',
        dica: 'Art. 5º, XI da CF/88. Atente para a restrição temporal quanto à ordem judicial (somente durante o dia).',
        explicacao: 'Reprodução literal do art. 5º, XI, da Constituição Federal de 1988. Por ordem judicial, o ingresso só é permitido durante o dia. Item CORRETO.',
        assunto: 'Inviolabilidade de Domicílio'
      },
      {
        id: 'dc-2',
        numero: 2,
        texto: 'É plena a liberdade de associação para fins lícitos, inclusive a de caráter paramilitar quando devidamente registrada perante órgão competente.',
        tipo: 'certo_errado',
        opcoes: ['Certo', 'Errado'],
        resposta_correta: 'Errado',
        dica: 'Veja a ressalva expressa no art. 5º, XVII da CF/88 quanto a associações paramilitares.',
        explicacao: 'O art. 5º, XVII da CF é categórico: "é plena a liberdade de associação para fins lícitos, VEDADA a de caráter paramilitar". É vedada de forma absoluta. Item ERRADO.',
        assunto: 'Liberdade de Associação'
      },
      {
        id: 'dc-3',
        numero: 3,
        texto: 'As associações só poderão ser compulsoriamente dissolvidas ou ter suas atividades suspensas por decisão judicial, exigindo-se, no primeiro caso, o trânsito em julgado.',
        tipo: 'certo_errado',
        opcoes: ['Certo', 'Errado'],
        resposta_correta: 'Certo',
        dica: 'Art. 5º, XIX da CF. Dissolução compulsória requer trânsito em julgado; suspensão não.',
        explicacao: 'Exatamente o que dispõe o art. 5º, XIX da CF: a dissolução compulsória exige trânsito em julgado; já para a mera suspensão das atividades basta decisão judicial sem necessidade de trânsito em julgado. Item CORRETO.',
        assunto: 'Dissolução de Associações'
      },
      {
        id: 'dc-4',
        numero: 4,
        texto: 'Nenhum brasileiro será extraditado, salvo o naturalizado, em caso de crime comum, praticado antes da naturalização, ou de comprovado envolvimento em tráfico ilícito de entorpecentes e drogas afins, na forma da lei.',
        tipo: 'certo_errado',
        opcoes: ['Certo', 'Errado'],
        resposta_correta: 'Certo',
        dica: 'Art. 5º, LI da CF. Tráfico de drogas pode ser antes ou depois da naturalização.',
        explicacao: 'O brasileiro nato nunca pode ser extraditado. O naturalizado pode ser extraditado em duas hipóteses: crime comum praticado ANTES da naturalização, ou tráfico de drogas a QUALQUER tempo (antes ou depois). Item CORRETO.',
        assunto: 'Extradição'
      },
      {
        id: 'dc-5',
        numero: 5,
        texto: 'Conceder-se-á mandado de injunção sempre que a falta de norma regulamentadora torne inviável o exercício dos direitos e liberdades constitucionais e das prerrogativas inerentes à nacionalidade, à soberania e à cidadania.',
        tipo: 'certo_errado',
        opcoes: ['Certo', 'Errado'],
        resposta_correta: 'Certo',
        dica: 'Art. 5º, LXXI da CF/88 (remédios constitucionais).',
        explicacao: 'O Mandado de Injunção é o instrumento processual constitucional adequado para combater a omissão legislativa que inviabilize direito constitucional. Item CORRETO.',
        assunto: 'Remédios Constitucionais'
      },
      {
        id: 'dc-6',
        numero: 6,
        texto: 'A criação de associações e, na forma da lei, a de cooperativas independem de autorização, sendo vedada a interferência estatal em seu funcionamento.',
        tipo: 'certo_errado',
        opcoes: ['Certo', 'Errado'],
        resposta_correta: 'Certo',
        dica: 'Art. 5º, XVIII da CF.',
        explicacao: 'Nos termos do art. 5º, XVIII, a criação independe de autorização e o Estado não pode interferir no seu funcionamento. Item CORRETO.',
        assunto: 'Criação de Cooperativas e Associações'
      },
      {
        id: 'dc-7',
        numero: 7,
        texto: 'É admissível no processo penal brasileiro a utilização de provas obtidas por meios ilícitos, desde que devidamente ratificadas pelo Ministério Público na denúncia.',
        tipo: 'certo_errado',
        opcoes: ['Certo', 'Errado'],
        resposta_correta: 'Errado',
        dica: 'Art. 5º, LVI da CF/88: "são inadmissíveis, no processo, as provas obtidas por meios ilícitos".',
        explicacao: 'A vedação às provas ilícitas é garantia fundamental explícita (art. 5º, LVI). Nem a chancela do Ministério Público pode convalidar uma prova obtida de forma ilícita. Item ERRADO.',
        assunto: 'Provas Ilícitas'
      },
      {
        id: 'dc-8',
        numero: 8,
        texto: 'O habeas data será cabível para assegurar o conhecimento de informações relativas à pessoa do impetrante ou de terceiros com interesse legítimo, constantes de registros de bancos de dados públicos.',
        tipo: 'certo_errado',
        opcoes: ['Certo', 'Errado'],
        resposta_correta: 'Errado',
        dica: 'O habeas data é remédio de caráter estritamente personalíssimo.',
        explicacao: 'O Habeas Data tem natureza estritamente personalíssima: serve para informações relativas à pessoa do impetrante, e NÃO de terceiros (para dados de terceiros usa-se Mandado de Segurança ou Lei de Acesso à Informação). Item ERRADO.',
        assunto: 'Habeas Data'
      }
    ]
  },
  {
    id: 'multipla-portugues',
    titulo: 'Simulado Múltipla Escolha - Língua Portuguesa & Sintaxe',
    banca: 'Geral',
    disciplina: 'Língua Portuguesa',
    totalQuestoes: 5,
    tipo: 'multipla_escolha',
    descricao: 'Questões de regência verbal, crase, concordância e pontuação com alternativas de A a E.',
    questoes: [
      {
        id: 'port-1',
        numero: 1,
        texto: 'Assinale a opção em que o uso do sinal indicativo de crase está empregado em conformidade com a norma-padrão da língua portuguesa:',
        tipo: 'multipla_escolha',
        opcoes: [
          'A) Os policiais foram à pé até o posto de fiscalização.',
          'B) O delegado solicitou informações relativas à essa ocorrência.',
          'C) Dirigiu-se à repartição pública para protocolar os documentos.',
          'D) A palestra começará à partir das nove horas.',
          'E) O agente permaneceu disposto à colaborar com a equipe.'
        ],
        resposta_correta: 'C) Dirigiu-se à repartição pública para protocolar os documentos.',
        dica: 'Crase não ocorre antes de palavras masculinas, pronomes demonstrativos (esta/essa), verbos ou expressões como "a partir de".',
        explicacao: 'Em "dirigiu-se à repartição", o verbo dirigir-se exige preposição "a" e "repartição pública" admite artigo feminino "a" (a + a = à). Nas demais opções: pé é masculino, essa é pronome, partir e colaborar são verbos.',
        assunto: 'Crase'
      },
      {
        id: 'port-2',
        numero: 2,
        texto: 'Quanto à concordância verbal, assinale a frase redigida em total conformidade com a norma culta:',
        tipo: 'multipla_escolha',
        opcoes: [
          'A) Havia muitos candidatos inscritos no concurso público.',
          'B) Haviam muitos candidatos inscritos no concurso público.',
          'C) Fazem dez anos que aquele edital foi publicado.',
          'D) Devem haver soluções rápidas para a segurança pública.',
          'E) Tratam-se de processos de alta complexidade administrativa.'
        ],
        resposta_correta: 'A) Havia muitos candidatos inscritos no concurso público.',
        dica: 'O verbo "haver" no sentido de existir ou indicando tempo decorrido é impessoal e não flexiona no plural.',
        explicacao: 'O verbo haver com sentido de existir é impessoal, devendo permanecer na 3ª pessoa do singular ("Havia muitos candidatos"). "Fazem dez anos" deveria ser "Faz dez anos".',
        assunto: 'Concordância Verbal'
      },
      {
        id: 'port-3',
        numero: 3,
        texto: 'Em relação à regência do verbo "assistir", assinale a opção correta no sentido de "presenciar / ver":',
        tipo: 'multipla_escolha',
        opcoes: [
          'A) Todos os peritos assistiram o vídeo com atenção.',
          'B) Todos os peritos assistiram ao vídeo com atenção.',
          'C) O médico assistiu ao ferido no local do acidente.',
          'D) Não assiste o réu o direito de permanecer em silêncio.',
          'E) Assistiram o julgamento transmitido pela televisão.'
        ],
        resposta_correta: 'B) Todos os peritos assistiram ao vídeo com atenção.',
        dica: 'No sentido de ver/presenciar, assistir é transitivo indireto (exige preposição "a").',
        explicacao: 'No sentido de presenciar/assistir a algo, rege preposição "a": "assistiram ao vídeo". No sentido de prestar socorro é transitivo direto (assistiu o ferido).',
        assunto: 'Regência Verbal'
      },
      {
        id: 'port-4',
        numero: 4,
        texto: 'Identifique a oração em que a vírgula foi empregada para isolar um adjunto adverbial deslocado:',
        tipo: 'multipla_escolha',
        opcoes: [
          'A) Durante a madrugada chuvosa, a equipe realizou a perícia no local.',
          'B) Os advogados, porém, não compareceram à audiência de custódia.',
          'C) O inspetor, homem de conduta ilibada, foi condecorado pela corporação.',
          'D) Senhores jurados, analisem as provas com serenidade.',
          'E) O laudo pericial constatou fraude, adulteração e falsidade ideológica.'
        ],
        resposta_correta: 'A) Durante a madrugada chuvosa, a equipe realizou a perícia no local.',
        dica: 'Adjunto adverbial indica circunstância de tempo, lugar, modo etc., deslocado para o início da oração.',
        explicacao: '"Durante a madrugada chuvosa" é adjunto adverbial de tempo deslocado para o início da oração, exigindo vírgula. Na B temos conjunção adversativa, na C aposto explicativo, na D vocativo.',
        assunto: 'Pontuação'
      },
      {
        id: 'port-5',
        numero: 5,
        texto: 'Assinale a alternativa em que a palavra destacada funciona como pronome apassivador (partícula apassivadora):',
        tipo: 'multipla_escolha',
        opcoes: [
          'A) Precisa-se de novos equipamentos para o laboratório.',
          'B) Os policiais olharam-se com desconfiança durante a busca.',
          'C) Divulgaram-se os resultados da investigação preliminar.',
          'D) Vive-se bem nesta pacata cidade do interior.',
          'E) Queixou-se das condições desfavoráveis de trabalho.'
        ],
        resposta_correta: 'C) Divulgaram-se os resultados da investigação preliminar.',
        dica: 'Com verbo transitivo direto (VTD) e sujeito paciente ("os resultados foram divulgados"), o "se" é pronome apassivador.',
        explicacao: '"Divulgaram-se os resultados" equivale à voz passiva analítica "Os resultados foram divulgados". O verbo "divulgar" é VTD e "os resultados" é sujeito paciente.',
        assunto: 'Funções da partícula SE'
      }
    ]
  }
];
