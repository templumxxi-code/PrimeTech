# 🕐 PrimeTech Manager

Sistema web completo de gerenciamento de custos e movimentações para a loja virtual PrimeTech, especializada na venda de relógios e acessórios.

![Version](https://img.shields.io/badge/version-1.0.0-blue.svg)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black)

## 📋 Índice

- [Sobre o Projeto](#sobre-o-projeto)
- [Funcionalidades](#funcionalidades)
- [Tecnologias Utilizadas](#tecnologias-utilizadas)
- [Como Usar](#como-usar)
- [Estrutura do Projeto](#estrutura-do-projeto)
- [Cálculos Financeiros](#cálculos-financeiros)
- [Screenshots](#screenshots)
- [Licença](#licença)

## 🎯 Sobre o Projeto

O **PrimeTech Manager** é um sistema de gestão financeira desenvolvido especificamente para a PrimeTech, uma loja virtual de relógios e acessórios. O sistema permite o controle completo de custos, produtos, movimentações de estoque e análise de indicadores financeiros através de uma interface moderna e intuitiva.

### ✨ Destaques

- ✅ Sistema 100% web, sem necessidade de instalação
- ✅ Login com e-mail e senha (Firebase Authentication)
- ✅ Banco de dados em nuvem por usuário (Cloud Firestore)
- ✅ Sincronização entre dispositivos com a mesma conta
- ✅ Interface responsiva - funciona em desktop, tablet e smartphone
- ✅ Modo claro/escuro
- ✅ Gráficos interativos em tempo real
- ✅ Exportação de relatórios em PDF e CSV
- ✅ Cálculos automáticos de margens e lucros

## 🚀 Funcionalidades

### 1. Dashboard

- Visão geral da performance financeira
- Cards com métricas principais (Receita, Lucro, Margem, Vendas)
- Gráficos de lucro por produto e composição de custos
- Alertas de produtos com baixa margem (<10%)

### 2. Cadastro de Produtos

- Registro completo de relógios com todos os custos:
  - Custo de aquisição
  - Custos variáveis (embalagem, taxas, frete)
  - Custos fixos rateados (aluguel, energia, sistema)
  - Despesas operacionais (marketing, comissões)
  - Preço de venda
- Cálculo automático em tempo real de:
  - Custo Total Unitário
  - Margem de Contribuição
  - Lucro Operacional
  - Margem Percentual
- Busca e filtro de produtos
- Controle de estoque

### 3. Movimentações

#### Entrada (Compras)
- Registro de compras de produtos
- Informações de fornecedor e data
- Atualização automática do estoque

#### Saída (Vendas)
- Registro de vendas
- Seleção do canal de venda (Online, Marketplace, WhatsApp, etc.)
- Verificação automática de estoque
- Atualização de estoque e indicadores

#### Histórico
- Visualização completa de todas as movimentações
- Filtro por tipo (Entradas/Saídas)
- Exportação para CSV

### 4. Relatórios e Análises

- **Resumo Financeiro Completo:**
  - Receita Total
  - Custo Total
  - Margem de Contribuição Total
  - Lucro Operacional Total
  - Margem Média Percentual
  - Ticket Médio
  - Quantidade Total Vendida

- **Indicadores por Produto:**
  - Margem unitária (R$ e %)
  - Lucro total por modelo
  - Quantidade vendida
  - Giro de estoque

- **Gráficos:**
  - Evolução mensal de entradas e saídas
  - Composição dos custos (Pizza)
  - Lucro por produto (Barras)

- **Filtros:**
  - Filtro por período (data inicial e final)
  - Análise temporal personalizada

### 5. Simulador de Preço

- Selecione um produto
- Teste novos preços de venda
- Visualize instantaneamente:
  - Margem atual vs nova margem
  - Diferença percentual
  - Impacto no lucro

### 6. Exportação

- **PDF:** Relatório financeiro completo formatado
- **CSV:** Dados de movimentações para análise em Excel

## 🛠️ Tecnologias Utilizadas

- **HTML5** - Estrutura semântica
- **CSS3** - Estilização moderna com variáveis CSS e gradientes
- **JavaScript (ES6+)** - Lógica e interatividade
- **Chart.js** - Gráficos interativos
- **jsPDF** - Geração de relatórios em PDF
- **Lucide Icons** - Ícones SVG modernos
- **Google Fonts (Inter)** - Tipografia profissional

## 📦 Como Usar

### 🌐 Acesso Online (Hospedado no Firebase)

O sistema está hospedado e disponível em:

**🔗 https://primetech-manager.web.app**

Acesse diretamente pelo navegador - não precisa instalar nada!

### 🔐 Configuração de Login e Banco por Usuário (obrigatório)

Para acessar os dados de um mesmo usuário em qualquer aparelho, configure Firebase Auth + Firestore:

1. No Firebase Console, ative Authentication com provedor E-mail/Senha.
2. No Firestore Database, crie o banco em modo produção.
3. No arquivo firebase-config.js, preencha as chaves reais do seu projeto.
4. Publique novamente no Firebase Hosting.

Estrutura salva por usuário:

- Collection: usuarios
- Documento: UID do usuário autenticado
- Subcollection: dados
- Documento: principal

Exemplo de regras recomendadas para o Firestore:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /usuarios/{userId}/dados/{docId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```

### 💻 Instalação Local (Opcional)

1. **Clone ou baixe este repositório**

2. **Estrutura de arquivos:**
```
PrimeTechManager/
│── index.html
│── style.css
│── script.js
│── firebase.json
│── .firebaseignore
│── /assets
│    ├── logo.png (opcional)
│    └── /icons
└── /libs
```

3. **Abra o arquivo `index.html` em seu navegador**

Pronto! O sistema está funcionando. Não há necessidade de servidor web ou instalação de dependências.

### 🚀 Deploy no Firebase (Para Desenvolvedores)

Se você quiser fazer seu próprio deploy:

```bash
# 1. Instalar Firebase CLI
npm install -g firebase-tools

# 2. Fazer login
firebase login

# 3. Criar/usar um projeto
firebase use --add

# 4. Fazer deploy
firebase deploy --only hosting
```

### Primeiro Uso

1. **Faça login** com e-mail e senha na tela inicial
2. **Cadastre seus produtos** na aba "Produtos"
   - Preencha todos os custos
   - O sistema calculará automaticamente as margens

3. **Registre movimentações** na aba "Movimentações"
   - Use "Entrada" para compras
   - Use "Saída" para vendas

4. **Acompanhe os resultados** no Dashboard e Relatórios

## 📂 Estrutura do Projeto

```
index.html       # Estrutura HTML completa
style.css        # Estilos e design responsivo
script.js        # Toda a lógica do sistema
/assets          # Recursos estáticos
  /icons         # Ícones personalizados (opcional)
/libs            # Bibliotecas externas (CDN usado)
```

## 🧮 Cálculos Financeiros

### Produto Individual

```javascript
Custo Total Unitário = Custo de Aquisição + Custos Variáveis + Custos Fixos + Despesas Operacionais

Margem de Contribuição = Preço de Venda - Custos Variáveis

Lucro Operacional Unitário = Preço de Venda - Custo Total Unitário

Margem Percentual = (Lucro Operacional / Preço de Venda) × 100
```

### Relatórios Consolidados

```javascript
Receita Total = Σ (Preço de Venda × Quantidade Vendida)

Custo Total = Σ (Custo Total Unitário × Quantidade Vendida)

Lucro Total = Σ (Lucro Operacional × Quantidade Vendida)

Margem Média = (Lucro Total / Receita Total) × 100

Ticket Médio = Receita Total / Quantidade Total Vendida

Giro de Estoque = Quantidade Vendida / Estoque Atual
```

## 💡 Dicas de Uso

### Boas Práticas

1. **Cadastre todos os custos corretamente** - Isso garante cálculos precisos de margem
2. **Registre todas as movimentações** - Mantém o estoque e relatórios atualizados
3. **Use o simulador de preço** - Antes de alterar preços, veja o impacto na margem
4. **Exporte relatórios regularmente** - Mantenha backup dos seus dados
5. **Monitore produtos com baixa margem** - O dashboard alerta automaticamente

### Alertas do Sistema

- 🔴 **Margem < 10%** - Produto com margem crítica (alerta vermelho)
- 🟡 **Margem 10-20%** - Margem de atenção (alerta amarelo)
- 🟢 **Margem > 20%** - Margem saudável (verde)

## 🎨 Personalização

### Cores do Tema

Edite as variáveis CSS em `style.css`:

```css
:root {
    --primary-color: #007BFF;  /* Azul principal */
    --success-color: #28a745;  /* Verde */
    --danger-color: #dc3545;   /* Vermelho */
    --warning-color: #ffc107;  /* Amarelo */
}
```

### Modo Escuro

O sistema possui modo escuro integrado. Clique no botão no rodapé do menu lateral para alternar.

## 🔒 Segurança e Privacidade

- Todos os dados são armazenados **localmente no seu navegador** (LocalStorage)
- Nenhuma informação é enviada para servidores externos
- Seus dados financeiros permanecem privados no seu dispositivo
- Para backup, use as funções de exportação (CSV/PDF)

## ⚠️ Limitações

- Os dados ficam salvos apenas no navegador usado
- Limpar o cache/dados do navegador apagará os dados
- Não há sincronização entre dispositivos diferentes
- Recomenda-se fazer backups regulares via exportação

## 🌐 Compatibilidade

- ✅ Google Chrome (recomendado)
- ✅ Mozilla Firefox
- ✅ Microsoft Edge
- ✅ Safari
- ✅ Opera

**Requisitos:** Navegador moderno com suporte a ES6+ e LocalStorage

## 📱 Responsividade

O sistema é totalmente responsivo e se adapta a:

- 🖥️ Desktop (1920px+)
- 💻 Laptop (1024px - 1920px)
- 📱 Tablet (768px - 1024px)
- 📱 Smartphone (< 768px)

## 🆘 Solução de Problemas

### Os dados não estão salvando
- Verifique se o LocalStorage está habilitado no navegador
- Não use modo anônimo/privado

### Gráficos não aparecem
- Verifique sua conexão com a internet (Chart.js vem de CDN)
- Limpe o cache do navegador

### Exportação PDF não funciona
- Verifique se o jsPDF está carregado (CDN)
- Teste em outro navegador

## 🔄 Atualizações Futuras (Roadmap)

- [ ] Backup automático em nuvem
- [ ] Múltiplos usuários
- [ ] Relatórios mais avançados
- [ ] Integração com APIs de pagamento
- [ ] Aplicativo mobile nativo
- [ ] Notificações de estoque baixo

## 📄 Licença

Este projeto foi desenvolvido para uso da **PrimeTech** e pode ser customizado conforme necessário.

## 👨‍💻 Desenvolvimento

Sistema desenvolvido com foco em:
- ⚡ Performance
- 🎨 Design moderno
- 📊 Cálculos precisos
- 🔄 Usabilidade intuitiva
- 📱 Responsividade total

---

## 📞 Suporte

Para dúvidas ou sugestões sobre o sistema, entre em contato com o desenvolvedor.

---

**PrimeTech Manager** - Gerenciamento Financeiro Profissional para sua Loja de Relógios 🕐💼

---

### 🎉 Início Rápido

1. Abra `index.html` no navegador
2. Cadastre seu primeiro produto
3. Registre uma venda
4. Veja os resultados no Dashboard!

**É simples assim!** 🚀
