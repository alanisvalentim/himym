/**
 * SIMULAÇÃO MONTE CARLO E ANÁLISE COMPARATIVA
 *
 * Este módulo implementa:
 * 1. Simulação Monte Carlo para análise de incerteza
 * 2. Análise de sensibilidade
 * 3. Comparação de algoritmos
 * 4. Análise estatística avançada
 */

// ============================================================================
// SIMULAÇÃO MONTE CARLO
// ============================================================================

class MonteCarloSimulator {
    constructor(productionData, schedule) {
        this.data = productionData;
        this.baseSchedule = schedule;
        this.uncertainties = productionData.uncertainties;
    }

    /**
     * Executa múltiplas simulações com variações nos parâmetros
     */
    runSimulation(numSimulations = 1000, callback) {
        console.log(`🎲 Iniciando ${numSimulations} simulações Monte Carlo...`);

        const results = [];

        for (let i = 0; i < numSimulations; i++) {
            const scenario = this.generateScenario();
            const metrics = this.evaluateScenario(scenario);
            results.push(metrics);

            if (callback && i % 100 === 0) {
                callback({
                    progress: ((i + 1) / numSimulations) * 100,
                    currentSimulation: i + 1
                });
            }
        }

        return this.analyzeResults(results);
    }

    /**
     * Gera um cenário com variações aleatórias
     */
    generateScenario() {
        const scenario = {
            processingTimes: {},
            machineFailures: [],
            qualityIssues: [],
            rushOrders: [],
            delays: {}
        };

        // Varia tempos de processamento
        this.baseSchedule.schedule.forEach(item => {
            const opUncertainty = this.findOperationUncertainty(item.operation);
            if (opUncertainty) {
                const variation = this.sampleDistribution(
                    opUncertainty.meanTime,
                    opUncertainty.stdDev,
                    opUncertainty.distribution
                );
                scenario.processingTimes[item.operation] = variation;
            }
        });

        // Simula falhas de máquina
        if (this.uncertainties.machineFailureRates) {
            const { meanTimeBetweenFailures, meanTimeToRepair } = this.uncertainties.machineFailureRates;

            this.data.machines.forEach(machine => {
                if (Math.random() < 1 / meanTimeBetweenFailures * this.baseSchedule.calculateMakespan()) {
                    scenario.machineFailures.push({
                        machineId: machine.id,
                        occurTime: Math.random() * this.baseSchedule.calculateMakespan(),
                        repairTime: this.sampleExponential(meanTimeToRepair)
                    });
                }
            });
        }

        // Simula problemas de qualidade
        if (this.uncertainties.qualityIssues) {
            this.baseSchedule.schedule.forEach(item => {
                if (Math.random() < this.uncertainties.qualityIssues.defectRate) {
                    scenario.qualityIssues.push({
                        operation: item.operation,
                        reworkTime: item.processingTime * this.uncertainties.qualityIssues.reworkTime
                    });
                }
            });
        }

        // Simula pedidos urgentes
        if (this.uncertainties.demandVariability) {
            const { rushOrderProbability } = this.uncertainties.demandVariability;
            this.data.jobs.forEach(job => {
                if (Math.random() < rushOrderProbability && !job.rushOrder) {
                    scenario.rushOrders.push(job.id);
                }
            });
        }

        return scenario;
    }

    /**
     * Avalia um cenário específico
     */
    evaluateScenario(scenario) {
        let totalDelay = 0;
        let totalCost = 0;
        let makespan = this.baseSchedule.calculateMakespan();

        // Aplica variações de tempo de processamento
        Object.entries(scenario.processingTimes).forEach(([opId, newTime]) => {
            const original = this.baseSchedule.schedule.find(s => s.operation === opId);
            if (original) {
                const delta = newTime - original.processingTime;
                makespan += delta * 0.5; // Aproximação
                totalCost += delta * 0.1; // Custo adicional
            }
        });

        // Aplica falhas de máquina
        scenario.machineFailures.forEach(failure => {
            makespan += failure.repairTime;
            totalCost += failure.repairTime * 5; // Custo de parada
        });

        // Aplica problemas de qualidade
        scenario.qualityIssues.forEach(issue => {
            makespan += issue.reworkTime;
            totalCost += issue.reworkTime * 2;
        });

        // Calcula atrasos
        this.data.jobs.forEach(job => {
            const completion = this.baseSchedule.jobCompletion[job.id] || 0;
            const adjustedCompletion = completion + (makespan - this.baseSchedule.calculateMakespan());

            if (adjustedCompletion > job.dueDate) {
                const delay = adjustedCompletion - job.dueDate;
                totalDelay += delay;
                totalCost += delay * job.penaltyCost;
            }
        });

        return {
            makespan,
            totalDelay,
            totalCost,
            numFailures: scenario.machineFailures.length,
            numQualityIssues: scenario.qualityIssues.length,
            numRushOrders: scenario.rushOrders.length
        };
    }

    /**
     * Analisa os resultados das simulações
     */
    analyzeResults(results) {
        const analysis = {
            makespan: this.computeStatistics(results.map(r => r.makespan)),
            totalDelay: this.computeStatistics(results.map(r => r.totalDelay)),
            totalCost: this.computeStatistics(results.map(r => r.totalCost)),
            reliability: {
                probabilityOnTime: results.filter(r => r.totalDelay === 0).length / results.length,
                probabilityWithinBudget: results.filter(r => r.totalCost < this.baseSchedule.metrics.totalCost * 1.2).length / results.length,
                avgFailures: results.reduce((sum, r) => sum + r.numFailures, 0) / results.length,
                avgQualityIssues: results.reduce((sum, r) => sum + r.numQualityIssues, 0) / results.length
            },
            percentiles: {
                makespan: this.computePercentiles(results.map(r => r.makespan), [10, 25, 50, 75, 90, 95, 99]),
                totalCost: this.computePercentiles(results.map(r => r.totalCost), [10, 25, 50, 75, 90, 95, 99]),
                totalDelay: this.computePercentiles(results.map(r => r.totalDelay), [10, 25, 50, 75, 90, 95, 99])
            },
            worstCase: {
                makespan: Math.max(...results.map(r => r.makespan)),
                totalCost: Math.max(...results.map(r => r.totalCost)),
                totalDelay: Math.max(...results.map(r => r.totalDelay))
            },
            bestCase: {
                makespan: Math.min(...results.map(r => r.makespan)),
                totalCost: Math.min(...results.map(r => r.totalCost)),
                totalDelay: Math.min(...results.map(r => r.totalDelay))
            }
        };

        return analysis;
    }

    computeStatistics(values) {
        const sorted = [...values].sort((a, b) => a - b);
        const n = sorted.length;

        const mean = values.reduce((sum, v) => sum + v, 0) / n;
        const variance = values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / n;
        const stdDev = Math.sqrt(variance);

        return {
            mean,
            stdDev,
            min: sorted[0],
            max: sorted[n - 1],
            median: sorted[Math.floor(n / 2)],
            coefficientOfVariation: stdDev / mean
        };
    }

    computePercentiles(values, percentiles) {
        const sorted = [...values].sort((a, b) => a - b);
        const result = {};

        percentiles.forEach(p => {
            const index = Math.ceil((p / 100) * sorted.length) - 1;
            result[`p${p}`] = sorted[Math.max(0, index)];
        });

        return result;
    }

    findOperationUncertainty(operationId) {
        if (!this.uncertainties.processingTimeVariance) return null;

        for (const jobVariance of this.uncertainties.processingTimeVariance) {
            const opVariance = jobVariance.operations.find(o => o.operationId === operationId);
            if (opVariance) return opVariance;
        }

        return null;
    }

    sampleDistribution(mean, stdDev, distribution = 'normal') {
        if (distribution === 'normal') {
            return this.sampleNormal(mean, stdDev);
        } else if (distribution === 'lognormal') {
            return this.sampleLogNormal(mean, stdDev);
        } else {
            return mean;
        }
    }

    sampleNormal(mean, stdDev) {
        // Box-Muller transform
        const u1 = Math.random();
        const u2 = Math.random();
        const z0 = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
        return mean + z0 * stdDev;
    }

    sampleLogNormal(mean, stdDev) {
        const normal = this.sampleNormal(0, 1);
        const mu = Math.log(mean * mean / Math.sqrt(stdDev * stdDev + mean * mean));
        const sigma = Math.sqrt(Math.log(1 + (stdDev * stdDev) / (mean * mean)));
        return Math.exp(mu + sigma * normal);
    }

    sampleExponential(mean) {
        return -mean * Math.log(Math.random());
    }
}

// ============================================================================
// ANÁLISE DE SENSIBILIDADE
// ============================================================================

class SensitivityAnalyzer {
    constructor(productionData) {
        this.data = productionData;
    }

    /**
     * Analisa sensibilidade a variações nos parâmetros
     */
    analyze(baseSchedule, parameters = ['processingTime', 'dueDate', 'machineEfficiency']) {
        const results = {};

        parameters.forEach(param => {
            console.log(`📊 Analisando sensibilidade: ${param}`);
            results[param] = this.analyzeParameter(baseSchedule, param);
        });

        return results;
    }

    analyzeParameter(baseSchedule, parameter) {
        const variations = [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3]; // -30% a +30%
        const results = [];

        variations.forEach(variation => {
            const modifiedData = this.applyVariation(parameter, variation);
            // Aqui você recalcularia o schedule com os dados modificados
            // Por simplicidade, vamos apenas estimar o impacto

            const impact = this.estimateImpact(baseSchedule, parameter, variation);
            results.push({
                variation,
                makespan: baseSchedule.calculateMakespan() * (1 + impact.makespanChange),
                totalCost: baseSchedule.metrics.totalCost * (1 + impact.costChange),
                totalDelay: baseSchedule.metrics.totalDelay * (1 + impact.delayChange)
            });
        });

        return {
            variations: results,
            elasticity: this.calculateElasticity(results)
        };
    }

    applyVariation(parameter, variation) {
        // Cria cópia dos dados com variação aplicada
        const modified = JSON.parse(JSON.stringify(this.data));

        if (parameter === 'processingTime') {
            modified.jobs.forEach(job => {
                job.operations.forEach(op => {
                    op.processingTime *= (1 + variation);
                });
            });
        } else if (parameter === 'dueDate') {
            modified.jobs.forEach(job => {
                job.dueDate *= (1 + variation);
            });
        } else if (parameter === 'machineEfficiency') {
            modified.machines.forEach(machine => {
                machine.efficiency *= (1 + variation);
            });
        }

        return modified;
    }

    estimateImpact(baseSchedule, parameter, variation) {
        // Estimativas simplificadas de impacto
        const impacts = {
            processingTime: {
                makespanChange: variation * 0.8,
                costChange: variation * 0.5,
                delayChange: variation * 1.2
            },
            dueDate: {
                makespanChange: 0,
                costChange: -variation * 0.3,
                delayChange: -variation * 2.0
            },
            machineEfficiency: {
                makespanChange: -variation * 0.6,
                costChange: -variation * 0.4,
                delayChange: -variation * 0.8
            }
        };

        return impacts[parameter] || { makespanChange: 0, costChange: 0, delayChange: 0 };
    }

    calculateElasticity(results) {
        // Calcula elasticidade (variação % output / variação % input)
        if (results.length < 2) return 0;

        const baseline = results.find(r => r.variation === 0);
        if (!baseline) return 0;

        const positive = results.find(r => r.variation > 0);
        if (!positive) return 0;

        const makespanElasticity = ((positive.makespan - baseline.makespan) / baseline.makespan) /
            positive.variation;

        return {
            makespan: makespanElasticity,
            cost: ((positive.totalCost - baseline.totalCost) / baseline.totalCost) / positive.variation,
            delay: baseline.totalDelay > 0 ?
                ((positive.totalDelay - baseline.totalDelay) / baseline.totalDelay) / positive.variation : 0
        };
    }
}

// ============================================================================
// COMPARADOR DE ALGORITMOS
// ============================================================================

class AlgorithmComparator {
    constructor(productionData) {
        this.data = productionData;
        this.results = [];
    }

    /**
     * Compara múltiplos algoritmos
     */
    async compareAlgorithms(algorithms, callback) {
        console.log('🏁 Iniciando comparação de algoritmos...');

        this.results = [];

        for (let i = 0; i < algorithms.length; i++) {
            const algo = algorithms[i];
            console.log(`Executando: ${algo.name}`);

            const startTime = performance.now();

            let solution;
            try {
                solution = await this.runAlgorithm(algo, (progress) => {
                    if (callback) {
                        callback({
                            algorithm: algo.name,
                            progress: progress.progress || 0,
                            currentAlgorithm: i + 1,
                            totalAlgorithms: algorithms.length
                        });
                    }
                });
            } catch (error) {
                console.error(`Erro em ${algo.name}:`, error);
                continue;
            }

            const endTime = performance.now();
            const executionTime = endTime - startTime;

            solution.calculateMetrics(this.data.constraints, this.data.resources);

            this.results.push({
                algorithm: algo.name,
                solution,
                metrics: solution.metrics,
                executionTime,
                config: algo.config
            });
        }

        return this.analyzeComparison();
    }

    async runAlgorithm(algo, callback) {
        return new Promise((resolve) => {
            setTimeout(() => {
                let solution;

                if (algo.type === 'genetic') {
                    const ga = new GeneticAlgorithm(this.data, algo.config);
                    solution = ga.solve(callback);
                } else if (algo.type === 'simulated_annealing') {
                    const sa = new SimulatedAnnealing(this.data, algo.config);
                    solution = sa.solve(callback);
                } else if (algo.type === 'greedy') {
                    const greedy = new GreedyScheduler(this.data);
                    solution = greedy.schedule(algo.heuristic || 'hybrid');
                }

                resolve(solution);
            }, 10);
        });
    }

    analyzeComparison() {
        if (this.results.length === 0) {
            return { error: 'Nenhum resultado disponível' };
        }

        // Encontra o melhor em cada métrica
        const best = {
            makespan: this.results.reduce((best, r) =>
                r.metrics.makespan < best.metrics.makespan ? r : best
            ),
            totalCost: this.results.reduce((best, r) =>
                r.metrics.totalCost < best.metrics.totalCost ? r : best
            ),
            totalDelay: this.results.reduce((best, r) =>
                r.metrics.totalDelay < best.metrics.totalDelay ? r : best
            ),
            executionTime: this.results.reduce((best, r) =>
                r.executionTime < best.executionTime ? r : best
            ),
            objectiveValue: this.results.reduce((best, r) =>
                r.metrics.objectiveValue < best.metrics.objectiveValue ? r : best
            )
        };

        // Normaliza métricas para comparação
        const normalized = this.normalizeResults();

        // Calcula ranking
        const rankings = this.calculateRankings(normalized);

        return {
            results: this.results,
            best,
            normalized,
            rankings,
            summary: this.generateSummary()
        };
    }

    normalizeResults() {
        const metrics = ['makespan', 'totalCost', 'totalDelay', 'tardiness', 'executionTime'];
        const normalized = [];

        this.results.forEach(result => {
            const norm = { algorithm: result.algorithm };

            metrics.forEach(metric => {
                const values = this.results.map(r =>
                    metric === 'executionTime' ? r.executionTime : r.metrics[metric]
                );
                const min = Math.min(...values);
                const max = Math.max(...values);

                const value = metric === 'executionTime' ? result.executionTime : result.metrics[metric];
                norm[metric] = max > min ? (value - min) / (max - min) : 0;
            });

            normalized.push(norm);
        });

        return normalized;
    }

    calculateRankings(normalized) {
        const scores = normalized.map(n => {
            // Score composto (menor é melhor)
            const score = (
                n.makespan * 0.25 +
                n.totalCost * 0.25 +
                n.totalDelay * 0.25 +
                n.tardiness * 0.15 +
                n.executionTime * 0.10
            );

            return {
                algorithm: n.algorithm,
                score
            };
        });

        scores.sort((a, b) => a.score - b.score);

        return scores.map((s, index) => ({
            rank: index + 1,
            algorithm: s.algorithm,
            score: s.score
        }));
    }

    generateSummary() {
        const summary = {
            totalAlgorithms: this.results.length,
            avgExecutionTime: this.results.reduce((sum, r) => sum + r.executionTime, 0) / this.results.length,
            makespanRange: {
                min: Math.min(...this.results.map(r => r.metrics.makespan)),
                max: Math.max(...this.results.map(r => r.metrics.makespan))
            },
            costRange: {
                min: Math.min(...this.results.map(r => r.metrics.totalCost)),
                max: Math.max(...this.results.map(r => r.metrics.totalCost))
            }
        };

        return summary;
    }

    /**
     * Gera relatório detalhado em texto
     */
    generateReport() {
        let report = '=== RELATÓRIO DE COMPARAÇÃO DE ALGORITMOS ===\n\n';

        this.results.forEach((result, index) => {
            report += `${index + 1}. ${result.algorithm}\n`;
            report += `   Makespan: ${result.metrics.makespan.toFixed(2)} min\n`;
            report += `   Custo Total: R$ ${result.metrics.totalCost.toFixed(2)}\n`;
            report += `   Atraso Total: ${result.metrics.totalDelay.toFixed(2)} min\n`;
            report += `   Tempo de Execução: ${result.executionTime.toFixed(2)} ms\n`;
            report += `   Utilização Média: ${(result.metrics.avgUtilization * 100).toFixed(2)}%\n`;
            report += '\n';
        });

        const comparison = this.analyzeComparison();
        report += '\n=== MELHORES ALGORITMOS POR MÉTRICA ===\n';
        report += `Makespan: ${comparison.best.makespan.algorithm}\n`;
        report += `Custo: ${comparison.best.totalCost.algorithm}\n`;
        report += `Atraso: ${comparison.best.totalDelay.algorithm}\n`;
        report += `Velocidade: ${comparison.best.executionTime.algorithm}\n`;
        report += `Objetivo Geral: ${comparison.best.objectiveValue.algorithm}\n`;

        report += '\n=== RANKING GERAL ===\n';
        comparison.rankings.forEach(rank => {
            report += `${rank.rank}º: ${rank.algorithm} (score: ${rank.score.toFixed(4)})\n`;
        });

        return report;
    }
}

// ============================================================================
// EXPORTAÇÃO
// ============================================================================

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        MonteCarloSimulator,
        SensitivityAnalyzer,
        AlgorithmComparator
    };
}
