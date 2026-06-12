import { Repository, In } from "typeorm";
import { AppDataSource } from "../data-source";
import { Station } from "../entities/Station";
import { RouteStation } from "../entities/RouteStation";
import { StudentSource } from "../entities/StudentSource";
import { Village } from "../entities/Village";
import { Trip } from "../entities/Trip";

export interface StationAnalysisResult {
  stationId: number;
  stationName: string;
  villageId: number;
  villageName: string;
  currentYear: number;
  currentStudents: number;
  previousYearStudents: number;
  changeRate: number;
  trend: "increasing" | "decreasing" | "stable";
  totalCapacity: number;
  currentPassengerCount: number;
  overloadRate: number;
  isOverloaded: boolean;
  routes: { id: number; name: string }[];
  suggestion: string;
}

export class StationAnalysisService {
  private stationRepo: Repository<Station>;
  private routeStationRepo: Repository<RouteStation>;
  private studentSourceRepo: Repository<StudentSource>;
  private tripRepo: Repository<Trip>;

  constructor() {
    this.stationRepo = AppDataSource.getRepository(Station);
    this.routeStationRepo = AppDataSource.getRepository(RouteStation);
    this.studentSourceRepo = AppDataSource.getRepository(StudentSource);
    this.tripRepo = AppDataSource.getRepository(Trip);
  }

  async analyzeStation(
    stationId: number,
    year: number,
  ): Promise<StationAnalysisResult> {
    const station = await this.stationRepo.findOne({
      where: { id: stationId },
      relations: ["village"],
    });

    if (!station) throw new Error("站点不存在");

    const villageId = station.villageId;

    const currentSources = await this.studentSourceRepo.find({
      where: { villageId, year },
    });
    const currentStudents = currentSources.reduce(
      (sum, s) => sum + (Number(s.studentCount) - Number(s.boardingCount || 0)),
      0,
    );

    const prevSources = await this.studentSourceRepo.find({
      where: { villageId, year: year - 1 },
    });
    const previousYearStudents = prevSources.reduce(
      (sum, s) => sum + (Number(s.studentCount) - Number(s.boardingCount || 0)),
      0,
    );

    const changeRate =
      previousYearStudents > 0
        ? ((currentStudents - previousYearStudents) / previousYearStudents) *
          100
        : 0;

    let trend: "increasing" | "decreasing" | "stable" = "stable";
    if (changeRate > 5) trend = "increasing";
    else if (changeRate < -5) trend = "decreasing";

    const routeStations = await this.routeStationRepo.find({
      where: { stationId, isActive: true },
      relations: ["route"],
    });

    const routeIds = routeStations.map((rs) => rs.routeId);
    let goTrips: Trip[] = [];
    if (routeIds.length > 0) {
      goTrips = await this.tripRepo.find({
        where: { routeId: In(routeIds), isActive: true, direction: "go" },
      });
    }
    const routeCapacity = goTrips.reduce((sum, t) => sum + Number(t.capacity || 0), 0);
    const stationCapacity = Number(station.capacity || 0);
    const totalCapacity =
      stationCapacity > 0 && routeCapacity > 0
        ? Math.min(stationCapacity, routeCapacity)
        : Math.max(stationCapacity, routeCapacity);

    const currentPassengerCount =
      station.currentPassengerCount != null ? Number(station.currentPassengerCount) : currentStudents;
    const overloadRate =
      totalCapacity > 0
        ? ((currentPassengerCount - totalCapacity) / totalCapacity) * 100
        : 0;
    const isOverloaded = overloadRate > 0;

    let suggestion = "";
    if (trend === "decreasing" && currentStudents < 3) {
      suggestion = "建议考虑撤站，学生人数过少";
    } else if (isOverloaded) {
      suggestion = "建议增加班次或调整车型，当前运力不足";
    } else if (trend === "increasing") {
      suggestion = "生源增长中，建议关注运力变化";
    } else {
      suggestion = "运营正常";
    }

    return {
      stationId: station.id,
      stationName: station.name,
      villageId: station.villageId,
      villageName: station.village?.name || "",
      currentYear: year,
      currentStudents,
      previousYearStudents,
      changeRate,
      trend,
      totalCapacity,
      currentPassengerCount,
      overloadRate,
      isOverloaded,
      routes: routeStations.map((rs) => ({
        id: rs.routeId,
        name: rs.route?.name || "",
      })),
      suggestion,
    };
  }

  async analyzeAllStations(
    townId: number,
    year: number,
  ): Promise<StationAnalysisResult[]> {
    const stations = await this.stationRepo
      .createQueryBuilder("s")
      .leftJoinAndSelect("s.village", "v")
      .where("v.townId = :townId", { townId })
      .andWhere("s.isActive = true")
      .getMany();

    const results: StationAnalysisResult[] = [];
    for (const station of stations) {
      results.push(await this.analyzeStation(station.id, year));
    }
    return results;
  }

  async getDecliningStations(
    townId: number,
    year: number,
    threshold: number = -10,
  ) {
    const results = await this.analyzeAllStations(townId, year);
    return results.filter((r) => r.changeRate < threshold);
  }

  async getOverloadedStations(townId: number, year: number) {
    const results = await this.analyzeAllStations(townId, year);
    return results.filter((r) => r.isOverloaded);
  }

  async getStationPassengerForecast(stationId: number, years: number = 3) {
    const station = await this.stationRepo.findOne({
      where: { id: stationId },
      relations: ["village"],
    });

    if (!station) throw new Error("站点不存在");

    const sources = await this.studentSourceRepo.find({
      where: { villageId: station.villageId },
      order: { year: "DESC" },
      take: years + 1,
    });

    const yearlyData = sources.reduce(
      (acc, s) => {
        if (!acc[s.year]) acc[s.year] = 0;
        acc[s.year] += (Number(s.studentCount) - Number(s.boardingCount || 0));
        return acc;
      },
      {} as Record<number, number>,
    );

    return Object.entries(yearlyData)
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([year, count]) => ({ year: Number(year), studentCount: count }));
  }

  async calculateStationStudents(stationId: number, year: number) {
    const station = await this.stationRepo.findOne({
      where: { id: stationId },
      relations: ["village"],
    });

    if (!station) throw new Error("站点不存在");

    const sources = await this.studentSourceRepo.find({
      where: { villageId: station.villageId, year },
      relations: ["schoolStage"],
    });

    return {
      stationId,
      stationName: station.name,
      villageId: station.villageId,
      villageName: station.village?.name || "",
      year,
      total: sources.reduce((sum, s) => sum + (Number(s.studentCount) - Number(s.boardingCount || 0)), 0),
      totalStudentCount: sources.reduce((sum, s) => sum + Number(s.studentCount), 0),
      totalBoardingCount: sources.reduce((sum, s) => sum + Number(s.boardingCount || 0), 0),
      byStage: sources.map((s) => ({
        stageId: s.schoolStageId,
        stageName: s.schoolStage?.name || "",
        studentCount: Number(s.studentCount),
        boardingCount: Number(s.boardingCount || 0),
        ridingCount: Number(s.studentCount) - Number(s.boardingCount || 0),
      })),
    };
  }
}
        stageName: s.schoolStage?.name || "",
        studentCount: Number(s.studentCount),
        boardingCount: Number(s.boardingCount || 0),
        ridingCount: Number(s.studentCount) - Number(s.boardingCount || 0),
      })),
    };
  }
}
