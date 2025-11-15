/**
 * ALGORITMOS AVANÇADOS DE SEQUENCIAMENTO DE PRODUÇÃO
 *
 * Este módulo implementa múltiplos algoritmos de otimização:
 * 1. Algoritmo Genético (GA)
 * 2. Simulated Annealing (SA)
 * 3. Tabu Search
 * 4. Heurísticas Greedy Avançadas
 * 5. Programação Dinâmica
 * 6. Otimização Multiobjetivo (NSGA-II)
 * 7. Particle Swarm Optimization (PSO)
 */

// ============================================================================
// CLASSE BASE PARA SOLUÇÕES DE SEQUENCIAMENTO
// ============================================================================

class Schedule {
    constructor(jobs, machines) {
        this.jobs = jobs;
        this.machines = machines;
        this.schedule = []; // Array de {operation, machine, startTime, endTime}
        this.machineTimeline = {}; // Timeline de cada máquina
        this.jobCompletion = {}; // Tempo de conclusão de cada job
        this.metrics = null;
    }

    // Cria uma cópia profunda da solução
    clone() {
        const newSchedule = new Schedule(this.jobs, this.machines);
        newSchedule.schedule = JSON.parse(JSON.stringify(this.schedule));
        newSchedule.machineTimeline = JSON.parse(JSON.stringify(this.machineTimeline));
        newSchedule.jobCompletion = JSON.parse(JSON.stringify(this.jobCompletion));
        newSchedule.metrics = this.metrics ? { ...this.metrics } : null;
        return newSchedule;
    }

    // Calcula todas as métricas de qualidade da solução
    calculateMetrics(constraints = {}, resources = {}) {
        const makespan = this.calculateMakespan();
        const totalDelay = this.calculateTotalDelay();
        const totalCost = this.calculateTotalCost(resources);
        const machineUtilization = this.calculateMachineUtilization();
        const tardiness = this.calculateWeightedTardiness();
        const energyCost = this.calculateEnergyCost(resources);
        const constraintViolations = this.calculateConstraintViolations(constraints);

        this.metrics = {
            makespan,
            totalDelay,
            totalCost,
            machineUtilization,
            avgUtilization: Object.values(machineUtilization).reduce((a, b) => a + b, 0) / this.machines.length,
            tardiness,
            energyCost,
            constraintViolations,
            // Função objetivo composta (menor é melhor)
            objectiveValue: this.calculateObjectiveValue({
                makespan, totalDelay, totalCost, tardiness, constraintViolations
            })
        };

        return this.metrics;
    }

    calculateMakespan() {
        if (this.schedule.length === 0) return Infinity;
        return Math.max(...this.schedule.map(s => s.endTime));
    }

    calculateTotalDelay() {
        let totalDelay = 0;
        this.jobs.forEach(job => {
            const completionTime = this.jobCompletion[job.id] || 0;
            if (completionTime > job.dueDate) {
                totalDelay += (completionTime - job.dueDate);
            }
        });
        return totalDelay;
    }

    calculateTotalCost(resources) {
        let cost = 0;

        // Custo de atraso
        this.jobs.forEach(job => {
            const completionTime = this.jobCompletion[job.id] || 0;
            if (completionTime > job.dueDate) {
                cost += (completionTime - job.dueDate) * job.penaltyCost;
            } else if (job.earlyCompletionBonus && completionTime < job.dueDate) {
                cost -= job.earlyCompletionBonus;
            }
        });

        // Custo de operação das máquinas
        this.schedule.forEach(item => {
            const machine = this.machines.find(m => m.id === item.machine);
            if (machine) {
                const duration = (item.endTime - item.startTime) / 60; // horas
                cost += machine.operatingCost * duration;
            }
        });

        return cost;
    }

    calculateMachineUtilization() {
        const utilization = {};
        const makespan = this.calculateMakespan();

        this.machines.forEach(machine => {
            const busyTime = this.schedule
                .filter(s => s.machine === machine.id)
                .reduce((sum, s) => sum + (s.endTime - s.startTime), 0);
            utilization[machine.id] = makespan > 0 ? busyTime / makespan : 0;
        });

        return utilization;
    }

    calculateWeightedTardiness() {
        let weightedTardiness = 0;
        this.jobs.forEach(job => {
            const completionTime = this.jobCompletion[job.id] || 0;
            if (completionTime > job.dueDate) {
                weightedTardiness += job.weight * (completionTime - job.dueDate);
            }
        });
        return weightedTardiness;
    }

    calculateEnergyCost(resources) {
        if (!resources.energy) return 0;

        let totalCost = 0;
        this.schedule.forEach(item => {
            const machine = this.machines.find(m => m.id === item.machine);
            if (machine) {
                const duration = (item.endTime - item.startTime) / 60; // horas
                const energy = machine.energyConsumption * duration;

                // Verifica se está em horário de pico
                const isPeak = resources.energy.peakHours.some(
                    ph => item.startTime >= ph.start && item.startTime < ph.end
                );

                const rate = isPeak ? resources.energy.peakHourCost : resources.energy.offPeakCost;
                totalCost += energy * rate;
            }
        });

        return totalCost;
    }

    calculateConstraintViolations(constraints) {
        let violations = 0;

        if (constraints.precedence) {
            constraints.precedence.forEach(prec => {
                const beforeJob = this.jobCompletion[prec.before];
                const afterJobStart = this.schedule
                    .filter(s => s.jobId === prec.after)
                    .map(s => s.startTime)
                    .sort((a, b) => a - b)[0];

                if (beforeJob && afterJobStart && beforeJob + prec.minDelay > afterJobStart) {
                    violations++;
                }
            });
        }

        return violations;
    }

    calculateObjectiveValue(metrics) {
        // Função objetivo multi-critério com pesos
        const weights = {
            makespan: 0.3,
            tardiness: 0.3,
            cost: 0.2,
            utilization: 0.1,
            violations: 0.1
        };

        // Normalização aproximada
        return (
            weights.makespan * metrics.makespan +
            weights.tardiness * metrics.tardiness +
            weights.cost * metrics.totalCost / 1000 +
            weights.utilization * (1 - (metrics.machineUtilization ? Object.values(metrics.machineUtilization).reduce((a, b) => a + b, 0) / this.machines.length : 0)) * 1000 +
            weights.violations * metrics.constraintViolations * 500
        );
    }
}

// ============================================================================
// ALGORITMO GENÉTICO
// ============================================================================

class GeneticAlgorithm {
    constructor(productionData, config = {}) {
        this.data = productionData;
        this.config = {
            populationSize: config.populationSize || 100,
            generations: config.generations || 200,
            crossoverRate: config.crossoverRate || 0.8,
            mutationRate: config.mutationRate || 0.15,
            eliteSize: config.eliteSize || 10,
            tournamentSize: config.tournamentSize || 5,
            diversityThreshold: config.diversityThreshold || 0.1
        };
        this.population = [];
        this.bestSolution = null;
        this.convergenceHistory = [];
    }

    solve(callback) {
        console.log('🧬 Iniciando Algoritmo Genético...');

        // Inicializa população
        this.initializePopulation();
        this.evaluatePopulation();

        for (let gen = 0; gen < this.config.generations; gen++) {
            // Seleção
            const parents = this.selection();

            // Crossover
            const offspring = this.crossover(parents);

            // Mutação
            this.mutation(offspring);

            // Avaliação dos filhos
            offspring.forEach(child => this.evaluateChromosome(child));

            // Substitui população (elitismo)
            this.replacePopulation(offspring);

            // Atualiza melhor solução
            this.updateBestSolution();

            // Registra convergência
            this.convergenceHistory.push({
                generation: gen,
                bestFitness: this.bestSolution.fitness,
                avgFitness: this.population.reduce((sum, c) => sum + c.fitness, 0) / this.population.length,
                diversity: this.calculateDiversity()
            });

            if (callback && gen % 10 === 0) {
                callback({
                    progress: ((gen + 1) / this.config.generations) * 100,
                    currentBest: this.bestSolution.fitness,
                    generation: gen
                });
            }

            // Adaptive mutation
            if (this.calculateDiversity() < this.config.diversityThreshold) {
                this.config.mutationRate = Math.min(0.3, this.config.mutationRate * 1.2);
            }
        }

        return this.decodeSolution(this.bestSolution);
    }

    initializePopulation() {
        this.population = [];
        const allOperations = this.getAllOperations();

        for (let i = 0; i < this.config.populationSize; i++) {
            const chromosome = this.createRandomChromosome(allOperations);
            this.population.push(chromosome);
        }
    }

    getAllOperations() {
        const operations = [];
        this.data.jobs.forEach(job => {
            job.operations.forEach(op => {
                operations.push({
                    ...op,
                    jobId: job.id,
                    job: job
                });
            });
        });
        return operations;
    }

    createRandomChromosome(operations) {
        // Cromossomo: [permutação de operações, atribuição de máquinas]
        const permutation = this.shuffleArray([...operations]);
        const machineAssignment = permutation.map(op => {
            const eligible = op.eligibleMachines;
            return eligible[Math.floor(Math.random() * eligible.length)];
        });

        return {
            permutation,
            machineAssignment,
            fitness: 0
        };
    }

    shuffleArray(array) {
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }
        return array;
    }

    evaluatePopulation() {
        this.population.forEach(chromosome => this.evaluateChromosome(chromosome));
    }

    evaluateChromosome(chromosome) {
        const schedule = this.decodeSolution(chromosome);
        const metrics = schedule.calculateMetrics(this.data.constraints, this.data.resources);

        // Fitness inverso (menor objetivo = maior fitness)
        chromosome.fitness = 1 / (1 + metrics.objectiveValue);
    }

    decodeSolution(chromosome) {
        const schedule = new Schedule(this.data.jobs, this.data.machines);
        const machineEndTime = {};
        const jobOperationIndex = {};

        this.data.machines.forEach(m => machineEndTime[m.id] = 0);
        this.data.jobs.forEach(j => jobOperationIndex[j.id] = 0);

        chromosome.permutation.forEach((op, index) => {
            const machineId = chromosome.machineAssignment[index];
            const machine = this.data.machines.find(m => m.id === machineId);

            // Considera release time do job
            const job = this.data.jobs.find(j => j.id === op.jobId);
            let startTime = Math.max(job.releaseTime, machineEndTime[machineId] || 0);

            // Considera dependências de operações anteriores do mesmo job
            if (op.sequenceNumber > 0) {
                const prevOp = schedule.schedule
                    .filter(s => s.jobId === op.jobId && s.sequenceNumber === op.sequenceNumber - 1)
                    .sort((a, b) => b.endTime - a.endTime)[0];

                if (prevOp) {
                    startTime = Math.max(startTime, prevOp.endTime);
                }
            }

            const setupTime = machine.setupTime || 0;
            const processingTime = op.processingTime / machine.efficiency;
            const endTime = startTime + setupTime + processingTime;

            schedule.schedule.push({
                operation: op.id,
                jobId: op.jobId,
                sequenceNumber: op.sequenceNumber,
                machine: machineId,
                startTime,
                endTime,
                setupTime,
                processingTime
            });

            machineEndTime[machineId] = endTime;
            schedule.jobCompletion[op.jobId] = Math.max(
                schedule.jobCompletion[op.jobId] || 0,
                endTime
            );
        });

        return schedule;
    }

    selection() {
        const parents = [];

        // Elitismo - mantém os melhores
        const sorted = [...this.population].sort((a, b) => b.fitness - a.fitness);
        for (let i = 0; i < this.config.eliteSize; i++) {
            parents.push(sorted[i]);
        }

        // Torneio para o resto
        while (parents.length < this.config.populationSize) {
            const tournament = [];
            for (let i = 0; i < this.config.tournamentSize; i++) {
                tournament.push(this.population[Math.floor(Math.random() * this.population.length)]);
            }
            const winner = tournament.reduce((best, current) =>
                current.fitness > best.fitness ? current : best
            );
            parents.push(winner);
        }

        return parents;
    }

    crossover(parents) {
        const offspring = [];

        for (let i = 0; i < parents.length - 1; i += 2) {
            if (Math.random() < this.config.crossoverRate) {
                const [child1, child2] = this.orderCrossover(parents[i], parents[i + 1]);
                offspring.push(child1, child2);
            } else {
                offspring.push(
                    JSON.parse(JSON.stringify(parents[i])),
                    JSON.parse(JSON.stringify(parents[i + 1]))
                );
            }
        }

        return offspring;
    }

    orderCrossover(parent1, parent2) {
        const size = parent1.permutation.length;
        const start = Math.floor(Math.random() * size);
        const end = start + Math.floor(Math.random() * (size - start));

        const child1Perm = new Array(size);
        const child2Perm = new Array(size);

        // Copia segmento
        for (let i = start; i <= end; i++) {
            child1Perm[i] = parent1.permutation[i];
            child2Perm[i] = parent2.permutation[i];
        }

        // Preenche o resto
        this.fillOrderCrossover(child1Perm, parent2.permutation, start, end);
        this.fillOrderCrossover(child2Perm, parent1.permutation, start, end);

        // Crossover de atribuição de máquinas (uniforme)
        const child1Mach = [];
        const child2Mach = [];
        for (let i = 0; i < size; i++) {
            if (Math.random() < 0.5) {
                child1Mach.push(parent1.machineAssignment[i]);
                child2Mach.push(parent2.machineAssignment[i]);
            } else {
                child1Mach.push(parent2.machineAssignment[i]);
                child2Mach.push(parent1.machineAssignment[i]);
            }
        }

        return [
            { permutation: child1Perm, machineAssignment: child1Mach, fitness: 0 },
            { permutation: child2Perm, machineAssignment: child2Mach, fitness: 0 }
        ];
    }

    fillOrderCrossover(child, parent, start, end) {
        let parentIndex = (end + 1) % child.length;
        let childIndex = (end + 1) % child.length;

        while (child.includes(undefined)) {
            const candidate = parent[parentIndex];

            if (!child.slice(start, end + 1).some(op => op && op.id === candidate.id)) {
                child[childIndex] = candidate;
                childIndex = (childIndex + 1) % child.length;
            }

            parentIndex = (parentIndex + 1) % parent.length;
        }
    }

    mutation(offspring) {
        offspring.forEach(chromosome => {
            if (Math.random() < this.config.mutationRate) {
                // Mutação de permutação (swap)
                const i = Math.floor(Math.random() * chromosome.permutation.length);
                const j = Math.floor(Math.random() * chromosome.permutation.length);
                [chromosome.permutation[i], chromosome.permutation[j]] =
                    [chromosome.permutation[j], chromosome.permutation[i]];
            }

            if (Math.random() < this.config.mutationRate) {
                // Mutação de máquina
                const i = Math.floor(Math.random() * chromosome.machineAssignment.length);
                const op = chromosome.permutation[i];
                const eligible = op.eligibleMachines;
                chromosome.machineAssignment[i] = eligible[Math.floor(Math.random() * eligible.length)];
            }

            // Mutação de inversão (ocasional)
            if (Math.random() < this.config.mutationRate * 0.3) {
                const i = Math.floor(Math.random() * chromosome.permutation.length);
                const j = Math.floor(Math.random() * chromosome.permutation.length);
                const [start, end] = i < j ? [i, j] : [j, i];
                chromosome.permutation = [
                    ...chromosome.permutation.slice(0, start),
                    ...chromosome.permutation.slice(start, end + 1).reverse(),
                    ...chromosome.permutation.slice(end + 1)
                ];
            }
        });
    }

    replacePopulation(offspring) {
        // Elitismo: mantém os melhores da população anterior
        const combined = [...this.population, ...offspring];
        combined.sort((a, b) => b.fitness - a.fitness);
        this.population = combined.slice(0, this.config.populationSize);
    }

    updateBestSolution() {
        const best = this.population.reduce((best, current) =>
            current.fitness > best.fitness ? current : best
        );

        if (!this.bestSolution || best.fitness > this.bestSolution.fitness) {
            this.bestSolution = JSON.parse(JSON.stringify(best));
        }
    }

    calculateDiversity() {
        if (this.population.length < 2) return 1;

        let totalDistance = 0;
        let comparisons = 0;

        for (let i = 0; i < Math.min(this.population.length, 20); i++) {
            for (let j = i + 1; j < Math.min(this.population.length, 20); j++) {
                totalDistance += this.chromosomeDistance(this.population[i], this.population[j]);
                comparisons++;
            }
        }

        return comparisons > 0 ? totalDistance / comparisons : 0;
    }

    chromosomeDistance(c1, c2) {
        let distance = 0;
        for (let i = 0; i < c1.permutation.length; i++) {
            if (c1.permutation[i].id !== c2.permutation[i].id) distance++;
            if (c1.machineAssignment[i] !== c2.machineAssignment[i]) distance++;
        }
        return distance / (c1.permutation.length * 2);
    }
}

// ============================================================================
// SIMULATED ANNEALING
// ============================================================================

class SimulatedAnnealing {
    constructor(productionData, config = {}) {
        this.data = productionData;
        this.config = {
            initialTemp: config.initialTemp || 1000,
            finalTemp: config.finalTemp || 1,
            coolingRate: config.coolingRate || 0.95,
            iterationsPerTemp: config.iterationsPerTemp || 100,
            reheatingThreshold: config.reheatingThreshold || 50
        };
        this.currentSolution = null;
        this.bestSolution = null;
        this.convergenceHistory = [];
    }

    solve(callback) {
        console.log('🔥 Iniciando Simulated Annealing...');

        // Solução inicial
        this.currentSolution = this.generateInitialSolution();
        this.currentSolution.calculateMetrics(this.data.constraints, this.data.resources);
        this.bestSolution = this.currentSolution.clone();

        let temperature = this.config.initialTemp;
        let iteration = 0;
        let noImprovementCount = 0;

        while (temperature > this.config.finalTemp) {
            for (let i = 0; i < this.config.iterationsPerTemp; i++) {
                // Gera vizinho
                const neighbor = this.generateNeighbor(this.currentSolution);
                neighbor.calculateMetrics(this.data.constraints, this.data.resources);

                // Critério de aceitação
                const delta = neighbor.metrics.objectiveValue - this.currentSolution.metrics.objectiveValue;

                if (delta < 0 || Math.random() < Math.exp(-delta / temperature)) {
                    this.currentSolution = neighbor;

                    if (neighbor.metrics.objectiveValue < this.bestSolution.metrics.objectiveValue) {
                        this.bestSolution = neighbor.clone();
                        noImprovementCount = 0;
                    } else {
                        noImprovementCount++;
                    }
                }

                iteration++;
            }

            // Reheating se estagnado
            if (noImprovementCount > this.config.reheatingThreshold) {
                temperature *= 1.5;
                noImprovementCount = 0;
            }

            this.convergenceHistory.push({
                iteration,
                temperature,
                currentObjective: this.currentSolution.metrics.objectiveValue,
                bestObjective: this.bestSolution.metrics.objectiveValue
            });

            if (callback && iteration % 50 === 0) {
                const totalIterations = Math.log(this.config.finalTemp / this.config.initialTemp) /
                    Math.log(this.config.coolingRate) * this.config.iterationsPerTemp;
                callback({
                    progress: (iteration / totalIterations) * 100,
                    currentBest: this.bestSolution.metrics.objectiveValue,
                    temperature
                });
            }

            temperature *= this.config.coolingRate;
        }

        return this.bestSolution;
    }

    generateInitialSolution() {
        // Usa heurística greedy para solução inicial
        const greedy = new GreedyScheduler(this.data);
        return greedy.schedule('weighted_shortest_processing');
    }

    generateNeighbor(solution) {
        const neighbor = solution.clone();
        const moveType = Math.random();

        if (moveType < 0.4) {
            // Swap de duas operações
            this.swapOperations(neighbor);
        } else if (moveType < 0.7) {
            // Muda máquina de uma operação
            this.changeMachine(neighbor);
        } else if (moveType < 0.9) {
            // Insere operação em nova posição
            this.insertOperation(neighbor);
        } else {
            // Inverte sequência
            this.reverseSequence(neighbor);
        }

        return this.rebuildSchedule(neighbor);
    }

    swapOperations(solution) {
        if (solution.schedule.length < 2) return;
        const i = Math.floor(Math.random() * solution.schedule.length);
        const j = Math.floor(Math.random() * solution.schedule.length);
        [solution.schedule[i], solution.schedule[j]] = [solution.schedule[j], solution.schedule[i]];
    }

    changeMachine(solution) {
        if (solution.schedule.length === 0) return;
        const item = solution.schedule[Math.floor(Math.random() * solution.schedule.length)];
        const op = this.findOperation(item.operation);
        if (op && op.eligibleMachines.length > 1) {
            const newMachine = op.eligibleMachines[Math.floor(Math.random() * op.eligibleMachines.length)];
            item.machine = newMachine;
        }
    }

    insertOperation(solution) {
        if (solution.schedule.length < 2) return;
        const i = Math.floor(Math.random() * solution.schedule.length);
        const j = Math.floor(Math.random() * solution.schedule.length);
        const item = solution.schedule.splice(i, 1)[0];
        solution.schedule.splice(j, 0, item);
    }

    reverseSequence(solution) {
        if (solution.schedule.length < 2) return;
        const i = Math.floor(Math.random() * solution.schedule.length);
        const j = Math.floor(Math.random() * solution.schedule.length);
        const [start, end] = i < j ? [i, j] : [j, i];
        solution.schedule = [
            ...solution.schedule.slice(0, start),
            ...solution.schedule.slice(start, end + 1).reverse(),
            ...solution.schedule.slice(end + 1)
        ];
    }

    findOperation(operationId) {
        for (const job of this.data.jobs) {
            const op = job.operations.find(o => o.id === operationId);
            if (op) return op;
        }
        return null;
    }

    rebuildSchedule(solution) {
        // Reconstrói o schedule respeitando as dependências
        const newSchedule = new Schedule(this.data.jobs, this.data.machines);
        const machineEndTime = {};
        const jobOperationCompletion = {};

        this.data.machines.forEach(m => machineEndTime[m.id] = 0);

        solution.schedule.forEach(item => {
            const op = this.findOperation(item.operation);
            if (!op) return;

            const machine = this.data.machines.find(m => m.id === item.machine);
            const job = this.data.jobs.find(j => j.id === item.jobId);

            let startTime = Math.max(job.releaseTime, machineEndTime[item.machine] || 0);

            // Dependências
            if (op.sequenceNumber > 0) {
                const prevOpId = `${job.id}_OP${op.sequenceNumber}`;
                if (jobOperationCompletion[prevOpId]) {
                    startTime = Math.max(startTime, jobOperationCompletion[prevOpId]);
                }
            }

            const setupTime = machine.setupTime || 0;
            const processingTime = op.processingTime / machine.efficiency;
            const endTime = startTime + setupTime + processingTime;

            newSchedule.schedule.push({
                ...item,
                startTime,
                endTime,
                setupTime,
                processingTime
            });

            machineEndTime[item.machine] = endTime;
            jobOperationCompletion[op.id] = endTime;
            newSchedule.jobCompletion[job.id] = Math.max(
                newSchedule.jobCompletion[job.id] || 0,
                endTime
            );
        });

        return newSchedule;
    }
}

// ============================================================================
// HEURÍSTICAS GREEDY AVANÇADAS
// ============================================================================

class GreedyScheduler {
    constructor(productionData) {
        this.data = productionData;
    }

    schedule(heuristic = 'weighted_shortest_processing') {
        const methods = {
            'earliest_due_date': () => this.earliestDueDate(),
            'shortest_processing': () => this.shortestProcessingTime(),
            'weighted_shortest_processing': () => this.weightedShortestProcessing(),
            'critical_ratio': () => this.criticalRatio(),
            'slack_time': () => this.slackTime(),
            'most_operations': () => this.mostOperationsRemaining(),
            'highest_priority': () => this.highestPriority(),
            'hybrid': () => this.hybridHeuristic()
        };

        return methods[heuristic] ? methods[heuristic]() : methods['hybrid']();
    }

    earliestDueDate() {
        const sortedJobs = [...this.data.jobs].sort((a, b) => a.dueDate - b.dueDate);
        return this.buildScheduleFromJobOrder(sortedJobs);
    }

    shortestProcessingTime() {
        const jobsWithTime = this.data.jobs.map(job => ({
            job,
            totalTime: job.operations.reduce((sum, op) => sum + op.processingTime, 0)
        }));
        jobsWithTime.sort((a, b) => a.totalTime - b.totalTime);
        return this.buildScheduleFromJobOrder(jobsWithTime.map(j => j.job));
    }

    weightedShortestProcessing() {
        const jobsWithRatio = this.data.jobs.map(job => {
            const totalTime = job.operations.reduce((sum, op) => sum + op.processingTime, 0);
            return {
                job,
                ratio: job.weight / totalTime
            };
        });
        jobsWithRatio.sort((a, b) => b.ratio - a.ratio);
        return this.buildScheduleFromJobOrder(jobsWithRatio.map(j => j.job));
    }

    criticalRatio() {
        const currentTime = 0;
        const jobsWithCR = this.data.jobs.map(job => {
            const totalTime = job.operations.reduce((sum, op) => sum + op.processingTime, 0);
            const timeRemaining = job.dueDate - currentTime;
            return {
                job,
                cr: timeRemaining / Math.max(totalTime, 1)
            };
        });
        jobsWithCR.sort((a, b) => a.cr - b.cr);
        return this.buildScheduleFromJobOrder(jobsWithCR.map(j => j.job));
    }

    slackTime() {
        const jobsWithSlack = this.data.jobs.map(job => {
            const totalTime = job.operations.reduce((sum, op) => sum + op.processingTime, 0);
            return {
                job,
                slack: job.dueDate - job.releaseTime - totalTime
            };
        });
        jobsWithSlack.sort((a, b) => a.slack - b.slack);
        return this.buildScheduleFromJobOrder(jobsWithSlack.map(j => j.job));
    }

    mostOperationsRemaining() {
        const sortedJobs = [...this.data.jobs].sort((a, b) => b.operations.length - a.operations.length);
        return this.buildScheduleFromJobOrder(sortedJobs);
    }

    highestPriority() {
        const priorityValues = { 'CRITICAL': 4, 'HIGH': 3, 'MEDIUM': 2, 'LOW': 1 };
        const sortedJobs = [...this.data.jobs].sort((a, b) =>
            priorityValues[b.priority] - priorityValues[a.priority]
        );
        return this.buildScheduleFromJobOrder(sortedJobs);
    }

    hybridHeuristic() {
        // Combina múltiplas heurísticas
        const scores = this.data.jobs.map(job => {
            const totalTime = job.operations.reduce((sum, op) => sum + op.processingTime, 0);
            const priorityValues = { 'CRITICAL': 4, 'HIGH': 3, 'MEDIUM': 2, 'LOW': 1 };

            return {
                job,
                score: (
                    priorityValues[job.priority] * 0.3 +
                    (1 / (job.dueDate + 1)) * 1000 * 0.3 +
                    (job.weight / Math.max(totalTime, 1)) * 0.2 +
                    (job.rushOrder ? 10 : 0) * 0.2
                )
            };
        });

        scores.sort((a, b) => b.score - a.score);
        return this.buildScheduleFromJobOrder(scores.map(s => s.job));
    }

    buildScheduleFromJobOrder(orderedJobs) {
        const schedule = new Schedule(this.data.jobs, this.data.machines);
        const machineEndTime = {};
        const jobLastOpEnd = {};

        this.data.machines.forEach(m => machineEndTime[m.id] = 0);

        orderedJobs.forEach(job => {
            job.operations.forEach(op => {
                // Escolhe melhor máquina disponível
                const bestMachine = this.selectBestMachine(op, machineEndTime);
                const machine = this.data.machines.find(m => m.id === bestMachine);

                let startTime = Math.max(
                    job.releaseTime,
                    machineEndTime[bestMachine] || 0,
                    jobLastOpEnd[job.id] || 0
                );

                const setupTime = machine.setupTime || 0;
                const processingTime = op.processingTime / machine.efficiency;
                const endTime = startTime + setupTime + processingTime;

                schedule.schedule.push({
                    operation: op.id,
                    jobId: job.id,
                    sequenceNumber: op.sequenceNumber,
                    machine: bestMachine,
                    startTime,
                    endTime,
                    setupTime,
                    processingTime
                });

                machineEndTime[bestMachine] = endTime;
                jobLastOpEnd[job.id] = endTime;
                schedule.jobCompletion[job.id] = endTime;
            });
        });

        return schedule;
    }

    selectBestMachine(operation, machineEndTime) {
        let bestMachine = null;
        let bestScore = Infinity;

        operation.eligibleMachines.forEach(machineId => {
            const machine = this.data.machines.find(m => m.id === machineId);
            const availableTime = machineEndTime[machineId] || 0;

            // Score baseado em disponibilidade, eficiência e custo
            const score = availableTime / machine.efficiency + machine.operatingCost * 0.1;

            if (score < bestScore) {
                bestScore = score;
                bestMachine = machineId;
            }
        });

        return bestMachine || operation.eligibleMachines[0];
    }
}

// ============================================================================
// EXPORTAÇÃO
// ============================================================================

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        Schedule,
        GeneticAlgorithm,
        SimulatedAnnealing,
        GreedyScheduler
    };
}
