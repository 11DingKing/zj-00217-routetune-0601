import { Repository } from 'typeorm';
import { AppDataSource } from '../data-source';
import { Proposal, ProposalType } from '../entities/Proposal';
import { Route } from '../entities/Route';
import { RouteStation } from '../entities/RouteStation';
import { Station } from '../entities/Station';
import { StudentSource } from '../entities/StudentSource';
import { Trip } from '../entities/Trip';

export interface ProposalEvaluation {
  affectedStudents: number;
  durationChange: number;
  distanceChange: number;
  impactAnalysis: string;
  riskAssessment: string;
}

export class ProposalEvaluationService {
  private proposalRepo: Repository<Proposal>;
  private routeRepo: Repository<Route>;
  private routeStationRepo: Repository<RouteStation>;
  private stationRepo: Repository<Station>;
  private studentSourceRepo: Repository<StudentSource>;
  private tripRepo: Repository<Trip>;

  constructor() {
    this.proposalRepo = AppDataSource.getRepository(Proposal);
    this.routeRepo = AppDataSource.getRepository(Route);
    this.routeStationRepo = AppDataSource.getRepository(RouteStation);
    this.stationRepo = AppDataSource.getRepository(Station);
    this.studentSourceRepo = AppDataSource.getRepository(StudentSource);
    this.tripRepo = AppDataSource.getRepository(Trip);
  }

  async evaluateProposal(proposal: Proposal, currentYear: number): Promise<ProposalEvaluation> {
    let affectedStudents = 0;
    let durationChange = 0;
    let distanceChange = 0;
    const impacts: string[] = [];
    const risks: string[] = [];

    const route = await this.routeRepo.findOne({
      where: { id: proposal.routeId },
      relations: ['routeStations']
    });

    if (!route) throw new Error('线路不存在');

    const currentRouteStations = await this.routeStationRepo.find({
      where: { routeId: proposal.routeId, isActive: true },
      relations: ['station', 'station.village'],
      order: { sequence: 'ASC' }
    });

    const currentTrips = await this.tripRepo.find({
      where: { routeId: proposal.routeId, isActive: true }
    });

    switch (proposal.type) {
      case 'remove_station':
        const removeResult = await this.evaluateRemoveStation(
          proposal,
          currentRouteStations,
          currentYear
        );
        affectedStudents = removeResult.affectedStudents;
        durationChange = removeResult.durationChange;
        distanceChange = removeResult.distanceChange;
        impacts.push(...removeResult.impacts);
        risks.push(...removeResult.risks);
        break;

      case 'add_station':
        const addResult = await this.evaluateAddStation(
          proposal,
          currentRouteStations,
          currentYear
        );
        affectedStudents = addResult.affectedStudents;
        durationChange = addResult.durationChange;
        distanceChange = addResult.distanceChange;
        impacts.push(...addResult.impacts);
        risks.push(...addResult.risks);
        break;

      case 'change_route':
        const routeResult = await this.evaluateChangeRoute(
          proposal,
          currentRouteStations,
          currentYear
        );
        affectedStudents = routeResult.affectedStudents;
        durationChange = routeResult.durationChange;
        distanceChange = routeResult.distanceChange;
        impacts.push(...routeResult.impacts);
        risks.push(...routeResult.risks);
        break;

      case 'change_trips':
        const tripsResult = await this.evaluateChangeTrips(
          proposal,
          currentTrips,
          currentRouteStations,
          currentYear
        );
        affectedStudents = tripsResult.affectedStudents;
        durationChange = tripsResult.durationChange;
        distanceChange = tripsResult.distanceChange;
        impacts.push(...tripsResult.impacts);
        risks.push(...tripsResult.risks);
        break;
    }

    return {
      affectedStudents,
      durationChange,
      distanceChange,
      impactAnalysis: impacts.join('；'),
      riskAssessment: risks.length > 0 ? risks.join('；') : '无明显风险'
    };
  }

  private async evaluateRemoveStation(
    proposal: Proposal,
    currentRouteStations: RouteStation[],
    currentYear: number
  ) {
    const removedStations = proposal.adjustmentContent?.removedStations || [];
    let affectedStudents = 0;
    const impacts: string[] = [];
    const risks: string[] = [];

    for (const stationId of removedStations) {
      const rs = currentRouteStations.find(r => r.stationId === stationId);
      if (rs) {
        const villageId = rs.station.villageId;
        const sources = await this.studentSourceRepo.find({
          where: { villageId, year: currentYear }
        });
        const studentCount = sources.reduce((sum, s) => sum + s.studentCount, 0);
        affectedStudents += studentCount;
        impacts.push(`撤站${rs.station.name}，影响${studentCount}名学生，需安排至邻近站点乘车`);

        if (studentCount > 10) {
          risks.push(`${rs.station.name}乘车学生较多，撤站可能引发家长投诉`);
        }
      }
    }

    const remainingStations = currentRouteStations.filter(
      rs => !removedStations.includes(rs.stationId)
    );
    const oldDistance = currentRouteStations[currentRouteStations.length - 1]?.distanceFromStart || 0;
    const newDistance = remainingStations.length > 0
      ? remainingStations[remainingStations.length - 1]?.distanceFromStart || 0
      : 0;
    const distanceChange = newDistance - oldDistance;
    const durationChange = distanceChange * 3;

    if (remainingStations.length < 2) {
      risks.push('撤站后站点过少，可能无法满足基本运营需求');
    }

    return { affectedStudents, durationChange, distanceChange, impacts, risks };
  }

  private async evaluateAddStation(
    proposal: Proposal,
    currentRouteStations: RouteStation[],
    currentYear: number
  ) {
    const addedStations = proposal.adjustmentContent?.addedStations || [];
    let affectedStudents = 0;
    const impacts: string[] = [];
    const risks: string[] = [];

    for (const addStation of addedStations) {
      const station = await this.stationRepo.findOne({
        where: { id: addStation.stationId },
        relations: ['village']
      });
      if (station) {
        const sources = await this.studentSourceRepo.find({
          where: { villageId: station.villageId, year: currentYear }
        });
        const studentCount = sources.reduce((sum, s) => sum + s.studentCount, 0);
        affectedStudents += studentCount;
        impacts.push(`新增站点${station.name}，可覆盖${studentCount}名学生`);
      }
    }

    const oldLastStation = currentRouteStations[currentRouteStations.length - 1];
    const newLastAdded = addedStations[addedStations.length - 1];
    const oldDistance = oldLastStation?.distanceFromStart || 0;
    const newDistance = Math.max(oldDistance, newLastAdded?.distanceFromStart || 0);
    const distanceChange = newDistance - oldDistance;
    const durationChange = distanceChange * 3;

    if (durationChange > 10) {
      risks.push(`新增站点后单程时长增加${durationChange.toFixed(1)}分钟，可能影响原有学生到校时间`);
    }

    return { affectedStudents, durationChange, distanceChange, impacts, risks };
  }

  private async evaluateChangeRoute(
    proposal: Proposal,
    currentRouteStations: RouteStation[],
    currentYear: number
  ) {
    const newPath = proposal.adjustmentContent?.newRoutePath || [];
    let affectedStudents = 0;
    const impacts: string[] = [];
    const risks: string[] = [];

    const oldStationIds = currentRouteStations.map(rs => rs.stationId);
    const removedFromPath = oldStationIds.filter(id => !newPath.includes(id));
    const addedToPath = newPath.filter(id => !oldStationIds.includes(id));

    for (const stationId of removedFromPath) {
      const rs = currentRouteStations.find(r => r.stationId === stationId);
      if (rs) {
        const sources = await this.studentSourceRepo.find({
          where: { villageId: rs.station.villageId, year: currentYear }
        });
        affectedStudents += sources.reduce((sum, s) => sum + s.studentCount, 0);
        impacts.push(`线路调整后不再经过${rs.station.name}`);
      }
    }

    for (const stationId of addedToPath) {
      const station = await this.stationRepo.findOne({
        where: { id: stationId },
        relations: ['village']
      });
      if (station) {
        const sources = await this.studentSourceRepo.find({
          where: { villageId: station.villageId, year: currentYear }
        });
        const studentCount = sources.reduce((sum, s) => sum + s.studentCount, 0);
        affectedStudents += studentCount;
        impacts.push(`线路调整后新增经过${station.name}，覆盖${studentCount}名学生`);
      }
    }

    const newStations = await Promise.all(
      newPath.map(id => this.stationRepo.findOne({ where: { id } }))
    );
    const validNewStations = newStations.filter(Boolean) as Station[];
    const totalNewDistance = validNewStations.length * 2;
    const oldDistance = currentRouteStations[currentRouteStations.length - 1]?.distanceFromStart || 0;
    const distanceChange = totalNewDistance - oldDistance;
    const durationChange = distanceChange * 3;

    if (Math.abs(durationChange) > 15) {
      risks.push(`线路调整后单程时长变化较大（${durationChange > 0 ? '+' : ''}${durationChange.toFixed(1)}分钟），需重新评估班次时间`);
    }

    return { affectedStudents, durationChange, distanceChange, impacts, risks };
  }

  private async evaluateChangeTrips(
    proposal: Proposal,
    currentTrips: Trip[],
    currentRouteStations: RouteStation[],
    currentYear: number
  ) {
    const addedTrips = proposal.adjustmentContent?.addedTrips || [];
    const removedTrips = proposal.adjustmentContent?.removedTrips || [];
    const impacts: string[] = [];
    const risks: string[] = [];

    const totalCapacity = currentTrips.reduce((sum, t) => sum + t.capacity, 0);
    const removedCapacity = currentTrips
      .filter(t => removedTrips.includes(t.id))
      .reduce((sum, t) => sum + t.capacity, 0);
    const addedCapacity = addedTrips.reduce((sum, t) => sum + t.capacity, 0);
    const capacityChange = addedCapacity - removedCapacity;

    let affectedStudents = 0;
    for (const rs of currentRouteStations) {
      const sources = await this.studentSourceRepo.find({
        where: { villageId: rs.station.villageId, year: currentYear }
      });
      affectedStudents += sources.reduce((sum, s) => sum + s.studentCount, 0);
    }

    if (addedTrips.length > 0) {
      impacts.push(`新增${addedTrips.length}个班次，增加运力${addedCapacity}座`);
    }
    if (removedTrips.length > 0) {
      impacts.push(`减少${removedTrips.length}个班次，减少运力${removedCapacity}座`);
    }

    if (capacityChange < 0 && Math.abs(capacityChange) > totalCapacity * 0.3) {
      risks.push('班次减少幅度过大，可能导致运力不足');
    }

    return { affectedStudents, durationChange: 0, distanceChange: 0, impacts, risks };
  }
}
