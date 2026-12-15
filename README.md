<p align="center">
  <img src="./logo-gymcat.png" alt="GymCats" width="260" />
</p>

<h3 align="center">Gestão de treinos, evolução, cardio e nutrição — simples, minimalista e 100% local.</h3>

<p align="center">
  <a href="../../releases/latest"><strong>⬇️ Baixar última versão do APK (Android)</strong></a>
</p>

---

## 💜 Por que o GymCats foi criado?

A maioria dos apps de academia hoje é cheia de anúncios, assinaturas caras, telas poluídas e exige criar conta em servidor para registrar algo simples.

O **GymCats** nasceu com um objetivo direto: ser um aplicativo **leve, gratuito, minimalista e sem banco de dados** feito para **mim e meus amigos** acompanharem os treinos, a constância, o cardio e a alimentação no dia a dia — mantendo **100% dos dados salvos apenas no próprio celular**, com total privacidade e backup em `.json` quando quiser trocar de aparelho.

---

## 📲 Como baixar e instalar no Android

1. Acesse a aba **[Releases](../../releases/latest)** aqui no GitHub.
2. Baixe o arquivo **`GymCats.apk`** da versão mais recente.
3. Toque no arquivo baixado no celular para instalar.
   - Se o Android pedir, permita **Instalar apps desconhecidos** para o navegador/gerenciador de arquivos.
   - Se aparecer o aviso do *Google Play Protect* (comum para APKs fora da Play Store), toque em **Mais detalhes → Instalar assim mesmo**.
4. **Atualizações:** sempre que sair uma versão nova em Releases, basta baixar o novo `GymCats.apk` e instalar **por cima** — o Android atualiza o app mantendo todos os seus treinos, medidas e histórico intactos.

---

## ✨ O que o GymCats tem

### 🏠 Início
- **Calendário semanal** destacando dias planejados e treinos concluídos.
- **Treino do dia** pronto para iniciar com 1 toque.
- **Sequência de dias treinados** com o **foguinho roxo** e **marcos de constância** (`7`, `14`, `30`, `60`, `100`, `180` e `365` dias). A partir de **7 dias seguidos**, libera um card minimalista do foguinho para compartilhar.
- **Água (ml)** com botões rápidos e meta diária.
- **Meta de passos diários** com anel de progresso e sincronização automática via **Health Connect**.

### 📈 Evolução & Medidas
- **Gráfico de linhas** mostrando a evolução de carga máxima ou volume por exercício (`7d`, `30d`, `90d` ou `Tudo`).
- **Mapa muscular** (frente e costas) destacando visualmente os músculos mais treinados no período.
- **Gráfico de barras** com a frequência de treinos por dia da semana.
- **Aba Medidas** para registrar peso, altura (com cálculo automático de **IMC**), `%` de gordura, massa magra e circunferências completas, com gráfico de histórico corporal.

### ➕ Treinos (botão `+`)
- **Criar treino manualmente** com biblioteca de exercícios, detecção automática de grupo muscular e títulos rápidos (`Upper`, `Lower`, `Push`, `Pull`, `Legs`, `Superiores`, `Inferiores`, `Full Body`, etc.).
- **Importar ficha** a partir de arquivos **`.txt`**, **`.pdf`** ou **foto da ficha** (OCR), com detecção inteligente de títulos e divisões.
- **Treino livre** para montar na hora.
- **Execução de treino** com cronômetro, registro de carga/repetições, progressão automática, timer de descanso com vibração e **tela de compartilhamento ao finalizar** (gera imagem PNG com duração, músculos alvo no mapa anatômico e exercícios realizados).
- **Meus treinos** com planos salvos (editar, duplicar, excluir) e histórico completo (com opção de recompartilhar treinos antigos).

### 🍎 Nutrição
- Registro separado por **Café da manhã**, **Almoço**, **Jantar** e **Lanches** + card de **Água** sincronizado.
- **Meta de calorias** e barras de **proteína, carboidrato e gordura**.
- Tabela integrada de alimentos comuns (base TACO), recentes e cadastro de alimento personalizado.
- **📷 Registro por foto com IA (Groq):** tire foto do prato ou escolha da galeria para estimar automaticamente alimentos, gramas, calorias e macros — com tela de revisão editável antes de salvar.

### 🏃 Cardio
- Interface limpa com **Cronômetro**, **Temporizador** (com presets e alerta ao concluir) e modo **Manual**.
- Modalidades com cálculo de **calorias gastas** baseado em `MET × intensidade × peso do usuário`.
- Atividades que contam passos (**Esteira**, **Correr na rua**, **Caminhada**, **Escada** e **Pular corda**) **somam os passos estimados automaticamente na sua meta diária**.

### ⚙️ Configurações, Privacidade & Recursos Nativos
- **Contas simples sem servidor:** perfis locais com avatar de gatinho e PIN opcional.
- **Exportar e restaurar backup (`.json`)** usando o menu nativo de compartilhamento do Android (Google Drive, WhatsApp, Arquivos, etc.).
- **Tema roxo** com alternância entre **Sistema**, **Claro** e **Escuro**.
- **Notificações locais nativas no Android:** lembretes de treino do dia, hidratação periódica e meta de passos — funcionam mesmo com o app fechado.
- **Navegação com o botão Voltar do Android:** fecha modais, retorna às abas anteriores e pede confirmação dupla na tela inicial antes de sair.

---

## ⚙️ Configurações rápidas após instalar

### 1. Passos automáticos do Samsung Health / Health Connect
1. No **Samsung Health**, vá em **Configurações → Conexão Saúde (Health Connect)** e ative a sincronização de passos.
2. No **GymCats**, toque no seu avatar (canto superior direito) → **Health Connect (Android) → Conectar** e conceda as permissões.
3. Pronto! Toda vez que você abrir o GymCats, seus passos diários são atualizados automaticamente.

### 2. Nutrição por foto (chave gratuita individual da Groq)
Cada pessoa usa sua própria chave gratuita (sem cartão de crédito e com limite diário bem folgado):
1. Acesse **[console.groq.com/keys](https://console.groq.com/keys)** (pode entrar com sua conta Google).
2. Clique em **Create API Key** e dê um nome (ex.: `GymCats`).
3. Copie a chave (`gsk_...`) e cole em **Configurações → Nutrição por foto (Groq IA)** (ou direto na primeira vez que tocar no ícone de 📷 na aba Nutrição).

---

## 🛠️ Tecnologias & Build

- **Frontend:** React 18 + Vite 6 (PWA offline-first)
- **Mobile Android:** Capacitor 9 (`@capacitor/android`, `@capacitor/local-notifications`, `@capacitor/share`, `@capacitor/filesystem`, `@capgo/capacitor-health`)
- **Importação de fichas:** `pdfjs-dist` (PDF) e `tesseract.js` (OCR de fotos)
- **CI/CD:** GitHub Actions compila, assina e publica automaticamente cada nova versão em **Releases** (`v1.0.X`).

### Rodar localmente (web)
```bash
npm install
npm run dev
```

### Gerar build e sincronizar Android
```bash
npm run cap:sync
```

---

<p align="center">Feito com 💜 e 🐾</p>
