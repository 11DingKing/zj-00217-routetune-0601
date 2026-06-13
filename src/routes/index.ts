import { Router, Request, Response } from "express";
import { BasicDataService } from "../services/BasicDataService";
import { StudentSourceService } from "../services/StudentSourceService";
import { StationAnalysisService } from "../services/StationAnalysisService";
import { ProposalService } from "../services/ProposalService";
import { AdjustmentHistoryService } from "../services/AdjustmentHistoryService";
import { ProposalType, ProposalStatus } from "../entities/Proposal";
import { SimulationService } from "../services/SimulationService";
import { SimulationStatus } from "../entities/SimulationPlan";

const router = Router();
const basicDataService = new BasicDataService();
const studentSourceService = new StudentSourceService();
const stationAnalysisService = new StationAnalysisService();
const proposalService = new ProposalService();
const adjustmentHistoryService = new AdjustmentHistoryService();
const simulationService = new SimulationService();

const CURRENT_YEAR = new Date().getFullYear();

router.get("/", (req: Request, res: Response) => {
  res.json({
    message: "乡镇生源动态调整线路系统 API",
    version: "1.0.0",
    endpoints: {
      towns: "/api/towns",
      villages: "/api/villages",
      schoolStages: "/api/school-stages",
      routes: "/api/routes",
      stations: "/api/stations",
      trips: "/api/trips",
      studentSources: "/api/student-sources",
      stationAnalysis: "/api/station-analysis",
      proposals: "/api/proposals",
      adjustmentHistories: "/api/adjustment-histories",
      simulationPlans: "/api/simulation-plans",
    },
  });
});

router.get("/towns", async (req: Request, res: Response) => {
  try {
    const towns = await basicDataService.getTowns();
    res.json(towns);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.get("/towns/:id", async (req: Request, res: Response) => {
  try {
    const town = await basicDataService.getTown(Number(req.params.id));
    res.json(town);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.post("/towns", async (req: Request, res: Response) => {
  try {
    const town = await basicDataService.createTown(req.body);
    res.json(town);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.get("/villages", async (req: Request, res: Response) => {
  try {
    const { townId } = req.query;
    const villages = await basicDataService.getVillages(
      townId ? Number(townId) : undefined,
    );
    res.json(villages);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.get("/villages/:id", async (req: Request, res: Response) => {
  try {
    const village = await basicDataService.getVillage(Number(req.params.id));
    res.json(village);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.post("/villages", async (req: Request, res: Response) => {
  try {
    const village = await basicDataService.createVillage(req.body);
    res.json(village);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.get("/school-stages", async (req: Request, res: Response) => {
  try {
    const stages = await basicDataService.getSchoolStages();
    res.json(stages);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.post("/school-stages", async (req: Request, res: Response) => {
  try {
    const stage = await basicDataService.createSchoolStage(req.body);
    res.json(stage);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.get("/routes", async (req: Request, res: Response) => {
  try {
    const { townId } = req.query;
    const routes = await basicDataService.getRoutes(
      townId ? Number(townId) : undefined,
    );
    res.json(routes);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.get("/routes/:id", async (req: Request, res: Response) => {
  try {
    const route = await basicDataService.getRoute(Number(req.params.id));
    res.json(route);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.post("/routes", async (req: Request, res: Response) => {
  try {
    const route = await basicDataService.createRoute(req.body);
    res.json(route);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.put("/routes/:id", async (req: Request, res: Response) => {
  try {
    const route = await basicDataService.updateRoute(
      Number(req.params.id),
      req.body,
    );
    res.json(route);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.get("/stations", async (req: Request, res: Response) => {
  try {
    const { villageId, townId } = req.query;
    const stations = await basicDataService.getStations(
      villageId ? Number(villageId) : undefined,
      townId ? Number(townId) : undefined,
    );
    res.json(stations);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.get("/stations/:id", async (req: Request, res: Response) => {
  try {
    const station = await basicDataService.getStation(Number(req.params.id));
    res.json(station);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.post("/stations", async (req: Request, res: Response) => {
  try {
    const station = await basicDataService.createStation(req.body);
    res.json(station);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.put("/stations/:id", async (req: Request, res: Response) => {
  try {
    const station = await basicDataService.updateStation(
      Number(req.params.id),
      req.body,
    );
    res.json(station);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.post("/route-stations", async (req: Request, res: Response) => {
  try {
    const rs = await basicDataService.addRouteStation(req.body);
    res.json(rs);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.get("/trips", async (req: Request, res: Response) => {
  try {
    const { routeId } = req.query;
    const trips = await basicDataService.getTrips(
      routeId ? Number(routeId) : undefined,
    );
    res.json(trips);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.post("/trips", async (req: Request, res: Response) => {
  try {
    const trip = await basicDataService.createTrip(req.body);
    res.json(trip);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.put("/trips/:id", async (req: Request, res: Response) => {
  try {
    const trip = await basicDataService.updateTrip(
      Number(req.params.id),
      req.body,
    );
    res.json(trip);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.delete("/trips/:id", async (req: Request, res: Response) => {
  try {
    const trip = await basicDataService.deleteTrip(Number(req.params.id));
    res.json(trip);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.get("/student-sources", async (req: Request, res: Response) => {
  try {
    const { townId, villageId, schoolStageId, year } = req.query;
    const sources = await studentSourceService.getStudentSources({
      townId: townId ? Number(townId) : undefined,
      villageId: villageId ? Number(villageId) : undefined,
      schoolStageId: schoolStageId ? Number(schoolStageId) : undefined,
      year: year ? Number(year) : undefined,
    });
    res.json(sources);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.get("/student-sources/trend", async (req: Request, res: Response) => {
  try {
    const { villageId, schoolStageId } = req.query;
    const trend = await studentSourceService.getYearlyTrend(
      Number(villageId),
      Number(schoolStageId),
    );
    res.json(trend);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.post("/student-sources", async (req: Request, res: Response) => {
  try {
    const source = await studentSourceService.createStudentSource(req.body);
    await studentSourceService.calculateGrowthRate(
      req.body.villageId,
      req.body.schoolStageId,
    );
    res.json(source);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.post("/student-sources/batch", async (req: Request, res: Response) => {
  try {
    const sources = await studentSourceService.batchCreate(req.body);
    if (req.body.length > 0) {
      const { villageId, schoolStageId } = req.body[0];
      await studentSourceService.calculateGrowthRate(villageId, schoolStageId);
    }
    res.json(sources);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.put("/student-sources/:id", async (req: Request, res: Response) => {
  try {
    const source = await studentSourceService.updateStudentSource(
      Number(req.params.id),
      req.body,
    );
    await studentSourceService.calculateGrowthRate(
      source.villageId,
      source.schoolStageId,
    );
    res.json(source);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.get("/station-analysis", async (req: Request, res: Response) => {
  try {
    const { townId, year } = req.query;
    const analysis = await stationAnalysisService.analyzeAllStations(
      Number(townId),
      year ? Number(year) : CURRENT_YEAR,
    );
    res.json(analysis);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.get(
  "/station-analysis/declining",
  async (req: Request, res: Response) => {
    try {
      const { townId, year, threshold } = req.query;
      const stations = await stationAnalysisService.getDecliningStations(
        Number(townId),
        year ? Number(year) : CURRENT_YEAR,
        threshold ? Number(threshold) : -10,
      );
      res.json(stations);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  },
);

router.get(
  "/station-analysis/overloaded",
  async (req: Request, res: Response) => {
    try {
      const { townId, year } = req.query;
      const stations = await stationAnalysisService.getOverloadedStations(
        Number(townId),
        year ? Number(year) : CURRENT_YEAR,
      );
      res.json(stations);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  },
);

router.get(
  "/station-analysis/:stationId",
  async (req: Request, res: Response) => {
    try {
      const { year } = req.query;
      const analysis = await stationAnalysisService.analyzeStation(
        Number(req.params.stationId),
        year ? Number(year) : CURRENT_YEAR,
      );
      res.json(analysis);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  },
);

router.get("/proposals", async (req: Request, res: Response) => {
  try {
    const { routeId, status, type, townId } = req.query;
    const proposals = await proposalService.getProposals({
      routeId: routeId ? Number(routeId) : undefined,
      status: status as ProposalStatus | undefined,
      type: type as ProposalType | undefined,
      townId: townId ? Number(townId) : undefined,
    });
    res.json(proposals);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.get("/proposals/:id", async (req: Request, res: Response) => {
  try {
    const proposal = await proposalService.getProposal(Number(req.params.id));
    res.json(proposal);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.post("/proposals", async (req: Request, res: Response) => {
  try {
    const { year, ...data } = req.body;
    const proposal = await proposalService.createProposal(
      data,
      year ? Number(year) : CURRENT_YEAR,
    );
    res.json(proposal);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.put("/proposals/:id", async (req: Request, res: Response) => {
  try {
    const { year, ...data } = req.body;
    const proposal = await proposalService.updateProposal(
      Number(req.params.id),
      data,
      year ? Number(year) : CURRENT_YEAR,
    );
    res.json(proposal);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.post(
  "/proposals/:id/submit-review",
  async (req: Request, res: Response) => {
    try {
      const { reviewerName } = req.body;
      const proposal = await proposalService.submitForReview(
        Number(req.params.id),
        reviewerName,
      );
      res.json(proposal);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  },
);

router.post(
  "/proposals/:id/department-review",
  async (req: Request, res: Response) => {
    try {
      const proposal = await proposalService.departmentReview(
        Number(req.params.id),
        req.body,
      );
      res.json(proposal);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  },
);

router.post(
  "/proposals/:id/leader-approval",
  async (req: Request, res: Response) => {
    try {
      const proposal = await proposalService.leaderApproval(
        Number(req.params.id),
        req.body,
      );
      res.json(proposal);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  },
);

router.post("/proposals/:id/effect", async (req: Request, res: Response) => {
  try {
    const { operatorName } = req.body;
    const result = await proposalService.effectProposal(
      Number(req.params.id),
      operatorName,
    );
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.delete("/proposals/:id", async (req: Request, res: Response) => {
  try {
    await proposalService.deleteProposal(Number(req.params.id));
    res.json({ message: "删除成功" });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.get("/adjustment-histories", async (req: Request, res: Response) => {
  try {
    const { routeId, townId, type, startDate, endDate } = req.query;
    const histories = await adjustmentHistoryService.getHistories({
      routeId: routeId ? Number(routeId) : undefined,
      townId: townId ? Number(townId) : undefined,
      type: type as any,
      startDate: startDate ? new Date(startDate as string) : undefined,
      endDate: endDate ? new Date(endDate as string) : undefined,
    });
    res.json(histories);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.get("/adjustment-histories/:id", async (req: Request, res: Response) => {
  try {
    const history = await adjustmentHistoryService.getHistory(
      Number(req.params.id),
    );
    res.json(history);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.get(
  "/adjustment-histories/route/:routeId/trend",
  async (req: Request, res: Response) => {
    try {
      const trend = await adjustmentHistoryService.getAdjustmentTrend(
        Number(req.params.routeId),
      );
      res.json(trend);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  },
);

router.get(
  "/adjustment-histories/statistics/routes",
  async (req: Request, res: Response) => {
    try {
      const { townId } = req.query;
      const stats = await adjustmentHistoryService.getRouteAdjustmentStatistics(
        townId ? Number(townId) : undefined,
      );
      res.json(stats);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  },
);

router.get(
  "/adjustment-histories/statistics/types",
  async (req: Request, res: Response) => {
    try {
      const { townId } = req.query;
      const stats = await adjustmentHistoryService.getTypeStatistics(
        townId ? Number(townId) : undefined,
      );
      res.json(stats);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  },
);

router.get("/simulation-plans", async (req: Request, res: Response) => {
  try {
    const { townId, status, year } = req.query;
    const plans = await simulationService.getPlans({
      townId: townId ? Number(townId) : undefined,
      status: status as SimulationStatus | undefined,
      year: year ? Number(year) : undefined,
    });
    res.json(plans);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.get("/simulation-plans/:id", async (req: Request, res: Response) => {
  try {
    const plan = await simulationService.getPlan(Number(req.params.id));
    if (!plan) {
      res.status(404).json({ error: "模拟方案不存在" });
      return;
    }
    res.json(plan);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.post("/simulation-plans", async (req: Request, res: Response) => {
  try {
    const plan = await simulationService.createPlan(req.body);
    res.json(plan);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.put("/simulation-plans/:id", async (req: Request, res: Response) => {
  try {
    const plan = await simulationService.updatePlan(
      Number(req.params.id),
      req.body,
    );
    res.json(plan);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.delete("/simulation-plans/:id", async (req: Request, res: Response) => {
  try {
    await simulationService.deletePlan(Number(req.params.id));
    res.json({ message: "删除成功" });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

router.post(
  "/simulation-plans/:id/run",
  async (req: Request, res: Response) => {
    try {
      const plan = await simulationService.runSimulation(Number(req.params.id));
      res.json(plan);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  },
);

router.get("/simulation-plans/compare", async (req: Request, res: Response) => {
  try {
    const { ids } = req.query;
    if (!ids) {
      res
        .status(400)
        .json({ error: "请提供要对比的方案ID，用逗号分隔，如 ?ids=1,2,3" });
      return;
    }
    const idList = (ids as string).split(",").map((id) => Number(id.trim()));
    const comparison = await simulationService.comparePlans(idList);
    res.json(comparison);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

export default router;
