import { Repository, In } from "typeorm";
import { AppDataSource } from "../data-source";
import {
  SimulationPlan,
  SimulationStatus,
  SimulationAdjustment,
  SimulationResult,
  StationPassengerDelta,
  RouteDurationDelta,
} from "../entities/SimulationPlan";
import { Station } from "../entities/Station";
import { Route } from "../entities/Route";
import { RouteStation } from "../entities/RouteStation";
import { StudentSource } from "../entities/StudentSource";
import { Trip } from "../entities/Trip";
import { Village } from "../entities/Village";

const STOP_DWELL_TIME = 2;
const AVERAGE_SPEED_KMH = 30;

export class SimulationService {
  private simRepo: Repository<SimulationPlan>;
  private stationRepo: Repository<Station>;
  private routeRepo: Repository<Route>;
  private routeStationRepo: Repository<RouteStation>;
  private studentSourceRepo: Repository<StudentSource>;
  private tripRepo: Repository<Trip>;
  private villageRepo: Repository<Village>;

  constructor() {
    this.simRepo = AppDataSource.getRepository(SimulationPlan);
    this.stationRepo = AppDataSource.getRepository(Station);
    this.routeStationRepo = AppDataSource.getRepository(RouteStation);
    this.studentSourceRepo = AppDataSource.getRepository(StudentSource);
    this.tripRepo = AppDataSource.getRepository(Trip);
    this.routeRepo = AppDataSource.getRepository(Route);
    this.villageRepo = AppDataSource.getRepository(Village);
  }

  async getPlans(params: {
    townId?: number;
    status?: SimulationStatus;
    year?: number;
  }) {
    const query = this.simRepo
      .createQueryBuilder("s")
      .leftJoinAndSelect("s.town", "t")
      .orderBy("s.updatedAt", "DESC");

    if (params.townId) {
      query.andWhere("s.townId = :townId", { townId: params.townId });
    }
    if (params.status) {
      query.andWhere("s.status = :status", { status: params.status });
    }
    if (params.year) {
      query.andWhere("s.year = :year", { year: params.year });
    }

    return query.getMany();
  }

  async getPlan(id: number) {
    return this.simRepo.findOne({
      where: { id },
      relations: ["town"],
    });
  }

  async createPlan(data: {
    name: string;
    description?: string;
    townId: number;
    adjustment: SimulationAdjustment;
    creatorName?: string;
    creatorDepartment?: string;
    year?: number;
  }) {
    const plan = this.simRepo.create({
      ...data,
      status: "draft",
      result: null,
      year: data.year || new Date().getFullYear(),
    });
    return this.simRepo.save(plan);
  }

  async updatePlan(id: number, data: Partial<SimulationPlan>) {
    const plan = await this.simRepo.findOneBy({ id });
    if (!plan) throw new Error("模拟方案不存在");

    Object.assign(plan, data);
    plan.updatedAt = new Date();
    if (data.adjustment) {
      plan.status = "draft";
      plan.result = null;
    }

    return this.simRepo.save(plan);
  }

  async deletePlan(id: number) {
    const plan = await this.simRepo.findOneBy({ id });
    if (!plan) throw new Error("模拟方案不存在");
    return this.simRepo.delete(id);
  }

  async runSimulation(planId: number): Promise<SimulationPlan> {
    const plan = await this.simRepo.findOneBy({ id: planId });
    if (!plan) throw new Error("模拟方案不存在");

    const result = await this.computeSimulation(
      plan.adjustment,
      plan.townId,
      plan.year,
    );

    plan.result = result;
    plan.status = "simulated";
    plan.simulatedAt = new Date();
    plan.updatedAt = new Date();

    return this.simRepo.save(plan);
  }

  async comparePlans(planIds: number[]) {
    const plans: SimulationPlan[] = [];
    for (const id of planIds) {
      const plan = await this.simRepo.findOneBy({ id });
      if (plan && plan.result) {
        plans.push(plan);
      }
    }

    if (plans.length === 0) {
      throw new Error("没有找到可对比的已模拟方案");
    }

    return {
      planCount: plans.length,
      plans: plans.map((p) => ({
        id: p.id,
        name: p.name,
        description: p.description,
        result: p.result,
      })),
      comparison: {
        maxAffectedStudents: Math.max(
          ...plans.map((p) => p.result!.totalAffectedStudents),
        ),
        minAffectedStudents: Math.min(
          ...plans.map((p) => p.result!.totalAffectedStudents),
        ),
        maxNewOverloaded: Math.max(
          ...plans.map((p) => p.result!.newlyOverloadedCount),
        ),
        maxRelieved: Math.max(
          ...plans.map((p) => p.result!.overloadedRelievedCount),
        ),
        highestRisk: Math.max(
          ...plans.map((p) =>
            p.result!.riskLevel === "high"
              ? 3
              : p.result!.riskLevel === "medium"
                ? 2
                : 1,
          ),
        ),
        recommendation: this.generateRecommendation(plans),
      },
    };
  }

  private generateRecommendation(plans: SimulationPlan[]): string {
    const sorted = [...plans].sort((a, b) => {
      const aScore = this.calculateScore(a.result!);
      const bScore = this.calculateScore(b.result!);
      return bScore - aScore;
    });

    const best = sorted[0];
    const riskLabel =
      best.result!.riskLevel === "low"
        ? "低风险"
        : best.result!.riskLevel === "medium"
          ? "中等风险"
          : "高风险";

    return (
      `综合评估推荐方案「${best.name}」：影响学生 ${best.result!.totalAffectedStudents} 人，` +
      `缓解超载站 ${best.result!.overloadedRelievedCount} 个，` +
      `新增超载站 ${best.result!.newlyOverloadedCount} 个，风险等级：${riskLabel}。`
    );
  }

  private calculateScore(result: SimulationResult): number {
    let score = 100;
    score += result.overloadedRelievedCount * 10;
    score -= result.newlyOverloadedCount * 20;
    score -= result.totalAffectedStudents * 0.1;
    if (result.riskLevel === "medium") score -= 15;
    if (result.riskLevel === "high") score -= 40;
    return score;
  }

  private async computeSimulation(
    adjustment: SimulationAdjustment,
    townId: number,
    year: number,
  ): Promise<SimulationResult> {
    const allStations = await this.stationRepo
      .createQueryBuilder("s")
      .leftJoinAndSelect("s.village", "v")
      .where("v.townId = :townId", { townId })
      .andWhere("s.isActive = true")
      .getMany();

    const allRoutes = await this.routeRepo.find({
      where: { townId, status: 1 } as any,
      relations: ["routeStations", "trips"],
    });

    const stationMap = new Map<number, Station>();
    allStations.forEach((s) => stationMap.set(s.id, s));

    const stationPassengers = new Map<number, number>();
    const stationCapacity = new Map<number, number>();

    for (const station of allStations) {
      const passengers = await this.getStationPassengers(station.id, year);
      stationPassengers.set(station.id, passengers);

      const capacity = await this.getStationCapacity(station.id);
      stationCapacity.set(station.id, station.capacity || capacity);
    }

    const routeDurations = new Map<
      number,
      { duration: number; distance: number; stationCount: number }
    >();
    for (const route of allRoutes) {
      const activeStations = route.routeStations.filter((rs) => rs.isActive);
      routeDurations.set(route.id, {
        duration: route.oneWayDuration || 0,
        distance: route.totalDistance || 0,
        stationCount: activeStations.length,
      });
    }

    const stationTransferIn = new Map<
      number,
      { routeId: number; routeName: string; passengers: number }[]
    >();
    const stationTransferOut = new Map<
      number,
      { stationId: number; stationName: string; passengers: number }[]
    >();

    if (adjustment.removedStations) {
      for (const removed of adjustment.removedStations) {
        const stationId = removed.stationId;
        const removedPassengers = stationPassengers.get(stationId) || 0;

        const affectedRouteIds =
          removed.routeIds && removed.routeIds.length > 0
            ? removed.routeIds
            : await this.getStationRouteIds(stationId);

        for (const routeId of affectedRouteIds) {
          const route = allRoutes.find((r) => r.id === routeId);
          if (!route) continue;

          const neighbors = this.findNeighborStations(route, stationId);
          if (neighbors.length > 0 && removedPassengers > 0) {
            const perNeighbor = Math.floor(
              removedPassengers / neighbors.length,
            );
            const remainder = removedPassengers % neighbors.length;

            for (let i = 0; i < neighbors.length; i++) {
              const neighborId = neighbors[i];
              const transferAmount = perNeighbor + (i === 0 ? remainder : 0);

              const current = stationPassengers.get(neighborId) || 0;
              stationPassengers.set(neighborId, current + transferAmount);

              if (!stationTransferIn.has(neighborId)) {
                stationTransferIn.set(neighborId, []);
              }
              stationTransferIn.get(neighborId)!.push({
                routeId,
                routeName: route.name,
                passengers: transferAmount,
              });

              if (!stationTransferOut.has(stationId)) {
                stationTransferOut.set(stationId, []);
              }
              const neighborStation = stationMap.get(neighborId);
              stationTransferOut.get(stationId)!.push({
                stationId: neighborId,
                stationName: neighborStation?.name || "未知站点",
                passengers: transferAmount,
              });
            }
          }
        }

        stationPassengers.set(stationId, 0);

        for (const routeId of affectedRouteIds) {
          const info = routeDurations.get(routeId);
          if (info) {
            const durationReduction = STOP_DWELL_TIME;
            info.duration = Math.max(0, info.duration - durationReduction);
            info.stationCount = Math.max(0, info.stationCount - 1);

            const route = allRoutes.find((r) => r.id === routeId);
            if (route) {
              const removedRs = route.routeStations.find(
                (rs) => rs.stationId === stationId,
              );
              if (removedRs && removedRs.distanceFromStart) {
                const prevStation = this.findPrevStation(route, stationId);
                const nextStation = this.findNextStation(route, stationId);
                if (prevStation && nextStation) {
                  const prevDist = prevStation.distanceFromStart || 0;
                  const nextDist = nextStation.distanceFromStart || 0;
                  const removedSegment =
                    (removedRs.distanceFromStart || 0) - prevDist;
                  const nextSegment =
                    nextDist - (removedRs.distanceFromStart || 0);
                  const savedDistance =
                    removedSegment + nextSegment - (nextDist - prevDist);
                  info.distance = Math.max(0, info.distance - savedDistance);
                }
              }
            }
          }
        }
      }
    }

    if (adjustment.addedStations) {
      for (const added of adjustment.addedStations) {
        const { stationId, routeId, distanceFromStart, passengerEstimate } =
          added;

        const estimate =
          passengerEstimate ??
          (await this.estimateNewStationPassengers(stationId, year));
        stationPassengers.set(
          stationId,
          (stationPassengers.get(stationId) || 0) + estimate,
        );

        const cap = stationCapacity.get(stationId) || 50;
        stationCapacity.set(stationId, cap);

        const route = allRoutes.find((r) => r.id === routeId);
        if (route) {
          const info = routeDurations.get(routeId);
          if (info) {
            info.stationCount += 1;
            info.duration += STOP_DWELL_TIME;

            if (distanceFromStart) {
              const extraDist = distanceFromStart * 0.05;
              info.distance += extraDist;
              info.duration += (extraDist / AVERAGE_SPEED_KMH) * 60;
            }
          }

          const nearbyStations = this.findNearbyStationsOnRoute(
            route,
            added.sequence,
            stationId,
          );
          const diversionRate = 0.3;
          for (const nearbyId of nearbyStations) {
            const current = stationPassengers.get(nearbyId) || 0;
            const diverted = Math.floor(
              (current * diversionRate) / nearbyStations.length,
            );
            if (diverted > 0) {
              stationPassengers.set(nearbyId, current - diverted);

              if (!stationTransferIn.has(stationId)) {
                stationTransferIn.set(stationId, []);
              }
              stationTransferIn.get(stationId)!.push({
                routeId,
                routeName: route.name,
                passengers: diverted,
              });

              if (!stationTransferOut.has(nearbyId)) {
                stationTransferOut.set(nearbyId, []);
              }
              const addedStation = stationMap.get(stationId);
              stationTransferOut.get(nearbyId)!.push({
                stationId,
                stationName: addedStation?.name || "新站点",
                passengers: diverted,
              });
            }
          }
        }
      }
    }

    if (adjustment.changedRoutes) {
      for (const changed of adjustment.changedRoutes) {
        const info = routeDurations.get(changed.routeId);
        if (info) {
          if (changed.addedDistance) {
            info.distance += changed.addedDistance;
            info.duration += (changed.addedDistance / AVERAGE_SPEED_KMH) * 60;
          }
          if (changed.addedDuration) {
            info.duration += changed.addedDuration;
          }
          if (changed.newStationSequence) {
            const diff = changed.newStationSequence.length - info.stationCount;
            info.stationCount = changed.newStationSequence.length;
            info.duration += diff * STOP_DWELL_TIME;
          }
        }
      }
    }

    if (adjustment.capacityChanges) {
      for (const capChange of adjustment.capacityChanges) {
        stationCapacity.set(capChange.stationId, capChange.newCapacity);
      }
    }

    const stationDeltas: StationPassengerDelta[] = [];
    const affectedStationIds = new Set<number>();

    const removedStationIds = new Set(
      (adjustment.removedStations || []).map((s) => s.stationId),
    );
    const addedStationIds = new Set(
      (adjustment.addedStations || []).map((s) => s.stationId),
    );
    const changedCapacityIds = new Set(
      (adjustment.capacityChanges || []).map((c) => c.stationId),
    );

    for (const station of allStations) {
      const beforePassengers = await this.getStationPassengers(
        station.id,
        year,
      );
      const afterPassengers = stationPassengers.get(station.id) || 0;
      const beforeCap =
        station.capacity || (await this.getStationCapacity(station.id));
      const afterCap = stationCapacity.get(station.id) || beforeCap;

      const delta = afterPassengers - beforePassengers;
      const deltaPercent =
        beforePassengers > 0
          ? (delta / beforePassengers) * 100
          : afterPassengers > 0
            ? 100
            : 0;

      const beforeOverload =
        beforeCap > 0 ? ((beforePassengers - beforeCap) / beforeCap) * 100 : 0;
      const afterOverload =
        afterCap > 0 ? ((afterPassengers - afterCap) / afterCap) * 100 : 0;

      const wasOverloaded = beforeOverload > 0;
      const isOverloaded = afterOverload > 0;

      const isRelieved = wasOverloaded && !isOverloaded;
      const isNewlyOverloaded = !wasOverloaded && isOverloaded;

      const isAffected =
        Math.abs(delta) > 0 ||
        Math.abs(beforeOverload - afterOverload) > 0.1 ||
        removedStationIds.has(station.id) ||
        addedStationIds.has(station.id) ||
        changedCapacityIds.has(station.id);

      if (isAffected) {
        affectedStationIds.add(station.id);
        stationDeltas.push({
          stationId: station.id,
          stationName: station.name,
          beforePassengers,
          afterPassengers,
          delta,
          deltaPercent,
          beforeCapacity: beforeCap,
          afterCapacity: afterCap,
          beforeOverloadRate: Math.round(beforeOverload * 100) / 100,
          afterOverloadRate: Math.round(afterOverload * 100) / 100,
          overloadChange:
            Math.round((afterOverload - beforeOverload) * 100) / 100,
          isNewlyOverloaded,
          isRelieved,
          transferInFrom: stationTransferIn.get(station.id) || [],
          transferOutTo: stationTransferOut.get(station.id) || [],
        });
      }
    }

    stationDeltas.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));

    const routeDeltas: RouteDurationDelta[] = [];
    const affectedRouteIds = new Set<number>();

    for (const route of allRoutes) {
      const before = {
        duration: route.oneWayDuration || 0,
        distance: route.totalDistance || 0,
        stationCount: route.routeStations.filter((rs) => rs.isActive).length,
      };
      const after = routeDurations.get(route.id) || before;

      const delta = after.duration - before.duration;
      const deltaPercent =
        before.duration > 0 ? (delta / before.duration) * 100 : 0;

      const isAffected =
        Math.abs(delta) > 0.01 ||
        after.stationCount !== before.stationCount ||
        (adjustment.addedStations || []).some((a) => a.routeId === route.id) ||
        (adjustment.removedStations || []).some(
          (r) =>
            (!r.routeIds || r.routeIds.length === 0) &&
            route.routeStations.some((rs) => rs.stationId === r.stationId),
        ) ||
        (adjustment.changedRoutes || []).some((c) => c.routeId === route.id);

      if (isAffected) {
        affectedRouteIds.add(route.id);
        routeDeltas.push({
          routeId: route.id,
          routeName: route.name,
          beforeDuration: Math.round(before.duration * 100) / 100,
          afterDuration: Math.round(after.duration * 100) / 100,
          delta: Math.round(delta * 100) / 100,
          deltaPercent: Math.round(deltaPercent * 100) / 100,
          beforeDistance: Math.round(before.distance * 100) / 100,
          afterDistance: Math.round(after.distance * 100) / 100,
          stationCountChange: after.stationCount - before.stationCount,
        });
      }
    }

    routeDeltas.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));

    const totalAffectedStudents = stationDeltas.reduce(
      (sum, s) => sum + Math.abs(s.delta),
      0,
    );
    const overloadedRelievedCount = stationDeltas.filter(
      (s) => s.isRelieved,
    ).length;
    const newlyOverloadedCount = stationDeltas.filter(
      (s) => s.isNewlyOverloaded,
    ).length;

    let riskLevel: "low" | "medium" | "high" = "low";
    if (newlyOverloadedCount >= 3 || totalAffectedStudents > 100) {
      riskLevel = "high";
    } else if (newlyOverloadedCount >= 1 || totalAffectedStudents > 30) {
      riskLevel = "medium";
    }

    const summary = this.generateSummary(
      stationDeltas,
      routeDeltas,
      totalAffectedStudents,
      overloadedRelievedCount,
      newlyOverloadedCount,
      riskLevel,
    );

    return {
      totalAffectedStations: affectedStationIds.size,
      totalAffectedRoutes: affectedRouteIds.size,
      totalAffectedStudents: Math.round(totalAffectedStudents),
      overloadedRelievedCount,
      newlyOverloadedCount,
      stationDeltas,
      routeDeltas,
      riskLevel,
      summary,
    };
  }

  private async getStationPassengers(
    stationId: number,
    year: number,
  ): Promise<number> {
    const station = await this.stationRepo.findOne({
      where: { id: stationId },
      relations: ["village"],
    });
    if (!station) return 0;

    if (station.currentPassengerCount && station.currentPassengerCount > 0) {
      return station.currentPassengerCount;
    }

    const sources = await this.studentSourceRepo.find({
      where: { villageId: station.villageId, year },
    });
    return sources.reduce((sum, s) => sum + s.studentCount, 0);
  }

  private async getStationCapacity(stationId: number): Promise<number> {
    const station = await this.stationRepo.findOneBy({ id: stationId });
    const stationCapacity = station?.capacity || 0;

    const routeStations = await this.routeStationRepo.find({
      where: { stationId, isActive: true },
    });
    const routeIds = routeStations.map((rs) => rs.routeId);

    let routeCapacity = 0;
    if (routeIds.length > 0) {
      const trips = await this.tripRepo.find({
        where: { routeId: In(routeIds), isActive: true, direction: "go" },
      });
      routeCapacity = trips.reduce((sum, t) => sum + (t.capacity || 0), 0);
    }

    const totalCapacity =
      stationCapacity > 0 && routeCapacity > 0
        ? Math.min(stationCapacity, routeCapacity)
        : Math.max(stationCapacity, routeCapacity);

    return totalCapacity;
  }

  private async getStationRouteIds(stationId: number): Promise<number[]> {
    const routeStations = await this.routeStationRepo.find({
      where: { stationId, isActive: true },
    });
    return routeStations.map((rs) => rs.routeId);
  }

  private findNeighborStations(route: Route, stationId: number): number[] {
    const activeStations = route.routeStations
      .filter((rs) => rs.isActive)
      .sort((a, b) => a.sequence - b.sequence);

    const idx = activeStations.findIndex((rs) => rs.stationId === stationId);
    if (idx === -1) return [];

    const neighbors: number[] = [];
    if (idx > 0) neighbors.push(activeStations[idx - 1].stationId);
    if (idx < activeStations.length - 1)
      neighbors.push(activeStations[idx + 1].stationId);

    return neighbors;
  }

  private findPrevStation(
    route: Route,
    stationId: number,
  ): RouteStation | null {
    const activeStations = route.routeStations
      .filter((rs) => rs.isActive)
      .sort((a, b) => a.sequence - b.sequence);

    const idx = activeStations.findIndex((rs) => rs.stationId === stationId);
    if (idx <= 0) return null;
    return activeStations[idx - 1];
  }

  private findNextStation(
    route: Route,
    stationId: number,
  ): RouteStation | null {
    const activeStations = route.routeStations
      .filter((rs) => rs.isActive)
      .sort((a, b) => a.sequence - b.sequence);

    const idx = activeStations.findIndex((rs) => rs.stationId === stationId);
    if (idx === -1 || idx >= activeStations.length - 1) return null;
    return activeStations[idx + 1];
  }

  private findNearbyStationsOnRoute(
    route: Route,
    sequence: number,
    excludeStationId: number,
  ): number[] {
    const activeStations = route.routeStations
      .filter((rs) => rs.isActive && rs.stationId !== excludeStationId)
      .sort((a, b) => a.sequence - b.sequence);

    const nearby: number[] = [];
    for (const rs of activeStations) {
      if (Math.abs(rs.sequence - sequence) <= 2) {
        nearby.push(rs.stationId);
      }
    }
    return nearby.slice(0, 4);
  }

  private async estimateNewStationPassengers(
    stationId: number,
    year: number,
  ): Promise<number> {
    const station = await this.stationRepo.findOne({
      where: { id: stationId },
      relations: ["village"],
    });
    if (!station) return 0;

    const sources = await this.studentSourceRepo.find({
      where: { villageId: station.villageId, year },
    });
    const total = sources.reduce((sum, s) => sum + s.studentCount, 0);

    const villageStations = await this.stationRepo.find({
      where: { villageId: station.villageId, isActive: true },
    });

    if (villageStations.length <= 1) return total;
    return Math.floor(total / villageStations.length);
  }

  private generateSummary(
    stationDeltas: StationPassengerDelta[],
    routeDeltas: RouteDurationDelta[],
    totalAffectedStudents: number,
    overloadedRelievedCount: number,
    newlyOverloadedCount: number,
    riskLevel: "low" | "medium" | "high",
  ): string {
    const parts: string[] = [];

    parts.push(
      `本次模拟共影响 ${stationDeltas.length} 个站点、${routeDeltas.length} 条线路，涉及约 ${Math.round(totalAffectedStudents)} 人次客流变动。`,
    );

    if (overloadedRelievedCount > 0) {
      const relievedNames = stationDeltas
        .filter((s) => s.isRelieved)
        .map((s) => s.stationName)
        .join("、");
      parts.push(
        `可喜的是，${overloadedRelievedCount} 个超载站将得到缓解：${relievedNames}。`,
      );
    }

    if (newlyOverloadedCount > 0) {
      const newNames = stationDeltas
        .filter((s) => s.isNewlyOverloaded)
        .map((s) => s.stationName)
        .join("、");
      parts.push(
        `需要注意：${newlyOverloadedCount} 个站点可能新增超载：${newNames}。请重点关注。`,
      );
    }

    const timeIncreased = routeDeltas.filter((r) => r.delta > 0);
    const timeDecreased = routeDeltas.filter((r) => r.delta < 0);
    if (timeIncreased.length > 0) {
      const maxInc = timeIncreased.reduce(
        (max, r) => (r.delta > max.delta ? r : max),
        timeIncreased[0],
      );
      parts.push(
        `${timeIncreased.length} 条线路单程时间增加，其中「${maxInc.routeName}」增加最多，约 ${maxInc.delta.toFixed(1)} 分钟。`,
      );
    }
    if (timeDecreased.length > 0) {
      const maxDec = timeDecreased.reduce(
        (max, r) => (r.delta < max.delta ? r : max),
        timeDecreased[0],
      );
      parts.push(
        `${timeDecreased.length} 条线路单程时间缩短，其中「${maxDec.routeName}」缩短最多，约 ${Math.abs(maxDec.delta).toFixed(1)} 分钟。`,
      );
    }

    const riskDesc =
      riskLevel === "low"
        ? "整体风险较低，可以推进"
        : riskLevel === "medium"
          ? "存在一定风险，建议谨慎评估"
          : "风险较高，建议调整方案或配套新增运力";
    parts.push(`综合评估：${riskDesc}。`);

    return parts.join(" ");
  }
}
