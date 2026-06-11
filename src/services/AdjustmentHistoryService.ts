import { Repository } from 'typeorm';
import { AppDataSource } from '../data-source';
import { AdjustmentHistory, AdjustmentType } from '../entities/AdjustmentHistory';
import { Route } from '../entities/Route';

export class AdjustmentHistoryService {
  private historyRepo: Repository<AdjustmentHistory>;
  private routeRepo: Repository<Route>;

  constructor() {
    this.historyRepo = AppDataSource.getRepository(AdjustmentHistory);
    this.routeRepo = AppDataSource.getRepository(Route);
  }

  async getHistories(params: {
    routeId?: number;
    townId?: number;
    type?: AdjustmentType;
    startDate?: Date;
    endDate?: Date;
  }) {
    const query = this.historyRepo
      .createQueryBuilder('h')
      .leftJoinAndSelect('h.route', 'r')
      .orderBy('h.adjustedAt', 'DESC');

    if (params.routeId) {
      query.andWhere('h.routeId = :routeId', { routeId: params.routeId });
    }
    if (params.type) {
      query.andWhere('h.type = :type', { type: params.type });
    }
    if (params.startDate) {
      query.andWhere('h.adjustedAt >= :startDate', { startDate: params.startDate });
    }
    if (params.endDate) {
      query.andWhere('h.adjustedAt <= :endDate', { endDate: params.endDate });
    }
    if (params.townId) {
      query.andWhere('r.townId = :townId', { townId: params.townId });
    }

    return query.getMany();
  }

  async getRouteAdjustmentCount(routeId: number) {
    return this.historyRepo.count({ where: { routeId } });
  }

  async getRouteAdjustmentStatistics(townId?: number) {
    const query = this.routeRepo.createQueryBuilder('r')
      .leftJoin('r.adjustmentHistories', 'h')
      .select('r.id', 'routeId')
      .addSelect('r.name', 'routeName')
      .addSelect('COUNT(h.id)', 'adjustmentCount')
      .addGroupBy('r.id');

    if (townId) {
      query.where('r.townId = :townId', { townId });
    }

    return query.getRawMany();
  }

  async getHistory(id: number) {
    return this.historyRepo.findOne({
      where: { id },
      relations: ['route']
    });
  }

  async getAdjustmentTrend(routeId: number) {
    const histories = await this.historyRepo.find({
      where: { routeId },
      order: { adjustedAt: 'ASC' }
    });

    return histories.map(h => ({
      id: h.id,
      title: h.title,
      type: h.type,
      adjustedAt: h.adjustedAt,
      affectedStudents: h.affectedStudents,
      durationChange: h.durationChange,
      distanceChange: h.distanceChange,
      beforeStations: h.beforeAdjustment?.stations?.map(s => s.name),
      afterStations: h.afterAdjustment?.stations?.map(s => s.name)
    }));
  }

  async getTypeStatistics(townId?: number) {
    const query = this.historyRepo
      .createQueryBuilder('h')
      .leftJoin('h.route', 'r')
      .select('h.type', 'type')
      .addSelect('COUNT(h.id)', 'count')
      .addGroupBy('h.type');

    if (townId) {
      query.where('r.townId = :townId', { townId });
    }

    return query.getRawMany();
  }
}
