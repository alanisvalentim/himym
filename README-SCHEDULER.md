# 🏭 Sistema Inteligente de Sequenciamento de Produção

## Visão Geral

Este é um sistema avançado de otimização de sequenciamento de produção que implementa múltiplos algoritmos de inteligência artificial e análise estocástica para resolver problemas complexos de scheduling em ambientes de manufatura.

## 🎯 Características Principais

### Algoritmos de Otimização Implementados

1. **Algoritmo Genético (GA)**
   - População de 100 soluções
   - Seleção por torneio
   - Crossover de ordem (Order Crossover - OX)
   - Múltiplos operadores de mutação
   - Elitismo adaptativo
   - Controle de diversidade populacional

2. **Simulated Annealing (SA)**
   - Resfriamento adaptativo
   - Reaquecimento quando estagnado
   - Múltiplos operadores de vizinhança (swap, insert, reverse, change machine)
   - Critério de aceitação de Metropolis

3. **Heurísticas Greedy Avançadas**
   - Earliest Due Date (EDD)
   - Shortest Processing Time (SPT)
   - Weighted Shortest Processing Time (WSPT)
   - Critical Ratio (CR)
   - Slack Time
   - Heurística Híbrida Multi-Critério

### Análise de Incerteza e Risco

4. **Simulação Monte Carlo**
   - Análise de variabilidade de tempos de processamento
   - Simulação de falhas de máquinas
   - Problemas de qualidade e retrabalho
   - Pedidos urgentes aleatórios
   - Cálculo de percentis de risco (P10, P25, P50, P75, P90, P95, P99)
   - Análise de probabilidade de cumprimento de prazos

5. **Análise de Sensibilidade**
   - Impacto de variações em tempo de processamento
   - Sensibilidade a mudanças em prazos de entrega
   - Efeito da eficiência das máquinas
   - Cálculo de elasticidades

### Dados Simulados Realistas

O sistema gera dados de produção complexos incluindo:

- **Jobs com múltiplas operações** (3-10 operações por job)
- **Prioridades** (LOW, MEDIUM, HIGH, CRITICAL)
- **Tipos de produtos** (AEROSPACE, AUTOMOTIVE, ELECTRONICS, MEDICAL, etc.)
- **Máquinas com características específicas**:
  - Eficiência variável (70-100%)
  - Custos operacionais
  - Tempo de setup
  - Janelas de manutenção
  - Confiabilidade
  - Consumo de energia

- **Restrições Complexas**:
  - Precedência entre jobs
  - Conflitos de recursos compartilhados
  - Janelas de tempo específicas
  - Exclusividade de operações
  - Limitações de pessoal por turno

- **Incertezas Modeladas**:
  - Distribuições de tempo (normal, lognormal)
  - Taxa de defeitos (2-10%)
  - Probabilidade de pedidos urgentes
  - Falhas de máquinas (MTBF/MTTR)

## 📊 Métricas de Otimização

O sistema otimiza simultaneamente múltiplos objetivos:

- **Makespan**: Tempo total de conclusão
- **Custo Total**: Incluindo custos operacionais, penalidades por atraso e energia
- **Atraso Total**: Soma dos atrasos em relação aos prazos
- **Tardiness Ponderado**: Atrasos ponderados por prioridade
- **Utilização de Máquinas**: Eficiência do uso de recursos
- **Violações de Restrições**: Penalidades por restrições não atendidas

### Função Objetivo Multi-Critério

```
f(x) = 0.3 * makespan + 0.3 * tardiness + 0.2 * cost + 0.1 * (1-utilization) + 0.1 * violations
```

## 🚀 Como Usar

### 1. Abrir a Interface

Abra o arquivo `production-scheduler.html` em um navegador web moderno.

### 2. Configurar os Parâmetros

- **Número de Jobs**: 10-100
- **Número de Máquinas**: 3-15
- **Cenário**:
  - Padrão
  - Gargalo (bottleneck)
  - Pedidos Urgentes
  - Recursos Limitados
  - Complexidade Mista

### 3. Selecionar Algoritmos

Escolha quais algoritmos deseja comparar:
- ✅ Algoritmo Genético
- ✅ Simulated Annealing
- ✅ Greedy Hybrid
- ☐ Greedy EDD
- ☐ Greedy SPT

### 4. Configurar Análises

- **Monte Carlo**: Ative para análise de incerteza (100-5000 simulações)
- **Sensibilidade**: Ative para análise de sensibilidade paramétrica

### 5. Executar

Clique em "▶️ Executar Otimização" e aguarde os resultados.

## 📈 Visualizações Disponíveis

1. **Tabela Comparativa**: Ranking de algoritmos por múltiplas métricas
2. **Gráficos de Barras**: Comparação de Makespan, Custo, Atraso e Tempo de Execução
3. **Diagrama de Gantt**: Timeline visual da melhor solução
4. **Distribuições Monte Carlo**: Histogramas de resultados estocásticos
5. **Análise de Percentis**: Riscos em diferentes níveis de confiança
6. **Gráficos de Sensibilidade**: Impacto de variações paramétricas

## 🔬 Arquitetura do Sistema

```
production-scheduler/
├── production-data.js              # Geração de dados simulados
│   ├── ProductionDataGenerator     # Gera jobs, máquinas, restrições
│   └── ProductionDataAnalyzer      # Análise estatística dos dados
│
├── scheduler-algorithms.js         # Algoritmos de otimização
│   ├── Schedule                    # Classe base para soluções
│   ├── GeneticAlgorithm           # Implementação GA
│   ├── SimulatedAnnealing         # Implementação SA
│   └── GreedyScheduler            # Heurísticas greedy
│
├── monte-carlo-analysis.js        # Análise estocástica
│   ├── MonteCarloSimulator        # Simulação Monte Carlo
│   ├── SensitivityAnalyzer        # Análise de sensibilidade
│   └── AlgorithmComparator        # Comparação de algoritmos
│
├── production-scheduler-app.js    # Aplicação principal
│   └── ProductionSchedulerApp     # Controle da interface
│
├── production-scheduler.html      # Interface web
└── production-scheduler.css       # Estilos
```

## 🧬 Detalhes Técnicos

### Algoritmo Genético

**Representação do Cromossomo**:
- Permutação de operações (lista ordenada)
- Atribuição de máquinas (para operações com múltiplas máquinas elegíveis)

**Operadores Genéticos**:
- **Crossover**: Order Crossover (OX) para permutação + Uniforme para máquinas
- **Mutação**:
  - Swap (troca de posições)
  - Inversão de sequência
  - Mudança de máquina
- **Seleção**: Torneio de tamanho 5 com elitismo

**Parâmetros Padrão**:
- População: 100
- Gerações: 200
- Taxa de Crossover: 0.8
- Taxa de Mutação: 0.15 (adaptativa)
- Elite: 10 melhores

### Simulated Annealing

**Esquema de Resfriamento**: Geométrico com reaquecimento adaptativo

**Temperatura**:
- Inicial: 1000
- Final: 1
- Taxa de resfriamento: 0.95

**Operadores de Vizinhança**:
- Swap de operações (40%)
- Mudança de máquina (30%)
- Inserção em nova posição (20%)
- Inversão de sequência (10%)

### Monte Carlo

**Fontes de Incerteza Modeladas**:
- Tempos de processamento (distribuição normal/lognormal)
- Falhas de máquinas (distribuição exponencial)
- Defeitos de qualidade (distribuição binomial)
- Pedidos urgentes (processo de Poisson)

**Estatísticas Calculadas**:
- Média, desvio padrão, mínimo, máximo, mediana
- Coeficiente de variação
- Percentis de risco
- Probabilidades de eventos

## 📊 Exemplo de Resultados

Para um cenário com **50 jobs** e **8 máquinas**:

| Algoritmo | Makespan | Custo | Atraso | Tempo Exec. | Rank |
|-----------|----------|-------|--------|-------------|------|
| Algoritmo Genético | 847 min | R$ 12,345 | 23 min | 2,345 ms | 1º |
| Simulated Annealing | 862 min | R$ 12,890 | 31 min | 1,567 ms | 2º |
| Greedy Hybrid | 891 min | R$ 13,456 | 45 min | 45 ms | 3º |

**Monte Carlo** (500 simulações):
- Makespan: 847 ± 89 min (95% CI: 712-1021 min)
- Probabilidade de entrega no prazo: 78.4%
- Pior caso (P99): Makespan = 1,156 min

## 🎓 Aplicações

Este sistema pode ser adaptado para:

- **Manufatura**: Sequenciamento de produção em job shops
- **Logística**: Otimização de rotas e cronogramas
- **Projetos**: Gestão de recursos e tarefas
- **Saúde**: Agendamento de cirurgias e procedimentos
- **Serviços**: Alocação de equipes e recursos

## 🔧 Requisitos

- Navegador web moderno (Chrome, Firefox, Edge, Safari)
- JavaScript habilitado
- Chart.js 4.4.0 (carregado via CDN)

## 📝 Limitações Conhecidas

1. **Escalabilidade**: Algoritmos metaheurísticos podem ser lentos para problemas muito grandes (>100 jobs)
2. **Memória**: Monte Carlo com muitas simulações pode consumir bastante memória
3. **Otimalidade**: Não há garantia de solução ótima (algoritmos heurísticos)
4. **Simplificações**: Algumas restrições do mundo real podem não estar modeladas

## 🚧 Possíveis Extensões

- [ ] Algoritmo de Colônia de Formigas (ACO)
- [ ] Particle Swarm Optimization (PSO)
- [ ] NSGA-II para otimização multi-objetivo explícita
- [ ] Aprendizado por Reforço
- [ ] Integração com dados reais (API)
- [ ] Modo de otimização em tempo real
- [ ] Suporte a restrições customizadas
- [ ] Export de soluções (JSON, CSV, Excel)
- [ ] Comparação com solver comercial (Gurobi, CPLEX)

## 📚 Referências

1. **Pinedo, M. L.** (2016). *Scheduling: Theory, Algorithms, and Systems*. Springer.
2. **Goldberg, D. E.** (1989). *Genetic Algorithms in Search, Optimization, and Machine Learning*. Addison-Wesley.
3. **Kirkpatrick, S., Gelatt, C. D., & Vecchi, M. P.** (1983). Optimization by Simulated Annealing. *Science*, 220(4598), 671-680.
4. **Metropolis, N., et al.** (1953). Equation of State Calculations by Fast Computing Machines. *Journal of Chemical Physics*, 21(6), 1087-1092.

## 👨‍💻 Desenvolvimento

Sistema desenvolvido utilizando:
- JavaScript puro (ES6+)
- HTML5 & CSS3
- Chart.js para visualizações
- Arquitetura orientada a objetos
- Padrões de projeto (Strategy, Factory)

---

**Desenvolvido para demonstrar o estado da arte em algoritmos de sequenciamento de produção inteligente.**

© 2025 - Sistema de Sequenciamento de Produção Inteligente
