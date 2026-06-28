# 📊 Análise Financeira em Tempo Real

## ✨ Funcionalidades Implementadas

### 1. **Dashboard Financeiro Completo**
Adicionada uma nova seção no Dashboard com 4 cards principais mostrando em tempo real:

#### 📈 Cards de Métricas Financeiras
- **Margem de Contribuição Total**: Valor que sobra após deduzir os custos variáveis das vendas
- **Reinvestimento em Estoque**: Capital necessário para repor os produtos vendidos (custo de aquisição)
- **Custos Fixos do Mês**: Total de despesas fixas operacionais do período
- **Resultado do Período**: Lucro ou Prejuízo em tempo real (Margem - Custos Fixos)

### 2. **Gráfico de Evolução Financeira Mensal**
Gráfico de linha interativo que mostra a evolução ao longo do tempo:
- **Receita Total**: Vendas brutas do período
- **Margem de Contribuição**: Receita menos custos variáveis
- **Custos Fixos**: Despesas fixas mensais
- **Resultado**: Linha que mostra lucro (verde) ou prejuízo (vermelho)

**Recursos do Gráfico:**
- Cores dinâmicas: verde para lucro, vermelho para prejuízo
- Tooltips com valores formatados em R$
- Área preenchida mostrando visualmente o resultado

### 3. **Filtros Inteligentes**
Dois filtros para análise personalizada:
- **Filtro por Ano**: Selecione um ano específico
- **Filtro por Mês**: Filtre por mês específico (Jan-Dez)
- **Opção "Todos"**: Visualize todos os dados

### 4. **Gráficos Complementares**

#### 📊 Composição da Margem de Contribuição
Gráfico tipo "pizza" (doughnut) mostrando:
- Proporção entre Custos Variáveis e Margem de Contribuição
- Percentuais e valores em reais

#### 📊 Distribuição de Custos Fixos
Gráfico de barras horizontais mostrando:
- Aluguel
- Energia
- Internet
- Salários
- Marketing
- Sistemas
- Empréstimos
- Impostos
- Outros

Exibe apenas os custos que têm valor > 0 no mês atual ou mais recente.

## 🎯 Como Funciona

### Cálculos em Tempo Real

#### 1. **Margem de Contribuição**
```
Margem de Contribuição = Preço de Venda - (Custo de Aquisição + Custos Variáveis)
```

Para cada produto vendido, o sistema:
- Pega o preço de venda da movimentação
- Subtrai o custo variável total (usa custo médio ponderado ou custo cadastrado)
- Multiplica pela quantidade vendida
- Soma todas as margens do período

#### 2. **Valor de Reinvestimento**
```
Reinvestimento = Σ (Custo de Aquisição × Quantidade Vendida)
```

Mostra quanto capital você precisa separar para repor o estoque dos produtos vendidos.

#### 3. **Resultado do Período**
```
Resultado = Margem de Contribuição Total - Custos Fixos do Período
```

Se **positivo** = **Lucro** 🟢  
Se **negativo** = **Prejuízo** 🔴

### Integração com Custos Fixos

O sistema busca automaticamente os custos fixos cadastrados para os meses que têm movimentações. Se você filtrar por um mês específico, usa apenas os custos fixos daquele mês.

## 🎨 Design e UX

### Cards Animados
- Cada card tem um gradiente único e colorido
- Efeito de hover com elevação suave
- Animação de "shimmer" nos ícones
- Entrada sequencial com fade-in

### Cores dos Cards
- **Margem de Contribuição**: Roxo/Violeta
- **Reinvestimento**: Rosa/Vermelho
- **Custos Fixos**: Rosa claro/Azul claro
- **Resultado**: Amarelo/Rosa (muda para verde/azul no lucro)

### Responsividade
- Layout adaptativo para tablets e celulares
- Filtros empilham verticalmente em telas pequenas
- Gráficos ajustam automaticamente

## 📋 Exemplo de Uso

### Cenário:
Você vendeu 10 relógios em Janeiro/2026:
- **Receita Total**: R$ 15.000,00
- **Custos Variáveis**: R$ 8.000,00 (custo aquisição + embalagem/frete/taxas)
- **Margem de Contribuição**: R$ 7.000,00
- **Custos Fixos de Janeiro**: R$ 4.500,00
  - Aluguel: R$ 2.000,00
  - Salários: R$ 1.500,00
  - Outros: R$ 1.000,00

### Dashboard Mostrará:
✅ **Margem de Contribuição**: R$ 7.000,00  
✅ **Reinvestimento em Estoque**: R$ 6.000,00 (apenas custo de aquisição)  
✅ **Custos Fixos**: R$ 4.500,00  
✅ **Resultado**: R$ 2.500,00 (LUCRO) 🎉

### No Gráfico de Evolução:
Você verá as 4 linhas e poderá comparar Janeiro com outros meses, identificando:
- Meses de maior lucro
- Períodos de prejuízo
- Tendências de crescimento
- Impacto dos custos fixos

## 🔄 Atualização Automática

Todos os valores são calculados automaticamente quando você:
- ✅ Registra uma nova venda (movimentação de saída)
- ✅ Cadastra custos fixos de um mês
- ✅ Muda o filtro de ano/mês
- ✅ Atualiza produtos ou custos

## 🚀 Benefícios

1. **Visibilidade Total**: Saiba em tempo real se está tendo lucro ou prejuízo
2. **Planejamento**: Veja quanto precisa separar para reinvestir no estoque
3. **Controle**: Acompanhe se a margem de contribuição está cobrindo os custos fixos
4. **Decisões**: Identifique meses críticos e tome ações corretivas
5. **Metas**: Estabeleça metas de margem de contribuição mensal

## 📌 Observações Importantes

- Os cálculos consideram apenas **movimentações de saída** (vendas)
- Utiliza o **custo médio ponderado** quando há múltiplas entradas
- Filtra automaticamente por período selecionado
- Se não houver custos fixos cadastrados, considera R$ 0,00
- Os gráficos são interativos (passe o mouse para ver detalhes)

---

**Sistema desenvolvido para PrimeTech** ⚡  
*Gestão inteligente, decisões precisas*
