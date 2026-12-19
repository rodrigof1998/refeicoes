# Refeições — gestão de refeições da casa (PWA)

App web instalável no iPhone (PWA) para:

- **Plano de refeições** (almoço e jantar), 7 dias de cada vez.
- **Sobras**: ao planear um jantar, marcar "fazer a mais" cria automaticamente o almoço do dia seguinte.
- **Preparar na véspera**: lembretes no ecrã *Hoje* (demolhar, marinar, e descongelar o que está no congelador).
- **Livro de receitas** com ingredientes, passos, etiquetas, favoritas e indicação do que há em casa.
- **Sugestões** a partir das receitas próprias: prioriza o que há em stock, o que está a acabar a validade e o que não se come há muito tempo.
- **Ideias novas com IA** e **importação de receitas por link ou texto** (Gemini, chave gratuita do Google AI Studio).
- **Stock da mercearia** por local (despensa, frigorífico, congelador) e secção, com validades e stock mínimo.
- **Lista de compras** gerada a partir do plano (desconta o stock e soma as doses das sobras), agrupada por secção. Os itens comprados passam para o stock com um toque.
- **Sincronização entre dispositivos** através de um ficheiro JSON num **repositório GitHub privado**.

Não tem servidor nem build: são ficheiros estáticos (HTML/CSS/JS) servidos pelo GitHub Pages.

## Como funciona a sincronização

- O código da app está num repositório **público** (este), publicado com GitHub Pages.
- Os dados ficam em `data.json` num repositório **privado** à parte (ex.: `refeicoes-dados`).
- Cada dispositivo guarda um *fine-grained token* do GitHub com acesso **apenas** ao repositório privado (permissão *Contents: Read and write*). O token fica só no dispositivo, nunca no código.
- A app funciona offline. Quando há ligação, junta as alterações registo a registo (ganha a mais recente) e grava no GitHub. Sincroniza ao abrir, após cada alteração e a cada minuto.

## Configuração

1. **Repositório privado dos dados**: cria `refeicoes-dados` (privado, pode ficar vazio).
2. **Token**: GitHub → Settings → Developer settings → Personal access tokens → *Fine-grained tokens* → Generate new token
   - Repository access: *Only select repositories* → `refeicoes-dados`
   - Permissions → Repository permissions → **Contents: Read and write**
3. **iPhone**: abre o link do GitHub Pages no Safari → Partilhar → *Adicionar ao ecrã principal*. Abre a app pelo ícone → Definições → preenche utilizador, repositório e token → *Guardar e testar*.
4. Repete o passo 3 no segundo dispositivo (com o mesmo token ou com outro).
5. (Opcional) **Gemini**: cria uma chave em <https://aistudio.google.com/apikey> e cola-a em Definições. O plano gratuito chega para uso doméstico. Só são enviados nomes de ingredientes e receitas.

## Publicar uma nova versão

Altera os ficheiros, sobe a versão em `sw.js` (`VERSION`) e em `js/views/settings.js` (`APP_VERSION`) e faz upload para o repositório. A app atualiza-se sozinha na abertura seguinte.

## Estrutura

```
index.html, manifest.webmanifest, sw.js   # app e PWA
css/app.css
js/app.js        # router e arranque
js/store.js      # dados locais e merge
js/sync.js       # GitHub
js/ai.js         # Gemini
js/logic.js      # stock, sugestões, lista de compras, sobras
js/sheets.js     # janelas (planear, receita, editores)
js/views/*.js    # ecrãs
icons/
```
