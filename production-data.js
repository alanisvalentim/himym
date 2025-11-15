/**
 * SISTEMA DE DADOS SIMULADOS PARA SEQUENCIAMENTO DE PRODUÇÃO
 *
 * Este módulo gera dados realistas para um ambiente de produção complexo
 * incluindo trabalhos, máquinas, restrições e incertezas
 */

class ProductionDataGenerator {
    constructor(seed = 42) {
        this.seed = seed;
        this.random = this.seededRandom(seed);
    }

    // Gerador de números aleatórios com seed para reprodutibilidade
    seededRandom(seed) {
        let value = seed;
        return () => {
            value = (value * 9301 + 49297) % 233280;
            return value / 233280;
        };
    }

    // Gera um conjunto completo de dados de produção
    generateProductionData(config = {}) {
        const {
            numJobs = 50,
            numMachines = 8,
            numOperationsPerJob = [3, 10],
            complexityLevel = 'extreme'
        } = config;

        const machines = this.generateMachines(numMachines);
        const jobs = this.generateJobs(numJobs, machines, numOperationsPerJob);
        const constraints = this.generateConstraints(jobs, machines);
        const uncertainties = this.generateUncertainties(jobs);
        const resources = this.generateResources();

        return {
            jobs,
            machines,
            constraints,
            uncertainties,
            resources,
            metadata: {
                generatedAt: new Date().toISOString(),
                seed: this.seed,
                complexityLevel,
                totalOperations: jobs.reduce((sum, j) => sum + j.operations.length, 0)
            }
        };
    }

    // Gera máquinas com características específicas
    generateMachines(numMachines) {
        const machineTypes = [
            'CNC_MILL', 'CNC_LATHE', 'LASER_CUTTER', 'PRESS',
            'WELDER', 'PAINTER', 'ASSEMBLER', 'QUALITY_CONTROL'
        ];

        return Array.from({ length: numMachines }, (_, i) => ({
            id: `M${i + 1}`,
            type: machineTypes[i % machineTypes.length],
            efficiency: 0.7 + this.random() * 0.3, // 70-100%
            maintenanceRequired: this.random() > 0.7,
            maintenanceWindow: this.random() > 0.5 ?
                { start: Math.floor(this.random() * 200), duration: 20 + Math.floor(this.random() * 40) } :
                null,
            operatingCost: 50 + this.random() * 150, // R$/hora
            setupTime: 5 + this.random() * 25, // minutos
            capacity: Math.floor(1 + this.random() * 3), // jobs simultâneos
            reliability: 0.85 + this.random() * 0.15, // probabilidade de não falhar
            energyConsumption: 10 + this.random() * 90, // kWh
            qualityRating: 0.8 + this.random() * 0.2
        }));
    }

    // Gera trabalhos com operações complexas
    generateJobs(numJobs, machines, [minOps, maxOps]) {
        const priorities = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
        const productTypes = [
            'AEROSPACE', 'AUTOMOTIVE', 'ELECTRONICS', 'MEDICAL',
            'CONSUMER', 'INDUSTRIAL', 'DEFENSE', 'ENERGY'
        ];

        return Array.from({ length: numJobs }, (_, i) => {
            const numOperations = minOps + Math.floor(this.random() * (maxOps - minOps + 1));
            const priority = priorities[Math.floor(this.random() * priorities.length)];
            const productType = productTypes[Math.floor(this.random() * productTypes.length)];

            // Tempo base depende do tipo de produto
            const baseComplexity = productType === 'AEROSPACE' || productType === 'MEDICAL' ? 1.5 : 1.0;

            const operations = Array.from({ length: numOperations }, (_, j) => {
                const eligibleMachines = this.selectEligibleMachines(machines, this.random());
                const processingTime = (10 + this.random() * 90) * baseComplexity;

                return {
                    id: `J${i + 1}_OP${j + 1}`,
                    jobId: `J${i + 1}`,
                    sequenceNumber: j,
                    eligibleMachines: eligibleMachines.map(m => m.id),
                    processingTime: Math.round(processingTime), // minutos
                    setupTime: Math.round(5 + this.random() * 20),
                    skillRequired: Math.ceil(this.random() * 5), // 1-5
                    qualityCheckRequired: this.random() > 0.6,
                    toolingRequired: this.generateTooling(),
                    dependencies: j > 0 ? [`J${i + 1}_OP${j}`] : [], // operação anterior
                    energyIntensive: this.random() > 0.7,
                    criticalPath: false // será calculado depois
                };
            });

            const totalProcessingTime = operations.reduce((sum, op) => sum + op.processingTime, 0);
            const dueDate = 200 + this.random() * 800 + totalProcessingTime; // minutos desde início
            const releaseTime = this.random() > 0.8 ? Math.floor(this.random() * 100) : 0;

            return {
                id: `J${i + 1}`,
                priority,
                productType,
                operations,
                dueDate: Math.round(dueDate),
                releaseTime,
                weight: this.getPriorityWeight(priority),
                revenue: 1000 + this.random() * 9000, // R$
                penaltyCost: 50 + this.random() * 200, // R$ por minuto de atraso
                earlyCompletionBonus: this.random() > 0.7 ? 100 + this.random() * 400 : 0,
                customerImportance: this.random(),
                rushOrder: this.random() > 0.85,
                batchSize: Math.ceil(1 + this.random() * 10),
                qualityRequirement: 0.9 + this.random() * 0.1
            };
        });
    }

    selectEligibleMachines(machines, randomValue) {
        // Algumas operações podem ser feitas em múltiplas máquinas
        const numEligible = 1 + Math.floor(randomValue * Math.min(3, machines.length));
        const shuffled = [...machines].sort(() => this.random() - 0.5);
        return shuffled.slice(0, numEligible);
    }

    generateTooling() {
        const tools = ['DRILL', 'CUTTER', 'GRINDER', 'WELDER_TIP', 'PAINT_NOZZLE', 'SENSOR'];
        const numTools = 1 + Math.floor(this.random() * 3);
        return Array.from({ length: numTools }, () =>
            tools[Math.floor(this.random() * tools.length)]
        );
    }

    getPriorityWeight(priority) {
        const weights = { 'LOW': 1, 'MEDIUM': 3, 'HIGH': 5, 'CRITICAL': 10 };
        return weights[priority];
    }

    // Gera restrições complexas
    generateConstraints(jobs, machines) {
        const constraints = {
            precedence: [],
            resourceConflicts: [],
            timeWindows: [],
            exclusivity: [],
            staffing: []
        };

        // Restrições de precedência entre jobs (não apenas operações)
        for (let i = 0; i < Math.min(jobs.length / 5, 15); i++) {
            const job1 = jobs[Math.floor(this.random() * jobs.length)];
            const job2 = jobs[Math.floor(this.random() * jobs.length)];
            if (job1.id !== job2.id) {
                constraints.precedence.push({
                    before: job1.id,
                    after: job2.id,
                    minDelay: Math.floor(this.random() * 50) // minutos mínimos entre jobs
                });
            }
        }

        // Conflitos de recursos
        const sharedResources = ['CRANE', 'FORKLIFT', 'INSPECTION_BOOTH', 'CLEAN_ROOM'];
        jobs.forEach(job => {
            if (this.random() > 0.6) {
                constraints.resourceConflicts.push({
                    jobId: job.id,
                    resource: sharedResources[Math.floor(this.random() * sharedResources.length)],
                    duration: 10 + Math.floor(this.random() * 30)
                });
            }
        });

        // Janelas de tempo específicas
        machines.forEach(machine => {
            if (this.random() > 0.7) {
                constraints.timeWindows.push({
                    machineId: machine.id,
                    availableStart: Math.floor(this.random() * 200),
                    availableEnd: 400 + Math.floor(this.random() * 400),
                    reason: this.random() > 0.5 ? 'SHIFT_CHANGE' : 'DEDICATED_TIME'
                });
            }
        });

        // Restrições de exclusividade (alguns jobs não podem rodar simultaneamente)
        for (let i = 0; i < jobs.length / 10; i++) {
            const job1 = jobs[Math.floor(this.random() * jobs.length)];
            const job2 = jobs[Math.floor(this.random() * jobs.length)];
            if (job1.id !== job2.id) {
                constraints.exclusivity.push({
                    jobs: [job1.id, job2.id],
                    reason: 'SHARED_SKILLED_OPERATOR'
                });
            }
        }

        // Restrições de pessoal
        const shifts = [
            { start: 0, end: 480, workers: 10 },      // Turno 1: 8h
            { start: 480, end: 960, workers: 8 },     // Turno 2: 8h
            { start: 960, end: 1440, workers: 5 }     // Turno 3: 8h
        ];

        constraints.staffing = shifts;

        return constraints;
    }

    // Gera incertezas e variabilidade
    generateUncertainties(jobs) {
        return {
            processingTimeVariance: jobs.map(job => ({
                jobId: job.id,
                operations: job.operations.map(op => ({
                    operationId: op.id,
                    meanTime: op.processingTime,
                    stdDev: op.processingTime * (0.1 + this.random() * 0.2), // 10-30% desvio
                    distribution: this.random() > 0.5 ? 'normal' : 'lognormal',
                    optimisticTime: op.processingTime * 0.7,
                    pessimisticTime: op.processingTime * 1.5
                }))
            })),
            machineFailureRates: {
                meanTimeBetweenFailures: 500 + this.random() * 1000, // minutos
                meanTimeToRepair: 30 + this.random() * 90
            },
            demandVariability: {
                rushOrderProbability: 0.15,
                cancellationProbability: 0.05,
                priorityChangeProbability: 0.10
            },
            qualityIssues: {
                defectRate: 0.02 + this.random() * 0.08, // 2-10%
                reworkTime: 0.3 // 30% do tempo original
            }
        };
    }

    // Gera recursos limitados
    generateResources() {
        return {
            materials: [
                { id: 'STEEL', available: 1000, unit: 'kg', costPerUnit: 15 },
                { id: 'ALUMINUM', available: 800, unit: 'kg', costPerUnit: 25 },
                { id: 'PLASTIC', available: 500, unit: 'kg', costPerUnit: 8 },
                { id: 'PAINT', available: 200, unit: 'L', costPerUnit: 45 },
                { id: 'ELECTRONICS', available: 300, unit: 'units', costPerUnit: 120 }
            ],
            tools: [
                { id: 'DRILL_BITS', available: 50, wearRate: 0.02 },
                { id: 'CUTTING_BLADES', available: 30, wearRate: 0.05 },
                { id: 'WELDING_ELECTRODES', available: 100, wearRate: 0.10 }
            ],
            energy: {
                totalAvailable: 5000, // kWh por período
                peakHourCost: 0.50,   // R$/kWh
                offPeakCost: 0.25,    // R$/kWh
                peakHours: [{ start: 360, end: 600 }, { start: 1080, end: 1200 }] // 6-10h e 18-20h
            },
            workforce: {
                skilled: { available: 15, costPerHour: 50 },
                semiskilled: { available: 25, costPerHour: 30 },
                general: { available: 40, costPerHour: 20 }
            }
        };
    }

    // Gera cenários específicos para teste
    generateScenario(scenarioType) {
        switch (scenarioType) {
            case 'bottleneck':
                return this.generateBottleneckScenario();
            case 'rush_orders':
                return this.generateRushOrderScenario();
            case 'resource_constrained':
                return this.generateResourceConstrainedScenario();
            case 'mixed_complexity':
                return this.generateMixedComplexityScenario();
            default:
                return this.generateProductionData();
        }
    }

    generateBottleneckScenario() {
        // Cenário onde uma máquina específica é gargalo
        const data = this.generateProductionData({ numJobs: 30, numMachines: 5 });
        const bottleneckMachine = data.machines[2];

        // Força muitos jobs a precisarem desta máquina
        data.jobs.forEach(job => {
            if (this.random() > 0.3) {
                job.operations.forEach(op => {
                    if (this.random() > 0.5) {
                        op.eligibleMachines = [bottleneckMachine.id];
                        op.processingTime *= 1.5; // Operações mais longas no gargalo
                    }
                });
            }
        });

        return data;
    }

    generateRushOrderScenario() {
        // Cenário com muitos pedidos urgentes
        const data = this.generateProductionData({ numJobs: 40 });
        data.jobs.forEach((job, i) => {
            if (i < 15) {
                job.priority = 'CRITICAL';
                job.rushOrder = true;
                job.dueDate = Math.min(job.dueDate, 300);
                job.penaltyCost *= 3;
            }
        });
        return data;
    }

    generateResourceConstrainedScenario() {
        // Cenário com recursos muito limitados
        const data = this.generateProductionData({ numJobs: 35 });
        data.resources.materials.forEach(m => m.available *= 0.3);
        data.resources.energy.totalAvailable *= 0.5;
        data.resources.workforce.skilled.available = Math.floor(data.resources.workforce.skilled.available * 0.4);
        return data;
    }

    generateMixedComplexityScenario() {
        // Mix de jobs simples e complexos
        const data = this.generateProductionData({ numJobs: 45, numOperationsPerJob: [1, 15] });
        return data;
    }
}

// Funções auxiliares para análise de dados
class ProductionDataAnalyzer {
    static analyze(productionData) {
        const { jobs, machines, constraints } = productionData;

        const totalOperations = jobs.reduce((sum, j) => sum + j.operations.length, 0);
        const avgOperationsPerJob = totalOperations / jobs.length;
        const totalProcessingTime = jobs.reduce((sum, j) =>
            sum + j.operations.reduce((s, op) => s + op.processingTime, 0), 0
        );

        const criticalJobs = jobs.filter(j => j.priority === 'CRITICAL').length;
        const rushOrders = jobs.filter(j => j.rushOrder).length;

        const machineUtilization = this.estimateMachineUtilization(jobs, machines);
        const criticalPath = this.estimateCriticalPath(jobs);

        return {
            summary: {
                totalJobs: jobs.length,
                totalOperations,
                avgOperationsPerJob: avgOperationsPerJob.toFixed(2),
                totalMachines: machines.length,
                criticalJobs,
                rushOrders,
                totalProcessingTime
            },
            complexity: {
                precedenceConstraints: constraints.precedence.length,
                resourceConflicts: constraints.resourceConflicts.length,
                timeWindows: constraints.timeWindows.length,
                exclusivityConstraints: constraints.exclusivity.length
            },
            estimates: {
                machineUtilization,
                estimatedCriticalPath: criticalPath,
                estimatedMakespan: this.estimateMakespan(jobs, machines)
            }
        };
    }

    static estimateMachineUtilization(jobs, machines) {
        const machineLoad = {};
        machines.forEach(m => machineLoad[m.id] = 0);

        jobs.forEach(job => {
            job.operations.forEach(op => {
                op.eligibleMachines.forEach(mId => {
                    machineLoad[mId] = (machineLoad[mId] || 0) + op.processingTime;
                });
            });
        });

        return machineLoad;
    }

    static estimateCriticalPath(jobs) {
        // Estimativa simplificada do caminho crítico
        let maxPath = 0;
        jobs.forEach(job => {
            const jobTime = job.operations.reduce((sum, op) => sum + op.processingTime + op.setupTime, 0);
            maxPath = Math.max(maxPath, jobTime);
        });
        return maxPath;
    }

    static estimateMakespan(jobs, machines) {
        // Estimativa grosseira: total de tempo / número de máquinas
        const totalTime = jobs.reduce((sum, j) =>
            sum + j.operations.reduce((s, op) => s + op.processingTime, 0), 0
        );
        return Math.ceil(totalTime / machines.length);
    }
}

// Export para uso em outros módulos
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { ProductionDataGenerator, ProductionDataAnalyzer };
}
