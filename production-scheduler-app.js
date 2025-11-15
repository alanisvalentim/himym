/**
 * APLICAÇÃO PRINCIPAL DO SISTEMA DE SEQUENCIAMENTO
 *
 * Este arquivo coordena todos os componentes e gerencia a interface
 */

class ProductionSchedulerApp {
    constructor() {
        this.productionData = null;
        this.results = null;
        this.monteCarloResults = null;
        this.sensitivityResults = null;
        this.charts = {};

        this.initializeEventListeners();
        this.log('Sistema inicializado', 'success');
    }

    // ========================================================================
    // INICIALIZAÇÃO
    // ========================================================================

    initializeEventListeners() {
        document.getElementById('generateData').addEventListener('click', () => this.generateData());
        document.getElementById('runOptimization').addEventListener('click', () => this.runOptimization());
    }

    // ========================================================================
    // GERAÇÃO DE DADOS
    // ========================================================================

    generateData() {
        this.log('Gerando dados de produção...', 'info');

        const numJobs = parseInt(document.getElementById('numJobs').value);
        const numMachines = parseInt(document.getElementById('numMachines').value);
        const scenario = document.getElementById('scenario').value;

        const generator = new ProductionDataGenerator(Date.now());

        if (scenario === 'default') {
            this.productionData = generator.generateProductionData({ numJobs, numMachines });
        } else {
            this.productionData = generator.generateScenario(scenario);
        }

        this.log(`✓ Dados gerados: ${this.productionData.jobs.length} jobs, ${this.productionData.machines.length} máquinas`, 'success');

        this.displayDataSummary();
    }

    displayDataSummary() {
        const summary = ProductionDataAnalyzer.analyze(this.productionData);
        const container = document.getElementById('dataSummaryContent');
        const section = document.getElementById('dataSummary');

        container.innerHTML = `
            <div class="summary-card">
                <h4>Total de Jobs</h4>
                <div class="value">${summary.summary.totalJobs}</div>
            </div>
            <div class="summary-card">
                <h4>Total de Operações</h4>
                <div class="value">${summary.summary.totalOperations}</div>
            </div>
            <div class="summary-card">
                <h4>Total de Máquinas</h4>
                <div class="value">${summary.summary.totalMachines}</div>
            </div>
            <div class="summary-card">
                <h4>Jobs Críticos</h4>
                <div class="value">${summary.summary.criticalJobs}</div>
            </div>
            <div class="summary-card">
                <h4>Pedidos Urgentes</h4>
                <div class="value">${summary.summary.rushOrders}</div>
            </div>
            <div class="summary-card">
                <h4>Tempo Total de Proc.</h4>
                <div class="value">${Math.round(summary.summary.totalProcessingTime)} min</div>
            </div>
            <div class="summary-card">
                <h4>Restrições de Precedência</h4>
                <div class="value">${summary.complexity.precedenceConstraints}</div>
            </div>
            <div class="summary-card">
                <h4>Makespan Estimado</h4>
                <div class="value">${Math.round(summary.estimates.estimatedMakespan)} min</div>
            </div>
        `;

        section.style.display = 'block';
    }

    // ========================================================================
    // OTIMIZAÇÃO
    // ========================================================================

    async runOptimization() {
        if (!this.productionData) {
            alert('Por favor, gere os dados primeiro!');
            return;
        }

        this.log('Iniciando otimização...', 'info');
        this.showProgress();

        // Prepara algoritmos selecionados
        const algorithms = this.getSelectedAlgorithms();

        if (algorithms.length === 0) {
            alert('Selecione pelo menos um algoritmo!');
            this.hideProgress();
            return;
        }

        // Executa comparação de algoritmos
        const comparator = new AlgorithmComparator(this.productionData);

        try {
            this.results = await comparator.compareAlgorithms(algorithms, (progress) => {
                this.updateProgress(progress);
            });

            this.log(`✓ Otimização concluída com ${algorithms.length} algoritmos`, 'success');

            // Exibe resultados
            this.displayResults();

            // Monte Carlo
            if (document.getElementById('enableMonteCarlo').checked) {
                await this.runMonteCarlo();
            }

            // Sensibilidade
            if (document.getElementById('enableSensitivity').checked) {
                await this.runSensitivityAnalysis();
            }

        } catch (error) {
            this.log(`✗ Erro durante otimização: ${error.message}`, 'error');
            console.error(error);
        } finally {
            this.hideProgress();
        }
    }

    getSelectedAlgorithms() {
        const algorithms = [];

        if (document.getElementById('algoGA').checked) {
            algorithms.push({
                name: 'Algoritmo Genético',
                type: 'genetic',
                config: {
                    populationSize: 80,
                    generations: 150,
                    crossoverRate: 0.8,
                    mutationRate: 0.15
                }
            });
        }

        if (document.getElementById('algoSA').checked) {
            algorithms.push({
                name: 'Simulated Annealing',
                type: 'simulated_annealing',
                config: {
                    initialTemp: 1000,
                    finalTemp: 1,
                    coolingRate: 0.95,
                    iterationsPerTemp: 80
                }
            });
        }

        if (document.getElementById('algoGreedy1').checked) {
            algorithms.push({
                name: 'Greedy Hybrid',
                type: 'greedy',
                heuristic: 'hybrid'
            });
        }

        if (document.getElementById('algoGreedy2').checked) {
            algorithms.push({
                name: 'Greedy EDD',
                type: 'greedy',
                heuristic: 'earliest_due_date'
            });
        }

        if (document.getElementById('algoGreedy3').checked) {
            algorithms.push({
                name: 'Greedy SPT',
                type: 'greedy',
                heuristic: 'shortest_processing'
            });
        }

        return algorithms;
    }

    // ========================================================================
    // MONTE CARLO
    // ========================================================================

    async runMonteCarlo() {
        this.log('Executando simulação Monte Carlo...', 'info');

        const bestSolution = this.results.best.objectiveValue.solution;
        const numSimulations = parseInt(document.getElementById('numSimulations').value);

        const simulator = new MonteCarloSimulator(this.productionData, bestSolution);

        this.monteCarloResults = simulator.runSimulation(numSimulations, (progress) => {
            this.updateProgressText(`Monte Carlo: ${Math.round(progress.progress)}%`);
        });

        this.log(`✓ Monte Carlo concluído: ${numSimulations} simulações`, 'success');

        this.displayMonteCarloResults();
    }

    displayMonteCarloResults() {
        const mc = this.monteCarloResults;
        const section = document.getElementById('monteCarloResults');

        // Stats de Makespan
        document.getElementById('mcMakespanStats').innerHTML = `
            <div class="mc-stat"><span class="label">Média:</span><span class="value">${mc.makespan.mean.toFixed(2)} min</span></div>
            <div class="mc-stat"><span class="label">Desvio Padrão:</span><span class="value">${mc.makespan.stdDev.toFixed(2)} min</span></div>
            <div class="mc-stat"><span class="label">Mín:</span><span class="value">${mc.makespan.min.toFixed(2)} min</span></div>
            <div class="mc-stat"><span class="label">Máx:</span><span class="value">${mc.makespan.max.toFixed(2)} min</span></div>
            <div class="mc-stat"><span class="label">Mediana:</span><span class="value">${mc.makespan.median.toFixed(2)} min</span></div>
        `;

        // Stats de Custo
        document.getElementById('mcCostStats').innerHTML = `
            <div class="mc-stat"><span class="label">Média:</span><span class="value">R$ ${mc.totalCost.mean.toFixed(2)}</span></div>
            <div class="mc-stat"><span class="label">Desvio Padrão:</span><span class="value">R$ ${mc.totalCost.stdDev.toFixed(2)}</span></div>
            <div class="mc-stat"><span class="label">Mín:</span><span class="value">R$ ${mc.totalCost.min.toFixed(2)}</span></div>
            <div class="mc-stat"><span class="label">Máx:</span><span class="value">R$ ${mc.totalCost.max.toFixed(2)}</span></div>
        `;

        // Stats de Atraso
        document.getElementById('mcDelayStats').innerHTML = `
            <div class="mc-stat"><span class="label">Média:</span><span class="value">${mc.totalDelay.mean.toFixed(2)} min</span></div>
            <div class="mc-stat"><span class="label">Desvio Padrão:</span><span class="value">${mc.totalDelay.stdDev.toFixed(2)} min</span></div>
            <div class="mc-stat"><span class="label">Mín:</span><span class="value">${mc.totalDelay.min.toFixed(2)} min</span></div>
            <div class="mc-stat"><span class="label">Máx:</span><span class="value">${mc.totalDelay.max.toFixed(2)} min</span></div>
        `;

        // Confiabilidade
        document.getElementById('mcReliability').innerHTML = `
            <div class="mc-stat"><span class="label">Prob. no Prazo:</span><span class="value">${(mc.reliability.probabilityOnTime * 100).toFixed(1)}%</span></div>
            <div class="mc-stat"><span class="label">Prob. no Orçamento:</span><span class="value">${(mc.reliability.probabilityWithinBudget * 100).toFixed(1)}%</span></div>
            <div class="mc-stat"><span class="label">Média de Falhas:</span><span class="value">${mc.reliability.avgFailures.toFixed(2)}</span></div>
            <div class="mc-stat"><span class="label">Média de Problemas:</span><span class="value">${mc.reliability.avgQualityIssues.toFixed(2)}</span></div>
        `;

        // Gráficos
        this.createMonteCarloCharts(mc);

        section.style.display = 'block';
    }

    createMonteCarloCharts(mc) {
        // Distribuição de Makespan
        const makespanPercentiles = Object.values(mc.percentiles.makespan);
        this.createChart('mcMakespanDistChart', {
            type: 'bar',
            data: {
                labels: ['P10', 'P25', 'P50', 'P75', 'P90', 'P95', 'P99'],
                datasets: [{
                    label: 'Makespan (min)',
                    data: makespanPercentiles,
                    backgroundColor: 'rgba(102, 126, 234, 0.7)',
                    borderColor: 'rgba(102, 126, 234, 1)',
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: { display: false }
                }
            }
        });

        // Distribuição de Custos
        const costPercentiles = Object.values(mc.percentiles.totalCost);
        this.createChart('mcCostDistChart', {
            type: 'bar',
            data: {
                labels: ['P10', 'P25', 'P50', 'P75', 'P90', 'P95', 'P99'],
                datasets: [{
                    label: 'Custo Total (R$)',
                    data: costPercentiles,
                    backgroundColor: 'rgba(245, 87, 108, 0.7)',
                    borderColor: 'rgba(245, 87, 108, 1)',
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: { display: false }
                }
            }
        });

        // Percentis de Risco
        this.createChart('mcPercentilesChart', {
            type: 'line',
            data: {
                labels: ['P10', 'P25', 'P50', 'P75', 'P90', 'P95', 'P99'],
                datasets: [
                    {
                        label: 'Makespan',
                        data: makespanPercentiles,
                        borderColor: 'rgba(102, 126, 234, 1)',
                        backgroundColor: 'rgba(102, 126, 234, 0.2)',
                        fill: true
                    },
                    {
                        label: 'Custo (escala 1:10)',
                        data: costPercentiles.map(v => v / 10),
                        borderColor: 'rgba(245, 87, 108, 1)',
                        backgroundColor: 'rgba(245, 87, 108, 0.2)',
                        fill: true
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true
            }
        });

        // Cenários Melhor/Pior Caso
        this.createChart('mcScenariosChart', {
            type: 'bar',
            data: {
                labels: ['Makespan', 'Custo Total', 'Atraso Total'],
                datasets: [
                    {
                        label: 'Melhor Caso',
                        data: [
                            mc.bestCase.makespan,
                            mc.bestCase.totalCost / 10,
                            mc.bestCase.totalDelay
                        ],
                        backgroundColor: 'rgba(39, 174, 96, 0.7)'
                    },
                    {
                        label: 'Caso Médio',
                        data: [
                            mc.makespan.mean,
                            mc.totalCost.mean / 10,
                            mc.totalDelay.mean
                        ],
                        backgroundColor: 'rgba(52, 152, 219, 0.7)'
                    },
                    {
                        label: 'Pior Caso',
                        data: [
                            mc.worstCase.makespan,
                            mc.worstCase.totalCost / 10,
                            mc.worstCase.totalDelay
                        ],
                        backgroundColor: 'rgba(231, 76, 60, 0.7)'
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true
            }
        });
    }

    // ========================================================================
    // ANÁLISE DE SENSIBILIDADE
    // ========================================================================

    async runSensitivityAnalysis() {
        this.log('Executando análise de sensibilidade...', 'info');

        const bestSolution = this.results.best.objectiveValue.solution;
        const analyzer = new SensitivityAnalyzer(this.productionData);

        this.sensitivityResults = analyzer.analyze(bestSolution);

        this.log('✓ Análise de sensibilidade concluída', 'success');

        this.displaySensitivityResults();
    }

    displaySensitivityResults() {
        const section = document.getElementById('sensitivityResults');

        // Gráfico de sensibilidade ao tempo de processamento
        const procTime = this.sensitivityResults.processingTime;
        this.createSensitivityChart('sensProcessingTimeChart', procTime, 'Tempo de Processamento');

        // Gráfico de sensibilidade ao due date
        const dueDate = this.sensitivityResults.dueDate;
        this.createSensitivityChart('sensDueDateChart', dueDate, 'Prazo de Entrega');

        // Gráfico de sensibilidade à eficiência
        const efficiency = this.sensitivityResults.machineEfficiency;
        this.createSensitivityChart('sensEfficiencyChart', efficiency, 'Eficiência das Máquinas');

        section.style.display = 'block';
    }

    createSensitivityChart(canvasId, data, title) {
        const variations = data.variations.map(v => `${(v.variation * 100).toFixed(0)}%`);
        const makespan = data.variations.map(v => v.makespan);
        const cost = data.variations.map(v => v.totalCost / 10);
        const delay = data.variations.map(v => v.totalDelay);

        this.createChart(canvasId, {
            type: 'line',
            data: {
                labels: variations,
                datasets: [
                    {
                        label: 'Makespan (min)',
                        data: makespan,
                        borderColor: 'rgba(102, 126, 234, 1)',
                        backgroundColor: 'rgba(102, 126, 234, 0.2)',
                        fill: false
                    },
                    {
                        label: 'Custo (R$ / 10)',
                        data: cost,
                        borderColor: 'rgba(245, 87, 108, 1)',
                        backgroundColor: 'rgba(245, 87, 108, 0.2)',
                        fill: false
                    },
                    {
                        label: 'Atraso (min)',
                        data: delay,
                        borderColor: 'rgba(243, 156, 18, 1)',
                        backgroundColor: 'rgba(243, 156, 18, 0.2)',
                        fill: false
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    title: {
                        display: true,
                        text: `Variação em ${title}`
                    }
                }
            }
        });
    }

    // ========================================================================
    // EXIBIÇÃO DE RESULTADOS
    // ========================================================================

    displayResults() {
        this.displayResultsTable();
        this.displayComparisonCharts();
        this.displayBestSolution();
        this.displayGanttChart();

        document.getElementById('results').style.display = 'block';
    }

    displayResultsTable() {
        const tbody = document.getElementById('resultsTableBody');
        tbody.innerHTML = '';

        this.results.rankings.forEach((rank, index) => {
            const result = this.results.results.find(r => r.algorithm === rank.algorithm);
            const row = document.createElement('tr');

            if (index === 0) row.classList.add('rank-1');
            else if (index === 1) row.classList.add('rank-2');
            else if (index === 2) row.classList.add('rank-3');

            row.innerHTML = `
                <td>${rank.rank}º</td>
                <td>${result.algorithm}</td>
                <td>${result.metrics.makespan.toFixed(2)}</td>
                <td>R$ ${result.metrics.totalCost.toFixed(2)}</td>
                <td>${result.metrics.totalDelay.toFixed(2)}</td>
                <td>${(result.metrics.avgUtilization * 100).toFixed(2)}%</td>
                <td>${result.executionTime.toFixed(2)}</td>
                <td>${rank.score.toFixed(4)}</td>
            `;

            tbody.appendChild(row);
        });
    }

    displayComparisonCharts() {
        const algorithms = this.results.results.map(r => r.algorithm);
        const makespan = this.results.results.map(r => r.metrics.makespan);
        const cost = this.results.results.map(r => r.metrics.totalCost);
        const delay = this.results.results.map(r => r.metrics.totalDelay);
        const execTime = this.results.results.map(r => r.executionTime);

        // Makespan Chart
        this.createChart('makespanChart', {
            type: 'bar',
            data: {
                labels: algorithms,
                datasets: [{
                    label: 'Makespan (min)',
                    data: makespan,
                    backgroundColor: 'rgba(102, 126, 234, 0.7)',
                    borderColor: 'rgba(102, 126, 234, 1)',
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: { display: false }
                }
            }
        });

        // Cost Chart
        this.createChart('costChart', {
            type: 'bar',
            data: {
                labels: algorithms,
                datasets: [{
                    label: 'Custo Total (R$)',
                    data: cost,
                    backgroundColor: 'rgba(245, 87, 108, 0.7)',
                    borderColor: 'rgba(245, 87, 108, 1)',
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: { display: false }
                }
            }
        });

        // Delay Chart
        this.createChart('delayChart', {
            type: 'bar',
            data: {
                labels: algorithms,
                datasets: [{
                    label: 'Atraso Total (min)',
                    data: delay,
                    backgroundColor: 'rgba(243, 156, 18, 0.7)',
                    borderColor: 'rgba(243, 156, 18, 1)',
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: { display: false }
                }
            }
        });

        // Execution Time Chart
        this.createChart('executionTimeChart', {
            type: 'bar',
            data: {
                labels: algorithms,
                datasets: [{
                    label: 'Tempo de Execução (ms)',
                    data: execTime,
                    backgroundColor: 'rgba(39, 174, 96, 0.7)',
                    borderColor: 'rgba(39, 174, 96, 1)',
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: { display: false }
                }
            }
        });
    }

    displayBestSolution() {
        const best = this.results.best.objectiveValue;
        const container = document.getElementById('bestSolutionDetails');

        container.innerHTML = `
            <div class="best-solution-grid">
                <div class="metric-card">
                    <div class="label">Algoritmo</div>
                    <div class="value">${best.algorithm}</div>
                </div>
                <div class="metric-card">
                    <div class="label">Makespan</div>
                    <div class="value">${best.metrics.makespan.toFixed(2)} min</div>
                </div>
                <div class="metric-card">
                    <div class="label">Custo Total</div>
                    <div class="value">R$ ${best.metrics.totalCost.toFixed(2)}</div>
                </div>
                <div class="metric-card">
                    <div class="label">Atraso Total</div>
                    <div class="value">${best.metrics.totalDelay.toFixed(2)} min</div>
                </div>
                <div class="metric-card">
                    <div class="label">Utilização Média</div>
                    <div class="value">${(best.metrics.avgUtilization * 100).toFixed(2)}%</div>
                </div>
                <div class="metric-card">
                    <div class="label">Violações</div>
                    <div class="value">${best.metrics.constraintViolations}</div>
                </div>
            </div>
        `;
    }

    displayGanttChart() {
        const best = this.results.best.objectiveValue.solution;
        const container = document.getElementById('ganttChart');
        container.innerHTML = '';

        const makespan = best.calculateMakespan();
        const colors = this.generateColors(this.productionData.jobs.length);

        // Cria uma linha para cada máquina
        this.productionData.machines.forEach(machine => {
            const row = document.createElement('div');
            row.className = 'gantt-row';

            const label = document.createElement('div');
            label.className = 'gantt-label';
            label.textContent = machine.id;

            const timeline = document.createElement('div');
            timeline.className = 'gantt-timeline';

            // Adiciona barras para operações nesta máquina
            const operations = best.schedule.filter(s => s.machine === machine.id);
            operations.forEach(op => {
                const bar = document.createElement('div');
                bar.className = 'gantt-bar';

                const jobIndex = this.productionData.jobs.findIndex(j => j.id === op.jobId);
                bar.style.backgroundColor = colors[jobIndex];
                bar.style.left = `${(op.startTime / makespan) * 100}%`;
                bar.style.width = `${((op.endTime - op.startTime) / makespan) * 100}%`;
                bar.textContent = op.jobId;
                bar.title = `${op.jobId} - ${op.operation}\nInício: ${op.startTime.toFixed(0)}\nFim: ${op.endTime.toFixed(0)}`;

                timeline.appendChild(bar);
            });

            row.appendChild(label);
            row.appendChild(timeline);
            container.appendChild(row);
        });
    }

    // ========================================================================
    // UTILIDADES
    // ========================================================================

    createChart(canvasId, config) {
        const ctx = document.getElementById(canvasId);
        if (!ctx) return;

        // Destroi gráfico anterior se existir
        if (this.charts[canvasId]) {
            this.charts[canvasId].destroy();
        }

        this.charts[canvasId] = new Chart(ctx, config);
    }

    generateColors(count) {
        const colors = [];
        for (let i = 0; i < count; i++) {
            const hue = (i * 360 / count) % 360;
            colors.push(`hsl(${hue}, 70%, 60%)`);
        }
        return colors;
    }

    showProgress() {
        document.getElementById('progressSection').style.display = 'block';
        this.updateProgress({ progress: 0 });
    }

    hideProgress() {
        document.getElementById('progressSection').style.display = 'none';
    }

    updateProgress(data) {
        const bar = document.getElementById('progressBar');
        const text = document.getElementById('progressText');

        const progress = Math.min(100, Math.max(0, data.progress || 0));
        bar.style.width = `${progress}%`;

        let message = `Progresso: ${progress.toFixed(1)}%`;
        if (data.algorithm) {
            message += ` - ${data.algorithm}`;
        }
        if (data.generation !== undefined) {
            message += ` (Geração ${data.generation})`;
        }

        text.textContent = message;
    }

    updateProgressText(text) {
        document.getElementById('progressText').textContent = text;
    }

    log(message, type = 'info') {
        const container = document.getElementById('logsContainer');
        const entry = document.createElement('div');
        entry.className = `log-entry ${type}`;

        const time = new Date().toLocaleTimeString();
        entry.innerHTML = `<span class="log-time">[${time}]</span> ${message}`;

        container.appendChild(entry);
        container.scrollTop = container.scrollHeight;

        console.log(`[${type.toUpperCase()}] ${message}`);
    }
}

// Inicializa a aplicação quando o DOM estiver pronto
document.addEventListener('DOMContentLoaded', () => {
    window.app = new ProductionSchedulerApp();
});
