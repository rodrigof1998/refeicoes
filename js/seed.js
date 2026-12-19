// Receitas de exemplo (carregadas só se o utilizador pedir).
export const SAMPLE_RECIPES = [
  {
    name: 'Bacalhau à Brás', servings: 4, prepMin: 35, tags: ['peixe', 'tradicional'],
    prepAhead: 'Demolhar o bacalhau (se não for já demolhado)',
    ing: ['400 g bacalhau desfiado', '500 g batata palha', '6 ovos', '2 cebolas', '3 dentes de alho', 'azeite q.b.', 'salsa q.b.', 'azeitonas pretas q.b.', 'sal q.b.', 'pimenta q.b.'],
    steps: '1. Aloura a cebola em meias-luas finas e o alho em azeite.\n2. Junta o bacalhau desfiado e deixa cozinhar 5 minutos.\n3. Adiciona a batata palha e envolve.\n4. Junta os ovos batidos com sal e pimenta, mexendo em lume brando até ficarem cremosos.\n5. Serve com salsa picada e azeitonas.',
  },
  {
    name: 'Frango assado com batatas', servings: 4, prepMin: 75, tags: ['carne', 'forno'],
    prepAhead: 'Temperar o frango na véspera para ganhar sabor',
    ing: ['1 frango', '1 kg batata', '1 limão', '4 dentes de alho', '1 c. chá colorau', '100 ml vinho branco', 'azeite q.b.', 'sal q.b.', 'louro q.b.'],
    steps: '1. Tempera o frango com alho, colorau, sumo de limão, vinho, sal e azeite.\n2. Coloca num tabuleiro com as batatas em gomos e o louro.\n3. Leva ao forno a 200 °C cerca de 1 hora, regando com o molho.',
  },
  {
    name: 'Esparguete à bolonhesa', servings: 4, prepMin: 40, tags: ['carne', 'massa'], prepAhead: '',
    ing: ['500 g carne picada', '400 g esparguete', '400 g tomate pelado', '1 cebola', '2 dentes de alho', '1 cenoura', 'azeite q.b.', 'sal q.b.', 'oregãos q.b.', 'queijo ralado q.b.'],
    steps: '1. Refoga a cebola, o alho e a cenoura picados em azeite.\n2. Junta a carne e deixa alourar.\n3. Adiciona o tomate, os oregãos e sal; deixa apurar 20 minutos.\n4. Coze o esparguete e serve com o molho e queijo ralado.',
  },
  {
    name: 'Caldo verde', servings: 4, prepMin: 40, tags: ['sopa', 'tradicional'], prepAhead: '',
    ing: ['500 g batata', '300 g couve galega', '1 cebola', '2 dentes de alho', '1 chouriço', 'azeite q.b.', 'sal q.b.'],
    steps: '1. Coze a batata, a cebola e o alho em 1,5 l de água com sal.\n2. Tritura e junta a couve cortada fininha.\n3. Deixa ferver 5 minutos e termina com um fio de azeite e rodelas de chouriço.',
  },
  {
    name: 'Arroz de frango', servings: 4, prepMin: 50, tags: ['carne', 'tradicional'], prepAhead: '',
    ing: ['600 g frango', '300 g arroz', '1 cebola', '2 dentes de alho', '1 pimento', '400 g tomate pelado', '100 ml vinho branco', 'azeite q.b.', 'sal q.b.', 'louro q.b.'],
    steps: '1. Aloura o frango aos pedaços em azeite e reserva.\n2. Refoga cebola, alho, pimento e louro; junta o tomate e o vinho.\n3. Volta a juntar o frango, adiciona o arroz e o dobro de água quente.\n4. Coze 15 minutos em lume brando.',
  },
  {
    name: 'Salmão no forno com legumes', servings: 4, prepMin: 35, tags: ['peixe', 'forno', 'saudável'], prepAhead: '',
    ing: ['4 lombos de salmão', '2 courgettes', '1 pimento', '1 cebola roxa', '1 limão', 'azeite q.b.', 'sal q.b.', 'pimenta q.b.'],
    steps: '1. Corta os legumes e tempera com azeite, sal e pimenta.\n2. Assa 10 minutos a 200 °C.\n3. Junta o salmão temperado com limão e assa mais 15 minutos.',
  },
  {
    name: 'Feijoada', servings: 4, prepMin: 90, tags: ['carne', 'tradicional'],
    prepAhead: 'Demolhar o feijão (se for seco)',
    ing: ['800 g feijão encarnado cozido', '300 g entrecosto', '1 chouriço', '150 g bacon', '1 cebola', '2 dentes de alho', '2 cenouras', '200 g couve lombarda', '200 g tomate pelado', 'azeite q.b.', 'sal q.b.', 'louro q.b.'],
    steps: '1. Coze o entrecosto em água com sal.\n2. Refoga cebola, alho e louro; junta o tomate, o bacon e o chouriço.\n3. Junta as carnes, a cenoura, a couve e um pouco do caldo.\n4. Adiciona o feijão e deixa apurar 20 minutos. Serve com arroz.',
  },
  {
    name: 'Massa de atum', servings: 4, prepMin: 25, tags: ['peixe', 'massa', 'rápido'], prepAhead: '',
    ing: ['400 g massa', '3 latas de atum', '1 cebola', '200 ml natas', '100 g milho', 'queijo ralado q.b.', 'azeite q.b.', 'sal q.b.'],
    steps: '1. Coze a massa.\n2. Refoga a cebola, junta o atum escorrido, o milho e as natas.\n3. Envolve com a massa e polvilha com queijo.',
  },
  {
    name: 'Omelete com salada', servings: 2, prepMin: 15, tags: ['vegetariano', 'rápido'], prepAhead: '',
    ing: ['4 ovos', '50 g queijo', '1 tomate', '1 alface', 'azeite q.b.', 'sal q.b.'],
    steps: '1. Bate os ovos com sal e junta o queijo.\n2. Cozinha numa frigideira com um fio de azeite.\n3. Serve com alface e tomate temperados.',
  },
  {
    name: 'Carne de porco à alentejana', servings: 4, prepMin: 60, tags: ['carne', 'tradicional'],
    prepAhead: 'Marinar a carne em vinho, alho e massa de pimentão na véspera',
    ing: ['800 g carne de porco', '500 g amêijoa', '800 g batata', '200 ml vinho branco', '4 dentes de alho', '1 colher de sopa de massa de pimentão', 'coentros q.b.', 'azeite q.b.', 'sal q.b.'],
    steps: '1. Frita a batata aos cubos e reserva.\n2. Aloura a carne marinada em azeite.\n3. Junta a marinada e as amêijoas e tapa até abrirem.\n4. Envolve a batata e polvilha com coentros.',
  },
  {
    name: 'Empadão de carne', servings: 6, prepMin: 70, tags: ['carne', 'forno'], prepAhead: '',
    ing: ['600 g carne picada', '1,2 kg batata', '200 ml leite', '30 g manteiga', '1 cebola', '2 dentes de alho', '1 cenoura', '200 g tomate pelado', '1 ovo', 'noz-moscada q.b.', 'sal q.b.'],
    steps: '1. Coze as batatas e faz puré com leite, manteiga, sal e noz-moscada.\n2. Refoga cebola, alho e cenoura; junta a carne e o tomate.\n3. Num pirex, faz camadas de puré e carne, termina com puré e pincela com ovo.\n4. Leva ao forno a 200 °C durante 20 minutos.',
  },
  {
    name: 'Sopa de legumes', servings: 6, prepMin: 45, tags: ['sopa', 'vegetariano'], prepAhead: '',
    ing: ['500 g batata', '2 cenouras', '1 courgette', '1 cebola', '1 alho francês', '200 g abóbora', '100 g espinafres', 'azeite q.b.', 'sal q.b.'],
    steps: '1. Coze todos os legumes (exceto os espinafres) em água com sal.\n2. Tritura, junta os espinafres e deixa ferver 3 minutos.\n3. Termina com um fio de azeite.',
  },
  {
    name: 'Chili com carne', servings: 4, prepMin: 50, tags: ['carne', 'picante'], prepAhead: '',
    ing: ['500 g carne picada', '800 g feijão encarnado cozido', '400 g tomate pelado', '1 cebola', '1 pimento', '2 dentes de alho', '1 c. chá cominhos', '1 c. chá piri-piri', '300 g arroz', 'azeite q.b.', 'sal q.b.'],
    steps: '1. Refoga cebola, alho e pimento.\n2. Junta a carne, os cominhos e o piri-piri.\n3. Adiciona o tomate e o feijão e deixa apurar 25 minutos.\n4. Serve com arroz branco.',
  },
  {
    name: 'Pescada cozida com legumes', servings: 4, prepMin: 30, tags: ['peixe', 'saudável'], prepAhead: '',
    ing: ['4 postas de pescada', '600 g batata', '300 g brócolos', '2 cenouras', '4 ovos', 'azeite q.b.', 'sal q.b.'],
    steps: '1. Coze as batatas, as cenouras e os ovos.\n2. Junta os brócolos e a pescada nos últimos 8 minutos.\n3. Serve regado com azeite.',
  },
  {
    name: 'Strogonoff de frango', servings: 4, prepMin: 30, tags: ['carne', 'rápido'], prepAhead: '',
    ing: ['600 g peito de frango', '250 g cogumelos', '1 cebola', '200 ml natas', '1 colher de sopa de mostarda', '1 c. chá colorau', '300 g arroz', 'azeite q.b.', 'sal q.b.'],
    steps: '1. Aloura o frango em tiras e reserva.\n2. Refoga a cebola e os cogumelos.\n3. Junta o frango, o colorau, a mostarda e as natas; deixa engrossar.\n4. Serve com arroz branco.',
  },
];
